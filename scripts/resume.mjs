#!/usr/bin/env node
// Prints the built /experience/ page to resume.pdf, so the PDF and the page cannot say
// different things. Run it after `node build.mjs` and after any change to data/site.json.
// Not part of the site build: it needs Chrome, which GitHub Actions does not use.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const candidates = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const chrome = candidates.find((p) => existsSync(p));
if (!chrome) {
  console.error('No Chrome found. Set CHROME_PATH to the browser binary.');
  process.exit(1);
}
if (!existsSync('experience/index.html')) {
  console.error('Build first: node build.mjs');
  process.exit(1);
}

const port = process.env.PORT || '8124';
const server = spawn('python3', ['-m', 'http.server', port], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 900));
try {
  const browser = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/experience/`, { waitUntil: 'networkidle2' });
  await page.emulateMediaType('print');
  await page.pdf({ path: 'resume.pdf', preferCSSPageSize: true, printBackground: true });
  await browser.close();
  console.log('resume.pdf written from /experience/');
} finally {
  server.kill();
}
