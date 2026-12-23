# Crawlingo: Master Feature Matrix, Low-Level Architecture & Competitive Breakdown

An all-in-one technical reference documenting every capability, the low-level systems architecture explaining **how each subsystem actually executes** under the hood, and a direct comparison of **what others do vs. what Crawlingo does**.

---

## 📑 Master Table of Contents

1. [Executive Architectural Philosophy](#1-executive-architectural-philosophy)
2. [What Others Do vs. What Crawlingo Does (Competitive Teardown)](#2-what-others-do-vs-what-crawlingo-does-competitive-teardown)
   - [2.1 Memory Model & Resource Boundedness](#21-memory-model--resource-boundedness)
   - [2.2 Data Extraction & Relational Entity Integrity](#22-data-extraction--relational-entity-integrity)
   - [2.3 Concurrency, Threading & Rate Limiting](#23-concurrency-threading--rate-limiting)
   - [2.4 Fault Tolerance, Checkpointing & Resumption](#24-fault-tolerance-checkpointing--resumption)
   - [2.5 Bot Detection, TLS Handshakes & Network Stealth](#25-bot-detection-tls-handshakes--network-stealth)
   - [2.6 Multi-Language Developer Ergonomics](#26-multi-language-developer-ergonomics)
3. [Master Feature Matrix](#3-master-feature-matrix)
4. [Master Competitive Comparison Table](#4-master-competitive-comparison-table)
5. [The Complete Technology Stack Under the Hood](#5-the-complete-technology-stack-under-the-hood)
   - [The Engine Core (Rust)](#the-engine-core-rust)
   - [Networking & Async I/O Frameworks](#networking--async-io-frameworks)
   - [HTML Parsing & SIMD Acceleration](#html-parsing--simd-acceleration)
   - [Storage, Checkpoints & Embedded Database](#storage-checkpoints--embedded-database)
   - [Data Pipeline & Columnar Storage](#data-pipeline--columnar-storage)
   - [The Cross-Language FFI Bridges (Python & Node.js)](#the-cross-language-ffi-bridges-python--nodejs)
6. [Deep Subsystem Architecture (Internal Implementation)](#6-deep-subsystem-architecture-internal-implementation)
   - [Subsystem A: Network Transport, TLS Emulation & Connection Pooling](#subsystem-a-network-transport-tls-emulation--connection-pooling)
   - [Subsystem B: Per-Host Token-Bucket Rate Limiter](#subsystem-b-per-host-token-bucket-rate-limiter)
   - [Subsystem C: Zero-Copy SIMD HTML Parsing & Centralized Selector Dispatch](#subsystem-c-zero-copy-simd-html-parsing--centralized-selector-dispatch)
   - [Subsystem D: Scoped Entity Extraction (`row_selector`) & Schema Validation](#subsystem-d-scoped-entity-extraction-row_selector--schema-validation)
   - [Subsystem E: Persistent Frontier, Deduplication & Atomic Checkpoint Engine](#subsystem-e-persistent-frontier-deduplication--atomic-checkpoint-engine)
   - [Subsystem F: Self-Healing AutoMatcher via Structural DOM Fingerprints](#subsystem-f-self-healing-automatcher-via-structural-dom-fingerprints)
   - [Subsystem G: Streamed Disk Sinks & Multi-Format Exports](#subsystem-g-streamed-disk-sinks--multi-format-exports)
   - [Subsystem H: Native FFI Multi-Language Bindings (PyO3 & N-API)](#subsystem-h-native-ffi-multi-language-bindings-pyo3--n-api)
   - [Subsystem I: Headless Browser Tier (Chrome DevTools Protocol)](#subsystem-i-headless-browser-tier-chrome-devtools-protocol)
   - [Subsystem J: Real-Time DOM Change Detection & Watch Monitor](#subsystem-j-real-time-dom-change-detection--watch-monitor)
7. [End-to-End Execution Data Flow Diagram](#7-end-to-end-execution-data-flow-diagram)
8. [Production Hardening & Failure Recovery Model](#8-production-hardening--failure-recovery-model)
9. [The 3-Part Interview Pitch](#9-the-3-part-interview-pitch)

---

## 1. Executive Architectural Philosophy

Traditional scraping libraries treat web scraping as an **imperative scripting task** (download a string, parse a soup object, loop through arrays, append to a list, save to CSV). At scale, this causes:
1. **Unbounded heap allocations** leading to OOM kills.
2. **Parallel array indexing drift** corrupting relational fields.
3. **Catastrophic crash loss** requiring full re-crawls.
4. **Thread starvation** from naive sleep loops across multiple domains.

**Crawlingo re-architects web scraping as a streaming, bounded, type-safe ETL pipeline:**
```text
[URL Input Source]
       │
       ▼ (Bounded Batches)
[Token-Bucket Rate Limiter & HTTP/2 Pool]
       │
       ▼ (Zero-Copy SIMD Stream)
[Scoped Entity Extractor (`row_selector`)]
       │
       ▼ (Type Coercion & Schema Validation)
[Disk-Backed Sled Deduplication Engine]
       │
       ▼ (Atomic Checkpoint Flush)
[Partitioned JSONL / Parquet / CSV Shards]
```

---

## 2. What Others Do vs. What Crawlingo Does (Competitive Teardown)

### 2.1 Memory Model & Resource Boundedness

* **What Others Do**:
  - **Scrapy / Requests**: Loads entire HTTP response bodies into the Python heap as strings or byte arrays. If an attacker or misconfigured server serves a 500 MB file or an infinite gzip stream (decompression bomb), the Python process balloons uncontrollably until the OS kills it (`OOMKilled`).
  - **Playwright / Puppeteer**: Spawns full Chrome processes (`Chromium`). Each browser instance requires **500 MB to 1.5 GB of RAM**. Running 10 concurrent scrapers easily requires 16+ GB of RAM, causing severe container thrashing.
  - **Beautiful Soup**: Builds a massive recursive tree of Python objects. A 10 MB HTML file creates hundreds of thousands of heap objects, triggering aggressive Python Garbage Collection (GC) pauses.
* **What Crawlingo Does**:
  - **Hardware-Level SIMD Byte Slicing**: Uses Cloudflare’s `lol_html` and `memchr`. Instead of building heap objects for tags, it scans raw byte slices (`&[u8]`) using CPU vector instructions (AVX2/SSE4).
  - **Strict Socket Budgets**: Enforces `max_response_bytes` directly on the incoming TCP socket stream. If a response exceeds 2 MiB, the socket aborts immediately before memory is allocated.
  - **Peak Memory Guarantee**: In live production benchmarks on Windows, Crawlingo stays pinned at **~40 MiB peak working set** whether processing 10 pages or 100,000 pages.

---

### 2.2 Data Extraction & Relational Entity Integrity

* **What Others Do**:
  - Developers query the entire document:
    ```python
    titles = soup.select(".product-title")   # returns 20 items
    prices = soup.select(".product-price")   # returns 19 items (item #7 had no price!)
    for title, price in zip(titles, prices):
        db.insert(title, price)
    ```
  - **Silent Index Corruption**: Because item #7 had no price, price #8 is attached to title #7. Every record from item #7 onward is completely wrong. No exception is thrown, corrupting production databases silently.
* **What Crawlingo Does**:
  - **Scoped Entity Boundaries (`row_selector`)**:
    ```json
    {
      "row_selector": ".product-card",
      "fields": [
        { "name": "title", "selector": ".product-title", "required": true },
        { "name": "price", "selector": ".product-price", "data_type": "float" }
      ]
    }
    ```
  - The engine first locates `.product-card`. Field selectors are executed **strictly inside that sub-tree**.
  - If item #7 has no price, its `price` is set to `null` or falls back to its configured default. Item #8’s price **never slides** into item #7.
  - **Isolated Error Sharding**: If a row violates `"required": true` or `data_type: "float"`, only that single row is shunted into `part-XXXX.errors.jsonl`. The remaining clean records export uninterrupted.

---

### 2.3 Concurrency, Threading & Rate Limiting

* **What Others Do**:
  - **Naive Sleep Loops**: Developers write `time.sleep(random.uniform(1, 3))` in Python. This blocks worker threads completely.
  - **Global Bottlenecks**: If you scrape 10 different domains concurrently, a sleep pause for a slow domain unnecessarily halts worker threads that could be fetching other faster domains.
  - **Scrapy AutoThrottle**: Calculates latency-based delays but runs on Python’s single-threaded Twisted event loop, meaning CPU-heavy HTML parsing blocks concurrent network I/O.
* **What Crawlingo Does**:
  - **Lock-Free Per-Host Token Buckets**: Implemented in Rust using the `governor` crate.
  - Every domain authority (`https://domain-a.com`, `https://domain-b.com`) gets its own isolated atomic token bucket inside a lock-free `DashMap`.
  - Pacing Domain A at 1 req/sec **never blocks or delays** requests going to Domain B.
  - Concurrency is managed by Tokio’s work-stealing thread pool across all CPU cores, decoupled from Python’s Global Interpreter Lock (GIL).

---

### 2.4 Fault Tolerance, Checkpointing & Resumption

* **What Others Do**:
  - **In-Memory Accumulation**: Scrapers accumulate results in a Python list `data = []` and call `df.to_csv()` at the very end. If a 12-hour job crashes at hour 11, **100% of data is lost**.
  - **Scrapy JobDir**: Supports pausing via disk queues, but writes state serially and can corrupt queue files if abruptly killed. Re-verifying a finished job requires re-reading every cached file.
* **What Crawlingo Does**:
  - **Streaming NVMe Sinks**: Records are streamed into partitioned disk shards (`part-00000000.jsonl` or Apache Parquet row groups) through bounded MPSC channels as soon as they are extracted.
  - **Embedded KV Checkpoints (`sled`)**: Every $N$ pages (e.g. `checkpoint_pages: 256`), confirmed page progress and xxHash64 deduplication filters are atomically flushed to disk.
  - **Sub-50ms Idempotent Resume**: If killed and restarted, Crawlingo checks existing state and shard hashes, terminating in **40 ms to 51 ms** without re-fetching remote pages or emitting duplicate records.

---

### 2.5 Bot Detection, TLS Handshakes & Network Stealth

* **What Others Do**:
  - **Python `requests` / `urllib`**: Uses default OpenSSL configurations that broadcast dead giveaways: fixed cipher suite orders, missing ALPN extensions, and non-standard HTTP/2 pseudo-header arrangements. Modern Cloudflare/Akamai firewalls block them on the TLS handshake before HTTP headers are even read.
  - **Puppeteer-Extra-Stealth**: Patches `navigator.webdriver` in JavaScript, but Cloudflare's Turnstile / Datadome still detects the CDP WebSocket connection and runtime prototype modifications.
* **What Crawlingo Does**:
  - **Engineered Stealth via `wreq`**:
    - Compiled against BoringSSL / Rustls with realistic **JA3 / JA4 and TLS fingerprints**.
    - Emulates authentic browser TLS handshakes (supported elliptic curves, cipher ordering, signature algorithms, ALPN negotiation).
    - Preserves realistic HTTP/2 pseudo-header ordering (`:method`, `:authority`, `:scheme`, `:path`).
    - Built-in connection pool caching (`moka`) reusing pre-warmed keep-alive TCP connections to avoid repeated handshake inspection.

---

### 2.6 Multi-Language Developer Ergonomics

* **What Others Do**:
  - Tools are locked into a single language ecosystem:
    - Want Scrapy? You must write Python.
    - Want Cheerio? You must write JavaScript.
    - Teams end up re-writing scraping logic in multiple languages, creating duplicate bugs and inconsistent datasets.
* **What Crawlingo Does**:
  - **Single High-Performance Engine, Multiple Native SDKs**:
    - The entire engine is compiled into high-performance native machine code.
    - **Python developers** install via `pip install crawlingo` and use Pythonic builders (`Dataset`, `DatasetJob`, `Crawl`).
    - **Node.js / TypeScript developers** install via `npm install crawlingo` and get full TypeScript declarations.
    - Both languages talk to the **same underlying Rust core** over zero-overhead binary FFI.

---

## 3. Master Feature Matrix

| Category | Feature | Implementation Details | Availability |
|---|---|---|---|
| **Core Ingestion** | **DatasetJob Engine** | Bounded batch URL processing with atomic state checkpoints | Rust CLI, Python (`DatasetJob`), Node.js (`DatasetJob`) |
| | **Interactive Builder** | In-memory fluent extraction for rapid prototyping | Python (`Dataset`), Node.js, Rust |
| | **Crawler Discovery** | Bounded depth/limit graph link traversal & URL canonicalization | Rust (`Crawler`), Python (`Crawl`), Node.js |
| | **Sitemap Ingestion** | Automatic XML sitemap & sitemap-index parsing (including `.gz`) | Rust, Python (`Sitemap`), Node.js |
| **Extraction & Quality** | **Scoped Entity Boundaries** | `row_selector` isolates individual records preventing array drift | All interfaces |
| | **Typed Schema Validation** | Coerces & validates `string`, `integer`, `float`, `boolean` | All interfaces |
| | **Strict Error Sharding** | Malformed rows route to `.errors.jsonl`; clean rows continue | DatasetJob |
| | **Rich Selector Dispatch** | CSS (`:nth-child(N)`), XPath, Regex, Text Anchors | Core Engine |
| | **Self-Healing AutoMatch** | Recovers drifted selectors via DOM tree similarity scoring | Core Engine |
| **Transport & Politeness** | **Stealth HTTP Client** | HTTP/2, realistic TLS/JA3 fingerprints, Brotli/Gzip via `wreq` | Core Engine |
| | **Token-Bucket Rate Limiter** | True async per-host request pacing using `governor` | Core Engine |
| | **Robots.txt Parser** | Preflight robots checking honoring crawl-delay & user-agents | Core Engine |
| | **Bounded Buffering** | `max_response_bytes` socket abort preventing decompression bombs | Core Engine |
| | **Connection Pool Cache** | LRU-bounded client caching with proxy credentials injection | Core Engine |
| **Storage & Scale** | **Exact Deduplication** | Disk-backed cryptographic fingerprinting & key-value lookups | `sled` Engine |
| | **Crash Resumption** | Atomic state checkpoints; re-runs complete in < 50ms | DatasetJob |
| | **Streaming File Sinks** | Direct partition writing to JSONL, Apache Parquet, and CSV | Core Engine |
| **Automation & Mon.** | **Dynamic Browser Tier** | Headless Chromium automation via Chrome DevTools Protocol | Rust (`browser` feature) |
| | **DOM Change Monitor** | Polls targets and emits structural/content diff events | Core Engine, Python, Node.js |
| **Language Bindings** | **Python SDK** | Zero-copy C-extension bindings powered by PyO3 | `pip install crawlingo` |
| | **Node.js SDK** | High-performance binary addon powered by N-API | `npm install crawlingo` |

---

## 4. Master Competitive Comparison Table

| Feature | Crawlingo | Scrapy | Beautiful Soup + Requests | Playwright / Puppeteer |
|---|---|---|---|---|
| **Primary Language** | **Rust Core** (Python & Node SDKs) | Python | Python | Node.js / Python |
| **Peak Memory Usage** | **~40 MiB (Strictly Bounded)** | 250 MB – 1.5 GB | 150 MB – 800 MB | 1 GB – 4 GB+ per worker |
| **Parsing Engine** | **SIMD Byte-Stream (`lol_html`)** | lxml (libxml2 C-wrapper) | Python Heap Tree | Full Browser WebKit/Blink |
| **Entity Scoping** | **Native `row_selector`** | Manual loop in Spider | Parallel arrays (drift risk) | Manual `$$eval` loops |
| **Crash Recovery** | **< 50ms Atomic Checkpoint** | Manual / partial jobdir | None (Start over) | None (Start over) |
| **Rate Limiter** | **Lock-free Token Bucket per Host** | Latency AutoThrottle | `time.sleep()` (Blocking) | Manual delays |
| **Output Formats** | **JSONL, Parquet, CSV (Streamed)** | JSON, CSV, XML | Manual pandas/json dump | Manual file writes |
| **Schema Validation** | **Built-in Typed Coercion + Error Shards** | ItemAdapters (Manual) | None | None |
| **Selector Healing** | **AutoMatcher (DOM Fingerprinting)** | None | None | None |
| **Native Multi-SDK** | **Yes (Python + Node.js from 1 Core)** | No (Python only) | No | No (Rewritten per language) |

---

## 5. The Complete Technology Stack Under the Hood

```
┌────────────────────────────────────────────────────────────────────────┐
│                        DEVELOPER APIS & SDKS                           │
├───────────────────────────────────┬────────────────────────────────────┤
│            Python SDK             │             Node.js SDK            │
│       (PyO3 C-Extension)          │        (N-API / napi-rs)           │
├───────────────────────────────────┴────────────────────────────────────┤
│                         CRAWLINGO RUST CORE                            │
├───────────────────────────────────┬────────────────────────────────────┤
│         ASYNCHRONOUS ENGINE       │         DATA EXTRACTION & ETL      │
│  - Tokio (Work-stealing Runtime)  │  - lol_html (Cloudflare SIMD)      │
│  - Tokio-Util (Async Channels)    │  - memchr (SIMD Byte Slices)       │
│  - Futures-rs                     │  - Regex (DFA Engine)              │
│  - DashMap (Lock-free Concurrency)│  - strsim (Jaro-Winkler Similarity)│
├───────────────────────────────────┼────────────────────────────────────┤
│         NETWORKING & STEALTH      │         STORAGE & DATA SINKS       │
│  - wreq & wreq-util (BoringSSL)   │  - sled (Lock-free Embedded KV)    │
│  - governor (Token-Bucket Limiter)│  - arrow & parquet (Data Lake)     │
│  - moka (LRU Client Pool Cache)   │  - xxhash-rust (xxHash64 Speed)    │
│  - chromiumoxide (CDP Headless)   │  - csv & serde_json                │
└───────────────────────────────────┴────────────────────────────────────┘
```

### The Engine Core (Rust)
- **Rust (2021 Edition)**: Memory safety without GC, zero-cost abstractions, fearless concurrency, and native machine code compilation.
- **`thiserror`**: Type-safe hierarchical error definitions mapping all engine failure variants into clean, catchable errors.
- **`tracing` & `tracing-subscriber`**: Low-overhead structured asynchronous diagnostics and logging.

### Networking & Async I/O Frameworks
- **`tokio` (`features = ["full"]`)**: Multi-threaded async runtime using epoll/kqueue/IOCP work-stealing thread pools.
- **`wreq` (v6.0.0-rc.29)** & **`wreq-util`**: Stealth TLS fingerprinting (JA3/JA4), HTTP/2 pseudo-header permutation, SOCKS5 proxy support, and cookie jar handling.
- **`governor` (v0.6)**: Implements GCRA (Generic Cell Rate Algorithm) / Token-Bucket rate limiting with microsecond precision.
- **`moka` (v0.12, `features = ["future"]`)**: High-performance concurrent cache used to pool active HTTP client instances and avoid duplicate handshake overhead.
- **`chromiumoxide` (v0.9, optional feature)**: Rust interface to Chrome DevTools Protocol (CDP) for full headless Chromium orchestration.

### HTML Parsing & SIMD Acceleration
- **`lol_html` (v2.0)**: Cloudflare's streaming HTML parser in Rust. Parses HTML streams as chunks arrive without building a heavy DOM tree.
- **`memchr` (v2.7)**: Highly optimized SIMD algorithms (AVX2, SSE4.2, NEON) for ultra-fast byte search.
- **`strsim` (v0.11)**: Jaro, Jaro-Winkler, Levenshtein, and Damerau-Levenshtein metrics used by Crawlingo's self-healing **AutoMatcher**.

### Storage, Checkpoints & Embedded Database
- **`sled` (v0.34)**: Embedded lock-free transactional key-value database. Used for the persistent crawl frontier, URL deduplication state, and atomic checkpoint logging.
- **`xxhash-rust` (`features = ["xxh64"]`)**: Fast, non-cryptographic hash algorithm used to hash URL strings and record keys in CPU cache lines.
- **`bincode` (v1.3)**: Ultra-compact binary serialization for internal sled keys and state structs.

### Data Pipeline & Columnar Storage
- **`arrow` (v51)**: Apache Arrow columnar in-memory format.
- **`parquet` (v51, `features = ["arrow"]`)**: Direct streaming writer for Apache Parquet files, enabling instant querying via DuckDB, ClickHouse, Apache Spark, or Snowflake.
- **`serde` & `serde_json`**: Zero-allocation deserialization and serialization of job configurations and JSONL shards.
- **`csv` (v1.3)**: High-speed RFC 4180 compliant CSV stream writer.

### The Cross-Language FFI Bridges (Python & Node.js)
- **PyO3 (v0.25)**: Compiles Rust into a native CPython extension module (`crawlingo.pyd` / `crawlingo.so`). Maps Rust structs directly into Python classes (`Dataset`, `DatasetJob`, `Session`, `Crawl`) while releasing the Python GIL during heavy I/O and parsing.
- **N-API via `@napi-rs/cli`**: Node.js native addon interface. Compiles Rust into native `.node` binaries that integrate directly into the Node.js libuv event loop without node-gyp build dependencies.

---

## 6. Deep Subsystem Architecture (Internal Implementation)

### Subsystem A: Network Transport, TLS Emulation & Connection Pooling
* **Source Location**: `src/engine/fetcher.rs`, `src/engine/session.rs`, `src/engine/pool.rs`
* **How it actually works**:
  1. The engine avoids standard `reqwest` or `curl` wrappers in favor of **`wreq`** (a stealth HTTP client built atop BoringSSL / Rustls).
  2. **Client Pool Cache**: A `moka::future::Cache` maintains pooled HTTP clients indexed by connection parameters (proxy, timeout, custom headers). Consecutive requests to the same origin reuse pre-warmed keep-alive TCP connections and TLS sessions without re-negotiating handshakes.
  3. **Stealth Emulation**: Pre-configures HTTP/2 pseudo-header ordering (`:method`, `:authority`, `:scheme`, `:path`), TLS extension permutations, supported elliptic curves, and cipher suites matching real browser fingerprints (Chrome/Safari).
  4. **SSRF Guard**: Before executing DNS lookups, URLs pass through `util::url::validate_url`, explicitly blocking non-routable private subnets (`127.0.0.1`, `10.0.0.0/8`, `169.254.169.254`, `file://` schemes) to prevent Server-Side Request Forgery.

### Subsystem B: Per-Host Token-Bucket Rate Limiter
* **Source Location**: `src/engine/rate_limiter.rs`
* **How it actually works**:
  1. Traditional scrapers block threads using `time.sleep()`. Crawlingo uses lock-free **token buckets** via the `governor` crate.
  2. Each unique host origin (`https://example.com`) is mapped to an independent rate-limiter bucket inside a `DashMap<String, Arc<RateLimiter>>`.
  3. When worker Task #1 requests `host_A`, it awaits permission from `host_A`'s bucket without locking worker Task #2 requesting `host_B`.
  4. If a server returns an HTTP 429 or 503 with a `Retry-After: <seconds>` header, the engine temporarily adjusts that host bucket's replenishment rate and executes exponential backoff with jitter.

### Subsystem C: Zero-Copy SIMD HTML Parsing & Centralized Selector Dispatch
* **Source Location**: `src/parser/streaming.rs`, `src/parser/document.rs`, `src/selector/mod.rs`
* **How it actually works**:
  1. Built on Cloudflare’s **`lol_html`** streaming lexer and Rust's **`memchr`** SIMD crate.
  2. Instead of constructing giant recursive object trees in the heap, Crawlingo slices borrowed byte strings (`&[u8]`). It matches tag names, attributes, and text nodes using AVX2/SSE hardware instructions.
  3. **Centralized Selector Dispatch**:
     - `css.rs`: Parses CSS selectors and supports positive-integer table indexing (`:nth-child(N)`).
     - `xpath.rs`: Evaluates DOM hierarchy paths.
     - `regex_selector.rs`: Extracts patterns via compiled DFA regex engine (`regex` crate).
     - `text_anchor.rs`: Finds nodes relative to visible text landmarks (e.g., *“Price:”* $\to$ extract next sibling).
  4. **Document Order Text Ordering**: Extracted text fragments maintain strict DOM document order, preserving whitespace and inline punctuation.

### Subsystem D: Scoped Entity Extraction (`row_selector`) & Schema Validation
* **Source Location**: `src/dataset/job.rs`, `src/dataset/schema.rs`
* **How it actually works**:
  1. When a job defines `"row_selector": "article.product"`, the parser queries for matching container nodes.
  2. Each container forms an isolated **entity context**. Field selectors (`h2`, `.price`, `a.attr`) are resolved **only inside that container subtree**.
  3. **Typed Coercion Engine**:
     - `data_type: "integer"`: Strips currency/formatting commas, validates integer digits, and standardizes value.
     - `data_type: "float"`: Parses floating points with decimal normalization.
     - `data_type: "boolean"`: Matches truthy/falsy strings (`true`, `false`, `in stock`, `yes`, `1`).
  4. **Strict Isolation**: If a required field is missing or unparseable, only that individual row is routed into `part-XXXX.errors.jsonl`. The valid rows stream straight to the target dataset shard.

### Subsystem E: Persistent Frontier, Deduplication & Atomic Checkpoint Engine
* **Source Location**: `src/crawl/frontier.rs`, `src/crawl/persistent_frontier.rs`, `src/dataset/job.rs`
* **How it actually works**:
  1. Crawlingo utilizes **`sled`** (a lightweight embedded lock-free key-value database written in pure Rust) backed by local NVMe/SSD storage.
  2. **URL Frontier**: New URLs discovered during crawls are inserted into `sled` trees keyed by depth and canonical URL hash. This prevents memory bloat when crawling millions of links.
  3. **Exact Deduplication**: Fields specified in `dedup_fields` (e.g., `["relative_url"]` or `["sku"]`) are hashed using 64-bit xxHash (`xxhash-rust`). Sled maintains an indexed set of committed hashes.
  4. **Atomic Checkpointing**: Every $N$ pages (e.g., `checkpoint_pages: 256`), the coordinator flushes active file buffers and commits the state transaction. On unexpected process termination, restarting reads the sled checkpoint in under 50 ms and resumes without duplicate fetches.

### Subsystem F: Self-Healing AutoMatcher via Structural DOM Fingerprints
* **Source Location**: `src/fingerprint/dom.rs`, `src/matcher/auto_matcher.rs`, `src/matcher/scorer.rs`
* **How it actually works**:
  1. When a scraper first extracts a field successfully, Crawlingo computes a **structural DOM fingerprint**:
     - Hierarchy path depth, tag name sequence, sibling index, parent tag, and surrounding text context.
  2. If a site updates its template (e.g. changing CSS classes from `.product-price` to `.p-new`), the standard CSS selector returns empty.
  3. The `AutoMatcher` module intercepts the failure:
     - It captures candidate nodes from the new DOM.
     - It computes a multi-factor confidence score using **Jaro-Winkler** string similarity, Levenshtein edit distance, and tree structural alignment.
     - If confidence exceeds the threshold (> 0.85), it extracts the value from the healed node and logs a drift telemetry event.

### Subsystem G: Streamed Disk Sinks & Multi-Format Exports
* **Source Location**: `src/dataset/stream.rs`, `src/dataset/export.rs`
* **How it actually works**:
  1. **Zero Heap Buffering**: Records are pushed into bounded Tokio MPSC channels with backpressure.
  2. **JSONL Sink**: Writes newline-delimited JSON rows directly to partitioned disk files (`part-00000000.jsonl`).
  3. **Apache Parquet Sink**: Utilizes `arrow` and `parquet` crates. Accumulates columnar record batches and writes compressed row groups directly to disk.
  4. **CSV Sink**: Enforces declared header ordering deterministically, escaping commas and quotes on the fly.

### Subsystem H: Native FFI Multi-Language Bindings (PyO3 & N-API)
* **Source Location**: `sdk/python/crawlingo/`, `sdk/nodejs/native/src/lib.rs`
* **How it actually works**:
  1. **Python via PyO3**: Compiles into a native CPython extension module (`.pyd` on Windows, `.so` on Linux). Python passes JSON configs or builder options; PyO3 unpacks them into Rust structs without serialization overhead.
  2. **Node.js via N-API / napi-rs**: Compiles into a native binary addon (`.node`). Functions run on libuv worker threads, returning JavaScript Promises.
  3. Long-running dataset jobs release the Python GIL (Global Interpreter Lock) and Node.js event loop, running asynchronously in Rust's multi-threaded Tokio runtime.

### Subsystem I: Headless Browser Tier (Chrome DevTools Protocol)
* **Source Location**: `src/engine/browser.rs`
* **How it actually works**:
  1. Controlled via the optional Cargo feature `--features browser`.
  2. Connects to a local Chromium/Chrome instance over WebSocket via Chrome DevTools Protocol (CDP) using `chromiumoxide`.
  3. Used for single-page applications (SPAs) requiring dynamic client-side JavaScript execution, wait-for-selector events, and DOM hydration.

### Subsystem J: Real-Time DOM Change Detection & Watch Monitor
* **Source Location**: `src/watch/monitor.rs`, `src/change/detector.rs`
* **How it actually works**:
  1. Implements a polling monitor that fetches targeted URLs at scheduled intervals.
  2. Computes rolling DOM hashes and compares extracted field values between intervals.
  3. Categorizes changes into semantic types (`PriceChange`, `ContentUpdate`, `StructureDrift`) and triggers registered event callbacks.

---

## 7. End-to-End Execution Data Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer (CLI / Python / Node)
    participant Coord as JobCoordinator (Rust)
    participant Rate as TokenBucket (governor)
    participant Pool as ClientPool (wreq/BoringSSL)
    participant Parser as SIMDParser (lol_html)
    participant Schema as SchemaValidator
    participant Dedup as SledDedup (Embedded KV)
    participant Disk as Disk Shard Sinks (JSONL/Parquet)

    Dev->>Coord: Submit JobConfig (urls_file, row_selector, fields)
    Coord->>Coord: Read Bounded URL Batch (checkpoint_pages)
    loop For Each URL in Batch
        Coord->>Rate: Acquire Token for Origin Host
        Rate-->>Coord: Permitted (Throttled)
        Coord->>Pool: Fetch Page (max_response_bytes capped)
        Pool-->>Coord: HTTP Response Body Stream
        Coord->>Parser: Stream Parse HTML (SIMD byte slices)
        Parser->>Parser: Isolate row_selector Containers
        loop For Each Entity Container
            Parser->>Schema: Extract Scoped Fields & Apply Data Types
            alt Validation Succeeded
                Schema->>Dedup: Check dedup_fields hash in Sled
                alt Unique Record
                    Dedup-->>Disk: Append to part-XXXX.jsonl / Parquet
                else Duplicate
                    Dedup-->>Coord: Increment duplicate_records counter
                end
            else Validation Failed (Missing required / type mismatch)
                Schema-->>Disk: Append to part-XXXX.errors.jsonl
            end
        end
    end
    Coord->>Dedup: Commit Atomic State Checkpoint
    Coord-->>Dev: Return JobReport (written, rejected, elapsed_ms)
```

---

## 8. Production Hardening & Failure Recovery Model

1. **Deterministic Bounded Memory**:
   - Monitored live working set: **~40 MiB peak memory** during 1,000+ page crawls.
   - Socket buffer limits prevent compression bomb attacks (`max_response_bytes`).
2. **Crash & Kill Recovery**:
   - Sled atomic write-ahead logs ensure that in-flight batches can be replayed safely without skipping URLs or duplicating output rows.
   - Re-running a completed job verifies all shard hashes and terminates in **< 50 milliseconds**.
3. **Data Quality Guarantee**:
   - Zero index drift: missing columns never cause horizontal array sliding.
   - Clean partition separation: valid records in `.jsonl`, rejected records in `.errors.jsonl`.

---

## 9. The 3-Part Interview Pitch

When an interviewer asks: **"Why did you build Crawlingo instead of using Scrapy or Puppeteer?"**

### Use this 3-Part Answer:

> **1. The Flaw in Existing Tools**:
> *"Existing tools were built for two different eras. Puppeteer and Playwright were built for UI end-to-end testing, so running them at scale consumes gigabytes of RAM per worker. On the other hand, Scrapy and Beautiful Soup are Python-bound, meaning they accumulate loose object trees on the heap, suffer from GC pauses, and risk parallel array indexing drift when fields are missing."*
>
> **2. The Crawlingo Solution**:
> *"Crawlingo re-architects web scraping as a streaming, bounded ETL pipeline. We built a core engine in Rust on top of Tokio async I/O, SIMD byte parsing via Cloudflare's `lol_html`, and an embedded NVMe database (`sled`) for atomic checkpoints. We bounded memory to ~40 MiB and introduced `row_selector` to guarantee relational integrity per record."*
>
> **3. The Multi-Language Advantage**:
> *"Instead of forcing teams to pick a single language, we exposed zero-overhead native PyO3 and N-API bindings over that same Rust core. Data scientists get clean Python ergonomics, backend teams get TypeScript, and the entire system runs on compiled, rock-solid native infrastructure."*
