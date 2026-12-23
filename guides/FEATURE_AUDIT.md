# Crawlingo feature audit

This audit covers the development checkout. The published alpha.3 packages
predate the new rendering and binding changes. Use a local build for these
examples. The checks use local pages so expected results are reproducible.

## Choose a starting point

| I want to | Start with | Expected result |
| --- | --- | --- |
| Try a collection in a browser | [Launch Studio](../tools/selector-studio/README.md) | Six sample records in JSON and JSONL |
| Pick specific columns | [Export the sample job](tools/selector-studio.md#pick) | A title and relative link for each article, plus source and row metadata |
| Process a list of pages | [First CLI job](first-run.md) | Validated output, rejected rows and a resumable checkpoint |
| Run through an SDK | [Python](reference/python/dataset-job.md) or [Node.js](reference/node/dataset-job.md) | A report in the SDK and data shards on disk |
| Inspect a changed page | [Selector recovery](CORE_MECHANICS.md#selector-recovery-baseline) | Conservative recovery for interactive CSS extraction when Auto-Match is enabled |

## What the checks cover

| Area | Exercise | Edge case or limit |
| --- | --- | --- |
| Launcher and navigation | URL validation, offline demo, Back, desktop and narrow viewports | Embedded credentials and non-web URLs are rejected. Navigation clears selections. |
| Record detection | Scan multiple groups, choose one, limit the result, handle late rows | Automatic groups need three similar siblings. Detection scans up to 5,000 candidates, returns up to 20 groups, and excludes navigation regions. |
| Motion and controls | Centered spider, nearest leg, scrolling, reduced motion, pause, resume, stop and restart | Instant skips scrolling. Stop retains partial records until the next pass or navigation. Rows that disappear can be skipped. |
| Review | Search, expand, copy, save, retry and switch panel position | Search filters the view. Clipboard denial exposes selectable text. After a failed save retry before closing. |
| Manual job | Row scope, parent selection, field preview, attribute extraction, validation, edit, remove and export | Up to 50 fields. Only the first five sample values and 40 outlines are shown. Avoid nested rows and unsupported selectors. |
| Files | JSON and JSONL previews, CSV configuration and end-to-end JSONL jobs | The CLI uses a fresh session. Job paths resolve from the working directory. |
| Browser engine | Placeholder replacement, delayed rows, multiple animated pages in one job, paused and infinite effects, wait expiry and fallback HTTP status | [Rendering modes](tools/selector-studio.md#render) require a browser build. An application can still update after the readiness check. |
| HTTP limits | Reject oversized bodies during download without retrying | Browser rendering and custom transports can allocate the entire body before the check. See [memory limits](PERFORMANCE.md). |
| Selector recovery | Recover a renamed price class after a layout change, reject ambiguous candidates and retain the exact baseline | Classes contribute once. The engine still requires a minimum score and a margin over the runner-up. DatasetJob uses strict row selectors. |
| Python SDK | Request rewrite, parse hooks, filtered iteration, depth, webhook, scheduled cancellation and job output | Webhook delivery is asynchronous. Keep the process alive. |
| Node SDK | Session auth, response cache, per-session metrics, clones, attribute fields, cancellation and jobs | Configure session layers before fetching. A scheduled crawl has no durable queue or join handle. |

## Repeat the checks

From the repository root, with the [native build prerequisites](installation.md)
and Chrome or Chromium installed, use these PowerShell commands.

```powershell
cargo test --locked --features cli --lib --tests --no-fail-fast
cargo test --locked --features cli,browser --test dataset_job_test
cargo build --locked --features cli
$env:CRAWLINGO_CLI = (Resolve-Path ./target/debug/crawlingo.exe).Path
npm ci --prefix tools/selector-studio
npm test --prefix tools/selector-studio
```

If Chrome is outside the standard locations, set `CRAWLINGO_CHROME_PATH`
to its executable before running the tests. For Studio alone, Playwright
Chromium also works. See [Studio setup](../tools/selector-studio/README.md).

The SDK checks require a locally built native extension for each language.
Use [Python interactive tests](../sdk/python/tests/test_interactive.py) and
[Node dataset tests](../sdk/nodejs/tests/dataset_job.test.cjs) as entry
points. The [source inventory](reference/implementation-status.md) lists the
remaining API differences. These checks do not measure throughput or establish
compatibility with every site, browser or published binary.
