import { createServer } from 'node:http';

const titles = ['Open research methods', 'Public data handbook', 'Climate observations', 'Digital library index', 'Research software catalog', 'Reproducibility checklist'];
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crawlingo — interactive spider demo</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:64px 450px 120px 6vw;background:#f7f9fc;color:#1a2d42;font:16px/1.55 "Segoe UI",system-ui,sans-serif}
main{max-width:760px;margin:auto}
small{font:600 12px ui-monospace,Consolas,monospace;letter-spacing:1.5px;color:#00756e}
h1,h2{letter-spacing:-.04em;margin:12px 0;line-height:1.2}
h1{font-size:clamp(34px,4vw,54px)}
p{color:#586a7d;margin:6px 0 20px}
article{background:white;animation:appear .4s ease-out both;animation-delay:calc(var(--row) * 65ms);border:1px solid #dfe7ed;border-radius:14px;padding:28px 32px;margin:22px 0;box-shadow:0 4px 10px #1a2d4205}
article small:before{display:inline-block;content:'';height:8px;width:8px;background:#f28b42;border-radius:2px;margin-right:9px}
h2{font-size:25px}a{color:#00756e;font-size:14px;font-weight:600;text-underline-offset:4px}
@media(max-width:920px){body{padding:36px 20px 52vh}article{padding:20px}}
@keyframes appear{from{transform:translateY(12px);opacity:0}}
@media(prefers-reduced-motion:reduce){article{animation:none}}
</style>
<main><small>CRAWLINGO / LOCAL DEMO</small><h1>Sample library</h1><p>Collect six records or pick a title and link to build a job.</p>
${titles.map((title, index) => `<article class="record" data-id="${index + 1}" style="--row:${index}"><small>RECORD ${String(index + 1).padStart(2, '0')}</small><h2>${title}</h2><p>${['Compare study designs and publication workflows.', 'Explore tools for cataloging reusable public datasets.', 'Browse monthly temperature and precipitation series.', 'Find collections by subject and publication date.', 'Compare reusable tools for data processing.', 'Review dependencies and document analysis steps.'][index]}</p><a href="/record/${index + 1}">View sample record</a></article>`).join('')}</main></html>`;
export async function startDemo() {
  const server = createServer((request, response) => { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); response.end(html); });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server;
}
