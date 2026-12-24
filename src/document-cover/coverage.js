// Decides which stretches of text are covered. The reader works on values, not
// on single spots: covering "Rossi" covers it everywhere in the document.

const NAME_PARTICLES = new Set(['dal', 'dalla', 'del', 'della', 'delle', 'dello', 'degli', 'dei', 'der', 'van', 'von', 'den', 'the', 'and', 'san', 'santa']);
const NOT_A_NAME = /^(?:gentil[ei]|gentilissim[oaie]|egregi[oa]?|spett(?:\.?le|abile)?|car[oaie]|ciao|cordial[ei]|salut[ie]|distint[ie]|signor[ae]?|sig(?:\.?(?:ra|na))?|dott(?:\.?ssa)?|dear|sir|madam|regards|hello|mr|mrs|ms|dr)\.?$/iu;

// Words printed on forms, which the model sometimes takes for a name.
const FORM_WORDS = /^(?:iban|bic|pod|pdr|iva|cap|bolletta|fattura|ricevuta|codice(?: fiscale)?|totale|oggetto|data|pagina|invoice|total|date|page|phone|tel|email|fax)$/iu;

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const keyOf = (value) => value.trim().replace(/\s+/gu, ' ').replace(/[’`]/g, "'").toLowerCase();

function patternFor(value) {
  const body = escapeRegExp(value.trim()).replace(/\s+/gu, '\\s+').replace(/['’`]/g, "['’`]");
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, 'giu');
}

/** Every [start, end] where the value appears as a whole word. */
export function findOccurrences(text, value) {
  if (!value.trim()) return [];
  // "Rosa" the person is not "rosa" the flower.
  const needsCapital = /^\p{Lu}/u.test(value.trim());
  return [...text.matchAll(patternFor(value))]
    .filter(([match]) => !needsCapital || !/^\p{Ll}/u.test(match))
    .map((match) => [match.index, match.index + match[0].length]);
}

export function createCoverage(blocks) {
  const items = new Map();
  const occurrences = new Map();
  const spotsOf = (item) => {
    if (!occurrences.has(item)) occurrences.set(item, blocks.map((text) => findOccurrences(text, item.value)));
    return occurrences.get(item);
  };
  const touching = (block, start, end) => [...items.values()]
    .filter((item) => spotsOf(item)[block].some(([from, to]) => from < end && to > start));

  function add(type, rawValue) {
    const value = rawValue.trim().replace(/\s+/gu, ' ');
    const key = keyOf(value);
    if (!key || items.has(key)) return items.get(key) ?? null;
    const item = { key, type, value, covered: true };
    if (!spotsOf(item).some((spots) => spots.length)) {
      occurrences.delete(item);
      return null;
    }
    items.set(key, item);
    return item;
  }

  function rangesIn(block) {
    const spots = [...items.values()].filter((item) => item.covered)
      .flatMap((item) => spotsOf(item)[block].map(([start, end]) => ({ start, end, item })))
      .sort((a, b) => a.start - b.start || b.end - a.end);
    const merged = [];
    for (const spot of spots) {
      const last = merged.at(-1);
      if (!last || spot.start >= last.end) {
        merged.push({ ...spot });
        continue;
      }
      if (spot.item.value.length > last.item.value.length) last.item = spot.item;
      last.end = Math.max(last.end, spot.end);
    }
    return merged;
  }

  const appearsUncovered = (value) => blocks.some((text, block) => {
    const covered = rangesIn(block);
    return findOccurrences(text, value).some(([start, end]) => !covered.some((range) => range.start <= start && range.end >= end));
  });

  /** Adds what the detectors found, plus each name that also appears alone. */
  function addFound(found) {
    for (const { type, value: raw } of found) {
      // "S.p.A. Rossi": the tail of an abbreviation is not part of the name.
      const value = ['person', 'organisation'].includes(type) ? raw.replace(/^\p{Ll}[\p{L}.]*\s+/u, '') : raw;
      if (value.length < 2 || NOT_A_NAME.test(value) || FORM_WORDS.test(value)) continue;
      if (appearsUncovered(value)) add(type, value);
    }
    for (const person of [...items.values()].filter(({ type }) => type === 'person')) {
      for (const word of person.value.split(/[\s.]+/u)) {
        if (word.length < 3 || !/^\p{Lu}/u.test(word) || NAME_PARTICLES.has(word.toLowerCase()) || NOT_A_NAME.test(word)) continue;
        if (appearsUncovered(word)) add('person', word);
      }
    }
  }

  /** Covers or uncovers the word at a position, everywhere it appears. */
  function toggleAt(block, offset) {
    const covering = touching(block, offset, offset + 1);
    const active = covering.filter((item) => item.covered);
    if (active.length) {
      active.forEach((item) => { item.covered = false; });
      return;
    }
    if (covering.length) {
      covering.sort((a, b) => b.value.length - a.value.length)[0].covered = true;
      return;
    }
    const word = [...blocks[block].matchAll(/[\p{L}\p{N}](?:[\p{L}\p{N}]|['’.@_-](?=[\p{L}\p{N}]))*/gu)]
      .find((match) => match.index <= offset && match.index + match[0].length > offset);
    if (word) add('other', word[0]);
  }

  const position = (item) => {
    const block = spotsOf(item).findIndex((spots) => spots.length);
    return [block, spotsOf(item)[block][0][0]];
  };
  const inReadingOrder = () => [...items.values()].sort((a, b) => {
    const [blockA, startA] = position(a);
    const [blockB, startB] = position(b);
    return blockA - blockB || startA - startB;
  });

  // Numbers let a reader follow who is who. A surname alone takes the number of
  // the full name it belongs to, when only one person carries it.
  function labels() {
    const numbers = new Map();
    const counters = {};
    const all = inReadingOrder().filter((item) => item.covered);
    const people = all.filter(({ type, value }) => type === 'person' && /\s/u.test(value));
    const wholeName = (item) => {
      if (item.type !== 'person' || /\s/u.test(item.value)) return null;
      const owners = people.filter(({ key }) => key.split(' ').includes(item.key));
      return owners.length === 1 ? owners[0] : null;
    };
    for (const item of all.filter((entry) => !wholeName(entry))) {
      counters[item.type] = (counters[item.type] ?? 0) + 1;
      numbers.set(item, counters[item.type]);
    }
    for (const item of all.filter(wholeName)) numbers.set(item, numbers.get(wholeName(item)));
    return numbers;
  }

  return {
    add,
    addFound,
    toggleAt,
    rangesIn,
    labels,
    list: () => inReadingOrder().map((item) => ({ ...item, count: spotsOf(item).reduce((sum, spots) => sum + spots.length, 0) })),
    spots: (key) => spotsOf(items.get(key)).flatMap((spots, block) => spots.map(([start, end]) => ({ block, start, end }))),
    setCovered: (key, covered) => { items.get(key).covered = covered; },
  };
}
