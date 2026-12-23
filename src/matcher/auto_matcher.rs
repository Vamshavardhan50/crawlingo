use crate::error::{CrawlingoError, Result};
use crate::fingerprint::dom::DomFingerprint;
use crate::fingerprint::store::FingerprintStore;
use crate::matcher::scorer::{composite_score, SimilarityScore};
use crate::parser::document::DomTree;
use crate::selector::css;
use rayon::prelude::*;

#[derive(Clone, Copy)]
struct Candidate {
    index: usize,
    score: SimilarityScore,
}

#[derive(Default)]
struct BestMatches {
    first: Option<Candidate>,
    second: Option<Candidate>,
}
impl BestMatches {
    fn consider(&mut self, candidate: Candidate) {
        if self.first.is_none_or(|best| {
            candidate.score.total > best.score.total
                || (candidate.score.total == best.score.total && candidate.index < best.index)
        }) {
            self.second = self.first;
            self.first = Some(candidate);
        } else if self
            .second
            .is_none_or(|best| candidate.score.total > best.score.total)
        {
            self.second = Some(candidate);
        }
    }
    fn merge(mut self, other: Self) -> Self {
        for candidate in [other.first, other.second].into_iter().flatten() {
            self.consider(candidate);
        }
        self
    }
}

/// Resolves a CSS selector against a parsed `DomTree`.
/// If the selector fails to match any elements, it attempts to load a saved fingerprint
/// from the store, search all nodes in parallel using Rayon, and recover the element.
pub fn auto_match(
    tree: &DomTree,
    url: &str,
    selector: &str,
    store: &FingerprintStore,
    weights: Option<&std::collections::HashMap<String, f64>>,
) -> Result<usize> {
    if let Some(weights) = weights {
        let names = ["text", "class", "ancestor", "attribute", "tag", "depth"];
        let defaults = [2.0, 1.5, 1.5, 1.0, 1.0, 0.5];
        let values: Vec<_> = names
            .iter()
            .zip(defaults)
            .map(|(name, default)| weights.get(*name).copied().unwrap_or(default))
            .collect();
        let total = values.iter().sum::<f64>();
        if values.iter().any(|v| !v.is_finite() || *v < 0.0) || !total.is_finite() || total <= 0.0 {
            return Err(CrawlingoError::SelectorError(
                "auto-match weights must be finite, nonnegative and have a positive total".into(),
            ));
        }
    }
    // 1. Try standard CSS query first
    let matched_indices = css::query(tree, selector);
    if !matched_indices.is_empty() {
        let matched_idx = matched_indices[0];
        // Regenerate and update fingerprint cache dynamically
        if let Some(new_fp) = DomFingerprint::generate(tree, matched_idx, url, selector) {
            store.store(url, selector, &new_fp)?;
        }
        return Ok(matched_idx);
    }

    // 2. Selector failed: load fingerprint
    let fingerprint = store
        .load(url, selector)?
        .ok_or(CrawlingoError::AutoMatchFailed)?;

    // Keep only two candidates per Rayon worker. Exact matches establish the baseline.
    // Recovered candidates never replace that baseline.
    let best = (0..tree.nodes.len())
        .into_par_iter()
        .filter_map(|index| {
            let node = &tree.nodes[index];
            if node.tag != fingerprint.tag || matches!(node.tag.as_str(), "script" | "style") {
                return None;
            }
            let score = composite_score(tree, index, &fingerprint, weights);
            let has_identity = ["id", "data-testid", "data-id", "itemprop", "name"]
                .iter()
                .any(|key| {
                    fingerprint
                        .attributes
                        .get(*key)
                        .is_some_and(|value| !value.is_empty())
                });
            let stable_identity = ["id", "data-testid", "data-id", "itemprop", "name"]
                .iter()
                .any(|key| {
                    fingerprint.attributes.get(*key).is_some_and(|value| {
                        !value.is_empty() && node.attrs.get(*key) == Some(value)
                    })
                });
            let text_evidence = !fingerprint.text.trim().is_empty() && score.text_score >= 0.90;
            if has_identity && !stable_identity {
                return None;
            }
            (score.total.is_finite() && (stable_identity || text_evidence))
                .then_some(Candidate { index, score })
        })
        .fold(BestMatches::default, |mut best, candidate| {
            best.consider(candidate);
            best
        })
        .reduce(BestMatches::default, BestMatches::merge);

    if let Some(candidate) = best.first {
        if candidate.score.total >= 0.65
            && best
                .second
                .is_none_or(|runner_up| candidate.score.total - runner_up.score.total >= 0.10)
        {
            tracing::warn!(
                selector,
                url,
                score = candidate.score.total,
                "Recovered selector using an unchanged exact-match baseline"
            );
            return Ok(candidate.index);
        }
    }

    Err(CrawlingoError::AutoMatchFailed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::parser::streaming::parse_html;

    #[test]
    fn recovery_rejects_missing_ambiguous_and_invalid_candidates() {
        let dir = tempfile::tempdir().unwrap();
        let store = FingerprintStore::open(dir.path()).unwrap();
        let original = parse_html(b"<div><span class='price'>$50</span></div>").unwrap();
        auto_match(&original, "https://example.com", ".price", &store, None).unwrap();
        for html in [
            "<div><span class='stock'>Unavailable</span></div>",
            "<div><span>$50</span><span>$50</span></div>",
            "<div><p>$50</p></div>",
        ] {
            let tree = parse_html(html.as_bytes()).unwrap();
            assert!(matches!(
                auto_match(&tree, "https://example.com", ".price", &store, None),
                Err(CrawlingoError::AutoMatchFailed)
            ));
        }
        let invalid = std::collections::HashMap::from([("text".into(), f64::NAN)]);
        assert!(auto_match(
            &original,
            "https://example.com",
            ".price",
            &store,
            Some(&invalid)
        )
        .is_err());
    }

    #[test]
    fn recovered_nodes_do_not_replace_the_exact_baseline() {
        let dir = tempfile::tempdir().unwrap();
        let store = FingerprintStore::open(dir.path()).unwrap();
        let original = parse_html(b"<div><span class='price'>$50</span></div>").unwrap();
        auto_match(&original, "https://example.com", ".price", &store, None).unwrap();
        let baseline = store
            .load("https://example.com", ".price")
            .unwrap()
            .unwrap();
        let changed = parse_html(b"<div><span class='amount'>$50</span></div>").unwrap();
        auto_match(&changed, "https://example.com", ".price", &store, None).unwrap();
        let saved = store
            .load("https://example.com", ".price")
            .unwrap()
            .unwrap();
        assert_eq!(saved.hash, baseline.hash);
        assert_eq!(saved.class_list, baseline.class_list);
        assert_eq!(saved.captured_at, baseline.captured_at);
    }

    #[test]
    fn test_auto_matcher_recovery() {
        let temp_dir = tempfile::tempdir().unwrap();
        let store = FingerprintStore::open(temp_dir.path()).unwrap();
        let url = "http://example.com/item";
        let selector = "span.price";

        // Initial fetch: generate and cache fingerprint
        let initial_html = b"<html><body><div><span class='price'>$50</span></div></body></html>";
        let initial_tree = parse_html(initial_html).unwrap();
        let matched_idx = auto_match(&initial_tree, url, selector, &store, None).unwrap();
        assert_eq!(initial_tree.get_text(matched_idx), "$50");

        // Layout redesign: selector span.price breaks, class changes to span.price-tag
        let redesigned_html =
            b"<html><body><div><span class='price-tag'>$50</span></div></body></html>";
        let redesigned_tree = parse_html(redesigned_html).unwrap();

        // Recover using auto_match
        let recovered_idx = auto_match(&redesigned_tree, url, selector, &store, None).unwrap();
        assert_eq!(redesigned_tree.get_text(recovered_idx), "$50");
    }
}
