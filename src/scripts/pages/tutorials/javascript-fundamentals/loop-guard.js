import { parse } from "acorn";

const LOOPS = new Set(["ForStatement", "ForInStatement", "ForOfStatement", "WhileStatement", "DoWhileStatement"]);
const GUARD = "__loopGuard();";

function collectLoops(node, found = []) {
  if (LOOPS.has(node.type)) found.push(node);
  for (const child of Object.values(node).flat()) {
    if (typeof child?.type === "string") collectLoops(child, found);
  }
  return found;
}

// While someone types `while (n < 3)`, the example runs before they get to
// `n += 1`. A guard in every loop body lets the runner stop it instead of
// freezing the tab. Nothing moves to another line, so error lines stay right.
export default function guardLoops(code) {
  let tree;
  try {
    tree = parse(code, { ecmaVersion: "latest" });
  } catch {
    // Unfinished code: the browser refuses it too, and explains why.
    return code;
  }
  const inserts = collectLoops(tree).flatMap(({ body }) => (
    body.type === "BlockStatement"
      ? [{ at: body.start + 1, text: GUARD }]
      : [{ at: body.start, text: `{${GUARD}` }, { at: body.end, text: "}" }]
  ));
  // From the end of the file backwards, so earlier positions stay valid.
  return inserts
    .sort((a, b) => b.at - a.at)
    .reduce((result, { at, text }) => result.slice(0, at) + text + result.slice(at), code);
}
