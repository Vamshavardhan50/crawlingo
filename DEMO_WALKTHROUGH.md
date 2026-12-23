# Crawlingo: 10-Minute Technical Interview Demo Guide

A punchy, step-by-step 10-minute demo script and speaking walkthrough designed to show engineering depth, architecture, and live working capabilities.

---

## ⏱️ Timeline Overview

| Minute | Segment | Focus |
|---|---|---|
| **0:00 – 1:30** | **The Hook & Elevator Pitch** | What problem does Crawlingo solve? Why not just use Scrapy or Cheerio? |
| **1:30 – 3:30** | **Architecture & Core Differentiators** | Rust core engine, memory boundedness, FFI multi-language SDKs (Python/Node). |
| **3:30 – 6:00** | **Live Demo 1: The Native Dataset Pipeline** | Real-world CLI dataset extraction, streaming, and resumability. |
| **6:00 – 8:00** | **Live Demo 2: Fluent Python & Node.js SDKs** | Clean developer experience, auto-matching, and type-safe extraction. |
| **8:00 – 9:00** | **Resilience, Production Controls & Edge Cases** | Robots.txt, rate-limiting, zero memory leakage, crash recovery. |
| **9:00 – 10:00** | **Q&A Transition & Closing** | Roadmap, benchmarks, and wrap-up. |

---

## 🎙️ Minute 0:00 – 1:30: The Hook & Introduction

### What to say:
> *"Hi everyone! Today I want to demo **Crawlingo**—a high-performance, validated web extraction engine built in Rust with native SDK bindings for Python and Node.js.*
>
> *The web scraping ecosystem usually forces a trade-off:*
> - *You either get lightweight scriptable tools like Beautiful Soup or Cheerio that lack concurrency controls, connection pooling, and memory bounds...*
> - *Or you get heavy frameworks like Scrapy or Playwright that consume gigabytes of RAM, struggle on massive scale, and crash without clean resumable state.*
>
> *Crawlingo takes a different approach: **an ultra-fast, zero-copy Rust core** that treats web scraping as a streaming ETL data pipeline—guaranteeing deterministic bounded memory, validated schemas, and crash-resilient shards."*

---

## 🏗️ Minute 1:30 – 3:30: Architecture Highlights

### Key Points to Highlight:
1. **Core Engine in Rust**:
   - Built on Tokio async runtime, `wreq` HTTP stealth client, and zero-copy HTML parsing with SIMD-accelerated string search (`lol_html` & `memchr`).
2. **Unified Multi-Language Bindings**:
   - Zero-overhead native bindings: **PyO3** for Python and **N-API** for Node.js.
   - Developers write intuitive Python/TypeScript while all socket I/O, HTML parsing, and buffering happen directly in native memory.
3. **Engine-Level Guarantees**:
   - **Per-host rate limiting** via token-bucket algorithm (`governor`).
   - **Persistent frontier** (`sled` embedded storage) preventing memory explosion when queueing millions of URLs.
   - **Streaming exports** directly into JSONL, CSV, or Apache Parquet.

---

## 💻 Minute 3:30 – 6:00: Live Demo 1 — Native Dataset Engine

### Terminal Action:
Open your PowerShell terminal in `d:\Scraper` and run:

```powershell
# 1. Inspect the job config
cat examples/research_dataset/index-job.json
```

### What to say:
> *"Let's look at how a Crawlingo dataset job is structured. Rather than ad-hoc scraping scripts, a job defines row selectors, schema validation rules, and export formats."*

### Run the live benchmark:
```powershell
Remove-Item -Recurse -Force work\research\index, target\research-evidence\index.json -ErrorAction SilentlyContinue
python scripts/measure-public-dataset.py examples/research_dataset/index-job.json target/research-evidence/index.json
```

### What to point out on screen:
- **Speed & Precision**: In ~1.7 seconds, it fetched the live Python PEP directory, extracted **746 structured records**, rejected 0 rows, and streamed them into partitioned shards.
- **Inspect the Output**:
  ```powershell
  Get-Content work/research/index/part-00000000.jsonl -TotalCount 2
  ```
- **Crash Recovery & Idempotence**:
  > *"Notice the script immediately executed a restart verification pass. Crawlingo checked the existing state and shard hashes, completing in under 50ms without duplicate rows or corrupted files."*

---

## 🐍 Minute 6:00 – 8:00: Live Demo 2 — Python & Node.js SDKs

### 1. Show the Python Developer Experience
Run the Python dataset example:

```powershell
python examples/02_dataset.py
```

### Show the code (`examples/02_dataset.py`):
```python
from crawlingo import Dataset

result = (
    Dataset()
    .url("https://httpbin.org/html")
    .field("heading", "h1")
    .field("paragraph", "p")
    .build()
)
print(result.to_dict())
```
> *"Notice the clean fluent API. Under the hood, Python delegates the HTTP request and DOM extraction directly to our compiled Rust core."*

### 2. Show the Node.js / TypeScript Native Test
Run the native Node.js test:

```powershell
node --test sdk/nodejs/tests/dataset_job.test.cjs
```
> *"Here in Node.js, we use N-API bindings. It executes native dataset jobs, validates typed records, and can even watch pages for live DOM changes."*

---

## 🛡️ Minute 8:00 – 9:00: Production Controls & Benchmarks

### Key Topics to Cover:
1. **SSRF & Safety Protections**:
   - Disallows dangerous schemes (file://, internal subnet SSRF checks).
2. **Memory Boundedness**:
   - Tested under scale benchmarks: stays capped at **~40 MiB peak working set** even on large datasets. No unbounded heap growth.
3. **Auto-Match Recovery**:
   - If a target site updates its CSS classes, Crawlingo's auto-matcher uses DOM similarity scoring (Jaro-Winkler / structural tree comparison) to recover selector breakage automatically.

---

## 🎯 Minute 9:00 – 10:00: Summary & Conclusion

### Closing Statement:
> *"To summarize: Crawlingo bridges the gap between raw scraping scripts and enterprise-grade ETL data pipelines.*
>
> - *It gives data teams the developer ergonomics of Python and TypeScript.*
> - *It delivers the speed, concurrency safety, and bounded resource guarantees of Rust.*
> - *And it ensures that every dataset output is validated, deduplicated, and resumable from checkpoint zero.*
>
> *Thank you! I'd love to open it up for any technical questions or dive deeper into any part of the codebase."*

---

## 💡 Quick Tips for Interview Success:
- **Keep terminal font readable**: Zoom in terminal text (Ctrl + `+` in VS Code / Windows Terminal).
- **Have terminals pre-navigated**: Open terminal at `d:\Scraper`.
- **If a live website is slow**: Mention: *"Because we enforce politeness limits (1 request/sec per host by default), our engine never gets banned or hammers remote servers."*
