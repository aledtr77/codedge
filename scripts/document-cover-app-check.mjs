// Proves on the built app that it can be installed, that it opens and covers a
// document with its server gone, and that the document still has no way out.
//
// Every person below is invented.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { appDirectory, buildApp } from './document-cover-app.mjs';
import { chromePath, serveDist } from './lib/serve-dist.mjs';

const START_TIMEOUT = 40000;
const OUTSIDE = 'https://outside.example';
const LETTER = 'Gentile dott.ssa Marini,\nle scrivo per mio padre, Osvaldo Bertelli, che abita a Imola.\nIl signor Bertelli scrive da osvaldo@example.com.\nCordiali saluti';

await buildApp();
const { server, base } = await serveDist({ directory: appDirectory });
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const started = (page) => page.locator('.document-cover--started').waitFor({ timeout: START_TIMEOUT });
const frameOf = async (page) => (await page.locator('iframe').elementHandle()).contentFrame();

async function pdfFile() {
  const page = await browser.newPage();
  await page.setContent(`<style>p{font:12pt serif;white-space:pre-wrap}p + p{break-before:page;padding-top:400px}</style><p>${LETTER}</p><p>Firma: Osvaldo Bertelli</p>`);
  const bytes = await page.pdf({ format: 'A4' });
  await page.close();
  return bytes;
}

try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'it-IT', acceptDownloads: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
  const pdf = await pdfFile();

  await page.goto(base);
  const devtools = await context.newCDPSession(page);
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
  // Playwright's contexts are always private windows, where nothing installs.
  assert.deepEqual(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito'), []);
  await page.locator('[data-prepare]').click();
  await started(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  assert.deepEqual(problems, []);
  console.log('PASS the browser accepts the app as installable and it starts');

  server.closeAllConnections();
  await new Promise((resolve) => { server.close(resolve); });
  await page.reload();
  await started(page);
  const frame = await frameOf(page);
  assert.equal(await frame.evaluate(() => document.documentElement.lang), 'it');

  await frame.locator('#document').setInputFiles({ name: 'lettera.txt', mimeType: 'text/plain', buffer: Buffer.from(LETTER) });
  await frame.locator('.workspace').waitFor({ timeout: START_TIMEOUT });
  assert.equal(await page.locator('footer').isVisible(), false, 'an open document takes the whole window');
  await frame.locator('#reviewed').check();
  const [download] = await Promise.all([page.waitForEvent('download'), frame.locator('.button--main').click()]);
  const copy = await readFile(await download.path(), 'utf8');
  ['Marini', 'Osvaldo', 'Bertelli', 'Imola', 'osvaldo@'].forEach((word) => assert.ok(!copy.includes(word), `the copy still contains "${word}"`));
  assert.ok(copy.includes('Cordiali saluti'));
  await frame.locator('.tools .button').last().click();
  console.log('PASS with the server gone the app opens, covers a document and saves the copy');

  await frame.locator('#document').setInputFiles({ name: 'lettera.pdf', mimeType: 'application/pdf', buffer: pdf });
  await frame.locator('.page').nth(1).waitFor({ timeout: START_TIMEOUT });
  const show = frame.locator('.found__item', { hasText: 'Osvaldo Bertelli' }).locator('.found__show');
  await show.click();
  const first = await frame.locator('.preview').evaluate((node) => node.scrollTop);
  await show.click();
  assert.ok(await frame.locator('.preview').evaluate((node) => node.scrollTop) > first + 300, 'the second press goes to the next place');
  const isInView = await frame.locator('.page__spot').evaluate((node) => {
    const [spot, area] = [node.getBoundingClientRect(), node.closest('.preview').getBoundingClientRect()];
    return spot.top >= area.top && spot.bottom <= area.bottom;
  });
  assert.ok(isInView);
  assert.ok(await frame.locator('.button--main').evaluate((node) => node.getBoundingClientRect().bottom <= innerHeight), 'the save button stays in sight');
  console.log('PASS "Trova" reaches every place where a value appears');

  const escaped = [];
  await context.route(`${OUTSIDE}/**`, (route) => { escaped.push(route.request().url()); return route.fulfill({ body: '' }); });
  const { origin, results } = await frame.evaluate(async (outside) => {
    const succeeds = async (action) => { try { await action(); return true; } catch { return false; } };
    const loads = (tag, url) => new Promise((resolve, reject) => {
      document.body.append(Object.assign(document.createElement(tag), { onload: resolve, onerror: reject, src: url }));
      setTimeout(reject, 1500);
    });
    navigator.sendBeacon?.(`${outside}/beacon`, 'x');
    window.open(`${outside}/window`);
    return {
      origin: self.origin,
      results: {
        fetchOutside: await succeeds(() => fetch(`${outside}/fetch`, { mode: 'no-cors' })),
        image: await succeeds(() => loads('img', `${outside}/image`)),
        script: await succeeds(() => loads('script', `${outside}/script`)),
        storage: await succeeds(() => localStorage.setItem('x', 'x')),
        outerPage: await succeeds(() => parent.document.title),
        code: await succeeds(() => Function('return 1')()),
      },
    };
  }, OUTSIDE);
  assert.equal(origin, 'null');
  Object.entries(results).forEach(([name, worked]) => assert.equal(worked, false, `${name} must stay blocked`));
  await frame.evaluate((outside) => { location.href = `${outside}/navigation`; }, OUTSIDE).catch(() => {});
  await page.waitForTimeout(500);
  assert.deepEqual(escaped, []);
  assert.equal(context.pages().length, 1);
  console.log('PASS network, storage, windows and navigation stay closed around the document');
} finally {
  await browser.close();
  server.close();
}
