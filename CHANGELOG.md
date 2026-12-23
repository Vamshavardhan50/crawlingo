# Changelog

See [release status](guides/RELEASE_STATUS.md) for registry and platform details.

## Unreleased

- Reject blank components of an explicit deduplication key and record the field in the error shard. Previously unrelated rows could collapse under a blank key.
- Parse decimal-comma prices and grouped amounts. Start a fresh output directory for affected jobs. [Parsing rules](guides/schema.md).
- Add `dataset` to the Python CLI, report lazy extraction errors without a traceback, and validate session pacing and timeouts in both SDKs.
- Reject malformed fields, invalid delays and unknown output formats in the Rust crawl command. Quote CSV headers containing delimiters.
- Refresh both Rust lockfiles and check the optional Node browser dependency graph. See the [CI audit reproduction and remaining maintenance warnings](guides/audit-130.md).
- Keep Windows GNU builds without Python below the DLL export limit by disabling automatic symbol exports for the shared library. Python and MSVC builds keep their existing linker settings.
- Add a portable [developer pack](developer-pack) with a local catalog, Python and Node.js runners, editor schema and a resume check.
- Compare completed JSONL and CSV snapshots by key, export a change log, browse an offline report and optionally signal changes to CI. These tools live in the repository and work with the alpha.3 SDKs.

## 1.0.0-alpha.3

Python uses `1.0.0a3`.

- Bound concurrent parsing by available CPUs, increase the bounded checkpoint index cache, and reduce allocations when extracting directory rows.
- Add a runnable Tranco import and publish raw measurements for the live million-domain export and two local HTML workloads. [Timings and reproduction](guides/benchmarks.md).
- Check the npm registry integrity against the built tarball and preserve OIDC publishing. Audit both the engine and Node native lockfiles.
- Update the Zstandard compression libraries and migrate Parquet export to Arrow/Parquet 60.1, removing the affected Apache Thrift dependency. Streaming writers retain their configured row-group limit.

## 1.0.0-alpha.2

Published as `1.0.0a2` on PyPI.

### Dataset generation

- Preserve document order for mixed inline text and reconstructed HTML.
- Support positive-integer CSS `:nth-child(N)` for directory table columns.
- Add a public research-directory example and measured collection/restart evidence.
- Added Rust, Python, Node.js and CLI URL-file jobs with bounded processing.
- Added scoped records, strict field validation and exact record/URL deduplication.
- Added JSONL/CSV shards, cancellation, single-writer state and local resume.
- Added a reproducible product catalog and documented million-record fixture evidence.
- Reduced configuration clones, dedup buffer copies and JSONL temporary allocations.
  No new measured speedup is claimed.

### SDKs and releases

- Build and stage an explicit verified `.crate` archive after the publish dry run, preventing missing-artifact uploads.
- Export the Node SDK error hierarchy with typed native failure conversion and error causes.
- Add Node session retry count, exponential backoff and delay setters, plus cookie read/delete/clear methods.
- Route Node page requests through the shared session manager and honor per-request overrides.
- Preserve retry configuration in cloned sessions and apply updates without rebuilding connection pools.
- Added strict shared session configuration and Node `Session.fromConfig()`.
- Added SHA-256 input/shard integrity checks and `manifest.jsonl` (checkpoint format 2).
- Updated patched native dependencies and migrated the Python bindings to PyO3 0.29.
- Wait for native job cleanup when a Python async job is cancelled.
- Added a dependency audit gate and crates.io trusted publishing to the release workflow.
- Aligned manifests for the next version and retained Cargo lockfiles for release builds.
- Declared the current Python 3.8–3.13 and Node.js 22+ source requirements.
- Added an artifact gate, CLI archives, checksums and a release manifest.
- Separated artifact preparation from registry publication and checked prerelease flags.
- Removed generated binaries/reports from source and fixed SDK README links.

### Documentation and project maintenance

- Added generated Node/Python member references and an explicit binding-gap inventory.
- Added a required Rust API documentation release artifact and repaired intra-doc links.
- Added website snapshot provenance checks, complete Markdown exports and checksummed documentation bundles.
- Replaced unsupported performance comparisons with scoped measurements.
- Added API references, usage/deployment guides and copying controls in the website.
- Added issue forms, contribution/security policies, code ownership and dependency updates.
- Replaced obsolete roadmap-as-release entries and unsafe blanket database-deletion advice.

Hosted CI, packaged SDK installation and new performance measurements remain release gates.

## 1.0.0-alpha.1 — 2026-07-19 GitHub release

- A GitHub release and npm alpha package exist for this version.
- The GitHub release has no uploaded artifacts or release notes and is incorrectly
  marked as stable; a hosted metadata correction is pending.
- The inspected npm tarball includes a Windows x64 native addon and does not export
  the new DatasetJob API. It does not establish cross-platform SDK support.

## 0.1.2 — published packages

- Published to npm, PyPI and crates.io.
- The PyPI release provides a CPython 3.14 Windows x64 wheel and source archive.
- The inspected npm archive includes a Windows x64 native addon.

The previous `1.0.0-beta.1` heading was an internal roadmap log, not a verified
published release. Its feature/coverage claims are superseded by source references,
release metadata and the evidence in [SCALE_RESULTS.md](SCALE_RESULTS.md).
