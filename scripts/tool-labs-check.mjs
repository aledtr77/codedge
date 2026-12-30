// Run after npm run build. The DevTools, Git and GitHub guides let readers
// inspect a page and run commands: check in a real browser that every example
// answers the way its text says, in both languages. An argument limits the
// run to the routes that contain it.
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
  // Without the smooth scrolling, which can carry a button away from a click.
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.addInitScript(() => {
    if (window === window.top) localStorage.setItem('codedge:lang', location.pathname.startsWith('/it/') ? 'it' : 'en');
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => { if (error.stack?.includes('/assets/')) errors.push(error.message); });
  await page.goto(base + route);
  await page.waitForSelector(':is(.code-explorer, .git-lab, .devtools-lab).is-ready');
  return { context, page, errors };
}

async function checkWidths(page, route) {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(150);
    const wide = await page.evaluate(() => {
      if (document.documentElement.scrollWidth > innerWidth) return ['the page'];
      return [...document.querySelectorAll(':is(.git-lab, .tool-window, .code-explorer__btn, .dt-window, .dt-toolbar, .dt-bar)')]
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

// The windows do not depend on each other: a few pages share them out.
const DEVTOOLS_PAGES = 3;

async function playDevToolsWindows(route, turn) {
  const { context, page, errors } = await openGuide(route);
  page.setDefaultTimeout(8000);
  const italian = route.startsWith('/it/');
  const say = (it, en) => (italian ? it : en);

  // Everything a reader does in one window, by the names on the screen.
  const open = async (key) => {
    const root = page.locator(`#devtools-${key}`);
    await root.locator('.dt-browser').scrollIntoViewIfNeeded();
    const inside = root.frameLocator('iframe');
    const loaded = () => root.locator('.dt-viewport[aria-busy="false"]').waitFor();
    await loaded();
    const lab = {
      root, inside,
      tab: (name) => root.getByRole('tab', { name, exact: true }).click(),
      row: (text) => root.locator('.dt-row', { hasText: text }).first(),
      rule: (selector) => root.locator('.dt-rule', { has: page.getByText(`${selector} {`, { exact: true }) }).first(),
      property: (selector, name) => lab.rule(selector).locator('.dt-declaration', { has: page.getByText(name, { exact: true }) }),
      type: async (target, text, clicks = 1) => {
        await target.click({ clickCount: clicks });
        await root.locator('.dt-edit').fill(text);
        await root.locator('.dt-edit').press('Enter');
      },
      switchOff: (selector, name) => lab.property(selector, name).locator('input[type="checkbox"]').uncheck(),
      reload: async () => {
        await root.locator('.dt-browser__bar').getByRole('button', { name: say('Ricarica', 'Reload') }).click();
        await loaded();
      },
      ask: async (code, answer) => {
        await root.locator('.dt-prompt__field').fill(code);
        await root.locator('.dt-prompt__field').press('Enter');
        await root.locator('.dt-line--answer', { hasText: answer }).last().waitFor();
      },
      pauseAtSeven: async () => {
        await root.getByRole('button', { name: 'Breakpoint, line 7', exact: true }).click();
        // The page is another process: an answer proves the breakpoint got there.
        await lab.tab('Console');
        await lab.ask('7', '7');
        await inside.locator('button').click();
        await root.locator('.dt-code .is-paused').waitFor();
      },
      style: (selector, name) => inside.locator(selector).first().evaluate((el, property) => getComputedStyle(el)[property], name),
      until: async (read, expected) => {
        const deadline = Date.now() + 6000;
        let value;
        do {
          value = await read();
          if (value === expected) return;
          await page.waitForTimeout(50);
        } while (Date.now() < deadline);
        assert.fail(`${route} ${key}: expected ${expected}, got ${value}`);
      },
      finished: async () => {
        await lab.until(() => root.locator('[data-goal]:not(.is-done)').evaluateAll((all) => all.map((goal) => goal.dataset.goal).join()), '');
      },
    };
    return lab;
  };
  const cls = (it, en) => `.${say(it, en)}`;
  const button = cls('pulsante', 'button');
  const photo = say('treno.jpg', 'train.jpg');

  const scenes = {
    open: async (lab) => {
      await lab.inside.locator('h1').click({ button: 'right' });
      await lab.root.getByRole('menuitem', { name: say('Ispeziona', 'Inspect') }).click();
      assert.match(await lab.root.locator('.dt-row[aria-selected="true"]').textContent(), /<h1/);
      await lab.tab('Network');
      await lab.root.getByRole('button', { name: 'Close DevTools' }).click();
      assert.equal(await lab.root.locator('.dt-tools').isVisible(), false);
    },
    elements: async (lab) => {
      await lab.row('<ul').locator('.dt-arrow').click();
      assert.equal(await lab.root.locator('.dt-row', { hasText: '<li>' }).count(), 3);
      await lab.root.getByRole('button', { name: /Select an element/ }).click();
      await lab.inside.locator('img').click();
      await lab.row('<img').and(lab.root.locator('[aria-selected="true"]')).waitFor();
      await lab.type(lab.row('<h1').locator('.dt-text'), 'Test', 2);
      await lab.until(() => lab.inside.locator('h1').textContent(), 'Test');
    },
    styles: async (lab) => {
      await lab.type(lab.property(button, 'padding').locator('.dt-declaration__value'), '12px 24px');
      await lab.until(() => lab.style('button', 'paddingLeft'), '24px');
      await lab.switchOff(button, 'background-color');
      await lab.until(async () => await lab.style('button', 'backgroundColor') === 'rgb(30, 58, 95)', false);
      await lab.reload();
      await lab.until(() => lab.style('button', 'paddingLeft'), '4px');
    },
    struck: async (lab) => {
      const lost = lab.property(button, 'color');
      const isLost = () => lost.evaluate((line) => line.classList.contains('is-lost'));
      await lab.until(isLost, true);
      await lab.switchOff(`.menu ${button}`, 'color');
      await lab.until(isLost, false);
      await lab.until(() => lab.style('button', 'color'), 'rgb(255, 255, 255)');
      await lab.type(lab.property(button, 'bordr-radius').locator('.dt-property'), 'border-radius');
      await lab.until(() => lab.style('button', 'borderTopLeftRadius'), '8px');
      assert.equal(await lab.root.locator('.dt-invalid').count(), 0);
    },
    box: async (lab) => {
      assert.match(await lab.root.locator('.dt-box--padding').textContent(), /10.*24.*24.*10/);
      await lab.root.locator('.dt-box--padding > .dt-box__top').hover();
      await lab.root.locator('.dt-box--margin > .dt-box__bottom').hover();
      await lab.tab('Styles');
      await lab.type(lab.property(button, 'margin-bottom').locator('.dt-declaration__value'), '0');
      await lab.until(() => lab.style('button', 'marginBottom'), '0px');
    },
    device: async (lab) => {
      await lab.root.getByRole('button', { name: 'Toggle device toolbar' }).click();
      await lab.root.getByLabel('Dimensions').selectOption('phone');
      await lab.until(() => lab.style('h1', 'fontSize'), '18px');
      const tooWide = () => lab.inside.locator('html').evaluate((el) => el.scrollWidth > innerWidth);
      assert.equal(await tooWide(), true);
      await lab.switchOff(cls('orari', 'times'), 'width');
      await lab.until(tooWide, false);
    },
    errors: async (lab) => {
      const line = lab.root.locator('.dt-line--error');
      assert.match(await line.textContent(), /Uncaught TypeError.*null/);
      assert.equal((await lab.root.locator('.dt-count').textContent()).trim(), '1');
      await line.getByRole('button', { name: 'script.js:4' }).click();
      assert.match(await lab.root.locator('.dt-code .is-marked').textContent(), /^4.*textContent/);
      await lab.tab('Console');
      await lab.ask(say('document.querySelector("#avviso")', 'document.querySelector("#notice")'), '<p id=');
    },
    ask: async (lab) => {
      await lab.ask('document.querySelector("h1").textContent', say("'Orari dei treni'", "'Train times'"));
      await lab.ask('document.querySelectorAll("li").length', '3');
      await lab.ask(say('document.querySelector("#fermate")', 'document.querySelector("#stops")'), 'null');
      await lab.ask('let n = 4; n * 2', '8');
      await lab.ask('n + 1', '5');
    },
    network: async (lab) => {
      assert.equal(await lab.root.locator('.dt-network tbody tr').count(), 0);
      await lab.reload();
      await lab.root.locator('.dt-status', { hasText: 'Finish' }).waitFor();
      await lab.root.locator('.dt-network tbody .is-bad .dt-name').click();
      assert.match(await lab.root.locator('.dt-headers').first().textContent(), /jpeg.*404 Not Found/);
      await lab.tab('Elements');
      await lab.type(lab.row('<img').locator('.dt-value').first(), photo, 2);
      await lab.until(() => lab.inside.locator('img').evaluate((img) => img.naturalWidth > 0), true);
      await lab.tab('Network');
      await lab.inside.locator('button').click();
      await lab.root.locator('.dt-name', { hasText: '.json' }).click();
      await lab.tab('Response');
      assert.match(await lab.root.locator('.dt-network__view').textContent(), /20/);
      await lab.until(() => lab.inside.locator('p').textContent(), say('Bologna: 20 euro', 'Leeds: 20 euros'));
    },
    cache: async (lab) => {
      const color = () => lab.style('button', 'backgroundColor');
      await lab.reload();
      await lab.until(color, 'rgb(30, 58, 95)');
      await lab.root.locator('td', { hasText: '(memory cache)' }).first().waitFor();
      await lab.root.getByLabel('Disable cache').check();
      await lab.reload();
      await lab.until(color, 'rgb(31, 138, 76)');
    },
    storage: async (lab) => {
      const color = () => lab.style('body', 'backgroundColor');
      await lab.until(color, 'rgb(27, 36, 48)');
      await lab.root.getByRole('button', { name: 'Cookies' }).click();
      await lab.root.getByRole('button', { name: 'Local storage' }).click();
      const value = lab.root.getByRole('button', { name: say('scuro', 'dark'), exact: true });
      await value.click();
      await lab.type(value, say('chiaro', 'light'));
      await lab.reload();
      await lab.until(color, 'rgba(0, 0, 0, 0)');
      await lab.root.getByRole('button', { name: 'Storage', exact: true }).click();
      await lab.root.getByRole('button', { name: 'Clear site data' }).click();
      await lab.reload();
      await lab.until(() => lab.inside.locator('p').textContent(), say('Da dove parti?', 'Where are you leaving from?'));
    },
    sources: async (lab) => {
      const total = lab.inside.locator(say('#totale', '#total'));
      await lab.inside.locator('button').click();
      await lab.until(() => total.textContent(), say('Totale: 25 euro', 'Total: 25 euros'));
      await lab.pauseAtSeven();
      assert.match(await lab.root.locator('.dt-code .is-paused').textContent(), /^7/);
      await lab.root.getByRole('button', { name: /^Step over/ }).click();
      await lab.root.locator('.dt-scope', { hasText: say('totale: 25', 'total: 25') }).waitFor();
      await lab.tab('Console');
      await lab.ask(say('prezzo - sconto', 'price - discount'), '15');
      await lab.tab('Sources');
      await lab.root.getByRole('button', { name: /^Step out/ }).click();
      // The panel moves to the caller's line only once the page answers.
      await lab.root.locator('.dt-code .is-paused', { hasText: /^13/ }).waitFor();
      await lab.root.getByRole('button', { name: /^Resume/ }).click();
      await lab.root.locator('.dt-paused').waitFor({ state: 'detached' });
    },
    lighthouse: async (lab) => {
      await lab.root.getByRole('button', { name: 'Analyze page load' }).click();
      await lab.root.locator('.dt-audits summary').first().click();
      assert.equal(await lab.root.locator('.dt-gauge').count(), 4);
    },
    challenge: async (lab) => {
      await lab.tab('Elements');
      await lab.row('<button').click();
      await lab.switchOff(`p + ${button}`, 'color');
      await lab.until(() => lab.style('button', 'color'), 'rgb(255, 255, 255)');
      await lab.type(lab.row('<img').locator('.dt-value').first(), photo, 2);
      await lab.tab('Sources');
      await lab.pauseAtSeven();
      await lab.root.getByRole('button', { name: /^Step over/ }).click();
    },
  };
  assert.deepEqual(await page.locator('.devtools-lab').evaluateAll((all) => all.map((lab) => lab.dataset.scene)), Object.keys(scenes));
  for (const [key, play] of Object.entries(scenes).filter((_, index) => index % DEVTOOLS_PAGES === turn)) {
    const lab = await open(key);
    await play(lab).catch((error) => { throw new Error(`${route} ${key}: ${error.message}`, { cause: error }); });
    await lab.finished();
  }
  assert.deepEqual(errors, []);
  await context.close();
}

async function checkDevToolsGuide(route) {
  await Promise.all(Array.from({ length: DEVTOOLS_PAGES }, (_, turn) => playDevToolsWindows(route, turn)));

  const { context, page, errors } = await openGuide(route);
  const italian = route.startsWith('/it/');
  await page.locator('#devtools-elements .dt-browser').scrollIntoViewIfNeeded();
  await page.locator('#devtools-elements .dt-tree .dt-dots').first().waitFor();
  // Windows start on their own as they get close: that must not move the guide.
  await page.locator('#devtools-struck').evaluate((lab) => {
    scrollTo({ top: lab.getBoundingClientRect().top + scrollY - innerHeight - 200, behavior: 'instant' });
  });
  const before = await page.evaluate(() => scrollY);
  await page.locator('#devtools-struck .dt-row[aria-selected="true"]').waitFor({ state: 'attached' });
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => scrollY), before, `${route}: a window scrolled the guide`);
  await checkWidths(page, route);
  await switchLanguage(page, italian);
  assert.equal(await page.locator('.devtools-lab .is-done').count(), 0, 'A translated window starts again');
  await page.locator('#devtools-elements .dt-browser').scrollIntoViewIfNeeded();
  await page.frameLocator('#devtools-elements iframe').getByText(italian ? 'Train times' : 'Orari dei treni').waitFor();
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`PASS ${route}: every goal in every window, 4 widths, language switch`);
}

async function checkWithoutJavaScript(route) {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(base + route);
  const shown = (selector) => page.locator(`${selector}:visible`).count();
  assert.equal(await shown('.code-explorer__explain'), await page.locator('.code-explorer__btn').count());
  assert.equal(await shown('.git-lab__step'), await page.locator('.git-lab__step').count());
  assert.equal(await shown('.devtools-lab__fallback'), await page.locator('.devtools-lab').count());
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
  const wanted = guides.filter(([route]) => !process.argv[2] || route.includes(process.argv[2]));
  await Promise.all(wanted.flatMap(([route, check]) => [check(route), checkWithoutJavaScript(route)]));
} finally {
  await browser.close();
  server.close();
}
