# Core mechanics and correctness

These details describe the development checkout. The published alpha.3
packages predate the recovery, native parsing and browser fallback changes below.

## Python and Node boundaries

DatasetJob passes a JSON job configuration into Rust and returns a JSON report.
Rust reads the URL file and writes validated records directly to JSONL or CSV
shards. The complete dataset stays out of the language boundary.

Interactive pages keep an Arc-backed native DOM. A collection contains node
indices and a shared reference to that DOM. Querying does not serialize the DOM.
Calling text, html or attribute methods creates language strings and arrays.
Keeping many pages or collecting large arrays increases memory and conversion
cost. Use file-oriented DatasetJob for large exports.

Python page construction runs native work with the GIL detached. CSS, XPath and
text-anchor queries also detach the GIL. Node page fetching acquires a shared
permit before networking and moves parsing to a Tokio blocking worker. The
number of active Node page fetch/parse operations is at most the available CPU
parallelism, capped at 64. Pending calls wait before downloading response bodies.
Synchronous Node collection queries still occupy the JavaScript calling thread.

## Selector recovery baseline

Auto-Match stores a fingerprint after a successful exact CSS match. This is an
observed reference element. An exact match can itself select the wrong element
when a site's semantics change. Required fields, types and domain-specific
validation remain necessary.

When CSS stops matching, candidate recovery requires the same tag and either
text similarity of at least 0.90 or a matching nonempty identity attribute.
Identity attributes are id, data-testid, data-id, itemprop and name. When the
baseline has such an identity, a candidate must retain at least one matching
identity value. The class list contributes once, separately from other
attributes. The composite score must reach 0.65 and exceed the next corroborated candidate by
at least 0.10. Missing or ambiguous candidates return AutoMatchFailed.
Custom similarity weights must be finite, nonnegative and have a finite positive
sum.

Recovery keeps the last exact-match baseline. A recovered candidate cannot
retrain that baseline on the next visit. Fingerprint storage failures propagate
to the caller. These rules are conservative heuristics. They have fixture
coverage and require representative labeled site data for accuracy estimates.

The Dataset builder uses Auto-Match for CSS when enabled. A missing optional
field can still use its configured default or empty string. Attach a schema to
reject missing required fields. DatasetJob uses its own row-scoped strict
extraction and does not silently invoke fuzzy recovery.

## Work admission and memory

DatasetJob reads at most checkpoint_pages URL lines per batch. Ordered buffered
fetching holds at most concurrency active page futures. Parsing acquires a
semaphore limited to min(concurrency, available CPU parallelism).
Responses can wait for parsing within that fetch window. An early slow page can
delay output from later pages. A single job never queues the entire URL file.

The built-in HTTP manager stops reading successful job responses at the
smaller of the transport ceiling (normally 16 MiB) and max_response_bytes
(default 2 MiB). A known oversized length can fail before the download.
Browser and custom transports check the body after fetching. Budget for response bodies, DOM expansion, extracted row buffers,
checkpoint identities, connection pools and database cache. checkpoint_bytes
limits the accounted dedup batch, and the database cache is bounded to
32–128 MiB. Neither setting is a total resident-memory ceiling.

Rayon scores recovery candidates and retains only the best two per worker.
DatasetJob extraction uses Tokio blocking workers. Independent jobs and
independent processes have separate admission limits.

## Why Sled and what it costs

The existing implementation uses Sled for embedded single-writer ownership,
atomic batches and persisted URL and record identities. It stores full canonical
record values in collision slots, so matching a hash alone cannot discard a
different record.

Each accepted record adds a lookup and retained identity. Database page reads,
log growth, flushing and compaction compete with output writes. The bounded
cache adjustment improved the measured directory workload. There is no
equivalent redb, SQLite WAL or RocksDB comparison in this repository.
Choosing a replacement needs measurements with identical duplicate ratios,
record sizes, crash checks and memory budgets.

The state directory belongs to one local writer. Sled locking prevents a second
writer from owning that directory. Distributed leases, shared-network-filesystem
ownership, multi-node scheduling and remote shard transactions require
additional architecture.

## Checkpoints and replay

Shard and error files are flushed and synced before a database batch commits
their integrity metadata, URL identities, record identities and input offset.
Recovery verifies every committed shard against its saved SHA-256.

A crash before that commit replays the unfinished batch. Requests from that
batch can repeat. Committed batches are skipped. Cancellation also discards
the unfinished batch. Consume the committed shard boundary after recovery and
keep state, input and shards together. Hardware and filesystem behavior still
need separate power-loss testing.

JSONL and CSV shards have a fixed extraction configuration. Required fields,
strict type conversion and size limits run before deduplication and output.
Rejected rows and failed pages go to error shards.

A committed failed URL is also recorded as processed. Resuming the same job
preserves that failure report. To retry failed pages after correcting their
cause, build a URL file from the error shards and run it in a fresh job directory.

## Rendering and animation waits

In a browser-enabled native build, a job can opt into one browser escalation
per input URL after HTTP 403/503 or a successful response whose row selector
matches nothing.

The HTTP tier applies the session retry policy first. An escalated browser
request has retries disabled so a single failed escalation cannot start a
browser retry loop.

```json
{
  "urls_file": "urls.txt",
  "output_dir": "datasets/rendered",
  "row_selector": "article",
  "fields": [{"name": "title", "selector": "h1", "required": true}],
  "browser_fallback": true,
  "browser_wait_ms": 5000,
  "browser_concurrency": 2,
  "respect_robots": true
}
```

For placeholders that already match the row selector, replace
`"browser_fallback": true` with `"browser_render": true` to render every page.
The two flags are mutually exclusive. With a row selector and either flag,
set `browser_wait_ms` to 1–30000 for an additional readiness check, or 0
(the default) to disable it. Choose a budget long enough for at least two
samples about 50 ms apart. Both must find rows with no running finite
animations on the rows or their descendants. Looping and paused animations
are ignored. If the budget expires, the page fails. A shorter request timeout
can end the wait earlier.

The `browser_concurrency` ceiling accepts 1–16 and defaults to 2. Jobs with
a positive `browser_wait_ms` render one page at a time because background
tabs can suspend animation frames. The HTTP stage keeps its configured
concurrency. A row selector is required
when fallback is enabled. Each browser attempt retains the URL, headers and
cookies and uses the same host rate limiter. HTTP 429, missing
required fields and generic transport failures do not trigger browser
escalation. A rendered page is subject to the same extraction checks.

The browser manager owns a separate page semaphore. It captures the navigation
response status instead of reporting every successful navigation as HTTP 200.
Navigation timeouts fail, and setup/content failures close their tabs.
Navigation completion does not establish that every delayed application request
has finished. Use Playwright/Puppeteer with explicit waits for such sites.
Requests with a per-request browser proxy fail explicitly because the native
browser manager does not implement that proxy setting. Use an externally
configured Playwright/Puppeteer browser for proxy-specific rendering.

Compile Rust with --features browser and install Chrome/Chromium. The Node
native crate exposes the same browser feature for source builds. The stock
alpha.3 SDKs require a newer browser-enabled build for these job options.
TLS emulation changes the HTTP handshake profile. It does not execute JavaScript.
Browser rendering does not promise access through a site's challenge system.

## Performance evidence

The [benchmark report](benchmarks.md) distinguishes public bulk import, local
HTML extraction and one-request-per-record workloads. The live Tranco run
verified one million ranked domains from one CSV download. That measurement
does not establish a one-million-page public crawl rate.

The architecture changes above require new measurements before attributing
speed or memory improvements to them.
