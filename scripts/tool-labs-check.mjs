// Run after npm run build. The DevTools, Git and GitHub guides let readers fix
// real errors and run commands: check in a real browser that every example
// answers the way its text says, in both languages.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { chromePath, serveDist } from './lib/serve-dist.mjs';

const { server, base } = await serveDist();
const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--no-sandbox'] });

// Steps Git must refuse, by position. Every other step has to work.
const REFUSED = { conflict: [0], pull: [6] };
const FINAL = {
  first: { files: 2, commits: 2 },
  daily: { files: 2, commits: 2 },
  branch: { files: 3, commits: 2 },
  merge: { files: 3, commits: 2 },
  conflict: { files: 2, commits: 4 },
  undo: { files: 2, commits: 1 },
  revert: { files: 2, commits: 3 },
  reflog: { files: 3, commits: 2 },
  push: { files: 2, commits: 2, online: 2 },
  pull: { files: 3, commits: 5, online: 5 },
  'pull-request': { files: 3, commits: 3, online: 3 },
};
const LABS = {
  git: ['first', 'daily', 'branch', 'merge', 'conflict', 'undo', 'revert', 'reflog', 'challenge'],
  github: ['push', 'pull', 'pull-request', 'challenge'],
};
const GOALS = { git: 4, github: 5 };

async function openGuide(route) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  await context.addInitScript(() => {
    if (window === window.top) localStorage.setItem('codedge:lang', location.pathname.startsWith('/it/') ? 'it' : 'en');
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => { if (error.stack?.includes('/assets/')) errors.push(error.message); });
  await page.goto(base + route);
  await page.waitForSelector(':is(.code-explorer, .git-lab).is-ready');
  return { context, page, errors };
}

async function checkWidths(page, route) {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(150);
    const wide = await page.evaluate(() => {
      if (document.documentElement.scrollWidth > innerWidth) return ['the page'];
      return [...document.querySelectorAll(':is(.git-lab, .tool-window, .code-explorer__btn)')]
        .filter((box) => box.clientWidth && box.scrollWidth > box.clientWidth + 1).map((box) => box.id || box.textContent.slice(0, 40));
    });
    assert.deepEqual(wide, [], `Overflow at ${width}: ${route}`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
}

async function switchLanguage(page, italian) {
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('a.lang-switch').click();
  await page.waitForFunction((lang) => document.documentElement.lang === lang, italian ? 'en' : 'it');
}

async function checkGitGuide(guide, route) {
  const { context, page, errors } = await openGuide(route);
  const italian = route.startsWith('/it/');
  const lab = (key) => page.locator(`#lab-${key}`);
  assert.deepEqual(await page.locator('.git-lab').evaluateAll((all) => all.map((el) => el.id.replace('lab-', ''))), LABS[guide]);

  const playSteps = async (key) => {
    const buttons = lab(key).locator('.git-lab__step button');
    for (let step = 0; step < await buttons.count(); step += 1) {
      await buttons.nth(step).click();
      const failed = await lab(key).locator('.git-lab__note').evaluate((note) => note.classList.contains('is-failed'));
      assert.equal(failed, (REFUSED[key] ?? []).includes(step), `${route} ${key}, step ${step + 1}: ${await lab(key).locator('.git-lab__note').textContent()}`);
    }
    assert.equal(await lab(key).locator('.git-lab__step:not(.is-done)').count(), 0, `${key}: steps left`);
    assert.deepEqual({
      files: await lab(key).locator('.git-lab__zone--desk .git-lab__file').count(),
      commits: await lab(key).locator('.git-lab__zone--archive .git-lab__commits li').count(),
      ...(FINAL[key].online && { online: await lab(key).locator('.git-lab__zone--online .git-lab__commits li').count() }),
    }, FINAL[key], `${route} ${key}: final picture`);
  };
  for (const key of LABS[guide].filter((name) => name !== 'challenge')) await playSteps(key);

  // The written solution reaches every goal; its comments stand for the buttons.
  const challenge = lab('challenge');
  const solution = (await page.locator('#chapter-challenge details pre').textContent()).trim().split('\n');
  let button = 0;
  for (const line of solution) {
    if (line.startsWith('#')) {
      await challenge.locator('.git-lab__step button').nth(button).click();
      button += 1;
    } else {
      await challenge.locator('.git-lab__prompt input').fill(line);
      await challenge.locator('.git-lab__prompt input').press('Enter');
    }
    assert.equal(await challenge.locator('.git-lab__note.is-failed').count(), 0, `${route} solution, ${line}: ${await challenge.locator('.git-lab__note').textContent()}`);
  }
  assert.equal(await challenge.locator('.git-lab__goals .is-done').count(), GOALS[guide], `${route}: goals`);

  await checkWidths(page, route);
  const [first] = LABS[guide];
  await lab(first).locator('.git-lab__restart').click();
  assert.equal(await lab(first).locator('.git-lab__step.is-done').count(), 0);

  await playSteps(first);
  await switchLanguage(page, italian);
  assert.equal(await lab(first).locator('.git-lab__step.is-done').count(), 0, 'A translated lab starts again');
  assert.equal(await lab(first).locator('.git-lab__zone--desk strong').textContent(), italian ? 'Desk' : 'Scrivania');
  await playSteps(first);
  assert.match(await lab(first).locator('.git-lab__zone--archive').textContent(), italian ? /First version|Add the/ : /Prima versione|Aggiungi/);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`PASS ${route}: every step, the challenge, 4 widths, language switch`);
}

