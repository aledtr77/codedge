// A stylesheet the Styles pane can show and change one line at a time, and the
// answer to "which declaration wins", shorthands included.

const SIDES = ["top", "right", "bottom", "left"];
const LONGHANDS = {
  margin: SIDES.map((side) => `margin-${side}`),
  padding: SIDES.map((side) => `padding-${side}`),
  background: ["background-color", "background-image"],
  border: SIDES.flatMap((side) => ["width", "style", "color"].map((part) => `border-${side}-${part}`)),
  "border-color": SIDES.map((side) => `border-${side}-color`),
  "border-width": SIDES.map((side) => `border-${side}-width`),
  "border-style": SIDES.map((side) => `border-${side}-style`),
  "border-radius": ["top-left", "top-right", "bottom-right", "bottom-left"].map((corner) => `border-${corner}-radius`),
  font: ["font-family", "font-size", "font-style", "font-weight", "line-height"],
};
const INHERITED = new Set(["color", "cursor", "font", "font-family", "font-size", "font-style", "font-weight", "letter-spacing",
  "line-height", "list-style", "list-style-type", "text-align", "text-transform", "visibility", "white-space"]);

export const longhandsOf = (name) => LONGHANDS[name] ?? [name];
export const isShorthand = (name) => Object.hasOwn(LONGHANDS, name);
export const isInherited = (name) => INHERITED.has(name);

export function parseDeclarations(text) {
  return text.split(";").flatMap((part) => {
    const colon = part.indexOf(":");
    if (colon < 0) return [];
    return [{ name: part.slice(0, colon).trim(), value: part.slice(colon + 1).trim(), on: true }];
  });
}

/** Rules in source order. Reads plain rules and @media blocks, no comments. */
export function parseStylesheet(text) {
  const rules = [];
  const read = (from, to, media) => {
    let position = from;
    while (position < to) {
      const open = text.indexOf("{", position);
      if (open < 0 || open >= to) return;
      const head = text.slice(position, open);
      const line = text.slice(0, position + head.search(/\S/)).split("\n").length;
      let depth = 1;
      let end = open + 1;
      for (; depth && end < to; end += 1) depth += { "{": 1, "}": -1 }[text[end]] ?? 0;
      const selector = head.trim();
      if (selector.startsWith("@media")) read(open + 1, end - 1, selector.slice(6).trim());
      else rules.push({ selector, media, line, declarations: parseDeclarations(text.slice(open + 1, end - 1)) });
      position = end;
    }
  };
  read(0, text.length, "");
  return rules;
}

export const writeDeclarations = (declarations) => declarations.filter(({ on, name }) => on && name)
  .map(({ name, value }) => `${name}: ${value};`).join(" ");

export const writeStylesheet = (rules) => rules.map(({ selector, media, declarations }) => {
  const rule = `${selector} { ${writeDeclarations(declarations)} }`;
  return media ? `@media ${media} { ${rule} }` : rule;
}).join("\n");

/** [ids, classes, types] of a simple selector. */
export function specificity(selector) {
  const count = (pattern) => (selector.match(pattern) ?? []).length;
  return [
    count(/#[\w-]+/g),
    count(/\.[\w-]+|\[[^\]]*\]|(?<!:):(?!:)[\w-]+/g),
    count(/(?:^|[\s>+~])[a-z][\w-]*|::[\w-]+/gi),
  ];
}

const stronger = (a, b) => a.reduce((result, value, index) => result || value - b[index], 0);

/** Strongest rule first, as the Styles pane lists them. Later wins a tie. */
export const strongestFirst = (rules) => rules.map((rule, order) => ({ rule, order }))
  .sort((a, b) => stronger(specificity(b.rule.selector), specificity(a.rule.selector)) || b.order - a.order)
  .map(({ rule }) => rule);

/**
 * Given groups of declarations, strongest first, returns the ones that lose:
 * every property they set has already been decided above.
 */
export function overridden(groups, isValid = () => true) {
  const decided = new Set();
  const losers = new Set();
  for (const declarations of groups) {
    // Inside one rule the last line wins.
    for (const declaration of [...declarations].reverse()) {
      if (!declaration.on || !isValid(declaration)) continue;
      const names = longhandsOf(declaration.name);
      if (names.every((name) => decided.has(name))) losers.add(declaration);
      names.forEach((name) => decided.add(name));
    }
  }
  return losers;
}
