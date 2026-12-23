# Crawlingo developer pack

Compare two editions of a shop, then adapt the same job to your own site.
The sample runs on your machine. The first SDK install needs internet access.

This starter pins published alpha.3 SDKs. The repository's newer
[engine fixes and dependency updates](https://github.com/Vamshavardhan50/crawlingo/blob/main/CHANGELOG.md)
need rebuilt binaries. With alpha.3, mark every identity field required and
use dot-decimal prices like the sample. For decimal-comma sources extract
the original text and normalize it separately to avoid incorrect amounts.

## Run the sample

Open a terminal in this folder. Pick **one** route.

| Route | Commands |
| --- | --- |
| Python with [uv](https://docs.astral.sh/uv/) | `uv run demo.py` |
| Python 3.9–3.13 in a virtual environment | `python -m pip install crawlingo==1.0.0a3` then `python demo.py` |
| Node.js 22+ with Python 3.9+ on PATH as `python` | `npm ci --ignore-scripts` then `npm run demo` |

The Node route uses the Node SDK for both crawls. Python's standard library
serves the local pages and compares the exports. For a Node-only job, use
`node run.cjs` with your URLs as described below. Native packages are platform
specific. See the [Python](https://github.com/Vamshavardhan50/crawlingo/tree/main/sdk/python)
and [Node.js](https://github.com/Vamshavardhan50/crawlingo/tree/main/sdk/nodejs) build guides.

Open the printed file link. Search for **mug**, expand the row and check the price
change from 12.5 to 9. The notebook moves to the top of the page and still counts
as unchanged. Each page repeats a product. The engine exports each SKU once.
The final resume check should make zero HTTP requests.

| Output under `work/catalog-*/` | What to inspect |
| --- | --- |
| `before/` and `after/` | DatasetJob output directories, including checkpoints and reports |
| `changes/index.html` | Offline report. Search, filter, expand and download visible changes |
| `changes/changes.jsonl` | All additions, removals and edits in key order |
| `changes/summary.json` | Totals, including the unchanged count |

Try changing the mug price in [after.html](site/after.html) and run again.
The demo checks the original record counts and creates a fresh directory each time.
For experiments that change the counts or schema, use the runners below.

## Build your first job

Open this folder directly in VS Code for field suggestions in `job.json` and
`*.job.json`. Other editors can associate [job.schema.json](job.schema.json)
with job files. The engine also checks constraints such as unique field names.
Keep the schema reference in editor settings because the engine rejects unknown keys.

1. Put one authorized HTTP(S) URL per line in [urls.txt](urls.txt). To keep the sample
   URL, run `python -m http.server 8765 --bind 127.0.0.1 --directory site` in a
   second terminal. The automatic demo uses its own temporary port.
2. Edit [job.json](job.json). Set `row_selector` to the CSS container for each item,
   or remove it for one record per page. Adjust the field selectors inside that
   container. Mark essential fields required so broken selectors are visible.
3. Set `dedup_fields` to an identity that stays stable across runs. For docs, try
   a canonical URL. For job listings, try the posting ID. A repeated key keeps
   only the first accepted record in that job. Leave it empty to deduplicate by
   every field. Choose `jsonl` or `csv` and use a fresh `output_dir`.
4. Run one command from this directory. Paths are relative to the working directory.

| Runtime | Command |
| --- | --- |
| Python | `uv run run.py job.json` or `python run.py job.json` with the SDK installed |
| Node.js | `node run.cjs job.json` after `npm ci --ignore-scripts` |
| Rust CLI built with the cli feature | `crawlingo --rate-limit-rps 1 dataset job.json` |

The Python and Node runners set a one-request-per-second rate limit and a 30-second
timeout. Respect site rules and keep the URL list under your control.
Check `work/snapshot-01/report.json` and the `*.errors.jsonl` files.
Runner exit code 2 means a partial or cancelled job. Code 1 means the job failed.
An unchanged job resumes its checkpoint. To collect new observations, change
`output_dir` to `work/snapshot-02` before running again. For the local shop,
also change `before.html` to `after.html` in `urls.txt`.

## Compare your snapshots

Use standard Python 3.9+ with SQLite. This step needs no SDK.

```sh
python compare.py work/snapshot-01 work/snapshot-02 --key sku --out work/review
```

Choose a new report directory each time. Add `--fail-on-change` to exit 2
on differences in CI. A successful comparison otherwise exits 0. Exit 1
signals a comparison error. For example, the JSONL price edit looks like this.

```json
{"type":"changed","id":"A-101","before":{"name":"Café mug","price":"12.5","sku":"A-101"},"after":{"name":"Café mug","price":"9","sku":"A-101"},"fields":["price"]}
```

The comparison reads committed storage-v2 JSONL or CSV data shards, verifies
their checksums and record counts, and indexes both snapshots in temporary
SQLite storage. Allow disk space for both datasets and the change log.
The inputs must be complete with matching field names and data types, no rejected
rows or failed pages, and one nonblank unique key per exported row.
Metadata fields `_source_url` and `_row` are ignored. A removed key means it
was absent from the second export. Check that both runs covered the same scope
before treating it as a deletion.

The offline HTML contains up to 200 changes within a 1 MB preview budget. Totals
cover every row. Filtering and downloads operate on the preview. Use the JSONL
file for the full result. **Review the data before sharing** because the HTML
embeds all extracted fields for previewed records, even when collapsed.

Run `python -m unittest discover -v` for the comparison tests.
See the [job reference](https://github.com/Vamshavardhan50/crawlingo/blob/main/guides/api-job-config.md)
or [report a reproducible issue](https://github.com/Vamshavardhan50/crawlingo/issues).
