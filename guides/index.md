# Crawlingo documentation

Generate validated datasets with a Rust engine and Python and Node.js bindings.

[API reference](api-reference.md) · [Implementation status](reference/implementation-status.md)

## Start here

| Goal | Guide |
| --- | --- |
| See a visual preview with no Rust setup | [Start Studio](../tools/selector-studio/README.md) |
| Learn how to export a job | [Studio walkthrough](tools/selector-studio.md) |
| Run a local dataset | [First CLI run](first-run.md) |
| Choose a browser mode | [Animated pages and wait settings](tools/selector-studio.md#render) |
| Investigate errors | [Read a report](report-reference.md) |
| Review development coverage | [Feature audit](FEATURE_AUDIT.md) |

## Guides and references

- [Research and directory datasets](research-datasets.md)

- [Design and validate a dataset](dataset-design.md)

- [Core mechanics and correctness](CORE_MECHANICS.md)

- [Public website results](real-world-results.md)

- [Integrations](integrations.md)

- [Playwright & Puppeteer](integrations-playwright.md)

- [pandas, DuckDB & Parquet](integrations-data.md)

- [Services & scheduled workers](integrations-workers.md)

- [DatasetJob](api-dataset-job.md)

- [JobConfig](api-job-config.md)

- [Session](api-session.md)

- [Page](api-page.md)

- [What is Crawlingo?](overview.md)

- [What you can build](use-cases.md)

- [The basic concepts](concepts.md)

- [Your first run, step by step](first-run.md)

- [Build a dataset workflow](developer-tutorial.md)

- [Read reports and errors](report-reference.md)

- [Operate larger jobs](production-guide.md)

- [Advanced integration](advanced.md)

- [Headers and authentication](authentication.md)

- [Selector recovery](auto-match.md)

- [Change events](change-detection.md)

- [Configuration](configuration.md)

- [Crawling and discovery](crawl.md)

- [Dataset builder](dataset.md)

- [Troubleshooting](faq.md)

- [Your first dataset](getting-started.md)

- [Installation](installation.md)

- [Page extraction](page.md)

- [Node.js SDK](sdk-nodejs.md)

- [Python SDK](sdk-python.md)

- [Selectors](selectors.md)

- [Sessions and fetching](session.md)

- [Change monitoring](watch.md)

- [Run a complete example](product-example.md)

- [Deploy a dataset worker](deployment.md)

- [Publish the SDKs](publishing.md)

- [Deploy the documentation](docs-hosting.md)

- [Dataset jobs](dataset-jobs.md)

- [Schema and quality](schema.md)

- [Export and resume](recovery.md)

- [Rust SDK](sdk/rust.md)

- [Architecture](architecture.md)

- [Measured scale](benchmarks.md)

- [Feature status](features.md)

- [Dataset recipes](cookbook.md)

- [Roadmap](roadmap.md)

- [Development changes](changelog.md)

- [CLI and integrations](tools/fetch-page.md)

- [Support Crawlingo](sponsor.md)

- [Page · Node.js](reference/node/page.md)

- [Element · Node.js](reference/node/element.md)

- [ElementCollection · Node.js](reference/node/element-collection.md)

- [Session · Node.js](reference/node/session.md)

- [SessionMetrics · Node.js](reference/node/session-metrics.md)

- [CrawlingoError · Node.js](reference/node/crawlingo-error.md)

- [FetchError · Node.js](reference/node/fetch-error.md)

- [ParseError · Node.js](reference/node/parse-error.md)

- [SelectorError · Node.js](reference/node/selector-error.md)

- [AutoMatchFailed · Node.js](reference/node/auto-match-failed.md)

- [TimeoutError · Node.js](reference/node/timeout-error.md)

- [RateLimitError · Node.js](reference/node/rate-limit-error.md)

- [ChangeDetectionError · Node.js](reference/node/change-detection-error.md)

- [ExportError · Node.js](reference/node/export-error.md)

- [DnsError · Node.js](reference/node/dns-error.md)

- [FingerprintStoreError · Node.js](reference/node/fingerprint-store-error.md)

- [CrawlingoErrorOptions · Node.js](reference/node/crawlingo-error-options.md)

- [Dataset · Node.js](reference/node/dataset.md)

- [DatasetResult · Node.js](reference/node/dataset-result.md)

- [DatasetJob · Node.js](reference/node/dataset-job.md)

- [JobConfig · Node.js](reference/node/job-config.md)

- [JobField · Node.js](reference/node/job-field.md)

- [JobReport · Node.js](reference/node/job-report.md)

- [Crawl · Node.js](reference/node/crawl.md)

- [Watch · Node.js](reference/node/watch.md)

- [WatchChangeEvent · Node.js](reference/node/watch-change-event.md)

- [Sitemap · Node.js](reference/node/sitemap.md)

- [sitemapUrlForOrigin · Node.js](reference/node/sitemap-url-for-origin.md)

- [SitemapEntry · Node.js](reference/node/sitemap-entry.md)

- [Downloader · Node.js](reference/node/downloader.md)

- [DownloadResult · Node.js](reference/node/download-result.md)

- [PaginationConfig · Node.js](reference/node/pagination-config.md)

- [DatasetSchema · Node.js](reference/node/dataset-schema.md)

- [FieldType · Node.js](reference/node/field-type.md)

- [FieldConstraint · Node.js](reference/node/field-constraint.md)

- [Node.js / TypeScript API](reference/node.md)

- [CrawlResults · Python](reference/python/crawl-results.md)

- [Crawl · Python](reference/python/crawl.md)

- [Dataset · Python](reference/python/dataset.md)

- [DatasetResult · Python](reference/python/dataset-result.md)

- [DatasetJob · Python](reference/python/dataset-job.md)

- [DownloadResult · Python](reference/python/download-result.md)

- [Downloader · Python](reference/python/downloader.md)

- [Element · Python](reference/python/element.md)

- [ElementCollection · Python](reference/python/element-collection.md)

- [CrawlingoError · Python](reference/python/crawlingo-error.md)

- [FetchError · Python](reference/python/fetch-error.md)

- [ParseError · Python](reference/python/parse-error.md)

- [SelectorError · Python](reference/python/selector-error.md)

- [AutoMatchFailed · Python](reference/python/auto-match-failed.md)

- [TimeoutError · Python](reference/python/timeout-error.md)

- [RateLimitError · Python](reference/python/rate-limit-error.md)

- [ChangeDetectionError · Python](reference/python/change-detection-error.md)

- [ExportError · Python](reference/python/export-error.md)

- [DnsError · Python](reference/python/dns-error.md)

- [FingerprintStoreError · Python](reference/python/fingerprint-store-error.md)

- [hooks.strip_whitespace · Python](reference/python/hooks-strip-whitespace.md)

- [hooks.uppercase · Python](reference/python/hooks-uppercase.md)

- [hooks.lowercase · Python](reference/python/hooks-lowercase.md)

- [hooks.log_request · Python](reference/python/hooks-log-request.md)

- [hooks.log_response · Python](reference/python/hooks-log-response.md)

- [Page · Python](reference/python/page.md)

- [RequestContext · Python](reference/python/request-context.md)

- [ResponseContext · Python](reference/python/response-context.md)

- [PaginationConfig · Python](reference/python/pagination-config.md)

- [FieldType · Python](reference/python/field-type.md)

- [FieldConstraint · Python](reference/python/field-constraint.md)

- [DatasetSchema · Python](reference/python/dataset-schema.md)

- [Session · Python](reference/python/session.md)

- [SitemapEntry · Python](reference/python/sitemap-entry.md)

- [sitemap_url_for_origin · Python](reference/python/sitemap-url-for-origin.md)

- [Sitemap · Python](reference/python/sitemap.md)

- [Watch · Python](reference/python/watch.md)

- [ChangeEvent · Python](reference/python/change-event.md)

- [hooks · Python](reference/python/hooks.md)

- [Python API](reference/python.md)

- [Implementation status](reference/implementation-status.md)

- [Rust API and rustdoc](reference/rust.md)

- [CLI reference](reference/cli.md)

- [Documentation release](reference/docs-release.md)

- [A research job, line by line](research-job-walkthrough.md)

- [Research collection field manual](field-manual/research.md)

- [Dataset quality and validation](field-manual/quality.md)

- [Consume JSONL and CSV safely](field-manual/consume.md)

- [Operate and recover dataset jobs](field-manual/operations.md)
