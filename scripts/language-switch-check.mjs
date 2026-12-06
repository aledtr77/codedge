import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { chromePath, serveDist } from './lib/serve-dist.mjs';

const local = await serveDist();
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let checked = 0;

async function check(label, locale, run, setup = null) {
  const context = await browser.newContext({ locale, serviceWorkers: 'block' });
  if (setup) await context.addInitScript(setup);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await run(page);
    assert.deepEqual(errors, []);
    console.log(`PASS ${label}`);
    checked += 1;
  } finally {
    await context.close();
  }
}

const absent = async (page) => assert.equal(await page.locator('.language-suggestion').count(), 0);
const open = async (page, route) => {
  await page.goto(local.base + route, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('.lang-switch')?.dataset.langSwitchReady === 'true');
  await absent(page);
};

try {
  for (const locale of ['it-IT', 'en-GB', 'de-DE']) {
    await check(`${locale} browser sees no language banner or automatic redirect`, locale, async (page) => {
      await open(page, '/');
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
      await open(page, '/it/');
      assert.equal(await page.locator('html').getAttribute('lang'), 'it');
    });
  }

  await check('previously saved language does not bring the banner back', 'en-GB', async (page) => {
    await open(page, '/tutorials/ai-literacy/');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await page.reload({ waitUntil: 'networkidle' });
    await absent(page);
  }, () => localStorage.setItem('codedge:lang', 'it'));

  await check('manual switch preserves query, anchor, document and browser history', 'it-IT', async (page) => {
    await open(page, '/tutorials/ai-literacy/?source=language-check#prompt-context');
    await page.evaluate(() => { window.languageCheckDocument = true; });
    await page.locator('.lang-switch').click();
    await page.waitForFunction(() => document.documentElement.lang === 'it');
    assert.equal(new URL(page.url()).pathname, '/it/tutorial/abc-ai/');
    assert.equal(new URL(page.url()).search, '?source=language-check');
    assert.equal(new URL(page.url()).hash, '#prompt-context');
    assert.equal(await page.evaluate(() => window.languageCheckDocument), true);
    assert.equal(await page.evaluate(() => document.activeElement.matches('.lang-switch')), true);
    await absent(page);
    await page.goBack();
    await page.waitForFunction(() => document.documentElement.lang === 'en');
    await absent(page);
    await page.goForward();
    await page.waitForFunction(() => document.documentElement.lang === 'it');
    await absent(page);
  });

  await check('manual switch works with blocked storage', 'it-IT', async (page) => {
    await open(page, '/tutorials/ai-literacy/');
    await page.locator('.lang-switch').click();
    await page.waitForFunction(() => document.documentElement.lang === 'it');
    await absent(page);
  }, () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled'); } });
  });

  await check('guide header fits desktop and mobile without the banner', 'it-IT', async (page) => {
    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, '/tutorials/ai-literacy/');
      const layout = await page.evaluate(async () => {
        for (const image of document.querySelectorAll('.ai-literacy-screenshot img')) {
          image.loading = 'eager';
          await image.decode();
        }
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          tocClear: innerWidth <= 1200 || document.querySelector('.guide-toc').getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom
        };
      });
      assert.equal(layout.overflow, false, `overflow at ${width}px`);
      assert.equal(layout.tocClear, true, `TOC overlaps header at ${width}px`);
      if (width === 390 || width === 1440) await page.screenshot({ path: `/tmp/codedge-language-guide-${width}.png` });
      await page.locator('.lang-switch').click();
      await page.waitForFunction(() => document.documentElement.lang === 'it');
      await absent(page);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Italian overflow at ${width}px`);
    }
  });
} finally {
  await browser.close();
  await new Promise((resolve) => local.server.close(resolve));
}

console.log(`${checked} browser language checks passed`);