async function checkDevToolsGuide(route) {
  const { context, page, errors } = await openGuide(route);
  const italian = route.startsWith('/it/');
  const say = (it, en) => (italian ? it : en);
  const explorer = (key) => page.locator(`#explorer-${key}`);
  const view = async (key, number) => {
    await explorer(key).scrollIntoViewIfNeeded();
    await explorer(key).locator(`.code-explorer__btn[data-piece="${number}"]`).click();
  };
  const until = async (read, expected, what) => {
    const matches = (value) => (expected instanceof RegExp ? expected.test(value) : value === expected);
    const deadline = Date.now() + 9000;
    let value;
    do {
      value = await read().catch((error) => error.message);
      if (matches(value)) return;
      await page.waitForTimeout(60);
    } while (Date.now() < deadline);
    assert.fail(`${route} ${what}: expected ${expected}, got ${value}`);
  };
  const logged = (key, expected, what) => until(async () => (await explorer(key).locator('.code-explorer__line').allTextContents()).join('|'), expected, `${key} ${what}`);
  const edit = async (key, from, to) => {
    const editor = explorer(key).locator('textarea');
    const code = await editor.inputValue();
    assert.ok(code.includes(from), `${key}: "${from}" is not in the code`);
    await editor.fill(code.replace(from, to));
  };
  const inside = (key) => explorer(key).frameLocator('iframe');
  const line = (number, text) => new RegExp(`^${say('Riga', 'Line')} ${number}: ${text}`);

  await view('console', 1);
  await logged('console', line(2, 'ReferenceError'), 'view 1');
  await edit('console', say('(prezz)', '(pric)'), say('(prezzo)', '(price)'));
  await logged('console', '20', 'view 1 fixed');
  await view('console', 2);
  await logged('console', line(2, 'TypeError.*null'), 'view 2');
  await edit('console', say('#cartello', '#board'), say('#insegna', '#sign'));
  await until(() => inside('console').locator('h3').textContent({ timeout: 500 }), say('Aperto', 'Open'), 'view 2 fixed');
  await view('console', 3);
  await logged('console', line(1, 'SyntaxError: missing'), 'view 3');
  await view('console', 4);
  await logged('console', '21', 'view 4');
  await edit('console', '"2"', '2');
  await logged('console', '3', 'view 4 fixed');

  const stops = say('fermate', 'stops');
  for (const [index, answer] of [say('Linea 12', 'Line 12'), '3', 'null'].entries()) {
    await view('ask', index + 1);
    await logged('ask', answer, `view ${index + 1}`);
  }
  await edit('ask', `"#${stops}")`, `".${stops}").children.length`);
  await logged('ask', '3', 'view 3 fixed');
  await view('ask', 4);
  await until(() => inside('ask').locator('h3').textContent({ timeout: 500 }), say('Linea 99', 'Line 99'), 'view 4');

  const button = inside('elements').locator('a');
  const style = (property) => button.evaluate((el, name) => getComputedStyle(el)[name], property);
  await view('elements', 1);
  await until(() => style('paddingLeft'), '4px', 'elements 1');
  await view('elements', 3);
  await until(() => style('backgroundColor'), 'rgba(0, 0, 0, 0)', 'elements 3');

  const slider = explorer('device').locator('input[type="range"]');
  const direction = () => inside('device').locator('div').evaluate((el) => getComputedStyle(el).flexDirection);
  await view('device', 3);
  await slider.fill('700');
  await until(direction, 'row', 'device wide');
  await slider.fill('400');
  await until(direction, 'column', 'device narrow');

  const total = () => inside('challenge').locator('p').textContent({ timeout: 500 });
  const press = async () => {
    await page.waitForTimeout(900);
    await inside('challenge').locator('button').click();
  };
  await view('challenge', 1);
  await press();
  await logged('challenge', /TypeError.*null/, 'first fault');
  await edit('challenge', say('#totalei', '#totals'), say('#totale', '#total'));
  await press();
  await until(total, say('Totale: 18 euro', 'Total: 18 euros'), 'second fault');
  await view('challenge', 2);
  await press();
  await inside('challenge').locator('button').click();
  await until(total, say('Totale: 16 euro', 'Total: 16 euros'), 'solution');

  await view('network', 2);
  assert.equal(await explorer('network').locator('.code-explorer__panel.is-active .is-bad').textContent(), '404');
  await checkWidths(page, route);
  await switchLanguage(page, italian);
  assert.equal(await explorer('network').locator('.code-explorer__btn[data-piece="2"]').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`PASS ${route}: every error and fix, 4 widths, language switch`);
}

async function checkWithoutJavaScript(route) {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(base + route);
  const shown = (selector) => page.locator(`${selector}:visible`).count();
  assert.equal(await shown('.code-explorer__explain'), await page.locator('.code-explorer__btn').count());
  assert.equal(await shown('.git-lab__step'), await page.locator('.git-lab__step').count());
  assert.equal(await shown(':is(.code-explorer__reset, .code-explorer__restart, .git-lab__restart, .git-lab__terminal)'), 0);
  await context.close();
  console.log(`PASS ${route}: readable without JavaScript`);
}

try {
  const guides = [
    ['/it/tutorial/browser-devtools/', checkDevToolsGuide],
    ['/tutorials/browser-devtools/', checkDevToolsGuide],
    ['/it/tutorial/git-pratico-senza-panico/', (route) => checkGitGuide('git', route)],
    ['/tutorials/git-without-panic/', (route) => checkGitGuide('git', route)],
    ['/it/tutorial/github-operativo/', (route) => checkGitGuide('github', route)],
    ['/tutorials/github-in-practice/', (route) => checkGitGuide('github', route)],
  ];
  await Promise.all(guides.flatMap(([route, check]) => [check(route), checkWithoutJavaScript(route)]));
} finally {
  await browser.close();
  server.close();
}
