import { describe, expect, it } from 'vitest';
import guardLoops from '@/scripts/pages/tutorials/javascript-fundamentals/loop-guard.js';

const runWithLimit = (code, limit = 50) => {
  let turns = 0;
  const guard = () => {
    turns += 1;
    if (turns > limit) throw new Error('stopped');
  };
  return new Function('__loopGuard', guardLoops(code))(guard);
};

describe('guardLoops', () => {
  it.each([
    'while (true) {}',
    'while (true);',
    'do { } while (true);',
    'for (;;) {}',
    'for (;;) for (;;);',
    'const run = () => { while (true) { try { throw 1; } catch {} } }; run();',
  ])('stops %s', (code) => {
    expect(() => runWithLimit(code)).toThrow('stopped');
  });

  it('keeps the result of loops that end, with and without braces', () => {
    const code = 'const f = () => { let n = 0; for (const x of [1, 2]) for (const y of [3, 4]) n += x * y; while (n < 25) { n += 1; } return n; }; globalThis.loopResult = f();';
    runWithLimit(code);
    expect(globalThis.loopResult).toBe(25);
  });

  it('keeps every line where it was and leaves unfinished code alone', () => {
    const code = 'let n = 3;\nwhile (n > 0) {\n  n -= 1;\n}';
    expect(guardLoops(code).split('\n')).toHaveLength(4);
    expect(guardLoops('while (n > 0) {')).toBe('while (n > 0) {');
  });
});
