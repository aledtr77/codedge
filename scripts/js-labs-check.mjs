// Run after npm run build. The JavaScript guide tells readers what each example
// does and how to fix each trap: check those promises in a real browser, with
// the production headers around the page that runs reader code.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { chromePath, serveDist } from './lib/serve-dist.mjs';

const { server, base } = await serveDist();
const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--no-sandbox'] });

// What the console shows in each view, one list when both
// languages agree. A regular expression is for messages worded by the browser.
const CONSOLE = {
  steps: [
    { it: ['Esco di casa'], en: ['I leave home'] },
    { it: ['Esco di casa', 'Giro a destra', 'Prendo l’autobus'], en: ['I leave home', 'I turn right', 'I catch the bus'] },
    { it: ['Esco di casa', 'Prendo l’autobus'], en: ['I leave home', 'I catch the bus'] },
    { it: [/^Riga 2: SyntaxError/], en: [/^Line 2: SyntaxError/] },
  ],
  types: [['string', 'number'], ['true', 'boolean'], ['undefined', 'null'], ['105']],
  text: [
    { it: ['Treno per Bologna, ore 8:30'], en: ['Train to Bologna, at 8:30'] },
    { it: ['Treno per Bologna, ore 8:30'], en: ['Train to Bologna, at 8:30'] },
    ['7', 'BOLOGNA', 'true'],
    { it: ['Treno per ${citta}'], en: ['Train to ${city}'] },
  ],
  operators: [['6', '14', '1'], ['false', 'true', 'true'], ['false', 'true', 'true'], ['true', 'false']],
  choices: [
    { it: ['Prendi la giacca', 'Esci di casa'], en: ['Take a jacket', 'Leave home'] },
    { it: ['Basta una maglietta'], en: ['A T-shirt is enough'] },
    { it: ['Maglietta'], en: ['T-shirt'] },
    { it: ['Si sta bene'], en: ['Nice weather'] },
  ],
  functions: [
    { it: ['Scaldo l’acqua', 'Caffè pronto', 'Scaldo l’acqua', 'Caffè pronto'], en: ['Heating the water', 'Coffee ready', 'Heating the water', 'Coffee ready'] },
    { it: ['Caffè: ecco qui', 'Cioccolata: ecco qui'], en: ['Coffee: here you are', 'Hot chocolate: here you are'] },
    { it: ['Resto: 2 euro'], en: ['Change: 2 euros'] },
    { it: ['Resto: undefined euro'], en: ['Change: undefined euros'] },
  ],
  scope: [
    { it: ['blu'], en: ['blue'] },
    { it: ['Dalla cucina: sul mobile', 'Dalla camera: sul mobile'], en: ['From the kitchen: on the shelf', 'From the bedroom: on the shelf'] },
    ['1', '2'],
    { it: [/^Riga 6: ReferenceError: tazza is not defined/], en: [/^Line 6: ReferenceError: cup is not defined/] },
  ],
  arrays: [
    { it: ['latte', 'riso', '3'], en: ['milk', 'rice', '3'] },
    { it: ['["latte", "mele", "riso"]', '["latte", "mele"]'], en: ['["milk", "apples", "rice"]', '["milk", "apples"]'] },
    ['true', 'false', '2'],
    ['undefined'],
  ],
  methods: [['[2, 6, 4, 10]', '[4, 12, 8, 20]'], ['[4, 8]'], ['12'], ['[12, 20, 4, 8]']],
  objects: [
    { it: ['Napoli', '19'], en: ['Naples', '19'] },
    { it: ['{ da: "Roma", a: "Napoli", prezzo: 15, posto: "4B" }'], en: ['{ from: "Rome", to: "Naples", price: 15, seat: "4B" }'] },
    { it: ['Napoli: 19 euro', 'Firenze: 25 euro'], en: ['Naples: 19 euros', 'Florence: 25 euros'] },
    { it: ['undefined', /^Riga 4: TypeError/], en: ['undefined', /^Line 4: TypeError/] },
  ],
  copies: [
    ['5', '8'],
    { it: ['["divano", "lampada"]'], en: ['["sofa", "lamp"]'] },
    { it: ['["divano"]', '["divano", "lampada"]'], en: ['["sofa"]', '["sofa", "lamp"]'] },
    { it: ['["cucina", "bagno"]'], en: ['["kitchen", "bathroom"]'] },
  ],
  classes: [
    ['5'],
    { it: ['Bicicletta { colore: "rossa", km: 5 }'], en: ['Bicycle { colour: "red", km: 5 }'] },
    ['5 12'],
    { it: [/^Riga 7: TypeError.*new/], en: [/^Line 7: TypeError.*new/] },
  ],
  errors: [
    { it: [/^Riga 3: ReferenceError: cita/], en: [/^Line 3: ReferenceError: citi/] },
    { it: [/^Riga 3: Error: Le monete non bastano/], en: [/^Line 3: Error: Not enough coins/] },
    { it: ['Problema: Le monete non bastano', 'Avanti il prossimo'], en: ['Problem: Not enough coins', 'Next, please'] },
    { it: ['Tutto bene'], en: ['All good'] },
  ],
  time: [
    { it: ['Avvio la lavatrice', 'Intanto leggo un libro', 'Lavaggio finito'], en: ['I start the washing machine', 'Meanwhile I read a book', 'Washing finished'] },
    { it: ['Avvio la lavatrice', 'Stendo i panni'], en: ['I start the washing machine', 'I hang out the clothes'] },
    { it: ['Avvio lavatrice e forno', 'Tutti e due pronti'], en: ['I start the washing machine and the oven', 'Both ready'] },
    { it: ['Avvio la lavatrice', 'Stendo i panni'], en: ['I start the washing machine', 'I hang out the clothes'] },
  ],
};
const EXPLORERS = ['how', 'steps', 'variables', 'types', 'text', 'operators', 'choices', 'functions', 'scope', 'arrays', 'loops', 'methods', 'objects', 'copies', 'dom', 'events', 'forms', 'classes', 'errors', 'time', 'fetch', 'storage', 'challenge'];

