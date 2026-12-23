<img src="assets/brand-mark.svg" alt="Crawlingo" width="48" height="48">

# Crawlingo

**Turn web pages into datasets and see what changed since your last crawl.**

Crawlingo is a Rust engine with Python and Node.js SDKs. Define the fields you
want, validate each row, remove duplicates, and resume interrupted exports.
The [developer pack](developer-pack) compares two runs by a stable key and
gives you a searchable HTML report and a JSONL change log.

**Start here:** [Run the CLI](#build-the-rust-cli) · [Use an SDK](#use-an-sdk) · [Measured results and limits](#scale-and-current-scope) · [Contribute](CONTRIBUTING.md)

**See it work:** The [local product catalog](examples/product_dataset/README.md) demonstrates extraction, validation, deduplication and resume. Its expected result is two records from two pages, with one rejected row and one duplicate record; the example documents its intentional partial-success exit.

[![CI](https://github.com/Vamshavardhan50/crawlingo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Vamshavardhan50/crawlingo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-007f78)](LICENSE)

[Selector Studio](tools/selector-studio/README.md) ·
[Developer pack](developer-pack) ·
[Guide](https://crawlingo-docs.vercel.app/guides) ·
[API reference](https://crawlingo-docs.vercel.app/api-reference) ·
[Integrations](guides/integrations.md) ·
[Examples](examples/product_dataset) ·
[Changelog](CHANGELOG.md)

## Try it on a local shop

With [uv](https://docs.astral.sh/uv/) installed, run the demo from a checkout.
It uses the published Python SDK and starts its own local server. No API key
or Rust build is needed on platforms with a matching wheel.

```sh
git clone https://github.com/Vamshavardhan50/crawlingo.git
cd crawlingo
uv run developer-pack/demo.py
```

Open the printed report link. The mug got cheaper, a lamp appeared, and a pen
disappeared. The notebook moved but its data stayed the same. The demo also
restarts the second job and checks that it sends **zero new HTTP requests**.

The starter uses published alpha.3 binaries. The [unreleased fixes](CHANGELOG.md#unreleased)
for prices, missing keys and [dependency updates](guides/audit-130.md) require a
build from this checkout. To test the local Python SDK, install it in a virtual
environment with `python -m pip install ./sdk/python` and run
`python developer-pack/demo.py` in that environment.

[![Crawlingo report showing a mug price change from 12.5 to 9, a removed pen and an added lamp](assets/dataset-changes.png)](developer-pack/README.md)

| I want to… | Start here |
| --- | --- |
| Use Node.js or pip instead of uv | [Run the developer pack](developer-pack/README.md#run-the-sample) |
| Track my own catalog, listings or docs | [Edit the job and URLs](developer-pack/README.md#build-your-first-job) |
| Fail CI when a dataset changes | [Compare two JSONL or CSV exports](developer-pack/README.md#compare-your-snapshots) |
| Preview a page with no Rust setup | [Launch Selector Studio](tools/selector-studio/README.md) |
| Export a two-field job and verify six records | [Follow the Studio walkthrough](guides/tools/selector-studio.md) |
| Extract JavaScript or animated rows | [Choose a rendering mode](guides/tools/selector-studio.md#render) |
| Check feature coverage and limits | [Development feature audit](guides/FEATURE_AUDIT.md) |
| Understand rejected rows | [Product validation example](examples/product_dataset) |

## What is it for?

Use Crawlingo to collect research directories, document collections, product catalogs and recurring
imports for your application. You define the URLs and field selectors; the engine
handles collection, validation, deduplication and local export.

```text
URL file + field schema
          ↓
fetch → extract → validate → deduplicate → JSONL / CSV + report
                                      ↳ checkpoint and resume
```

- **Explicit extraction:** one record per page or multiple records from a row selector.
- **Quality rules:** required fields, defaults, type validation and rejected-row reports.
- **Large jobs:** bounded batches, disk-backed exact deduplication and output shards.
- **Recovery:** restart an unchanged job using its existing state and output directory.
- **Your stack:** call the SDK in a worker, or run the CLI from a scheduler.

Crawlingo needs explicit rules and technical setup. It does not provide a hosted
API or automatic semantic cleaning. The optional local [Selector Studio](tools/selector-studio/README.md)
helps you pick fields visually and export a dataset job. See the
[capabilities and boundaries](guides/PRODUCT.md).

## Build the Rust CLI

The Rust executable and the Python console script both use the name
`crawlingo`. Use the Cargo command below to select Rust explicitly. For a
source-built Python installation, use `python -m crawlingo.cli dataset job.json`.
Both read paths in the job relative to the working directory.

From the repository root, build the CLI. Native compilation needs Rust, C/C++ build tools, CMake
and libclang. Use the [installation guide](https://crawlingo-docs.vercel.app/installation)
for platform-specific setup.

```sh
cargo build --locked --release --features cli
```

Save one URL per line in `urls.txt`:

```text
https://example.com/
```

Save `job.json` beside it:

```json
{
  "urls_file": "urls.txt",
  "output_dir": "datasets/pages",
  "fields": [
    { "name": "title", "selector": "h1", "required": true }
  ],
  "concurrency": 8,
  "format": "jsonl"
}
```

```sh
cargo run --locked --release --features cli -- dataset job.json
```

Read `datasets/pages/report.json` and `part-00000000.jsonl`. A completed job may
contain failed pages or rejected rows; inspect those counters before using its
data. Repeating the unchanged job resumes it. Use a fresh directory for new inputs.

For a reproducible first run with known output, use the
[local product catalog](examples/product_dataset/README.md).
For research data from a public website, follow the
[directory → document dataset walkthrough](examples/research_dataset/README.md).
Read [dataset design](guides/dataset-design.md) before increasing volume.

## Use an SDK

Install the matching alpha package or build the SDK from this checkout, then use
the same `job.json`. The developer pack pins alpha.3. Check the
[registry status](guides/RELEASE_STATUS.md) for npm release channels and platform support.

| Language | Setup | API |
| --- | --- | --- |
| Python | `pip install crawlingo==1.0.0a3` · [SDK guide](sdk/python/README.md) | `DatasetJob(config).run()` or `await job.run_async()` |
| Node.js / TypeScript | `npm install crawlingo@1.0.0-alpha.3` · [SDK guide](sdk/nodejs/README.md) | `await new DatasetJob(config).run()` |
| Rust | [Crate integration](https://crawlingo-docs.vercel.app/sdk/rust) | `DatasetJob::new(config, session)?.run().await?` |

The [DatasetJob reference](guides/api-dataset-job.md) covers complete examples,
configuration, return values, cancellation and errors. Field values are currently
strings, including validated numbers and booleans.

### Complete API documentation

The documentation source includes a generated reference for every Node package
export and Python public export, reachable result types and hook helpers. Each
entry includes signatures, parameters, return types, source locations and known
binding limitations. See the [reference maintenance guide](guides/API_REFERENCE.md)
for inventory generation, Markdown exports and release requirements.

Build the Rust module, type and trait reference directly from this checkout:

```sh
cargo doc --locked --no-deps --lib --features browser --open
```

The SDK release workflow also prepares a versioned rustdoc archive. API presence
in source is separate from runtime validation and registry availability.

## Connect your tools

| Workflow | Integration |
| --- | --- |
| Discover links with Playwright or Puppeteer | [Browser discovery → URL file → dataset job](guides/integrations-playwright.md) |
| Analyze records or create Parquet | [pandas and DuckDB](guides/integrations-data.md) |
| Run behind FastAPI / Express or a scheduler | [Workers, retries and publication](guides/integrations-workers.md) |
| Deploy a container with persistent storage | [Deployment guide](guides/deployment.md) |

These are composition recipes, not bundled third-party plugins. Browser state is
not shared automatically, and the Python/Node SDKs do not accept rendered HTML as
dataset-job input.

## Scale and current scope

See [core mechanics and correctness](guides/CORE_MECHANICS.md) for FFI costs,
selector recovery, memory admission, local storage ownership and browser fallback.

Three live downloads of the Tranco bulk CSV produced **1,000,000 unique ranked
domains in 5.65 seconds median** (4.69–7.10 seconds). Each run includes
streaming validation, writing and syncing JSONL, and checking the file against
the verified snapshot. [Reproduce the three-trial benchmark](guides/benchmarks.md).

A public research-site run produced **744 directory records and 20 document
records**, with no failed pages or rejected rows. The document sample took
20.539 seconds at one request per second. See the [quality checks and measured
limits](PUBLIC_WEB_RESULTS.md); this is not a maximum-throughput benchmark.

In three Windows release runs, Crawlingo fetched **1,000 local HTTP directory
pages and exported 1 million records**. Reading back every record and restarting
the job brought total wall time to **44.37, 54.60 and 44.78 seconds**. A live
Python PEP index run produced 746 validated directory records. See the
[workloads, million-distinct-page timings and raw measurements](guides/benchmarks.md).

Current dataset jobs use local single-writer storage and JSONL/CSV checkpoints.
Distributed scheduling, typed JSON output and checkpointed Parquet jobs are not
implemented. The [architecture](ARCHITECTURE_AUDIT.md) records remaining work.

## Project

Have a tricky dataset? [Share a small, anonymized example](https://github.com/Vamshavardhan50/crawlingo/issues/new/choose)
with the result you expected. If Crawlingo saved you work, a GitHub star helps
other developers find it.

[Contributing](CONTRIBUTING.md) · [Support](SUPPORT.md) ·
[Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md) ·
[Issues](https://github.com/Vamshavardhan50/crawlingo/issues) ·
[Documentation source](https://github.com/Vamshavardhan50/crawlingo-docs)

Licensed under [MIT](LICENSE).
