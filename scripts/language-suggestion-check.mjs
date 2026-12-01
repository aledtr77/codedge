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

const open = async (page, route) => {
  await page.goto(local.base + route, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('.lang-switch')?.dataset.langSwitchReady === 'true');
};
const suggestion = (page) => page.locator('.language-suggestion');
const preference = (page) => page.evaluate(() => localStorage.getItem('codedge:lang'));
const absent = async (page) => assert.equal(await suggestion(page).count(), 0);

try {
  await check('Italian browser gets an Italian suggestion and keeps query, anchor and document on acceptance', 'it-IT', async (page) => {
    await open(page, '/tutorials/ai-literacy/?source=language-check#prompt-context');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.equal(await suggestion(page).getAttribute('lang'), 'it');
    const accept = suggestion(page).locator('a');
    assert.equal(await accept.getAttribute('href'), '/it/tutorial/abc-ai/?source=language-check#prompt-context');
    await page.evaluate(() => { window.languageCheckDocument = true; });
    await accept.click();
    await page.waitForFunction(() => document.documentElement.lang === 'it');
    assert.equal(new URL(page.url()).pathname, '/it/tutorial/abc-ai/');
    assert.equal(new URL(page.url()).search, '?source=language-check');
    assert.equal(new URL(page.url()).hash, '#prompt-context');
    assert.equal(await page.evaluate(() => window.languageCheckDocument), true);
    assert.equal(await preference(page), 'it');
    await absent(page);
    assert.equal(await page.evaluate(() => document.activeElement.matches('.lang-switch')), true);
    await page.goBack();
    await page.waitForFunction(() => document.documentElement.lang === 'en');
    await absent(page);
    await page.goForward();
    await page.waitForFunction(() => document.documentElement.lang === 'it');
    assert.equal(await preference(page), 'it');
  });

  await check('staying in English is remembered across reloads and other pages', 'it-CH', async (page) => {
    await open(page, '/');
    await suggestion(page).locator('button').click();
    assert.equal(await preference(page), 'en');
    await absent(page);
    await page.reload({ waitUntil: 'networkidle' });
    await absent(page);
    await open(page, '/tutorials/');
    await absent(page);
    await page.locator('.lang-switch').click();
    await page.waitForFunction(() => document.documentElement.lang === 'it');
    assert.equal(await preference(page), 'it');
    await open(page, '/it/tutorial/abc-ai/');
    await absent(page);
  });

  await check('English browser gets an English suggestion on an Italian page', 'en-GB', async (page) => {
    await open(page, '/it/tutorial/abc-ai/');
    assert.equal(await suggestion(page).getAttribute('lang'), 'en');
    await suggestion(page).locator('a').click();
    await page.waitForFunction(() => document.documentElement.lang === 'en');
    assert.equal(await preference(page), 'en');
    await absent(page);
  });

  await check('matching browser language needs no suggestion', 'it-IT', async (page) => {
    await open(page, '/it/tutorial/abc-ai/');
    await absent(page);
    assert.equal(await preference(page), null);
  });

  await check('saved language takes priority over the browser', 'it-IT', async (page) => {
    await open(page, '/tutorials/ai-literacy/');
    await absent(page);
    await open(page, '/it/tutorial/abc-ai/');
    assert.match(await suggestion(page).textContent(), /You chose English/);
  }, () => localStorage.setItem('codedge:lang', 'en'));

  await check('first supported browser language wins over unsupported higher preferences', 'fr-FR', async (page) => {
    await open(page, '/tutorials/ai-literacy/');
    assert.equal(await suggestion(page).getAttribute('lang'), 'it');
  }, () => Object.defineProperty(navigator, 'languages', { get: () => ['fr-FR', 'it-CH', 'en-GB'] }));

  await check('unsupported browser language falls back to English without claiming it was selected', 'de-DE', async (page) => {
    await open(page, '/');
    await absent(page);
    await open(page, '/it/');
    assert.equal(await suggestion(page).getAttribute('lang'), 'en');
    assert.match(await suggestion(page).textContent(), /also available in English/);
  });

  await check('blocked storage still allows accepting the suggestion', 'it-IT', async (page) => {
    await open(page, '/tutorials/ai-literacy/');
    await suggestion(page).locator('a').click();
    await page.waitForFunction(() => document.documentElement.lang === 'it');
    await absent(page);
  }, () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled'); } });
  });

  await check('unavailable navigator.languages falls back to navigator.language', 'it-IT', async (page) => {
    await open(page, '/');
    assert.equal(await suggestion(page).getAttribute('lang'), 'it');
  }, () => Object.defineProperty(navigator, 'languages', { get: () => undefined }));

  await check('no suggestion is shown when a page has no translated twin', 'it-IT', async (page) => {
    await page.route('**/tutorials/ai-literacy/', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace('class="lang-switch"', 'class="lang-switch" data-lang-fallback="true"');
      await route.fulfill({ response, body });
    });
    await open(page, '/tutorials/ai-literacy/');
    await absent(page);
  });

  await check('suggestion and guide fit mobile and desktop widths with loaded screenshots', 'it-IT', async (page) => {
    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, '/tutorials/ai-literacy/');
      const layout = await page.evaluate(async () => {
        const images = [...document.querySelectorAll('.ai-literacy-screenshot img')];
        for (const image of images) {
          image.loading = 'eager';
          await image.decode();
        }
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          tocClear: innerWidth <= 1200 || document.querySelector('.guide-toc').getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom,
          actions: [...document.querySelectorAll('.language-suggestion a, .language-suggestion button')].map((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width >= 44 && rect.height >= 44 && rect.left >= 0 && rect.right <= innerWidth;
          })
        };
      });
      assert.equal(layout.overflow, false, `overflow at ${width}px`);
      assert.equal(layout.tocClear, true, `TOC overlaps header at ${width}px`);
      assert.ok(layout.actions.every(Boolean), `suggestion actions at ${width}px`);
      if (width === 390 || width === 1440) await page.screenshot({ path: `/tmp/codedge-language-guide-${width}.png` });
      await suggestion(page).locator('a').click();
      await page.waitForFunction(() => document.documentElement.lang === 'it');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Italian overflow at ${width}px`);
      if (width === 390 || width === 1440) await page.screenshot({ path: `/tmp/codedge-guide-it-${width}.png` });
      await page.evaluate(() => localStorage.removeItem('codedge:lang'));
    }
  });

  await check('suggestion fits the glossary header and all controls remain reachable', 'it-IT', async (page) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, '/resources/html-glossary/');
    await suggestion(page).locator('a').click();
    await page.waitForFunction(() => document.documentElement.lang === 'it');
    await absent(page);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  });
} finally {
  await browser.close();
  await new Promise((resolve) => local.server.close(resolve));
}

console.log(`${checked} browser language checks passed`);
