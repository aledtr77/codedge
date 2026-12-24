// The page inspected by the DevTools guide. Like a real browser, the panels
// (src/scripts/components/devtools-lab) live outside it and only exchange
// messages with this agent. The page is framed with sandbox="allow-scripts" and
// its CSP (public/_headers) says the same: whatever the reader types in the
// Console runs in an opaque origin, away from the site and its storage.
(() => {
  const host = window.parent;
  if (host === window) return;

  const MAX_LOOP_TURNS = 100000;
  const MAX_LOG_LINES = 200;
  const send = (type, detail = {}) => host.postMessage({ type: `devtools:${type}`, ...detail }, "*");

  // ---- Values, written the way the Console writes them ----
  const describe = (value, nested = false) => {
    if (typeof value === "string") return nested ? `'${value}'` : value;
    if (typeof value === "function") return `ƒ ${value.name}()`;
    if (typeof value !== "object" || value === null) return Object.is(value, -0) ? "-0" : String(value);
    if (value instanceof Error) return `${value.name}: ${value.message}`;
    if (value === window) return "Window";
    if (value instanceof Element) return nested ? value.localName : shownMarkup(value);
    if (nested) return Array.isArray(value) ? `Array(${value.length})` : "{…}";
    if (Array.isArray(value)) return `${value.length > 1 ? `(${value.length}) ` : ""}[${value.map((item) => describe(item, true)).join(", ")}]`;
    if (value instanceof NodeList || value instanceof HTMLCollection) {
      return `${value.constructor.name}(${value.length}) [${[...value].map((item) => describe(item, true)).join(", ")}]`;
    }
    const name = value.constructor?.name;
    const fields = Object.entries(value).map(([key, item]) => `${key}: ${describe(item, true)}`);
    return `${name && name !== "Object" ? `${name} ` : ""}{${fields.join(", ")}}`;
  };
  const kindOf = (value) => {
    if (value === null || value === undefined) return "empty";
    if (value instanceof Element) return "element";
    return typeof value;
  };

  // ---- Console messages ----
  let lines = 0;
  const log = (level, text, line) => {
    lines += 1;
    if (lines <= MAX_LOG_LINES) send("log", { level, text, line });
  };
  const callerLine = () => Number(/script\.js:(\d+)/.exec(new Error().stack)?.[1]) || undefined;
  for (const level of ["log", "info", "debug", "warn", "error"]) {
    console[level] = (...values) => log(level, values.map((value) => describe(value)).join(" "), callerLine());
  }
  window.alert = (message) => log("log", String(message), callerLine());

  const loopStopped = new Error("Loop stopped");
  let turns = 0;
  window.__loopGuard = () => {
    turns += 1;
    if (turns > MAX_LOOP_TURNS) throw loopStopped;
  };
  window.addEventListener("error", (event) => {
    if (!event.message) return;
    event.preventDefault();
    if (event.error === loopStopped) {
      send("loop-stopped");
      return;
    }
    const line = event.filename.endsWith("script.js") ? event.lineno : undefined;
    log("error", event.message.replace(/^(?!Uncaught )/, "Uncaught "), line);
  });
  window.addEventListener("unhandledrejection", (event) => {
    event.preventDefault();
    log("error", `Uncaught (in promise) ${describe(event.reason)}`);
  });

  // ---- The server: files that belong to the lab ----
  let files = {};
  let speed = 1;
  let requests = 0;
  const ask = (name, type, initiator) => {
    requests += 1;
    const id = requests;
    const file = files[name];
    const offline = speed === 0;
    const status = offline ? 0 : file?.status ?? (file ? 200 : 404);
    const duration = offline ? 0 : Math.round((file?.ms ?? 30) * speed);
    const start = performance.now() - loadedAt;
    send("request", { id, name, kind: type, initiator, status, start, duration, pending: true });
    return new Promise((resolve) => {
      setTimeout(() => {
        send("request", { id, name, kind: type, initiator, status, start, duration, pending: false });
        if (!offline && status >= 400) {
          log("network", `GET ${origin}/${name} ${status} (${status === 404 ? "Not Found" : "Internal Server Error"})`, initiator.line);
        }
        resolve({ file, status, offline });
      }, duration);
    });
  };
  let origin = "";
  let loadedAt = 0;
  window.fetch = async (address) => {
    const line = callerLine();
    const { file, status, offline } = await ask(String(address), "fetch", { file: "script.js", line });
    if (offline) throw new TypeError("Failed to fetch");
    const text = file?.body ?? "";
    return { ok: status < 400, status, text: async () => text, json: async () => JSON.parse(text) };
  };

  // Attributes the reader sees, when the live element needs different ones.
  const shown = new WeakMap();
  const BROKEN = "data:,";
  const loadImage = async (image, address, initiator) => {
    shown.set(image, { src: address });
    image.removeAttribute("src");
    const { file, status } = await ask(address, "img", initiator);
    if (shown.get(image)?.src !== address) return;
    image.src = status === 200 && file.image ? file.image : BROKEN;
    if (status === 200) send("image-loaded");
  };

  // ---- Storage: an opaque origin has none, the lab keeps it ----
  const stores = { local: new Map(), session: new Map(), cookies: new Map() };
  const saved = () => send("storage", { entries: Object.fromEntries(Object.entries(stores).map(([name, items]) => [name, [...items]])) });
  const storage = (items) => ({
    get length() { return items.size; },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(String(key)) ?? null,
    setItem: (key, value) => { items.set(String(key), String(value)); saved(); },
    removeItem: (key) => { items.delete(String(key)); saved(); },
    clear: () => { items.clear(); saved(); },
  });
  Object.defineProperty(window, "localStorage", { value: storage(stores.local) });
  Object.defineProperty(window, "sessionStorage", { value: storage(stores.session) });
  Object.defineProperty(document, "cookie", {
    get: () => [...stores.cookies].map(([name, value]) => `${name}=${value}`).join("; "),
    set: (text) => {
      const [name, value = ""] = String(text).split(";")[0].split("=");
      stores.cookies.set(name.trim(), value.trim());
      saved();
    },
  });
  const fillStores = (entries) => Object.entries(stores).forEach(([name, items]) => {
    items.clear();
    entries[name].forEach(([key, value]) => items.set(key, value));
  });

  // ---- Elements: the tree, the selection, the coloured overlay ----
  const nodeOf = new Map();
  const idOf = new WeakMap();
  const identify = (node) => {
    if (!idOf.has(node)) {
      idOf.set(node, nodeOf.size + 1);
      nodeOf.set(nodeOf.size + 1, node);
    }
    return idOf.get(node);
  };
  const attributesOf = (element) => {
    const replaced = shown.get(element) ?? {};
    const others = [...element.attributes].filter(({ name }) => !Object.hasOwn(replaced, name));
    return [...Object.entries(replaced), ...others.map(({ name, value }) => [name, value])];
  };
  const shownMarkup = (element) => {
    const attributes = attributesOf(element).map(([name, value]) => ` ${name}="${value}"`).join("");
    const empty = ["img", "input", "br", "meta", "link"].includes(element.localName);
    const inside = element.children.length ? "…" : element.textContent;
    return `<${element.localName}${attributes}>${empty ? "" : `${inside}</${element.localName}>`}`;
  };

  const overlay = document.createElement("div");
  const shade = overlay.attachShadow({ mode: "closed" });
  shade.innerHTML = `<style>
    :host { all: initial; }
    .box { position: fixed; pointer-events: none; box-sizing: border-box; border: 0 solid; }
    .margin { border-color: #f6b26ba8; }
    .border { border-color: #ffe599a8; }
    .padding { border-color: #93c47d8c; }
    .content { background: #6fa8dca8; }
    .tip { position: fixed; pointer-events: none; padding: 5px 8px; border-radius: 3px; background: #fff; color: #202124;
      box-shadow: 0 1px 6px #0006; font: 12px/1.4 system-ui, sans-serif; white-space: nowrap; }
    .tip b { color: #8e004b; } .tip i { color: #0842a0; font-style: normal; } .tip span { color: #5f6368; margin-left: 10px; }
    .paused { position: fixed; inset: 0; background: #0000004d; }
    .paused div { display: flex; align-items: center; gap: 4px; width: max-content; margin: 8px auto; padding: 4px 6px 4px 12px;
      background: #fef6d5; border: 1px solid #d6c98a; border-radius: 4px; color: #202124; font: 13px system-ui, sans-serif; }
    .paused button { border: 0; background: none; color: #0b57d0; font: 15px system-ui, sans-serif; min-width: 28px; min-height: 28px; cursor: pointer; }
  </style><div id="stage"></div>`;
  const stage = shade.getElementById("stage");
  const sides = (style, property, suffix = "") => ["top", "right", "bottom", "left"].map((side) => parseFloat(style.getPropertyValue(`${property}-${side}${suffix}`)) || 0);
  const boxOf = (element) => {
    const style = getComputedStyle(element);
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left, top, width, height, margin: sides(style, "margin"), border: sides(style, "border", "-width"), padding: sides(style, "padding") };
  };
  const highlight = (element, only) => {
    if (paused) return;
    stage.replaceChildren();
    if (!element?.isConnected || element === document.head || document.head.contains(element)) return;
    const box = boxOf(element);
    let frame = {
      left: box.left - box.margin[3], top: box.top - box.margin[0],
      width: box.width + box.margin[1] + box.margin[3], height: box.height + box.margin[0] + box.margin[2],
    };
    for (const layer of ["margin", "border", "padding", "content"]) {
      const widths = box[layer] ?? [0, 0, 0, 0];
      if (!only || only === layer) {
        const part = document.createElement("div");
        part.className = `box ${layer}`;
        Object.entries(frame).forEach(([side, value]) => { part.style[side] = `${Math.max(value, side === "width" || side === "height" ? 0 : -9999)}px`; });
        part.style.borderWidth = widths.map((width) => `${Math.max(0, width)}px`).join(" ");
        stage.append(part);
      }
      frame = {
        left: frame.left + widths[3], top: frame.top + widths[0],
        width: frame.width - widths[1] - widths[3], height: frame.height - widths[0] - widths[2],
      };
    }
    const tip = document.createElement("div");
    tip.className = "tip";
    const name = document.createElement("b");
    name.textContent = element.localName;
    const detail = document.createElement("i");
    detail.textContent = `${element.id ? `#${element.id}` : ""}${[...element.classList].map((item) => `.${item}`).join("")}`;
    const size = document.createElement("span");
    size.textContent = `${+box.width.toFixed(2)} × ${+box.height.toFixed(2)}`;
    tip.append(name, detail, size);
    stage.append(tip);
    const below = box.top + box.height + 6;
    tip.style.left = `${Math.max(4, Math.min(box.left, innerWidth - tip.offsetWidth - 4))}px`;
    tip.style.top = `${below + tip.offsetHeight < innerHeight ? below : Math.max(4, box.top - tip.offsetHeight - 6)}px`;
  };

  const readTree = (element) => ({
    id: identify(element),
    tag: element.localName,
    attributes: attributesOf(element),
    children: [...element.childNodes].flatMap((node) => {
      if (node === overlay) return [];
      if (node.nodeType === Node.ELEMENT_NODE) return [readTree(node)];
      const text = node.nodeType === Node.TEXT_NODE ? node.nodeValue.trim() : "";
      return text ? [{ id: identify(node), text }] : [];
    }),
  });
  const watcher = new MutationObserver(() => send("tree", { tree: readTree(document.documentElement) }));

  let picking = false;
  const under = (event) => (event.target === overlay || event.target === document.documentElement ? document.body : event.target);
  document.addEventListener("pointermove", (event) => { if (picking) highlight(under(event)); }, true);
  document.addEventListener("pointerleave", () => { if (picking) highlight(null); });
  document.addEventListener("click", (event) => {
    if (!picking) return;
    event.preventDefault();
    event.stopPropagation();
    picking = false;
    highlight(null);
    send("picked", { id: identify(under(event)) });
  }, true);
  document.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    send("context-menu", { id: identify(under(event)), x: event.clientX, y: event.clientY });
  });
  document.addEventListener("pointerdown", () => send("pressed"));
  document.addEventListener("submit", (event) => event.preventDefault());
  document.addEventListener("click", (event) => { if (event.target.closest?.("a")) event.preventDefault(); });

  // ---- Debugger: instrument.js turns the script into generators, so the
  // agent decides line by line whether to go on ----
  let breakpoints = new Set();
  let skipBreakpoints = false;
  let paused = null;
  let step = { mode: "run", depth: 0 };
  const frames = [];
  const readScope = (readers) => Object.entries(readers).flatMap(([name, read]) => {
    try {
      return [[name, read()]];
    } catch (error) {
      return /not defined/.test(error.message) ? [] : [[name, undefined, true]];
    }
  });
  const written = (scope) => scope.map(([name, value, unavailable]) => ({
    name, text: unavailable ? "<value unavailable>" : describe(value, true), kind: unavailable ? "empty" : kindOf(value),
  }));
  let globals = {};
  const shouldPause = (line) => {
    if (step.mode === "into") return true;
    if (step.mode === "over") return frames.length <= step.depth || breakpoints.has(line);
    if (step.mode === "out") return frames.length < step.depth || breakpoints.has(line);
    return !skipBreakpoints && breakpoints.has(line);
  };
  const showPause = () => {
    stage.innerHTML = '<div class="paused"><div>Paused in debugger <button type="button" aria-label="Resume script execution">▶</button><button type="button" aria-label="Step over next function call">↷</button></div></div>';
    const [resume, over] = stage.querySelectorAll("button");
    resume.addEventListener("click", () => proceed("run"));
    over.addEventListener("click", () => proceed("over"));
  };
  const drive = (generator) => {
    const advance = () => {
      for (;;) {
        const { done, value } = generator.next();
        if (done) {
          step = { mode: "run", depth: 0 };
          return value;
        }
        const frame = frames[frames.length - 1];
        [frame.line, frame.readers] = value;
        if (shouldPause(frame.line)) {
          const local = readScope(frame.readers);
          const script = readScope(globals);
          paused = { advance, scope: Object.fromEntries([...script, ...local].filter(([, , unavailable]) => !unavailable)) };
          showPause();
          send("paused", {
            line: frame.line, onBreakpoint: breakpoints.has(frame.line),
            local: written(local), script: written(script),
            stack: frames.map(({ name, line }) => ({ name, line })).reverse(),
          });
          return undefined;
        }
      }
    };
    return advance();
  };
  const proceed = (mode) => {
    if (!paused) return;
    const { advance } = paused;
    paused = null;
    stage.replaceChildren();
    step = { mode, depth: frames.length };
    send("resumed");
    advance();
  };
  Object.assign(window, {
    __enter: (name) => frames.push({ name }),
    __leave: () => frames.pop(),
    __drive: drive,
    __globals: (readers) => { globals = readers; },
    __handler: (body) => function handler(...values) { return drive(body.apply(this, values)); },
  });

  // ---- Loading a page ----
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [sheet];
  const runScript = (code) => {
    const script = document.createElement("script");
    script.textContent = code;
    document.documentElement.append(script);
    script.remove();
  };
  const sourceLine = (html, text) => html.slice(0, html.indexOf(text)).split("\n").length;

  const load = async ({ html, css, script, entries, setup }) => {
    ({ files, speed, origin } = setup);
    breakpoints = new Set(setup.breakpoints);
    fillStores(entries);
    loadedAt = performance.now();
    const { offline } = await ask("", "document", { file: "" });
    if (offline) {
      document.body.innerHTML = `<h1>${setup.offline}</h1><p>ERR_INTERNET_DISCONNECTED</p>`;
      send("tree", { tree: readTree(document.documentElement) });
      send("loaded", { finish: 0 });
      return;
    }
    const page = new DOMParser().parseFromString(html, "text/html");
    const link = page.querySelector('link[rel="stylesheet"]');
    if (link) {
      // The lab applies the stylesheet: the element is only there to be read.
      shown.set(link, { rel: "stylesheet" });
      link.setAttribute("rel", "inspected");
    }
    const images = [...page.images].map((image) => {
      const address = image.getAttribute("src");
      shown.set(image, { src: address });
      image.removeAttribute("src");
      return [image, address];
    });
    [...page.documentElement.attributes].forEach(({ name, value }) => document.documentElement.setAttribute(name, value));
    document.head.replaceChildren(...page.head.childNodes);
    const waiting = [];
    if (link) waiting.push(ask("style.css", "stylesheet", { file: "(index)", line: sourceLine(html, "style.css") }).then(() => sheet.replaceSync(css)));
    images.forEach(([image, address]) => waiting.push(loadImage(image, address, { file: "(index)", line: sourceLine(html, address) })));
    const scriptReady = script === undefined ? null : ask("script.js", "script", { file: "(index)", line: sourceLine(html, "script.js") });
    if (scriptReady) waiting.push(scriptReady);
    await waiting[0];
    document.body.replaceChildren(...page.body.childNodes);
    document.documentElement.append(overlay);
    send("tree", { tree: readTree(document.documentElement) });
    watcher.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    await scriptReady;
    if (script !== undefined) runScript(script);
    await Promise.all(waiting);
    send("loaded", { finish: performance.now() - loadedAt });
  };

  const inspect = ({ id, selectors, media }) => {
    const element = nodeOf.get(id);
    if (!(element instanceof Element) || !element.isConnected) return;
    const chain = [];
    for (let node = element; node; node = node.parentElement) {
      chain.push({
        id: identify(node), tag: node.localName, label: `${node.localName}${node.id ? `#${node.id}` : ""}${[...node.classList].map((item) => `.${item}`).join("")}`,
        inline: node.getAttribute("style") ?? "",
        matched: selectors.map((selector) => { try { return node.matches(selector); } catch { return false; } }),
      });
    }
    const style = getComputedStyle(element);
    const { width, height, margin, border, padding } = boxOf(element);
    send("styles", {
      id, chain, media: media.map((query) => !query || matchMedia(query).matches),
      computed: [...style].filter((name) => !name.startsWith("-")).map((name) => [name, style.getPropertyValue(name)]),
      box: { margin, border, padding, width: width - border[1] - border[3] - padding[1] - padding[3], height: height - border[0] - border[2] - padding[0] - padding[2] },
    });
  };

  const commands = {
    load,
    inspect,
    css: ({ css }) => sheet.replaceSync(css),
    inline: ({ id, text }) => nodeOf.get(id)?.setAttribute("style", text),
    pick: ({ on }) => { picking = on; if (!on) highlight(null); },
    highlight: ({ id, only }) => highlight(nodeOf.get(id), only),
    text: ({ id, text }) => { const node = nodeOf.get(id); if (node) node.nodeValue = text; },
    attribute: ({ id, name, value }) => {
      const element = nodeOf.get(id);
      if (!element) return;
      if (element.localName === "img" && name === "src") {
        loadImage(element, value, { file: "(index)" });
        send("tree", { tree: readTree(document.documentElement) });
      } else element.setAttribute(name, value);
    },
    remove: ({ id }) => nodeOf.get(id)?.remove(),
    storage: ({ entries }) => fillStores(entries),
    breakpoints: ({ lines: wanted, skip }) => { breakpoints = new Set(wanted); skipBreakpoints = skip; },
    proceed: ({ mode }) => proceed(mode),
    speed: ({ value }) => { speed = value; },
    evaluate: ({ code }) => {
      turns = 0;
      let answered = false;
      window.__scope = paused?.scope ?? {};
      window.__selected = commands.selected;
      window.__answer = (value) => {
        answered = true;
        send("answer", { text: typeof value === "string" ? describe(value, true) : describe(value), kind: kindOf(value) });
      };
      runScript(code);
      if (!answered) send("answer", { failed: true });
    },
    select: ({ id }) => { commands.selected = nodeOf.get(id); },
  };
  Object.defineProperty(window, "$0", { get: () => commands.selected });

  window.addEventListener("message", (event) => {
    if (event.source !== host || typeof event.data?.type !== "string") return;
    const { type, ...detail } = event.data;
    if (Object.hasOwn(commands, type.replace("devtools:", ""))) commands[type.replace("devtools:", "")](detail);
  });
  send("ready");
})();
