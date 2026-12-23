# Crawlingo: Master Interview Study Guide

This guide breaks down every core architectural feature in Crawlingo. It explains **how traditional scrapers fail**, **how Crawlingo solves it**, **why it matters**, and gives you **exact 20-second scripts** to speak with confidence.

---

## 📑 Feature Index

1. [Entity Boundaries (`row_selector`) vs Parallel Array Drift](#1-entity-boundaries-row_selector-vs-parallel-array-drift)
2. [Deterministic Bounded Memory (~40 MiB) vs Unbounded Heap OOM](#2-deterministic-bounded-memory-40-mib-vs-unbounded-heap-oom)
3. [Crash-Resilient State Checkpoints vs Starting Over From Zero](#3-crash-resilient-state-checkpoints-vs-starting-over-from-zero)
4. [Self-Healing AutoMatcher vs Fragile Breakable Selectors](#4-self-healing-automatcher-vs-fragile-breakable-selectors)
5. [Token-Bucket Per-Host Rate Limiter vs Random Sleep Hacks](#5-token-bucket-per-host-rate-limiter-vs-random-sleep-hacks)
6. [Zero-Copy SIMD HTML Parsing vs Heavy Python DOM Trees](#6-zero-copy-simd-html-parsing-vs-heavy-python-dom-trees)
7. [Zero-Overhead Native FFI (PyO3 & N-API) vs Re-implementing in Each Language](#7-zero-overhead-native-ffi-pyo3--n-api-vs-re-implementing-in-each-language)
8. [Streaming Multi-Format Exports (JSONL / Parquet / CSV)](#8-streaming-multi-format-exports-jsonl--parquet--csv)

---

## 1. Entity Boundaries (`row_selector`) vs Parallel Array Drift

### ❌ The Traditional Flaw (Beautiful Soup / Cheerio):
Most scraping scripts find all titles into a list and all prices into another list:
```python
titles = soup.select(".title")    # 20 items
prices = soup.select(".price")    # 19 items (item #5 was out of stock and had no price tag)
for t, p in zip(titles, prices):
    # SILENT CORRUPTION: Price #6 is now attached to Title #5!
```
Every single database record after the missing item is permanently corrupted.

### ✅ How Crawlingo Solves It:
Crawlingo enforces **entity scoping**:
- `"row_selector": ".product-card"` defines an isolated bounding box.
- All field selectors (`title`, `price`) are evaluated *strictly inside* that node.
- If item #5 has no price, its `price` is simply `null`. Item #6's price stays with Item #6.
- If a field is `"required": true`, **only that row** is routed to `part-00000000.errors.jsonl`. The remaining 745 clean records export without interruption.

### 🎙️ 20-Second Pitch:
> *"Traditional scrapers extract loose lists and zip them together. If one product is missing a price tag, the entire dataset slips by one index, silently corrupting your database. Crawlingo uses `row_selector` to establish strict entity boundaries. Every field is extracted, validated, and isolated per row."*

---

## 2. Deterministic Bounded Memory (~40 MiB) vs Unbounded Heap OOM

### ❌ The Traditional Flaw (Scrapy / Playwright / Puppeteer):
- Headless browsers easily consume **1.5 GB to 3 GB** per worker.
- Standard Python scrapers accumulate requests and parsed DOM nodes in RAM.
- A single decompression bomb or 50 MB response crashes the entire container with `OOMKilled`.

### ✅ How Crawlingo Solves It:
- **Streaming response limits**: `max_response_bytes: 2097152` (2 MiB). The socket halts reading before excessive buffers hit the heap.
- **Backpressure channels**: Data is streamed in chunks from Tokio worker tasks directly into disk-backed shards.
- **Measured in production**: Under our real-world public crawl benchmark, Crawlingo stayed pinned at **~40 MiB peak working set** on Windows across hundreds of records.

### 🎙️ 20-Second Pitch:
> *"Large scraping jobs usually die from Out-Of-Memory errors because tools hold full DOM trees and unbounded URL queues in memory. Crawlingo enforces strict socket-level byte caps and backpressured disk channels, keeping memory usage bounded at roughly 40 MiB regardless of dataset size."*

---

## 3. Crash-Resilient State Checkpoints vs Starting Over From Zero

### ❌ The Traditional Flaw:
You run a 100,000-page crawl for 8 hours. At page 89,000, your network drops or the machine reboots. With traditional scripts, your in-memory queue is gone—you have to restart from page 1 and risk duplicates or bans.

### ✅ How Crawlingo Solves It:
- **`checkpoint_pages: 4`**: Every 4 pages, the persistent frontier (`sled` embedded key-value engine) flushes confirmed progress and deduplication bloom filters to disk.
- **Restart Verification**: Re-running an identical job takes **under 50 ms**. Crawlingo validates shard hashes, sees that the work is already committed, and skips redundant network traffic.
- **Deduplication**: `dedup_fields: ["relative_url"]` ensures duplicate discovered URLs are dropped with zero overhead.

### 🎙️ 20-Second Pitch:
> *"If a 10-hour crawl crashes in traditional systems, you lose your in-flight queue. Crawlingo flushes atomic state checkpoints every few pages using an embedded embedded engine. If it terminates, restarting the job completes in 50 milliseconds without re-fetching pages or generating duplicate records."*

---

## 4. Self-Healing AutoMatcher vs Fragile Breakable Selectors

### ❌ The Traditional Flaw:
A website changes their CSS classes from `<span class="price-val">` to `<span class="item_price_new">`. The scraper silently outputs `None`, breaks ETL pipelines, and requires an engineer to manually inspect and re-write selectors.

### ✅ How Crawlingo Solves It:
- Crawlingo stores a **DOM tree structural fingerprint** for each field during the first successful fetch.
- If a CSS selector fails on subsequent crawls, the **AutoMatcher** module activates:
  - It uses tree edit-distance algorithms and text similarity scoring (Jaro-Winkler / Levenshtein).
  - It searches the neighboring DOM hierarchy for an element that matches the historic structure and data type.
  - It recovers the field value automatically and logs a warning for selector drift.

### 🎙️ 20-Second Pitch:
> *"Websites update their CSS classes constantly, which silently breaks scrapers. Crawlingo records structural DOM fingerprints. If a selector misses, our AutoMatcher uses structural tree similarity to find the moved element and self-heal without human intervention."*

---

## 5. Token-Bucket Per-Host Rate Limiter vs Random Sleep Hacks

### ❌ The Traditional Flaw:
Developers put arbitrary sleep timers in Python: `time.sleep(random.uniform(1, 3))`.
- This blocks the thread.
- If you have 20 concurrent threads scraping 5 different domains, thread #1 sleeping for domain A unnecessarily starves requests for domain B.

### ✅ How Crawlingo Solves It:
- Uses the **token-bucket algorithm** (`governor` crate in Rust) operating on domain authority hashes.
- Domain A can be paced at exactly 1 req/sec, while Domain B proceeds concurrently at its own configured rate without cross-host thread contention.
- Honors HTTP 429 `Retry-After` headers automatically with exponential backoff.

### 🎙️ 20-Second Pitch:
> *"Putting `time.sleep` in Python code locks worker threads and degrades multi-domain throughput. Crawlingo implements token-bucket rate limiting per host domain in async Rust. Each host maintains independent pacing rules without blocking workers fetching other hosts."*

---

## 6. Zero-Copy SIMD HTML Parsing vs Heavy Python DOM Trees

### ❌ The Traditional Flaw:
Parsing HTML in Python (e.g., `lxml` or `BeautifulSoup`) allocates full Python object wrappers for every single tag, attribute, and string in the document. A 10 MB HTML file creates hundreds of thousands of heap objects and triggers heavy Garbage Collection (GC) pauses.

### ✅ How Crawlingo Solves It:
- Built on `lol_html` (Cloudflare's streaming HTML parser) and `memchr` (SIMD-accelerated byte searching).
- Operates on borrowed byte slices (`&[u8]`). It searches tag names and attribute boundaries using AVX2 / SSE CPU instructions.
- Zero unnecessary allocations: text is extracted directly into output buffers without creating intermediate DOM tree objects.

### 🎙️ 20-Second Pitch:
> *"Python scrapers allocate thousands of heavy heap objects to build a DOM tree, causing huge memory spikes and GC overhead. Crawlingo uses SIMD-accelerated stream parsing directly on byte slices in Rust, extracting fields with zero intermediate object allocations."*

---

## 7. Zero-Overhead Native FFI (PyO3 & N-API) vs Re-implementing in Each Language

### ❌ The Traditional Flaw:
Companies rewrite scrapers multiple times—one in Python for data scientists, one in Node.js for backend services. Logic diverges, bugs appear, and performance suffers.

### ✅ How Crawlingo Solves It:
- **One unified core engine**: 100% written and tested in Rust.
- **Native Extension Modules**:
  - Python developers write standard `import crawlingo; Dataset().build()` via **PyO3** C-extensions.
  - Node.js developers write `import { DatasetJob } from 'crawlingo'` via **N-API** binary addons.
- Zero network or serialization overhead between languages; pointers and buffers are passed directly across the FFI boundary.

### 🎙️ 20-Second Pitch:
> *"Rather than maintaining separate scraper implementations in Python and Node.js, Crawlingo exposes native PyO3 and N-API bindings over a single Rust core. Data teams get native Python ergonomics, while socket I/O and parsing execute with compiled C-level performance."*

---

## 8. Streaming Multi-Format Exports (JSONL / Parquet / CSV)

### ❌ The Traditional Flaw:
Most scrapers accumulate an entire dataset in memory as a Python list or dictionary, and then call `df.to_csv()` or `json.dump()` at the end. If the job runs for 12 hours and crashes at 99%, everything in memory is lost.

### ✅ How Crawlingo Solves It:
- Implements a **streaming sink**:
  - **JSONL**: Appends lines immediately to disk partitions (`part-00000000.jsonl`).
  - **Apache Parquet**: Flushes row groups using arrow-rs directly to columnar files for data warehousing (DuckDB, Snowflake).
  - **CSV**: Writes headers and escapes commas deterministically on the fly.
- If the machine is unplugged mid-crawl, every row written up to that split-second is safely committed to disk.

### 🎙️ 20-Second Pitch:
> *"Accumulating records in memory until job completion creates huge data loss risks. Crawlingo streams every valid row immediately into partitioned JSONL or Apache Parquet row groups, guaranteeing that whatever was scraped is already safely committed to disk."*

---

## 💡 Quick Interview Q&A Flashcards

| Question | Short Answer |
|---|---|
| **"Why Rust instead of Go or Python?"** | *"Zero-cost abstractions, zero garbage collection pauses, guaranteed thread safety at compile time, and seamless C-ABI bindings to Python and Node.js."* |
| **"How do you handle bot detection?"** | *"Crawlingo integrates `wreq`, supporting modern HTTP/2, realistic TLS/JA3 fingerprint emulation, cookie jar persistence, and proxy rotation."* |
| **"What is the difference between Crawl and Dataset?"** | *"`Crawl` discovers and traverses new links across pages. `Dataset` extracts structured, schema-validated records from targeted pages."* |
| **"Can it handle dynamic JavaScript?"** | *"Yes! Phase 3 includes a headless browser tier using Chrome DevTools Protocol (`chromiumoxide`) when JS rendering is required."* |
