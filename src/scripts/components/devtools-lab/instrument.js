import { parse } from "acorn";

// A page cannot pause its own JavaScript. This rewrites a script into
// generators that stop before every statement, and the agent in
// public/devtools-page/ decides whether to go on: that is the debugger.
// Nothing moves to another line, so line numbers stay those the reader sees.
//
// Written for the short scripts in scenes.js: plain names in declarations, and
// braces around every block. Async functions run normally and never pause.

const FUNCTIONS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const isNode = (value) => typeof value?.type === "string";
const childrenOf = (node) => Object.values(node).flat().filter(isNode);

function walk(node, visit) {
  if (visit(node) === false) return;
  childrenOf(node).forEach((child) => walk(child, visit));
}

function declaredIn(body) {
  const names = [];
  walk(body, (node) => {
    if (node !== body && FUNCTIONS.has(node.type)) return false;
    if (node.type === "VariableDeclarator") names.push(node.id.name);
    return true;
  });
  return names;
}

const readers = (names) => `({${names.map((name) => `${name}:()=>${name}`).join(",")}})`;

/** The rewritten script, or the original when the browser would refuse it. */
export function instrument(code) {
  let tree;
  try {
    tree = parse(code, { ecmaVersion: "latest", locations: true });
  } catch {
    return `${code}\n//# sourceURL=script.js`;
  }
  const edits = [];
  const insert = (at, text) => edits.push({ start: at, end: at, text });
  const replace = (start, end, text) => edits.push({ start, end, text });
  const functions = new Set(tree.body.filter(({ type, async, generator }) => type === "FunctionDeclaration" && !async && !generator).map(({ id }) => id.name));

  const statements = (list, names) => list.forEach((statement) => {
    if (statement.type === "FunctionDeclaration") return;
    insert(statement.start, `yield [${statement.loc.start.line},${readers(names)}];`);
  });

  const functionBody = (node, name) => {
    const names = [...node.params.map((param) => param.name), ...declaredIn(node.body)];
    insert(node.body.start + 1, `__enter(${JSON.stringify(name)});try{`);
    insert(node.body.end - 1, "}finally{__leave()}");
    pausable(node.body, names);
  };

  // Everything below `root` that runs as part of the same generator.
  function pausable(root, names) {
    if (root.type === "BlockStatement") statements(root.body, names);
    childrenOf(root).forEach((child) => walk(child, (node) => {
      if (FUNCTIONS.has(node.type)) return false;
      if (node.type === "BlockStatement") statements(node.body, names);
      if (node.type !== "CallExpression") return true;
      if (functions.has(node.callee.name)) {
        replace(node.callee.start, node.callee.end, `(yield* ${node.callee.name}$`);
        insert(node.end, ")");
      }
      if (node.callee.property?.name === "addEventListener") {
        const listener = node.arguments[1];
        if (["ArrowFunctionExpression", "FunctionExpression"].includes(listener?.type) && !listener.async && listener.body.type === "BlockStatement") {
          replace(listener.start, listener.body.start, `__handler(function*(${listener.params.map((param) => param.name).join(",")})`);
          insert(listener.end, ")");
          functionBody(listener, "(anonymous)");
        }
      }
      return true;
    }));
  }

  const names = [];
  for (const statement of tree.body) {
    if (statement.type === "VariableDeclaration") {
      // Declared once outside, so the Console can still read them.
      const [first] = statement.declarations;
      replace(statement.start, first.start, " ".repeat(first.start - statement.start));
      statement.declarations.forEach(({ id, init }) => {
        names.push(id.name);
        if (!init) insert(id.end, "=undefined");
      });
    }
    if (statement.type === "FunctionDeclaration" && functions.has(statement.id.name)) {
      replace(statement.start, statement.id.end, `function* ${statement.id.name}$`);
      functionBody(statement, statement.id.name);
    } else {
      insert(statement.start, `yield [${statement.loc.start.line},{}];`);
      pausable(statement, []);
    }
  }

  const body = edits
    .map((edit, order) => ({ ...edit, order }))
    // Same place: what was asked for later sits further right.
    .sort((a, b) => b.start - a.start || b.end - a.end || b.order - a.order)
    .reduce((result, { start, end, text }) => result.slice(0, start) + text + result.slice(end), code);
  const shared = [...names, ...functions];
  const exposed = [...functions].map((name) => `${name}=(...values)=>__drive(${name}$(...values));`).join("");
  return `${shared.length ? `let ${shared.join(",")};` : ""}__globals(${readers(names)});__drive(function*(){${exposed}__enter("(anonymous)");try{${body}\n}finally{__leave()}}());\n//# sourceURL=script.js`;
}

/**
 * What the Console runs for a typed line: the value of the last expression goes
 * to __answer. While the page is paused, `names` are the variables in scope.
 */
export function consoleCode(typed, names = []) {
  const scope = names.length ? `const {${names.join(",")}}=__scope;` : "";
  let tree;
  try {
    // `{ a: 1 }` typed on its own is an object, as in the real Console.
    parse(`(${typed}\n)`, { ecmaVersion: "latest" });
    return scope ? `{${scope}__answer((${typed}\n))}` : `__answer((${typed}\n))`;
  } catch { /* statements, or a mistake the browser will explain */ }
  try {
    tree = parse(typed, { ecmaVersion: "latest" });
  } catch {
    return typed;
  }
  const last = tree.body.at(-1);
  const code = last?.type === "ExpressionStatement"
    ? `${typed.slice(0, last.start)}__answer((${typed.slice(last.expression.start, last.expression.end)}));`
    : `${typed}\n;__answer(undefined);`;
  return scope ? `{${scope}${code}}` : code;
}
