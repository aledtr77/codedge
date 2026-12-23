// Run after npm run build. Check the lesson outcomes in real browser documents,
// including all choices, narrow screens, language switching and the production CSP.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromePath, DIST, serveDist } from './lib/serve-dist.mjs';

const { server, base } = await serveDist();
const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--no-sandbox'] });
const csp = readFileSync(`${DIST}/_headers`, 'utf8').match(/Content-Security-Policy: (.+)/)[1];
const routes = ['/it/tutorial/css-fondamentali/', '/tutorials/css-fundamentals/'];
try {
  for (const route of routes) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
    await context.route('**/*', async (request) => {
      const response = await request.fetch();
      await request.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': csp } });
    });
    await context.addInitScript(() => {
      if (window === window.top) localStorage.setItem('codedge:lang', location.pathname.startsWith('/it/') ? 'it' : 'en');
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${base}${route}`);
    const ready = async () => {
      await page.waitForFunction(() => document.querySelectorAll('[data-css-lab][data-ready]').length === 17);
      await page.waitForFunction(() => [...document.querySelectorAll('.css-lab iframe')].every((f) => f.contentDocument?.getElementById('experiment')));
    };
    await ready();
    if (route === routes[0]) {
      await page.evaluate(() => sessionStorage.setItem('codedge:css-labs:language-transfer', JSON.stringify({ target: location.pathname, states: { box: { sizing: 'invalid; color: red' } } })));
      await page.reload();
      await ready();
      assert.equal(await page.locator('[data-css-lab="box"] button[value="content-box"]').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.evaluate(() => sessionStorage.getItem('codedge:css-labs:language-transfer')), null);
    }
    assert.equal(await page.locator('html').getAttribute('lang'), route.startsWith('/it/') ? 'it' : 'en');
    const lab = (key) => page.locator(`[data-css-lab="${key}"]`);
    const choose = (key, name, value) => lab(key).locator(`button[name="${name}"][value="${value}"]`).click();
    const frame = async (key) => (await lab(key).locator('iframe').elementHandle()).contentFrame();
    const css = async (key, selector, property) => (await frame(key)).locator(selector).first().evaluate((el, property) => getComputedStyle(el)[property], property);
    const rect = async (key, selector) => (await frame(key)).locator(selector).first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, right: r.right, width: r.width, height: r.height };
    });
    const close = (a, b) => assert.ok(Math.abs(a - b) < 0.1, `${a} != ${b}`);

    // Assert the concepts taught, using computed styles and real geometry.
    const italian = route.startsWith('/it/');
    const names = italian ? { card: '.scheda', cards: '.schede', notice: '.avviso', badge: '.novita', price: '.prezzo' } : { card: '.card', cards: '.cards', notice: '.notice', badge: '.badge', price: '.price' };
    const sienna = 'rgb(160, 82, 45)';
    const green = 'rgb(0, 100, 0)';
    const columns = async (key) => (await css(key, names.cards, 'gridTemplateColumns')).split(' ').length;

    const pageBefore = await (await frame('journey')).locator('body').innerHTML();
    assert.equal(await css('journey', '.menu', 'display'), 'block');
    await choose('journey', 'stage', 'text');
    assert.equal(await css('journey', names.notice, 'color'), green);
    await choose('journey', 'stage', 'layout');
    assert.equal(await css('journey', '.menu', 'display'), 'flex');
    assert.equal(await columns('journey'), 2);
    assert.equal(await (await frame('journey')).locator('body').innerHTML(), pageBefore);
    await (await frame('journey')).locator('.menu a').first().click();
    assert.ok(await (await frame('journey')).locator(names.cards).count(), 'A preview link must stay inside the preview');

    const textBefore = await (await frame('rule')).locator('p').textContent();
    assert.equal(await css('rule', 'p', 'color'), sienna);
    await choose('rule', 'color', 'darkgreen');
    assert.equal(await css('rule', 'p', 'color'), green);
    assert.equal(await (await frame('rule')).locator('p').textContent(), textBefore);
    assert.ok(await lab('selectors').locator('.css-lab__html .token.tag').count());
    for (const [value, selector, count] of [['p', 'p', 2], ['notice', names.notice, 1]]) {
      await choose('selectors', 'selector', value);
      assert.equal(await (await frame('selectors')).locator('p').evaluateAll((nodes, color) => nodes.filter((el) => getComputedStyle(el).color === color).length, green), count);
      assert.equal((await lab('selectors').locator('.css-lab__source .token.selector').textContent()).trim(), selector);
      assert.equal(await lab('selectors').locator('.css-lab__source .token.property').textContent(), 'color');
    }
    for (const [value, color] of [['specificity', green], ['order', sienna], ['reverse', green]]) {
      await choose('cascade', 'case', value);
      assert.equal(await css('cascade', 'p', 'color'), color);
      assert.equal(await lab('cascade').locator('.css-lab__line--overridden').count(), 1);
    }
    assert.equal(await css('inheritance', 'p', 'color'), sienna);
    assert.equal(await css('inheritance', 'p', 'borderTopWidth'), '0px');
    await choose('inheritance', 'own', 'own');
    assert.equal(await css('inheritance', 'p', 'color'), green);
    assert.equal(await css('inheritance', names.card, 'color'), sienna);
    const spanTops = async () => (await frame('flow')).locator('span').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
    assert.ok((await rect('flow', 'span')).width < 110);
    await choose('flow', 'display', 'block');
    close((await rect('flow', 'span')).width, 110);
    let [first, second] = await spanTops();
    assert.ok(second > first);
    await choose('flow', 'display', 'inline-block');
    [first, second] = await spanTops();
    assert.equal(second, first);
    await choose('flow', 'display', 'none');
    close((await rect('flow', 'span')).width, 0);
    close((await rect('box', names.card)).width, 244);
    close((await rect('box', 'strong')).width, 200);
    await choose('box', 'sizing', 'border-box');
    close((await rect('box', names.card)).width, 200);
    close((await rect('box', 'strong')).width, 156);
    assert.ok((await lab('box').locator('.css-lab__readings').textContent()).includes('156px'));
    close((await rect('units', names.card)).width, 120);
    await choose('units', 'width', '400');
    close((await rect('units', names.cards)).width, 400);
    close((await rect('units', names.card)).width, 200);
    const tightHeight = (await rect('text', 'p')).height;
    await choose('text', 'line', '1.6');
    assert.ok((await rect('text', 'p')).height > tightHeight);
    const input = (await frame('states')).locator('input');
    await input.click();
    assert.equal(await css('states', 'input', 'outlineWidth'), '3px');
    assert.equal(await css('states', 'input', 'outlineColor'), green);
    await input.evaluate((el) => el.blur());
    assert.equal(await input.evaluate((el) => el.matches(':focus')), false);
    const links = async () => (await frame('flex')).locator('a').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map(({ x, y, right }) => ({ x, y, right })));
    const start = await links();
    assert.equal(new Set(start.map(({ y }) => y)).size, 1);
    await choose('flex', 'justify', 'space-between');
    const spread = await links();
    close(spread[0].x, start[0].x);
    assert.ok(spread.at(-1).right > start.at(-1).right);
    await choose('flex', 'direction', 'column');
    const stacked = await links();
    assert.ok(stacked[1].y > stacked[0].y);
    assert.equal(await columns('grid'), 1);
    await choose('grid', 'columns', '2fr 1fr');
    const [wide, narrow] = (await css('grid', names.cards, 'gridTemplateColumns')).split(' ').map(parseFloat);
    close(wide, narrow * 2);
    const titleBefore = await rect('position', 'h3');
    await choose('position', 'position', 'absolute');
    assert.ok((await rect('position', 'h3')).y < titleBefore.y);
    close((await rect('position', names.badge)).y, (await rect('position', names.card)).y + 9);
    close((await rect('position', names.badge)).right, (await rect('position', names.card)).right - 9);
    for (const [value, count] of [['360', 1], ['639', 1], ['640', 2]]) {
      await choose('responsive', 'width', value);
      assert.equal(await (await frame('responsive')).evaluate(() => innerWidth), Number(value));
      assert.equal(await columns('responsive'), count);
    }
    for (const [value, color] of [['value', sienna], ['important', sienna], ['name', green]]) {
      await choose('debug', 'fix', value);
      assert.equal(await css('debug', 'p', 'color'), color);
    }
    await choose('variables', 'color', 'darkgreen');
    for (const selector of ['h3', names.price]) assert.equal(await css('variables', selector, 'color'), green);
    const restingTop = (await rect('motion', names.card)).y;
    await choose('motion', 'raised', 'yes');
    close((await rect('motion', names.card)).y, restingTop - 16);

    // Every alternative fits its own canvas, and reset returns code, controls
    // and preview to their original state. Scrollable code may be wider.
    for (const key of await page.locator('[data-css-lab]').evaluateAll((nodes) => nodes.map((n) => n.dataset.cssLab))) {
      const reset = lab(key).locator('[type="reset"]');
      if (await reset.isVisible()) await reset.click();
      const initial = await lab(key).locator('input, button[name]').evaluateAll((els) => els.map((el) => [el.value, el.getAttribute('aria-pressed')]));
      const initialCode = await lab(key).locator('.css-lab__source code').textContent();
      for (const button of await lab(key).locator('button[name]').all()) {
        await button.click();
        const doc = await frame(key);
        assert.ok(await doc.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `Clipped state: ${key}`);
      }
      for (const input of await lab(key).locator('input').all()) {
        await input.evaluate((el) => { el.value = el.max; el.dispatchEvent(new Event('input', { bubbles: true })); });
      }
      if (await reset.isVisible()) await reset.click();
      assert.deepEqual(await lab(key).locator('input, button[name]').evaluateAll((els) => els.map((el) => [el.value, el.getAttribute('aria-pressed')])), initial);
      assert.equal(await lab(key).locator('.css-lab__source code').textContent(), initialCode);
      assert.equal(await (await frame(key)).locator('#experiment').textContent(), initialCode);
      assert.equal(await lab(key).locator('.code-toolbar').count(), 0);
      assert.ok(await lab(key).locator('.css-lab__html pre').isVisible());
    }
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.waitForTimeout(150);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Page overflow at ${width}: ${route}`);
      const boxDiagram = page.locator('#chapter-06 .guide-figure img');
      await boxDiagram.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('#chapter-06 .guide-figure img')?.naturalWidth > 0);
      assert.ok((await boxDiagram.evaluate((img) => img.currentSrc)).endsWith(width <= 600 ? 'box-model-mobile.svg' : 'box-model.svg'));
      for (const handle of await page.locator('.css-lab iframe').elementHandles()) {
        const child = await handle.contentFrame();
        assert.equal(await child.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), (await handle.evaluate((el) => el.closest('[data-css-lab]').dataset.cssLab)) === 'journey' ? 'rgb(255, 255, 255)' : 'rgb(255, 248, 236)');
        assert.ok(await child.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `Clipped frame at ${width}: ${route}`);
        assert.ok(await child.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Horizontal frame overflow at ${width}: ${route} ${await child.locator('body').textContent()}`);
      }
      assert.ok(await page.locator('.css-lab input').evaluateAll((els) => els.every((el) => el.labels.length)));
      assert.ok(await page.locator('.css-lab button').evaluateAll((els) => els.every((el) => el.textContent.trim())));
      if (route === routes[0] && [1440, 320].includes(width)) {
        await page.addStyleTag({ content: 'body > header { visibility: hidden !important; }' });
        for (const key of ['selectors', 'inheritance', 'flow', 'box', 'grid', 'position']) await lab(key).screenshot({ path: `/tmp/codedge-css-rebuilt-${key}-${width}.png` });
        await page.addStyleTag({ content: 'body > header { visibility: visible !important; }' });
      }
    }
    // Language switching also translates generated controls and preview text.
    await choose('box', 'sizing', 'border-box');
    await page.locator('a.lang-switch').click();
    await page.waitForFunction((lang) => document.documentElement.lang === lang, route.startsWith('/it/') ? 'en' : 'it');
    await ready();
    assert.equal(await lab('box').locator('button[value="border-box"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await lab('selectors').locator('.css-lab__window-name').textContent(), route.startsWith('/it/') ? 'Welcome line and notice' : 'Benvenuto e avviso');
    assert.equal(await (await frame('rule')).locator('p').textContent(), route.startsWith('/it/') ? 'Bread and cakes, baked every morning.' : 'Pane e dolci, sfornati ogni mattina.');
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`PASS ${route}: fundamental concepts, all choices, visible HTML, reset, 4 widths, language switch, production CSP`);
  }
  const noJS = await browser.newContext({ javaScriptEnabled: false });
  const page = await noJS.newPage();
  for (const route of routes) {
    await page.goto(`${base}${route}`);
    assert.equal(await page.locator('.css-lab noscript').count(), 17);
    assert.ok(await page.locator('.css-lab noscript').first().isVisible());
    assert.ok(await page.locator('#chapter-04 pre .token.tag').count());
    assert.ok(await page.locator('#chapter-04 pre .token.property').count());
    const tagColor = await page.locator('#chapter-04 pre .token.tag').first().evaluate((el) => getComputedStyle(el).color);
    const propertyColor = await page.locator('#chapter-04 pre .token.property').first().evaluate((el) => getComputedStyle(el).color);
    assert.notEqual(tagColor, propertyColor);
  }
  await noJS.close();
  console.log('PASS explanations and fallback remain readable without JavaScript');
} finally {
  await browser.close();
  server.close();
}
