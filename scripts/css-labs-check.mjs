// Run after npm run build. The CSS guide tells readers what each example does and
// what happens if they edit it: check those promises in a real browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromePath, DIST, serveDist } from './lib/serve-dist.mjs';

const { server, base } = await serveDist();
const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--no-sandbox'] });
const csp = readFileSync(`${DIST}/_headers`, 'utf8').match(/Content-Security-Policy: (.+)/)[1];
const EXAMPLES = ['how', 'rule', 'selectors', 'cascade', 'inheritance', 'flow', 'box', 'units', 'text', 'states', 'flex', 'grid', 'media', 'position', 'variables', 'motion'];
const orange = 'rgb(255, 165, 0)';
const skyblue = 'rgb(135, 206, 235)';
const text = 'rgb(229, 231, 235)';
const link = 'rgb(125, 211, 252)';

async function checkGuide(route) {
  const italian = route.startsWith('/it/');
  const card = italian ? '.tazza' : '.mug';
  const shop = italian ? '.vetrina' : '.shelf';
  const notice = italian ? '.avviso' : '.notice';
  const badge = italian ? '.novita' : '.badge';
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
  const ready = () => page.waitForFunction((count) => {
    const frames = [...document.querySelectorAll('.code-explorer.is-ready iframe')];
    return frames.length === count && frames.every((frame) => frame.contentDocument?.getElementById('reader-css') && frame.contentDocument.body.children.length);
  }, EXAMPLES.length);
  await ready();
  assert.deepEqual(await page.locator('.code-explorer').evaluateAll((all) => all.map((el) => el.id.replace('explorer-', ''))), EXAMPLES);

  const explorer = (key) => page.locator(`#explorer-${key}`);
  const editor = (key) => explorer(key).locator('textarea');
  const view = (key, number) => explorer(key).locator(`.code-explorer__btn[data-piece="${number}"]`).click();
  const frame = async (key) => (await explorer(key).locator('iframe').elementHandle()).contentFrame();
  const css = async (key, selector, property) => (await frame(key)).locator(selector).evaluateAll((els, name) => els.map((el) => getComputedStyle(el)[name]), property);
  const rects = async (key, selector) => (await frame(key)).locator(selector).evaluateAll((els) => els.map((el) => {
    const { x, y, right, bottom, width, height } = el.getBoundingClientRect();
    return { x, y, right, bottom, width, height };
  }));
  const edit = async (key, from, to) => {
    const before = await editor(key).inputValue();
    assert.ok(before.includes(from), `${key}: "${from}" is not in the code`);
    await editor(key).fill(before.replace(from, to));
  };
  // The browser applies :hover with the next frame, not when the mouse moves.
  const hovered = async (key, property, expected) => {
    const deadline = Date.now() + 5000;
    let value;
    do {
      await (await frame(key)).locator('button').hover();
      value = await css(key, 'button', property);
      if (value[0] === expected) return;
      await page.waitForTimeout(50);
    } while (Date.now() < deadline);
    assert.deepEqual(value, [expected], `${key}: ${property} on hover`);
  };
  const measured = (key) => explorer(key).locator('.code-explorer__measure output').textContent();
  const resize = (key, width) => explorer(key).locator('input[type="range"]').fill(String(width));
  const columns = async (key) => (await css(key, shop, 'gridTemplateColumns'))[0].split(' ').length;

  // Typing with a real keyboard reaches the preview, and restoring undoes it.
  await editor('how').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\nh3 { color: orange; }');
  assert.deepEqual(await css('how', 'h3', 'color'), [orange]);
  assert.equal(await (await frame('how')).evaluate(() => getComputedStyle(document.querySelector('a')).color), link);
  await explorer('how').locator('.code-explorer__reset').click();
  assert.deepEqual(await css('how', 'h3', 'color'), [text]);
  assert.ok(await explorer('how').locator('.code-explorer__reset').isDisabled());
  await view('how', 3);
  await (await frame('how')).locator('a').click();
  assert.ok(await (await frame('how')).locator('h3').count(), 'A preview link must stay inside the preview');

  await view('rule', 3);
  assert.deepEqual(await css('rule', 'p', 'fontSize'), ['16px']);
  await view('rule', 4);
  assert.deepEqual(await css('rule', 'p', 'color'), [text]);
  await edit('rule', 'orange', 'orange;');
  assert.deepEqual([await css('rule', 'p', 'color'), await css('rule', 'p', 'fontSize')], [[orange], ['24px']]);

  for (const [number, expected] of [[1, [orange, orange, orange]], [2, [text, orange, text]], [3, [text, text, orange]], [4, [text, text, text]]]) {
    await view('selectors', number);
    assert.deepEqual(await css('selectors', 'p', 'color'), expected);
  }
  await edit('selectors', notice.slice(1), notice);
  assert.deepEqual(await css('selectors', 'p', 'color'), [text, orange, text]);

  for (const [number, expected] of [[1, [skyblue, skyblue]], [2, [orange, skyblue]], [3, [skyblue, skyblue]], [4, [skyblue]]]) {
    await view('cascade', number);
    assert.deepEqual(await css('cascade', 'p', 'color'), expected);
  }
  await edit('cascade', `${notice} {`, `${card} ${notice} {`);
  assert.deepEqual(await css('cascade', 'p', 'color'), [orange]);

  assert.deepEqual(await css('inheritance', 'h3, p', 'color'), [orange, orange]);
  await view('inheritance', 2);
  assert.deepEqual(await css('inheritance', 'h3, p', 'borderTopWidth'), ['0px', '0px']);
  await view('inheritance', 3);
  assert.deepEqual(await css('inheritance', 'h3, p', 'color'), [skyblue, orange]);
  await view('inheritance', 4);
  assert.deepEqual(await css('inheritance', 'a', 'color'), [link]);
  await edit('inheritance', '/* ', '');
  await edit('inheritance', ' */', '');
  assert.deepEqual(await css('inheritance', 'a', 'color'), [orange]);

  assert.notEqual(await measured('flow'), '110px');
  await view('flow', 2);
  assert.equal(await measured('flow'), '110px');
  let labels = await rects('flow', 'span');
  assert.ok(labels[1].y > labels[0].y);
  await view('flow', 3);
  labels = await rects('flow', 'span');
  assert.equal(labels[1].y, labels[0].y);
  await view('flow', 4);
  assert.equal(await measured('flow'), '0px');

  await view('box', 3);
  const [upper, lower] = await rects('box', card);
  assert.equal(lower.y - upper.bottom, 24);
  await view('box', 4);
  assert.equal(await measured('box'), '244px');
  await edit('box', 'width: 200px;', 'width: 200px;\n  box-sizing: border-box;');
  assert.equal(await measured('box'), '200px');

  for (const [number, narrow, wide] of [[1, '500px', '500px'], [2, '262px', '614px'], [3, '328px', '500px']]) {
    await view('units', number);
    await resize('units', 360);
    assert.equal(await measured('units'), narrow);
    await resize('units', 800);
    assert.equal(await measured('units'), wide);
  }
  await view('units', 4);
  await resize('units', 300);
  const spills = async () => (await frame('units')).locator(card).evaluate((el) => el.scrollHeight > el.clientHeight);
  assert.ok(await spills());
  await edit('units', 'height', 'min-height');
  assert.equal(await spills(), false);

  const loose = (await rects('text', 'p'))[0].width;
  await view('text', 2);
  assert.ok((await rects('text', 'p'))[0].width < loose);

  await hovered('states', 'backgroundColor', orange);
  await view('states', 3);
  await (await frame('states')).locator('button').click();
  await page.keyboard.press('Tab');
  assert.deepEqual(await css('states', 'a', 'outlineWidth'), ['3px']);
  assert.deepEqual(await css('states', 'a', 'outlineStyle'), ['solid']);
  await view('states', 4);
  await (await frame('states')).locator('button').click();
  await page.keyboard.press('Tab');
  assert.deepEqual(await css('states', 'a', 'outlineStyle'), ['none']);

  const rows = async () => new Set((await rects('flex', 'a')).map(({ y }) => y)).size;
  const menuStart = (await rects('flex', 'a')).at(-1).right;
  assert.equal(await rows(), 1);
  await view('flex', 2);
  assert.ok((await rects('flex', 'a')).at(-1).right > menuStart);
  await view('flex', 3);
  assert.equal(await rows(), 1);
  await edit('flex', 'display: flex;', 'display: flex;\n  flex-direction: column;');
  assert.equal(await rows(), 3);
  await view('flex', 4);
  assert.equal(await rows(), 3);

  assert.equal(await columns('grid'), 2);
  await view('grid', 2);
  const [first, second] = (await css('grid', shop, 'gridTemplateColumns'))[0].split(' ').map(parseFloat);
  assert.ok(Math.abs(first - second * 2) < 0.1);
  await view('grid', 3);
  assert.equal(await columns('grid'), 3);
  await edit('grid', '90px', '150px');
  assert.equal(await columns('grid'), 2);
  await view('grid', 4);
  const beyondEdge = async () => (await rects('grid', card)).some(({ right }) => right > 400);
  assert.ok(await beyondEdge());
  await edit('grid', '200px 200px 200px', '1fr 1fr 1fr');
  assert.equal(await beyondEdge(), false);

  for (const [number, width, expected] of [[1, 800, 1], [2, 590, 1], [2, 600, 2], [3, 440, 1], [3, 450, 2], [3, 700, 4], [4, 800, 1]]) {
    await view('media', number);
    await resize('media', width);
    assert.equal(await columns('media'), expected, `media view ${number} at ${width}px`);
  }

  const headingTop = (await rects('position', 'h3'))[0].y;
  await view('position', 2);
  assert.equal((await rects('position', 'h3'))[0].y, headingTop);
  await view('position', 3);
  assert.ok((await rects('position', 'h3'))[0].y < headingTop);
  const offset = async () => (await rects('position', badge))[0].y - (await rects('position', card))[0].y;
  assert.equal(await offset(), 8);
  await view('position', 4);
  assert.equal((await rects('position', badge))[0].y, 8);
  await edit('position', `${card} {`, `${card} {\n  position: relative;`);
  assert.equal(await offset(), 8);

  await view('variables', 2);
  await edit('variables', 'orange', 'skyblue');
  assert.deepEqual([await css('variables', 'h3', 'color'), await css('variables', card, 'borderTopColor')], [[skyblue], [skyblue]]);
  await view('variables', 3);
  assert.deepEqual([await css('variables', 'h3', 'color'), await css('variables', card, 'borderTopColor')], [[skyblue], [orange]]);
  await view('variables', 4);
  assert.deepEqual(await css('variables', 'h3', 'color'), [text]);

  await view('motion', 4);
  assert.deepEqual(await css('motion', 'button', 'transitionDuration'), ['0s']);
  await hovered('motion', 'transitionDuration', '0.3s');

  // Each view shows one code sample and one explanation, and nothing is cut off.
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(150);
    for (const key of EXAMPLES) {
      const views = await explorer(key).evaluate((el) => [...el.querySelectorAll('.code-explorer__btn')].map((choice) => {
        choice.click();
        const area = el.querySelector('textarea');
        const root = el.querySelector('iframe').contentDocument.documentElement;
        return {
          panels: [...el.querySelectorAll('.code-explorer__panel')].filter((panel) => panel.offsetHeight).length,
          code: area.scrollHeight <= area.clientHeight + 1,
          preview: root.scrollWidth <= root.clientWidth + 1,
        };
      }));
      assert.equal(views.length, 4);
      views.forEach(({ panels, code, preview }, index) => {
        const where = `${key} ${index + 1} at ${width}`;
        assert.equal(panels, 2, `Visible panels: ${where}`);
        assert.ok(code, `Cut code: ${where}`);
        const meantToOverflow = (key === 'grid' && index === 3) || (key === 'units' && index === 0);
        assert.ok(preview || meantToOverflow, `Preview overflow: ${where}`);
      });
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Page overflow at ${width}: ${route}`);
    const diagram = page.locator('#chapter-06 .guide-figure img');
    await diagram.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('#chapter-06 .guide-figure img').naturalWidth > 0);
    assert.ok((await diagram.evaluate((img) => img.currentSrc)).endsWith(width <= 600 ? 'box-model-mobile.svg' : 'box-model.svg'));
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await view('box', 4);
  await page.locator('a.lang-switch').click();
  await page.waitForFunction((lang) => document.documentElement.lang === lang, italian ? 'en' : 'it');
  await ready();
  assert.equal(await explorer('box').locator('[data-piece="4"].code-explorer__btn').getAttribute('aria-pressed'), 'true');
  assert.equal(await measured('box'), '244px');
  assert.ok((await editor('box').inputValue()).startsWith(italian ? '.mug' : '.tazza'));
  assert.equal(await (await frame('rule')).locator('p').textContent(), italian ? 'Welcome to the cooking course.' : 'Benvenuti al corso di cucina.');
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`PASS ${route}: every promised result, live editing, restore, 4 widths, language switch, production CSP`);
}

async function checkWithoutJavaScript(route) {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${base}${route}`);
  assert.equal(await page.locator('.code-explorer__explain:visible').count(), EXAMPLES.length * 4);
  assert.equal(await page.locator('.code-explorer__code:visible').count(), EXAMPLES.length * 4);
  assert.equal(await page.locator('.code-explorer__reset:visible').count(), 0);
  await context.close();
  console.log(`PASS ${route}: code and explanations readable without JavaScript`);
}

try {
  const routes = ['/it/tutorial/css-fondamentali/', '/tutorials/css-fundamentals/'];
  await Promise.all(routes.flatMap((route) => [checkGuide(route), checkWithoutJavaScript(route)]));
} finally {
  await browser.close();
  server.close();
}
