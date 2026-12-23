# Crawlingo developer pack launch

Use the [social preview](../assets/crawlingo-social.png) for the repository card
and the [actual report](../assets/dataset-changes.png) for the walkthrough.
Share the links below once the pack is on the default branch.

## Short post

I built Crawlingo to answer “what changed since the last crawl?”

Try it on a tiny shop. A mug gets cheaper, a pen disappears and the notebook moves.
Only two of those count as changes. Run it locally with Python or Node.js and
inspect the result.

https://github.com/Vamshavardhan50/crawlingo

## Developer community post

**Show HN — Crawlingo, a Rust crawler that compares validated datasets by key**

I wanted to know which records changed between crawls, even when the source
reordered the page. A second problem was getting an alert about a missing item
when a request had actually failed.

Crawlingo takes a URL list and field selectors, validates the records, removes
exact duplicates and checkpoints the output. The new developer pack matches two
exports by a key such as SKU. It refuses to compare runs with failed pages or
rejected records. You still need to make sure both runs cover the same catalog.

The local demo runs the engine twice, verifies that resuming the finished job
makes zero new requests, and writes a searchable HTML report plus JSONL.
In a checkout with uv installed, run `uv run developer-pack/demo.py`.

What would you use as a stable key for your data? I’m especially interested in
examples where a record moves between pages or changes its URL.

[Code and sample job](https://github.com/Vamshavardhan50/crawlingo/tree/main/developer-pack)

## Recording plan

1. Show the two sample pages side by side and point out the moved notebook.
2. Run the demo and highlight the duplicate count and zero requests on resume.
3. Open the report, search for “mug” and expand its price history.
4. Clear the search, filter to added records and export the lamp as JSONL.

## Before sharing

- Confirm CI passes on the intended commit. Download the release ZIP after
  publication and rerun the sample in a new directory.
- Apply the [reviewed repository metadata](../.github/REPOSITORY_SETUP.md)
  and attach the social preview. Link the actual release asset once available.
- Track questions about setup, reproducible example submissions, release
  downloads and stars over the first week. Use the first repeated setup issue
  to choose the next fix.
