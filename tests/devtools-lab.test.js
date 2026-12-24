import { describe, expect, it } from 'vitest';
import { consoleCode, instrument } from '../src/scripts/components/devtools-lab/instrument.js';
import { overridden, parseStylesheet, specificity, strongestFirst, writeStylesheet } from '../src/scripts/components/devtools-lab/stylesheet.js';
import { sceneFor } from '../src/scripts/components/devtools-lab/scenes.js';

describe('the stylesheet behind the Styles pane', () => {
  const rules = parseStylesheet('.menu .button {\n  color: blue;\n}\n\n.button {\n  color: white;\n  padding: 4px;\n}\n\n@media (max-width: 500px) {\n  h1 { font-size: 18px; }\n}');

  it('keeps the line and the media query of each rule', () => {
    expect(rules.map(({ selector, line, media }) => [selector, line, media])).toEqual([
      ['.menu .button', 1, ''], ['.button', 5, ''], ['h1', 11, '(max-width: 500px)'],
    ]);
  });
  it('leaves out the declarations that are switched off', () => {
    const [rule] = parseStylesheet('p { color: red; margin: 0; }');
    rule.declarations[0].on = false;
    expect(writeStylesheet([rule])).toBe('p { margin: 0; }');
  });
  it('orders rules by specificity, then by position', () => {
    expect(specificity('p + .button')).toEqual([0, 1, 1]);
    expect(specificity('#total li:first-child::before')).toEqual([1, 1, 2]);
    expect(strongestFirst(parseStylesheet('.a{color:red} p{color:red} .b{color:red}')).map(({ selector }) => selector)).toEqual(['.b', '.a', 'p']);
  });
  it('crosses out only what a stronger rule has already decided', () => {
    const losers = overridden(rules.slice(0, 2).map(({ declarations }) => declarations));
    expect([...losers].map(({ name, value }) => `${name}: ${value}`)).toEqual(['color: white']);
  });
  it('keeps a shorthand while one of its sides still counts', () => {
    const groups = (...texts) => texts.map((text) => parseStylesheet(`a{${text}}`)[0].declarations);
    expect(overridden(groups('margin-top: 0', 'margin: 8px')).size).toBe(0);
    expect(overridden(groups('margin: 0', 'margin-top: 8px')).size).toBe(1);
  });
});

// The part of public/devtools-page/agent.js that drives a script, without pauses.
function run(code, extra = {}) {
  const lines = [];
  const drive = (generator) => {
    for (;;) {
      const { done, value } = generator.next();
      if (done) return value;
      lines.push(value[0]);
    }
  };
  const scope = { __drive: drive, __enter() {}, __leave() {}, __globals() {}, __handler: (body) => (...values) => drive(body(...values)), ...extra };
  const result = new Function(...Object.keys(scope), `${instrument(code)}\nreturn typeof out === "undefined" ? undefined : out;`)(...Object.values(scope));
  return { result, lines };
}

describe('the debugger', () => {
  it('stops before every statement, also inside functions, and keeps the result', () => {
    const { result, lines } = run('const a = 2;\nfunction add(n) {\n  const sum = a + n;\n  return sum;\n}\nconst out = add(3) * 2;');
    expect(result).toBe(10);
    expect(lines).toEqual([1, 6, 3, 4]);
  });
  it('handles loops, branches and nested calls', () => {
    const { result } = run('function twice(n) {\n  return n * 2;\n}\nlet out = 0;\nfor (let i = 0; i < 3; i += 1) {\n  if (i > 0) {\n    out += twice(twice(i));\n  }\n}');
    expect(result).toBe(12);
  });
  it('never moves code to another line', () => {
    for (const lang of ['it', 'en']) {
      for (const name of ['errors', 'network', 'storage', 'sources']) {
        const { script } = sceneFor(name, lang);
        const rewritten = instrument(script).split('\n');
        script.split('\n').forEach((line, index) => {
          const [text] = /"[^"]+"/.exec(line) ?? [];
          if (text) expect(rewritten[index]).toContain(text);
        });
      }
    }
  });
  it('leaves a script the browser would refuse as it is', () => {
    expect(instrument('console.log("a"')).toMatch(/^console\.log\("a"\n/);
  });
});

describe('a line typed in the Console', () => {
  const answer = (typed, names, scope) => {
    let given;
    new Function('__answer', '__scope', consoleCode(typed, names))((value) => { given = value; }, scope);
    return given;
  };
  it('answers with the value of the last expression', () => {
    expect(answer('1 + 2;')).toBe(3);
    expect(answer('{ a: 1 }')).toEqual({ a: 1 });
    expect(answer('let n = 4; n * 2')).toBe(8);
    expect(answer('let n = 4')).toBeUndefined();
  });
  it('sees the variables in scope while the page is paused', () => {
    expect(answer('price - discount', ['price', 'discount'], { price: 20, discount: 5 })).toBe(15);
  });
});
