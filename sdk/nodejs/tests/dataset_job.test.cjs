const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Crawl, DatasetJob, Session, Watch } = require('../dist/index.js');

test('crawler uses session layers, returns attributes and supports cancellation', async () => {
  const calls = [];
  const server = http.createServer((req, res) => {
    calls.push([req.headers.authorization, req.headers['x-fixture'], req.url]);
    res.end('<a href="/child">Child</a>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/`;
    const session = new Session().rateLimit(0).bearerAuth('sample').headerAuth('X-Fixture', 'ok')
      .apiKeyAuth('test', 'a b').enableResponseCache(10, 60);
    const crawl = new Crawl(url, session).respectRobots(false).field('link', 'a', { extractType: 'attr:href' });
    for (const interval of [0, -1, 0.5, Infinity]) assert.throws(() => crawl.schedule(interval), RangeError);
    for (let i = 0; i < 2; i++) assert.equal((await crawl.run())[0].toDict().link, '/child');
    assert.deepEqual(calls, [['Bearer sample', 'ok', '/?test=a+b']]);
    assert.equal(session.metrics().requests, 2);
    assert.throws(() => session.basicAuth('late', 'config'), /before the first fetch/);
    const clone = session.clone().basicAuth('demo', 'demo');
    await new Crawl(url, clone).respectRobots(false).run();
    assert.equal(calls[1][0], 'Basic ZGVtbzpkZW1v');
    assert.equal(clone.metrics().requests, 1);
    crawl.cancel();
    assert.deepEqual(await crawl.run(), []);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test('session rejects invalid pacing and timeouts before native numeric conversion', () => {
  const session = new Session();
  for (const value of [NaN, Infinity, -1, true, null]) {
    assert.throws(() => session.rateLimit(value), RangeError);
  }
  for (const value of [0, -1, 1.5, 86401, NaN, Infinity, true, null]) {
    assert.throws(() => session.timeout(value), RangeError);
  }
  assert.equal(session.rateLimit(0).rateLimit(0.5).timeout(86400), session);
});

test('native dataset job exports, rejects invalid rows, and resumes', async () => {
  let calls = 0;
  const server = http.createServer((_req, res) => {
    calls++;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<article><h1>café 🚀</h1></article><article><p>missing title</p></article>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'crawlingo-job-'));
    const urls_file = path.join(root, 'urls.txt');
    fs.writeFileSync(urls_file, `http://127.0.0.1:${server.address().port}/one\n`);
    const config = { urls_file, output_dir: path.join(root, 'output'), row_selector: 'article', respect_robots: false, fields: [{ name: 'title', selector: 'h1', required: true }] };
    const result = await new DatasetJob(config).run();
    assert.equal(result.records_written, 1);
    assert.equal(result.records_rejected, 1);
    assert.equal(result.complete, true);
    const row = JSON.parse(fs.readFileSync(path.join(config.output_dir, 'part-00000000.jsonl'), 'utf8'));
    assert.equal(row.title, 'café 🚀');
    const resumed = await new DatasetJob(config).run();
    assert.equal(resumed.records_written, 1);
    assert.equal(calls, 1);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test('watch emits a real content change and stops', async () => {
  let calls = 0;
  const server = http.createServer((_req, res) => {
    calls++;
    res.setHeader('Content-Type', 'text/html');
    res.end(`<h1>${calls === 1 ? 'Original title' : 'Updated title'}</h1>`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const watcher = new Watch(`http://127.0.0.1:${server.address().port}/`).field('title', 'h1').interval(1);
  let deadline;
  try {
    const event = await new Promise((resolve, reject) => {
      deadline = setTimeout(() => reject(new Error('Watch did not emit a change')), 10000);
      watcher.run((error, change) => error ? reject(error) : resolve(change));
    });
    assert.equal(event.field, 'title');
    assert.equal(event.oldValue, 'Original title');
    assert.equal(event.newValue, 'Updated title');
  } finally {
    clearTimeout(deadline);
    watcher.stop();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
