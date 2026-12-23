# Implementation status

A source audit of available APIs, binding gaps and delivery limits. No fabricated coverage score.

<a id="snapshot"></a>

## Inventory provenance

Version 1.0.0-alpha.3; base engine commit 2400f4248e87b3b209fad82aa4ed3abae5f55d6f. The source snapshot includes unpublished working-tree changes.

Source digest: d3fe7d7acbb61ddf3a3598d392b83f042daedbd096b1834d3c47b2e6efccba73. The JSON inventory includes individual file SHA-256 hashes. Generate a new snapshot when source changes.

Node: all exports from src/index.ts are enumerated with the TypeScript compiler. Python: __all__, wrapper definitions, reachable return/callback types and hook helpers are read without loading native binaries. Rust: rustdoc is the authority for modules, structs, traits and implementations.

| Surface | Package exports | Documented symbols | Declared members |
| --- | --- | --- | --- |
| node | 35 | 35 | 212 |
| python | 30 | 39 | 204 |

- [Node reference](node.md)
- [Python reference](python.md)
- [Rust modules and rustdoc](rust.md)

<a id="available"></a>

## Implemented source paths

These paths exist in source. Consult the recorded workload evidence separately; this inventory did not exercise every runtime path or certify production readiness.

- DatasetJob URL-file processing, scoped records, validation, exact deduplication, JSONL/CSV shards, checkpoint resume, cancellation and reports.
- Node custom error classes and native conversion; Node and Python session retry setters and cookie read/delete/clear; shared Page session manager. Python wrapper additions require a future package release.
- Page inspection, supported CSS/basic XPath/text/regex selectors, Dataset extraction and small-result JSON/CSV/Parquet exports.
- Rust HTTP connection reuse, per-host pacing, retry policy, middleware, metrics, sitemap discovery, crawl frontier and optional browser feature.

- [Measured public-site results](../real-world-results.md)
- [Scale methodology](../benchmarks.md)

<a id="issues"></a>

## Known issues and restricted behavior

| API | Finding |
| --- | --- |
| node:Crawl.schedule | cancel() stops future runs. There is no join handle or durable task queue. |
| python:Crawl.schedule | cancel() stops future runs. Keep the process alive and use a separate worker for durable scheduling. |
| python:Crawl.webhook | Delivery runs in the background. The crawl can finish before the webhook arrives. |

- [node:Crawl.schedule](node/crawl.md#schedule)
- [python:Crawl.schedule](python/crawl.md#schedule)
- [python:Crawl.webhook](python/crawl.md#webhook)

<a id="parity"></a>

## Not exposed or not implemented

| Capability | Current boundary |
| --- | --- |
| Interactive scheduling | Both SDKs support cancellation. Durable scheduling and join handles remain outside the SDK. |
| Browser navigation on Page | No Node Page.navigate/reload/back/forward/close API. Use Playwright/Puppeteer and pass discovered URLs or rendered snapshots to a defined integration. |
| Universal SDK parity | Python traversal and hook APIs differ from Node. Error conversion and crawl return types differ. Read the language-specific contract. |
| Distributed processing | No multi-host shared checkpoint writer or bundled durable task queue. Use one process per job directory. |
| Data quality beyond exact checks | No semantic deduplication or automatic correctness guarantee for heuristic selector recovery. |
| Performance promises | No verified universal req/s, idle-memory or Scrapy/Playwright superiority claim. |

<a id="refresh"></a>

## Regenerate this reference

Commit the engine change and the corresponding website snapshot in their respective repositories. This generator reads declarations; behavior notes and known issues require review when implementation changes. The docs release gate rejects a dirty or stale snapshot.

### Engine checkout

```shell
cd sdk/nodejs
npm ci
cd ../..
# Requires Python 3 and the Node SDK TypeScript dev dependency.
node scripts/export-sdk-api.cjs crawlingo-docs/src/content/generated/sdk-api.json
cd crawlingo-docs
npm run lint
npm run export:guides -- ../docs
npm run build
```

- [Documentation release procedure](docs-release.md)
