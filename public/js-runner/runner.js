// Runs the code readers write in the JavaScript guide. The page is only ever
// framed with sandbox="allow-scripts allow-forms" and its CSP (public/_headers)
// says the same: an opaque origin, so this code cannot reach the guide, its
// storage or its cookies. Everything it shows travels through postMessage.
(() => {
  const host = window.parent;
  if (host === window) return;

  const MAX_LOG_LINES = 200;
  const MAX_LOOP_TURNS = 100000;
  const send = (type, detail = {}) => host.postMessage({ type: `js-runner:${type}`, ...detail }, "*");

  const inspect = (value, parents = []) => {
    if (typeof value === "string") return parents.length ? JSON.stringify(value) : value;
    if (typeof value === "function") return `ƒ ${value.name}()`;
    if (typeof value !== "object" || value === null) return Object.is(value, -0) ? "-0" : String(value);
    if (parents.includes(value)) return "[…]";
    if (value instanceof Error) return `${value.name}: ${value.message}`;
    if (value instanceof Element) return value.cloneNode(false).outerHTML;
    if (value instanceof Promise) return "Promise";
    if (value instanceof Date) return value.toString();
    const inside = (item) => inspect(item, [...parents, value]);
    if (Array.isArray(value)) return `[${value.map(inside).join(", ")}]`;
    if (value instanceof Set) return `Set {${[...value].map(inside).join(", ")}}`;
    if (value instanceof Map) return `Map {${[...value].map(([key, item]) => `${inside(key)} => ${inside(item)}`).join(", ")}}`;
    const type = value.constructor?.name;
    const fields = Object.entries(value).map(([key, item]) => `${key}: ${inside(item)}`);
    return `${type && type !== "Object" ? `${type} ` : ""}${fields.length ? `{ ${fields.join(", ")} }` : "{}"}`;
  };

  let lines = 0;
  const log = (level, text, line) => {
    lines += 1;
    if (lines <= MAX_LOG_LINES) send("log", { level, text, line });
  };
  for (const level of ["log", "info", "debug", "warn", "error"]) {
    const original = console[level].bind(console);
    console[level] = (...values) => {
      // An endless loop can log on every turn: past the limit nobody sees the
      // lines, and writing them would delay the message that stops the loop.
      if (lines >= MAX_LOG_LINES) return;
      original(...values);
      log(level, values.map((value) => inspect(value)).join(" "));
    };
  }
  // The sandbox forbids dialogs, which would also block every keystroke.
  window.alert = (message) => log("log", String(message));

  // src/scripts/components/code-explorer/loop-guard.js puts a
  // call to this at the start of every loop body.
  const loopStopped = new Error("Loop stopped");
  let turns = 0;
  window.__loopGuard = () => {
    turns += 1;
    if (turns <= MAX_LOOP_TURNS) return;
    if (turns === MAX_LOOP_TURNS + 1) send("loop-stopped");
    throw loopStopped;
  };

  // A script added by hand reports its syntax errors with the name of the method
  // that added it: the reader should see what the browser says on a normal page.
  const withoutPrefix = (message) => message
    .replace(/^Uncaught (\(in promise\) )?/, "")
    .replace(/Failed to execute '\w+' on '\w+': (?=.)/, (prefix, position, whole) => (whole.startsWith("SyntaxError") ? "" : prefix));
  window.addEventListener("error", (event) => {
    if (event.error !== loopStopped) log("error", withoutPrefix(event.message), event.lineno);
  });
  window.addEventListener("unhandledrejection", (event) => {
    if (event.reason !== loopStopped) log("error", inspect(event.reason));
  });

  // Chrome never reports a rejection that the native json() creates in an opaque
  // origin. Parsing here gives the same result and the same, visible, error.
  Response.prototype.json = async function json() {
    return JSON.parse(await this.text());
  };

  // An opaque origin has no localStorage. The guide keeps the entries instead,
  // so they survive a restart of the example as they would a page reload.
  const provideStorage = (entries) => {
    const items = new Map(entries);
    const save = () => send("storage", { entries: [...items] });
    const storage = {
      get length() { return items.size; },
      key: (index) => [...items.keys()][index] ?? null,
      getItem: (key) => items.get(String(key)) ?? null,
      setItem: (key, value) => { items.set(String(key), String(value)); save(); },
      removeItem: (key) => { items.delete(String(key)); save(); },
      clear: () => { items.clear(); save(); },
    };
    Object.defineProperty(window, "localStorage", { value: storage });
  };

  const run = (event) => {
    if (event.source !== host || event.data?.type !== "js-runner:run") return;
    window.removeEventListener("message", run);
    const { html, code, lang, entries } = event.data;
    document.documentElement.lang = lang;
    provideStorage(entries);
    document.body.innerHTML = html;
    new ResizeObserver(() => {
      send("height", { height: Math.ceil(document.documentElement.getBoundingClientRect().height) });
    }).observe(document.documentElement);
    const script = document.createElement("script");
    script.textContent = code;
    document.head.append(script);
    send("done");
  };
  window.addEventListener("message", run);
  send("ready");
})();
