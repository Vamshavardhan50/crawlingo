/// Parse one amount. A lone comma with three trailing digits is a thousands
/// separator. A dot on its own is a decimal point, as in Rust float literals.
pub fn parse_price_string(s: &str) -> Option<String> {
    let first = s.find(|c: char| c.is_ascii_digit())?;
    let last = s.rfind(|c: char| c.is_ascii_digit())?;
    let prefix = &s[..first];
    let amount = &s[first..=last];
    let mut normalized = String::new();
    if prefix.contains(['-', '−']) {
        normalized.push('-');
    }
    if prefix
        .strip_suffix(['.', ','])
        .is_some_and(|part| !part.ends_with(char::is_alphabetic))
    {
        normalized.push_str("0.");
    }
    let decimal = match (amount.rfind('.'), amount.rfind(',')) {
        (Some(dot), Some(comma)) => Some(dot.max(comma)),
        (Some(dot), None) if amount.matches('.').count() == 1 => Some(dot),
        (Some(dot), None) if amount.len() - dot != 4 => Some(dot),
        (None, Some(comma)) if amount.len() - comma != 4 => Some(comma),
        _ => None,
    };
    let (integer, fraction) = match decimal {
        Some(i) => (&amount[..i], Some(&amount[i + 1..])),
        None => (amount, None),
    };
    let groups = integer.split(['.', ',', ' ', '\u{a0}', '\u{202f}', '\'']);
    let mut groups = groups.peekable();
    let mut group_size = None;
    let mut first = true;
    while let Some(group) = groups.next() {
        if group.is_empty() || !group.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        if !first {
            // Indian grouping uses two-digit groups before the final three.
            let expected = if groups.peek().is_none() {
                3
            } else {
                *group_size.get_or_insert(if group.len() == 2 && integer.contains(',') {
                    2
                } else {
                    3
                })
            };
            if group.len() != expected {
                return None;
            }
        }
        first = false;
        normalized.push_str(group);
    }
    if let Some(digits) = fraction {
        if !digits.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        normalized.push('.');
        normalized.push_str(digits);
    }
    normalized
        .parse::<f64>()
        .ok()?
        .is_finite()
        .then_some(normalized)
}

#[cfg(test)]
mod tests {
    use super::parse_price_string;

    #[test]
    fn handles_decimal_commas_and_grouping_without_combining_prices() {
        for (raw, expected) in [
            ("EUR 12,50", "12.50"),
            ("1.234,56 €", "1234.56"),
            ("$1,234.56", "1234.56"),
            ("Rs. 12,34,567.89", "1234567.89"),
            ("Rs.499", "499"),
            ("1\u{202f}234,50", "1234.50"),
            ("1,234", "1234"),
            ("1.234.56", "1234.56"),
            ("1.234.567", "1234567"),
            ("$0.005", "0.005"),
            ("−€ 4,5", "-4.5"),
            ("$.99", "0.99"),
        ] {
            assert_eq!(parse_price_string(raw).as_deref(), Some(expected), "{raw}");
        }
        for raw in ["$10 now $5", "5-7", "12.00 15.00", "7,2,5", "N/A"] {
            assert_eq!(parse_price_string(raw), None, "{raw}");
        }
    }
}