async function checkGuide(route) {
  const italian = route.startsWith('/it/');
  const say = (it, en) => (italian ? it : en);
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  await context.addInitScript(() => {
    if (window === window.top) localStorage.setItem('codedge:lang', location.pathname.startsWith('/it/') ? 'it' : 'en');
  });
  const page = await context.newPage();
  const pageErrors = [];
  // Reader code fails on purpose inside the frame; the guide itself must not.
  page.on('pageerror', (error) => { if (error.stack?.includes('/assets/')) pageErrors.push(error.message); });
  await page.goto(base + route);
  await page.waitForSelector('.code-explorer.is-ready');
  assert.deepEqual(await page.locator('.code-explorer').evaluateAll((all) => all.map((el) => el.id.replace('explorer-', ''))), EXPLORERS);

  const explorer = (key) => page.locator(`#explorer-${key}`);
  const editor = (key) => explorer(key).locator('textarea');
  const inside = (key) => explorer(key).frameLocator('iframe');
  const lines = (key) => explorer(key).locator('.code-explorer__line').allTextContents();
  const view = async (key, number) => {
    await explorer(key).scrollIntoViewIfNeeded();
    await explorer(key).locator(`.code-explorer__btn[data-piece="${number}"]`).click();
  };
  const until = async (read, matches, what) => {
    const deadline = Date.now() + 9000;
    let value;
    do {
      value = await read().catch((error) => error.message);
      if (matches(value)) return;
      await page.waitForTimeout(60);
    } while (Date.now() < deadline);
    assert.fail(`${route} ${what}: got ${JSON.stringify(value)}`);
  };
  const logged = (key, expected, what = '') => until(() => lines(key), (got) => got.length === expected.length
    && expected.every((item, index) => (item instanceof RegExp ? item.test(got[index]) : item === got[index])), `${key} ${what} console, expected ${expected}`);
  const shown = (key, selector, expected) => until(
    () => inside(key).locator(selector).first().textContent({ timeout: 500 }), (got) => got === expected, `${key} ${selector}, expected "${expected}"`);
  const edit = async (key, from, to) => {
    const before = await editor(key).inputValue();
    assert.ok(before.includes(from), `${key}: "${from}" is not in the code`);
    await editor(key).fill(before.replace(from, to));
  };
  // The frame is replaced after the typing pause: wait for the edited run.
  const settle = () => page.waitForTimeout(900);

  for (const [key, views] of Object.entries(CONSOLE)) {
    for (const [index, expected] of views.entries()) {
      await view(key, index + 1);
      await logged(key, expected[italian ? 'it' : 'en'] ?? expected, `view ${index + 1}`);
    }
  }

  // Every trap ends with a fix: apply it and see it work.
  const fixes = [
    ['steps', say('destra)', 'right)'), say('destra")', 'right")'), 3],
    ['types', say('prezzo +', 'price +'), say('Number(prezzo) +', 'Number(price) +'), ['15']],
    ['functions', say('  monete -', '  coins -'), say('  return monete -', '  return coins -'), [say('Resto: 2 euro', 'Change: 2 euros')]],
    ['methods', 'sort()', 'sort((a, b) => a - b)', ['[4, 8, 12, 20]']],
    ['objects', say('sconto.valore', 'discount.value'), say('sconto?.valore', 'discount?.value'), ['undefined', 'undefined']],
    ['copies', say('{ ...casa }', '{ ...home }'), say('structuredClone(casa)', 'structuredClone(home)'), [say('["cucina"]', '["kitchen"]')]],
    ['classes', say('= Bicicletta', '= Bicycle'), say('= new Bicicletta', '= new Bicycle'), [say('rossa', 'red')]],
  ];
  for (const [key, from, to, expected] of fixes) {
    await view(key, 4);
    await edit(key, from, to);
    if (typeof expected === 'number') await until(() => lines(key), (got) => got.length === expected, `${key} fixed`);
    else await logged(key, expected, 'fixed');
  }

  const lamp = say('#luce', '#light');
  const wallSwitch = say('#interruttore', '#wall-switch');
  await view('how', 1);
  await settle();
  await inside('how').locator(wallSwitch).click();
  await shown('how', lamp, say('Spenta', 'Off'));
  await view('how', 3);
  await settle();
  await inside('how').locator(wallSwitch).click();
  await shown('how', lamp, say('Accesa', 'On'));
  assert.equal(await inside('how').locator(lamp).evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(255, 211, 105)');
  await inside('how').locator(wallSwitch).click();
  await shown('how', lamp, say('Spenta', 'Off'));
  await view('how', 4);
  await logged('how', [say(/^Riga 4: TypeError.*null/, /^Line 4: TypeError.*null/)]);

  const city = say('Torino', 'Turin');
  await view('variables', 1);
  await logged('variables', [city, city]);
  await view('variables', 3);
  await settle();
  for (let press = 0; press < 3; press += 1) await inside('variables').locator('button').click();
  await shown('variables', 'p', '3');
  await view('variables', 4);
  await logged('variables', [say(/^Riga 2: TypeError/, /^Line 2: TypeError/)]);

  await view('loops', 1);
  await until(() => lines('loops'), (got) => got.length === 3, 'for…of');
  await view('loops', 2);
  await until(() => lines('loops'), (got) => got.length === 4, 'for');
  await view('loops', 4);
  await until(() => lines('loops'), (got) => got.at(-1)?.includes(say('Ciclo fermato', 'Loop stopped')), 'endless loop');
  await edit('loops', '`);', say('`);\n  gradini -= 1;', '`);\n  steps -= 1;'));
  await until(() => lines('loops'), (got) => got.length === 4 && got[3] === say('Arrivato', 'Arrived'), 'loop fixed');

  await view('dom', 1);
  await shown('dom', 'h3', say('Biblioteca comunale', 'Public library'));
  await view('dom', 3);
  await until(() => inside('dom').locator('li').count(), (got) => got === 3, 'new row');
  await view('dom', 4);
  await shown('dom', 'li', say('Oggi: aperta', 'Today: open'));
  assert.notEqual(await inside('dom').locator('li').nth(1).textContent(), say('Oggi: aperta', 'Today: open'));

  const home = say('#casa', '#home');
  const ding = say('Din don!', 'Ding dong!');
  await view('events', 1);
  await shown('events', home, say('Silenzio', 'Silence'));
  await settle();
  await inside('events').locator('button').click();
  await shown('events', home, ding);
  await view('events', 3);
  await settle();
  await inside('events').locator('input').pressSequentially('Rossi');
  await shown('events', 'p', 'Rossi');
  await view('events', 4);
  await shown('events', home, ding);

  const result = say('#esito', '#result');
  const send = async (value) => {
    await inside('forms').locator('input').fill(value);
    await inside('forms').locator('input').press('Enter');
  };
  await view('forms', 2);
  await settle();
  await send('3');
  await shown('forms', result, say('Tavolo per 4, te compreso', 'Table for 4, including you'));
  await view('forms', 3);
  await settle();
  for (const wrong of ['', 'boh']) {
    await send(wrong);
    await shown('forms', result, say('Scrivi un numero, per esempio 3', 'Type a number, for example 3'));
  }
  await view('forms', 4);
  await settle();
  await send('3');
  await settle();
  await shown('forms', result, '');
  assert.equal(await inside('forms').locator('input').inputValue(), '', 'Without preventDefault the example must reload');

  await view('fetch', 1);
  await logged('fetch', [say('{ citta: "Bologna", gradi: 18 }', '{ city: "Bologna", degrees: 18 }')]);
  await view('fetch', 2);
  await shown('fetch', 'p', say('Bologna: 18 gradi', 'Bologna: 18 degrees'));
  await view('fetch', 3);
  await shown('fetch', 'p', say('Meteo non disponibile', 'Weather not available'));
  await view('fetch', 4);
  await logged('fetch', [/SyntaxError/]);
  await shown('fetch', 'p', say('Carico il meteo…', 'Loading the weather…'));

  const visit = (number) => say(`Visita numero ${number}`, `Visit number ${number}`);
  const restart = () => explorer('storage').locator('.code-explorer__restart').click();
  await view('storage', 1);
  await shown('storage', 'p', visit(1));
  await restart();
  await settle();
  await shown('storage', 'p', visit(1));
  await view('storage', 2);
  await shown('storage', 'p', visit(1));
  await restart();
  await shown('storage', 'p', visit(2));
  await restart();
  await shown('storage', 'p', visit(3));
  await view('storage', 3);
  await shown('storage', 'p', say('Tema: scuro', 'Theme: dark'));
  await view('storage', 4);
  await shown('storage', 'p', '[object Object]');
  assert.equal(await page.evaluate(() => localStorage.getItem('visite') ?? localStorage.getItem('visits')), null);

  await view('challenge', 2);
  await settle();
  const add = async (text) => {
    await inside('challenge').locator('input').fill(text);
    await inside('challenge').locator('button').click();
  };
  await add('A');
  await add('  ');
  await add('B');
  await shown('challenge', 'p', say('Cose da fare: 2', 'Things to do: 2'));
  await inside('challenge').locator('li').first().click();
  await shown('challenge', 'p', say('Cose da fare: 1', 'Things to do: 1'));

  // Reader code stays inside its frame.
  await editor('challenge').fill(`
    let reached = "nothing";
    try { reached = parent.document.title; } catch { reached = "blocked"; }
    console.log(reached);
    try { console.log(document.cookie); } catch { console.log("no cookies"); }
    fetch("https://example.invalid/").catch(() => console.log("no network"));
  `);
  await logged('challenge', ['blocked', 'no cookies', 'no network']);
  await explorer('challenge').locator('.code-explorer__reset').click();
  assert.ok(await explorer('challenge').locator('.code-explorer__reset').isDisabled());

  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(150);
    for (const key of EXPLORERS) {
      const cut = await explorer(key).evaluate((el) => [...el.querySelectorAll('.code-explorer__btn')].filter((choice) => {
        choice.click();
        const area = el.querySelector('textarea');
        return area.scrollHeight > area.clientHeight + 1;
      }).length);
      assert.equal(cut, 0, `Cut code: ${key} at ${width}`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Page overflow at ${width}: ${route}`);
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await view('storage', 2);
  await shown('storage', 'p', visit(1));
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('a.lang-switch').click();
  await page.waitForFunction((lang) => document.documentElement.lang === lang, say('en', 'it'));
  await explorer('storage').scrollIntoViewIfNeeded();
  await shown('storage', 'p', say('Visit number 1', 'Visita numero 1'));
  assert.equal(await explorer('storage').locator('[data-piece="2"].code-explorer__btn').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(pageErrors, []);
  await context.close();
  console.log(`PASS ${route}: every promised result and fix, isolation, 4 widths, language switch`);
}

async function checkWithoutJavaScript(route) {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(base + route);
  const views = await page.locator('.code-explorer__btn').count();
  assert.equal(await page.locator('.code-explorer__explain:visible').count(), views);
  assert.equal(await page.locator('.code-explorer__code:visible').count(), views);
  assert.equal(await page.locator(':is(.code-explorer__reset, .code-explorer__restart):visible').count(), 0);
  await context.close();
  console.log(`PASS ${route}: code and explanations readable without JavaScript`);
}

try {
  const routes = ['/it/tutorial/javascript-fondamentali/', '/tutorials/javascript-fundamentals/'];
  await Promise.all(routes.flatMap((route) => [checkGuide(route), checkWithoutJavaScript(route)]));
} finally {
  await browser.close();
  server.close();
}
