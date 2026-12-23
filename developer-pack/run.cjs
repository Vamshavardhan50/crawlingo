// @ts-check
const { readFileSync } = require('node:fs');
const jobPath = process.argv[2] || 'job.json';

async function main() {
  const { DatasetJob, Session } = require('crawlingo');
  /** @type {import('crawlingo').JobConfig} */
  const config = JSON.parse(readFileSync(jobPath, 'utf8').replace(/^\uFEFF/, ''));
  const job = new DatasetJob(config, new Session().rateLimit(1).timeout(30));
  process.once('SIGINT', () => job.cancel());
  process.once('SIGTERM', () => job.cancel());
  const report = await job.run();
  console.log(JSON.stringify(report, null, 2));
  if (!report.complete || report.cancelled || report.pages_failed || report.records_rejected) {
    process.exitCode = 2;
  }
}

main().catch(error => {
  if (error.code === 'MODULE_NOT_FOUND' && error.message.includes("'crawlingo'")) {
    console.error('Missing Node SDK. Run npm ci --ignore-scripts in the developer pack directory.');
  } else {
    console.error("Job '" + jobPath + "' failed:", error.message);
  }
  process.exitCode = 1;
});
