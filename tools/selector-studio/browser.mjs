import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

export function launchStudio({ headless }) {
  let executablePath = process.env.CRAWLINGO_CHROME_PATH || undefined;
  if (!executablePath && process.platform === 'win32' && !existsSync(chromium.executablePath())) {
    executablePath = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
      .filter(Boolean)
      .map(root => join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'))
      .find(path => existsSync(path));
  }
  return chromium.launch({ headless, executablePath });
}
