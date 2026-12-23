# Selector Studio

Try the six-record demo, inspect a page and export a reusable Crawlingo dataset job.

<a id="install"></a>

## 1. Launch Studio from the source checkout

Studio runs locally in a temporary browser window. You need Node.js 22 or newer and a checkout containing tools/selector-studio. The Python and Node SDK packages are separate installs. The preview works without Rust.

### From the repository root

```shell
cd tools/selector-studio
npm ci
npx playwright install chromium
npm start
```

- Click Explore the local demo to open six sample records served on your computer. Keep this window open while running a job against the demo URL.
- For your own page, enter an HTTP or HTTPS URL and choose Open in Studio. Use a page you have permission to collect. Browser Back returns to the launcher.
- To skip the launcher, run npm start -- https://example.com/ --output ./exports with your URL and preferred output folder.
- Set CRAWLINGO_CHROME_PATH to the full browser executable path to choose a local browser. On Windows Studio also checks common Chrome locations if the Playwright browser is missing.

<a id="interactive"></a>

## 2. Preview the sample library

Click Scan page and choose the group of six articles. Leave Limit at 30 and click Watch spider collect. The count should reach six. Open Collected records and search for Climate. Expand the matching title to inspect its text and link.

The terminal prints the preview folder under exports. Each record contains a guessed title, visible text and a URL when the first link is usable. The search filters the display. Copy JSON and Save files include every collected record.

| Control | Effect |
| --- | --- |
| Speed | Gentle, Normal and Quick control the spider. Instant and system reduced motion skip the catch animation and automatic scrolling. |
| Limit | Collect 1 to 30 records from one page. The preview does not follow links or paginate. |
| Pause / Resume | Hold the current pass and continue from the same position. |
| Stop | Keep completed rows for review. Use Save files before beginning another pass. |
| Hide spider | Keep collecting with the mascot hidden. |
| Move panel / Collapse inspector | Move the inspector to the opposite side or fold it into its header. On narrow screens it switches between top and bottom. |

<a id="pick"></a>

## 3. Turn the sample into a two-field job

Expand Choose fields & export a job. Enter article.record under Row selector and choose Apply rows. Check for six matches. Alternatively pick a title, use Select parent to reach its article, then choose Use as rows. Leave the row selector empty for one record per page.

For each column below, enter the field selector, type the dataset field name, select the extraction method, choose Preview matches and click Add field. Keep both fields required and validate them as text.

| Dataset field name | Field selector | Extract | First value |
| --- | --- | --- | --- |
| title | h2 | Text | Open research methods |
| link | a | Link · href | /record/1 |

- Pick element fills the selector when you click a target. Press Escape to switch between picking and browsing. Navigation clears the selection.
- Choose Other attribute to read a value such as data-id. Validation supports text, integer, decimal and boolean. A required value missing from a row can cause rejection.
- Edit or remove saved fields as needed. Remove the fields before changing their row scope. Use unique names starting with a letter and containing only letters, digits and underscores.
- Choose JSONL or CSV and leave Job rendering on HTTP only for this demo. Click Export files. The terminal prints a new selection folder.

<a id="run"></a>

## 4. Run the exported job

Studio writes the configuration. The CLI runs it in a fresh session. In a second PowerShell terminal at the repository root, build the CLI. Paste the full selection folder path when prompted. Keep the demo running.

### PowerShell · default Cargo target directory

```powershell
cargo build --locked --release --features cli
$cli = (Resolve-Path ./target/release/crawlingo.exe).Path
$folder = Read-Host "Paste the selection folder path"
Set-Location -LiteralPath $folder
& $cli dataset job.json
Get-Content ./datasets/selected/part-00000000.jsonl
```

| Location | What to check |
| --- | --- |
| preview-…/records.json | Source URL, timestamp, collection method and records array. |
| preview-…/records.jsonl | One preview record per line. Preview links are resolved to full URLs. |
| selection-…/job.json and urls.txt | Your fields and one source URL. The default job uses two workers and respects robots.txt. Review URLs for sensitive parameters before sharing. |
| selection-…/datasets/selected/ | After running the CLI, inspect the data shards and error files. Expect six sample rows. Each JSONL row includes your fields plus _source_url and a zero-based _row string. The link field preserves the raw relative href. For CSV open the .csv shard instead. |

- For another crawl with changed inputs, choose a fresh output directory. Reusing the same checkpoint resumes the previous run.

- [Build prerequisites](../installation.md)
- [Read reports and errors](../report-reference.md)

<a id="render"></a>

## Choose a rendering mode for your own site

For either Chromium option in Studio, apply a row selector, install Chrome or Chromium and build the CLI from this checkout with the browser feature. Studio sets browser_wait_ms to 5000. When this wait is enabled, each job renders one page at a time to keep animations active. HTTP requests can still run concurrently. This setting controls the exported job independently of the spider speed.

The engine checks for matching rows and waits for finite running animations within them to finish. It ignores paused and looping animations. Two consecutive ready checks are required. The wait budget and request timeout both apply. Later background updates can still change the page.

### Browser-enabled CLI from the repository root

```shell
cargo build --locked --release --features cli,browser
```

| Job rendering | When to use it |
| --- | --- |
| HTTP only | The response HTML already contains the fields. This is the default and avoids opening Chromium. |
| HTTP with Chromium fallback | Try Chromium once after HTTP 403 or 503, or when the row selector finds nothing. Placeholder rows can prevent fallback. |
| Always use Chromium | The page needs JavaScript to populate existing placeholders or finish an entrance animation. |

- [Job configuration and wait limits](../api-job-config.md)
- [Custom waits with Playwright](../integrations-playwright.md)

<a id="limits"></a>

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| No record group | Automatic detection looks for at least three similar siblings and retries for about two seconds when empty. Wait for the page to load, scan again or apply a row selector. |
| Unsupported selector | Use tags, classes, IDs, descendant spaces or positive :nth-child(N). Choose non-overlapping rows in the top-level document. Iframes and shadow roots are outside the picker. |
| Missing data in the CLI | The job starts without the Studio login or cookies. Check the source HTML, rendering mode and rejected rows. Use the same field selectors on a small permitted sample. |
| Rows did not settle | Check the selector against the rendered document. Choose a selector that matches finished content. For slow animations, raise browser_wait_ms in job.json up to 30000 and check the request timeout. Use a fresh output directory after changing job settings. |
| Copy or save failed | Copy the selected text manually if clipboard access is blocked. For file errors check write permissions, wait two seconds and retry Save files before navigating away. |
| Demo URL stopped working | The sample server closes with Studio. Reopen the demo and export again to use its new local port. |
