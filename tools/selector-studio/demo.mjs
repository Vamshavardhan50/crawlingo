import { startDemo } from './sample.mjs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { launchStudio } from './browser.mjs';
import { savePreview, saveSelection } from './export.mjs';

const server = await startDemo();
let browser;
try {
  browser = await launchStudio({ headless: false });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const output = resolve('exports/demo');
  let saving = false;
  const bind = async (name, save) => page.exposeBinding(name, async ({ frame }, payload) => {
    if (frame !== page.mainFrame() || saving) throw new Error('Please wait.');
    saving = true;
    try {
      const directory = await save(output, payload, frame.url());
      console.log('Demo saved:', directory);
      return 'Saved. See the terminal for the folder. Click Watch spider collect to replay.';
    } finally { saving = false; }
  });
  await bind('__crawlingoSavePreview', savePreview);
  await bind('__crawlingoExport', saveSelection);
  await page.addInitScript({ path: fileURLToPath(new URL('./overlay.js', import.meta.url)) });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  console.log('Demo open. Six synthetic records; automatic collection starts now. Close the browser to exit.');
  await page.locator('#crawlingo-selector-studio').locator('#auto').click();
  page.once('close', () => { void browser.close(); });
  process.once('SIGINT', () => { void browser.close(); });
  process.once('SIGTERM', () => { void browser.close(); });
  await new Promise(resolve => browser.once('disconnected', resolve));
} finally {
  await browser?.close();
  server.close();
}
