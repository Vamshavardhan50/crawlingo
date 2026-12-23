import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchStudio } from '../browser.mjs';
import { fileURLToPath } from 'node:url';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { installLauncher } from '../launcher.mjs';
import { validateSelection, savePreview, saveSelection } from '../export.mjs';

let browser;
before(async () => {
  browser = await launchStudio({ headless: true });
  await mkdir('test-results', { recursive: true });
});
after(async () => browser?.close());

const rows = [1, 2, 3, 4].map(i =>
  '<article data-id="' + i + '"><h2>Item ' + i + '</h2><a href="/details/' + i + '">Read</a></article>').join('');
const list = '<ul><li>Alpha</li><li>Beta</li><li>Gamma</li></ul>';
async function setup(t, html = '<main>' + rows + list + '</main>', clipboard = false) {
  const page = await browser.newPage({ viewport: { width: 1220, height: 820 } });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.addInitScript({ path: fileURLToPath(new URL('../overlay.js', import.meta.url)) });
  if (clipboard) await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  else await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  const saved = [], jobs = [];
  let fail = false;
  await page.exposeBinding('__crawlingoSavePreview', (_, records) => {
    if (fail) throw new Error('Disk unavailable');
    saved.push(records);
    return 'Saved preview';
  });
  await page.exposeBinding('__crawlingoExport', ({ frame }, payload) => {
    jobs.push(validateSelection(payload, frame.url()).config);
    return 'Exported';
  });
  const home = await installLauncher(page);
  await page.route('https://fixture.test/**', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(html ? 'https://fixture.test/' : home);
  const panel = page.locator('#crawlingo-selector-studio');
  const id = name => panel.locator('#' + name);
  const click = name => id(name).click();
  const status = text => id('auto-progress').filter({ hasText: text }).waitFor();
  return { page, panel, id, click, saved, jobs, status, failSave: value => { fail = value; } };
}

test('launcher validates input, opens the offline demo and supports back navigation', async t => {
  const { page, click, status, saved } = await setup(t, '');
  await page.locator('#open').click();
  assert.match(await page.locator('#status').textContent(), /complete URL/);
  await page.getByText('Books practice catalog').click();
  assert.equal(await page.locator('#url').inputValue(), 'https://books.toscrape.com/');
  await page.locator('#demo').click();
  await page.waitForURL(/^http:\/\/127\.0\.0\.1:/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await click('scan');
  await click('auto');
  await status('Saved preview');
  assert.equal(saved[0].length, 6);
  await page.screenshot({ path: 'test-results/studio-demo.png' });
  await page.goBack();
  assert.equal(await page.locator('#open').isEnabled(), true);
});

test('group selection, review filtering, clipboard fallback, save retry and docking', async t => {
  const { page, panel, id, click, status, saved, failSave } = await setup(t, '<nav>' + list + '</nav>' +
    '<main>' + rows + list + '<div hidden>' + list + '</div></main>');
  await click('scan');
  assert.equal(await id('group').locator('option').count(), 3);
  await id('group').selectOption('1');
  await id('pace').selectOption('instant');
  await id('limit').fill('31');
  await click('auto');
  await status('row limit');
  await id('limit').fill('3');
  failSave(true);
  await click('auto');
  await status('Disk unavailable');
  await id('results').locator(':scope > summary').click();
  await id('search').fill('beta');
  assert.equal(await id('auto-results').locator('details:visible').count(), 1);
  await id('auto-results').locator('summary:visible').click();
  assert.match(await id('auto-results').locator('code:visible').textContent(), /No web link/);
  await id('search').fill('missing');
  assert.ok(await id('no-results').isVisible());
  await id('search').fill('');
  await click('copy-data');
  assert.equal(JSON.parse(await id('copy-fallback').inputValue()).length, 3);
  failSave(false);
  await click('save-preview');
  await status('Saved preview');
  assert.deepEqual(saved[0].map(r => r.text), ['Alpha', 'Beta', 'Gamma']);
  await click('dock');
  assert.ok((await panel.locator('.panel').boundingBox()).x < 40);
  await page.setViewportSize({ width: 320, height: 610 });
  const bounds = await panel.locator('.panel').boundingBox();
  assert.ok(bounds.y < 24 && bounds.width + bounds.x <= 320);
  assert.ok(await panel.locator('.panel').evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: 'test-results/review-mobile.png' });
  await page.evaluate(() => history.pushState({}, '', '/another-page'));
  await id('group').waitFor();
  assert.equal(await id('record-count').textContent(), '0');
});

test('documented six-row walkthrough copies all records and exports a two-field job', async t => {
  const { page, id, click, jobs, status } = await setup(t, '', true);
  await page.locator('#demo').click();
  await page.waitForURL(/^http:\/\/127\.0\.0\.1:/);
  await click('scan');
  await id('pace').selectOption('instant');
  await click('auto');
  await status('Saved preview');
  await id('results').locator(':scope > summary').click();
  await id('search').fill('Climate');
  assert.equal(await id('auto-results').locator('details:visible').count(), 1);
  await click('copy-data');
  await id('review-status').filter({ hasText: 'Copied' }).waitFor();
  const records = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  assert.equal(records.length, 6);
  assert.equal(records[0].title, 'Open research methods');
  await id('manual').locator('summary').click();
  await id('row').fill('article.record');
  await click('apply-row');
  for (const [name, selector, extract] of [['title', 'h2', 'text'], ['link', 'a', 'attr:href']]) {
    await id('selector').fill(selector);
    await id('name').fill(name);
    await id('extract').selectOption(extract);
    await click('test');
    await click('add');
  }
  await click('export');
  await id('status').filter({ hasText: 'Exported' }).waitFor();
  assert.equal(jobs[0].fields.length, 2);
  if (process.env.CRAWLINGO_CLI) {
    const directory = await saveSelection(await mkdtemp(join(tmpdir(), 'studio-guide-')), jobs[0], page.url());
    await promisify(execFile)(process.env.CRAWLINGO_CLI, ['dataset', 'job.json'], { cwd: directory, timeout: 60000 });
    const output = await readFile(join(directory, 'datasets/selected/part-00000000.jsonl'), 'utf8');
    const lines = output.trim().split('\n').map(line => JSON.parse(line));
    assert.equal(lines.length, 6);
    assert.deepEqual(lines, records.map((record, index) => ({
      _source_url: page.url(), _row: String(index), title: record.title, link: '/record/' + (index + 1),
    })));
  }
});

test('manual validation, attributes, edit and cancel, copy and CSV export', async t => {
  const { page, id, click, jobs } = await setup(t);
  await id('manual').locator('summary').click();
  await click('export');
  assert.match(await id('status').textContent(), /Add a field/);
  await id('row').fill('section.absent');
  await click('apply-row');
  assert.match(await id('status').textContent(), /No matching rows/);
  await id('row').fill('article');
  await click('apply-row');
  await id('selector').fill('article > h2');
  await click('test');
  assert.match(await id('status').textContent(), /Use tags/);
  await id('selector').fill('article');
  await id('extract').selectOption('custom');
  await id('attribute').fill('data-id');
  await click('test');
  assert.match(await id('preview').textContent(), /Row 4: 4/);
  await click('copy-selector');
  await id('copy-fallback').waitFor();
  assert.equal(await id('copy-fallback').inputValue(), 'article');
  await id('type').selectOption('integer');
  await id('name').fill('id');
  await click('add');
  await id('name').fill('id');
  await click('add');
  assert.match(await id('status').textContent(), /already exists/);
  await page.getByRole('button', { name: 'Edit id', exact: true }).click();
  await id('name').fill('discard');
  await click('cancel-edit');
  await page.getByRole('button', { name: 'Edit id', exact: true }).click();
  assert.equal(await id('attribute').inputValue(), 'data-id');
  await id('name').fill('sku');
  await id('required').uncheck();
  await click('add');
  await id('format').selectOption('csv');
  await id('render').selectOption('fallback');
  await click('copy-job');
  await page.waitForFunction(() => document.querySelector('#crawlingo-selector-studio').shadowRoot.querySelector('#copy-fallback').value.startsWith('{'));
  const copied = JSON.parse(await id('copy-fallback').inputValue());
  await click('export');
  await id('status').filter({ hasText: 'Exported' }).waitFor();
  assert.deepEqual(jobs[0], copied);
  assert.equal(copied.browser_fallback, true);
  assert.equal(copied.format, 'csv');
  assert.deepEqual(copied.fields[0], { name: 'sku', selector: 'article', extract_type: 'attr:data-id', required: false, data_type: 'integer' });
});

test('stop keeps partial results, detached rows are skipped and navigation cancels an active run', async t => {
  const { page, id, click, saved, status } = await setup(t);
  await id('pace').selectOption('quick');
  await click('auto');
  await id('record-count').filter({ hasText: '1' }).waitFor({ state: 'attached' });
  await click('stop-auto');
  await id('results').locator(':scope > summary').click();
  await click('save-preview');
  await status('Saved preview');
  assert.equal(saved[0].length, 1);
  await id('results').locator(':scope > summary').click();
  await click('auto');
  await click('pause-auto');
  await page.locator('article').last().evaluate(el => el.remove());
  await id('pace').selectOption('instant');
  await click('pause-auto');
  await status('Saved preview');
  assert.equal(saved[1].length, 3);
  await id('pace').selectOption('gentle');
  await click('auto');
  await page.evaluate(() => history.pushState({}, '', '/new'));
  await id('auto').waitFor();
  assert.equal(await id('auto-progress').textContent(), '');
  assert.equal(await id('record-count').textContent(), '0');
  assert.equal(saved.length, 2);
});

test('empty scans recover and malformed links never abort collection', async t => {
  const { page, id, click, status, saved } = await setup(t, '<main></main>');
  await click('scan');
  assert.match(await id('scan-info').textContent(), /No group/);
  await click('auto');
  await status('No repeated records');
  assert.ok(await id('auto').isEnabled());
  await page.locator('main').evaluate(el => {
    for (const href of ['http://[', 'javascript:void(0)', 'https://user:pass@example.org', '/valid']) {
      const row = document.createElement('article');
      const a = document.createElement('a');
      a.href = href; a.textContent = 'Sample link';
      row.append(a); el.append(row);
    }
  });
  await id('pace').selectOption('instant');
  await click('auto');
  await status('Saved preview');
  assert.deepEqual(saved[0].map(r => r.url), ['', '', '', 'https://fixture.test/valid']);
  await assert.rejects(savePreview('.', [], page.url()), /1–30/);
  await assert.rejects(savePreview('.', [{ text: 42 }], page.url()), /Invalid preview/);
});
