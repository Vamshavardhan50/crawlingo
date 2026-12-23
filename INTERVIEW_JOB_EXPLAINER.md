# Interviewer Walkthrough: Understanding `index-job.json`

This guide explains line-by-line what happens when you open and show [`examples/research_dataset/index-job.json`](examples/research_dataset/index-job.json) to an interviewer, **what they will think**, **what questions they will ask**, and **how to answer like a senior engineer**.

---

## 📄 The File (`index-job.json`) Line-by-Line Breakdown

```json
{
  "urls_file": "examples/research_dataset/index-urls.txt",
  "output_dir": "work/research/index",
  "row_selector": ".pep-zero-table tbody tr",
  "fields": [
    { "name": "pep_number", "selector": "td:nth-child(2)", "data_type": "integer", "required": true },
    { "name": "title", "selector": "td:nth-child(3)", "required": true },
    { "name": "relative_url", "selector": "td:nth-child(2) a.pep", "extract_type": "attr:href", "required": true },
    { "name": "classification", "selector": "td:nth-child(1) abbr", "extract_type": "attr:title", "required": true }
  ],
  "concurrency": 2,
  "checkpoint_pages": 4,
  "max_response_bytes": 2097152,
  "max_records_per_page": 2000,
  "dedup_fields": ["relative_url"],
  "respect_robots": true,
  "format": "jsonl"
}
```

---

## 🧠 What the Interviewer Thinks When Looking at Each Section

### 1. `row_selector`: `".pep-zero-table tbody tr"`
* **What the interviewer thinks**:
  > *"Okay, they're not just pulling whole-page unstructured text; they're iterating over DOM row boundaries like a true relational ETL pipeline."*
* **What you explain**:
  > *"Instead of writing imperative loops in Python, we declare a `row_selector`. The Rust engine parses the DOM stream in document order and scopes field selectors to each row entity."*

---

### 2. `fields`: Typed Schema & CSS Selectors
* **What the interviewer thinks**:
  > *"Why `td:nth-child(2)` and `td:nth-child(3)`? And does their engine actually validate `data_type: integer`?"*
* **What you explain**:
  > *"Notice `td:nth-child(3)` for `title`. During our initial exploratory tests, standard links in column 2 bled into the title. We built integer `:nth-child(N)` support directly into our Rust CSS selector engine to isolate the exact table cell cleanly.*
  >
  > *Notice `data_type: "integer"` and `"required": true`. If any row produces an empty title or a non-integer PEP number, the engine rejects that specific row into `part-00000000.errors.jsonl` rather than crashing the batch or polluting valid data."*

---

### 3. `concurrency: 2` & `respect_robots: true`
* **What the interviewer thinks**:
  > *"Does this tool hammer servers or follow web standards? How is concurrency managed?"*
* **What you explain**:
  > *"Crawlingo is polite by design. We respect `robots.txt` automatically during preflight, and throttle requests with token-bucket per-host rate limiting (`governor`). Concurrency controls the number of active Tokio worker tasks."*

---

### 4. `checkpoint_pages: 4` & `dedup_fields: ["relative_url"]`
* **What the interviewer thinks**:
  > *"What happens if the power dies after 1,000 pages? Does it re-scrape everything and produce duplicate rows?"*
* **What you explain**:
  > *"This is our crash-resilience guarantee. Every 4 pages, we flush atomic state checkpoints to disk. If the process is terminated and restarted, Crawlingo uses `dedup_fields` with hash-set lookups to resume without fetching already processed URLs or writing duplicate records."*

---

### 5. `max_response_bytes: 2097152` (2 MiB) & `max_records_per_page: 2000`
* **What the interviewer thinks**:
  > *"How do they protect the system against decompression bombs, infinite scraping traps, or OOM crashes?"*
* **What you explain**:
  > *"We enforce hard safety bounds at the network socket layer. If a rogue response exceeds 2 MiB, the fetch manager aborts reading before the heap balloons. This is why Crawlingo maintains a strictly bounded ~40 MiB peak memory working set on Windows."*

---

## 🎯 Likely Technical Questions Interviewers Will Ask & How to Answer

### Q1: *"How does the Rust engine communicate this JSON config with Python or Node.js?"*
> **Your Answer**:
> *"The job schema can either be passed as a JSON file to our native Rust CLI, or configured fluently via our Python and TypeScript SDKs. For Python, we use PyO3 extension classes, and for Node.js, we use N-API bindings. The high-level language simply configures the struct, and all Tokio network I/O and HTML parsing run natively inside compiled Rust."*

### Q2: *"Why JSONL format instead of regular JSON array or CSV?"*
> **Your Answer**:
> *"A monolithic JSON array `[...]` forces the entire file to be loaded in memory to parse or append. JSONL (Newline-Delimited JSON) allows zero-buffer streaming writes—each record is written to disk as soon as it's extracted. We also support Apache Parquet and CSV for direct integration into data lakes like DuckDB or Snowflake."*

### Q3: *"What happens if the website redesigns its HTML?"*
> **Your Answer**:
> *"In traditional scrapers, broken selectors fail silently or yield empty rows. In Crawlingo, schema validation immediately flags missing required fields. Furthermore, our engine includes an `AutoMatcher` module that compares DOM tree structural fingerprints using Jaro-Winkler similarity to heal broken selectors automatically."*

---

## 🎬 30-Second Stage Script when presenting this file:

> *"If you look at `index-job.json`, you can see Crawlingo's design philosophy:*
>
> *It's not just a script; it's a **declarative data contract**. We define row boundaries, strict typed fields with required constraints, bounded response limits to prevent OOMs, and checkpointing intervals for resumability.*
>
> *Now, let me run this exact job live against the Python PEP directory so you can see it in action..."*
