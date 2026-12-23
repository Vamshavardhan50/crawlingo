# Crawlingo Studio

Use the local demo to preview six records in Chrome. For a repeatable scrape,
choose the fields you want and export a Crawlingo job.

![Crawlingo Studio launcher with the sample library](../../assets/studio-launcher.png)

## Start here

From the repository root, with **Node.js 22+** installed, run the following once.

```sh
cd tools/selector-studio
npm ci
npx playwright install chromium
npm start
```

Choose **Explore the local demo → Scan page → Watch spider collect**.
Open **Collected records** and search for `Climate`. You should see one match
among six collected records. The terminal prints the folder with your files.

| Goal | Where to go |
| --- | --- |
| See the sample run automatically | Run `npm run demo` from this directory. Files go under `exports/demo/`. |
| Try another page | Run `npm start`, enter a permitted HTTP(S) URL and choose **Open in Studio**. |
| Inspect the data | Open `exports/preview-…/records.json` for metadata and records, or `records.jsonl` for one object per line. |
| Build a reusable job | Expand **Choose fields & export a job** and follow the [two-field walkthrough](../../guides/tools/selector-studio.md#pick). |
| Scrape JavaScript or animated rows | [Choose a rendering mode](../../guides/tools/selector-studio.md#render) and use the browser-enabled CLI. |
| Resolve an error | Check [common problems](../../guides/tools/selector-studio.md#limits) and [job reports](../../guides/report-reference.md). |

![Sample library and inspector after collecting six records](../../assets/studio-inspector.png)

## What gets saved

A preview reads up to 30 records from the current page. **Stop** keeps a
partial result in memory. Open **Collected records → Save files** before
starting another pass. The search box only filters what you see.

**Export files** writes `job.json` and `urls.txt` in a new `selection-…`
folder. Run the [CLI in that folder](../../guides/tools/selector-studio.md#run)
to produce validated JSONL or CSV. Keep Studio open while testing the demo
URL. Closing it also closes the local server. The CLI starts a separate session.

Studio ships in this source tree. It uses a temporary browser context.
Review exported URLs and page contents for sensitive data before sharing.
On Windows Studio can use installed Chrome if Playwright Chromium is absent.
Set `CRAWLINGO_CHROME_PATH` to specify a browser executable.

## Verify Studio

Run `npm test` here for the local browser suite. To exercise the exported
jobs too, build Crawlingo first and set the absolute CLI path. With a default
release build, use the following in PowerShell from this directory.

```powershell
$env:CRAWLINGO_CLI = (Resolve-Path ../../target/release/crawlingo.exe).Path
npm test
```

The tests save desktop and mobile screenshots under `test-results/`.
See the [feature audit](../../guides/FEATURE_AUDIT.md) for the coverage and limits.
