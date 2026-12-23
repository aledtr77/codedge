// Runs the language model that recognises people, places and organisations.
// Everything it needs arrives as bytes: this page cannot download anything.

import * as ort from 'onnxruntime-web/wasm';

const LABELS = [null, null, null, 'person', 'person', 'organisation', 'organisation', 'place', 'place'];
const FIRST_LABELS = new Set([3, 5, 7]);
const CLS = 101;
const SEP = 102;
const UNKNOWN = 100;
const MAX_TOKENS = 384;
// Missing a name costs more than covering a word too many.
const MIN_ENTITY_PROBABILITY = 0.3;

export function splitWords(text) {
  return [...text.matchAll(/[\p{L}\p{M}\p{N}]+|[^\s\p{L}\p{M}\p{N}]/gu)]
    .map((match) => ({ start: match.index, end: match.index + match[0].length, text: match[0] }));
}

// The model learned from normal writing and misses names typed in capitals.
const readable = (word) => (/^\p{Lu}{3,}$/u.test(word) ? word[0] + word.slice(1).toLowerCase() : word);

export function createWordPiece(vocabulary) {
  return (word) => {
    const ids = [];
    const letters = [...word.normalize('NFC')];
    for (let start = 0; start < letters.length;) {
      let end = letters.length;
      let id;
      for (; end > start; end -= 1) {
        id = vocabulary.get((start ? '##' : '') + letters.slice(start, end).join(''));
        if (id !== undefined) break;
      }
      if (id === undefined) return [UNKNOWN];
      ids.push(id);
      start = end;
    }
    return ids;
  };
}

function groupWords(text, toIds) {
  const groups = [];
  let current = [];
  let size = 0;
  let lastBreak = 0;
  for (const word of splitWords(text)) {
    const ids = toIds(readable(word.text)).slice(0, MAX_TOKENS);
    if (size + ids.length > MAX_TOKENS) {
      // Cut at the last sentence end, so no name is split between two groups.
      const cut = lastBreak || current.length;
      groups.push(current.slice(0, cut));
      current = current.slice(cut);
      size = current.reduce((sum, item) => sum + item.ids.length, 0);
      lastBreak = 0;
    }
    current.push({ ...word, ids });
    size += ids.length;
    if (/[.!?;:]/.test(word.text) || /^[^\S\n]*\n/.test(text.slice(word.end, word.end + 20))) lastBreak = current.length;
  }
  if (current.length) groups.push(current);
  return groups;
}

function readLabel(logits, tokenIndex) {
  const row = logits.subarray(tokenIndex * LABELS.length, (tokenIndex + 1) * LABELS.length);
  const highest = Math.max(...row);
  const weights = Array.from(row, (value) => Math.exp(value - highest));
  const total = weights.reduce((sum, value) => sum + value, 0);
  const entities = weights.map((value, label) => (LABELS[label] ? value / total : 0));
  if (entities.reduce((sum, value) => sum + value, 0) < MIN_ENTITY_PROBABILITY) return 0;
  return entities.indexOf(Math.max(...entities));
}

export async function createNameFinder({ model, runtime, vocabulary }) {
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = runtime;
  ort.env.logLevel = 'error';
  const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  const words = JSON.parse(new TextDecoder().decode(vocabulary)).model.vocab;
  const toIds = createWordPiece(new Map(Object.entries(words)));

  async function findInGroup(text, group) {
    const ids = [CLS, ...group.flatMap((word) => word.ids), SEP];
    const shape = [1, ids.length];
    const { logits } = await session.run({
      input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), shape),
      attention_mask: new ort.Tensor('int64', new BigInt64Array(ids.length).fill(1n), shape),
    });
    const found = [];
    let token = 1;
    let open = null;
    for (const word of group) {
      const label = readLabel(logits.data, token);
      token += word.ids.length;
      const type = LABELS[label];
      const joined = open && /^[\s'’.-]*$/u.test(text.slice(open.end, word.start)) && !/\n\s*\n/.test(text.slice(open.end, word.start));
      if (type && joined && open.type === type && !FIRST_LABELS.has(label)) open.end = word.end;
      else if (type && /[\p{L}]/u.test(word.text)) {
        open = { type, start: word.start, end: word.end };
        found.push(open);
      } else if (!type && !/^['’.-]$/u.test(word.text)) open = null;
    }
    return found.map(({ type, start, end }) => ({ type, value: text.slice(start, end) }));
  }

  return async (text, onGroup) => {
    const found = [];
    for (const group of groupWords(text, toIds)) {
      found.push(...await findInGroup(text, group));
      await onGroup?.();
    }
    return found;
  };
}
