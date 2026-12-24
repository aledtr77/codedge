import { t } from "@/i18n/ui.js";
import { make, icon, iconButton } from "./dom.js";
import { sceneFor } from "./scenes.js";
import { instrument } from "./instrument.js";
import { parseStylesheet, writeStylesheet } from "./stylesheet.js";
import createElementsPanel from "./elements-panel.js";
import createConsolePanel from "./console-panel.js";
import createSourcesPanel from "./sources-panel.js";
import createNetworkPanel from "./network-panel.js";
import createApplicationPanel from "./application-panel.js";
import createLighthousePanel from "./lighthouse-panel.js";

// A small browser with working DevTools, drawn after Chrome's. The page being
// inspected runs in the isolated frame at /devtools-page/; the panels here only
// see what its agent tells them.
//   data-scene="styles"            which page and which fault (scenes.js)
//   [data-goal="style:padding"]    ticked when the lab emits that event
const PAGE_URL = "/devtools-page/";
const ORIGIN = "https://treni.example";
const PANELS = {
  elements: ["Elements", createElementsPanel],
  console: ["Console", createConsolePanel],
  sources: ["Sources", createSourcesPanel],
  network: ["Network", createNetworkPanel],
  application: ["Application", createApplicationPanel],
  lighthouse: ["Lighthouse", createLighthousePanel],
};
// Order in Chrome. The two without a panel here are explained in the text.
const TABS = ["elements", "console", "sources", "network", "performance", "memory", "application", "lighthouse"];
const TAB_NAMES = { performance: "Performance", memory: "Memory" };
const DEVICES = { responsive: ["Responsive"], phone: ["iPhone SE", 375, 667], pixel: ["Pixel 7", 412, 915], tablet: ["iPad Mini", 768, 1024] };
const MIN_WIDTH = 240;

const labs = new Map();

function enhance(root) {
  const goals = [...root.querySelectorAll("[data-goal]")];
  const scene = sceneFor(root.dataset.scene, document.documentElement.lang);
  const id = root.id;
  const events = new AbortController();
  const { signal } = events;
  let frame = null;
  let agentReady = false;
  let loads = 0;

  const lab = {
    id, scene, origin: ORIGIN,
    rules: [], tree: null, selected: 0, requests: [], entries: structuredClone(scene.entries),
    breakpoints: new Set(), skipBreakpoints: false, paused: null,
    keepLog: false, cacheOff: false, speed: 1, open: scene.open, current: scene.panel,
    send: (type, detail = {}) => frame?.contentWindow?.postMessage({ type: `devtools:${type}`, ...detail }, "*"),
    emit: (name) => goals.filter((goal) => goal.dataset.goal === name).forEach((goal) => {
      goal.classList.add("is-done");
    }),
    notify: (event, detail) => Object.values(panels).forEach((panel) => panel.on?.[event]?.(detail)),
    applyCss: () => lab.send("css", { css: writeStylesheet(lab.rules) }),
    select: (node) => {
      lab.selected = node;
      lab.send("select", { id: node });
      lab.notify("select");
    },
    setEntries: (entries) => {
      lab.entries = entries;
      lab.send("storage", { entries });
      lab.notify("storage");
    },
    sendBreakpoints: () => lab.send("breakpoints", { lines: [...lab.breakpoints], skip: lab.skipBreakpoints }),
    reload: () => {
      lab.emit("reload");
      load();
    },
    show: (name) => showPanel(name),
    openSource: (file, line) => {
      showPanel("sources");
      panels.sources.openFile(file, line);
      lab.emit("source");
    },
  };

  // ---- The page ----
  const viewport = make("div.dt-viewport");
  const load = () => {
    loads += 1;
    agentReady = false;
    viewport.setAttribute("aria-busy", "true");
    lab.paused = null;
    frame?.remove();
    frame = make("iframe", { sandbox: "allow-scripts", title: scene.title, src: PAGE_URL });
    viewport.append(frame);
    if (!lab.keepLog) {
      lab.requests = [];
      lab.recording = lab.open && (scene.recorded || loads > 1);
      lab.notify("clear");
    }
    const css = scene.cachedCss && !lab.cacheOff ? scene.cachedCss : scene.css;
    lab.servedCss = css;
    lab.rules = parseStylesheet(css);
  };
  const cached = () => loads > 1 && !lab.cacheOff;
  const sizes = () => ({ "": scene.html.length, "style.css": lab.servedCss.length, "script.js": scene.script?.length ?? 0 });

  const messages = {
    ready: () => {
      // A second "ready" from the same frame means the page left on its own.
      if (agentReady) return;
      agentReady = true;
      const own = { "": { ms: 40 }, "style.css": { ms: cached() ? 0 : 25 }, "script.js": { ms: cached() ? 0 : 30 } };
      lab.send("load", {
        html: scene.html, css: lab.servedCss, script: scene.script === undefined ? undefined : instrument(scene.script),
        entries: lab.entries,
        setup: { files: { ...scene.files, ...own }, speed: lab.speed, origin: ORIGIN, breakpoints: [...lab.breakpoints], offline: t("devtools.offline") },
      });
      if (lab.skipBreakpoints) lab.sendBreakpoints();
    },
    tree: ({ tree }) => {
      const first = !lab.tree || !agentReady || lab.freshLoad !== loads;
      lab.tree = tree;
      if (first) {
        lab.freshLoad = loads;
        lab.selected = 0;
      }
      lab.notify("tree", { first });
    },
    styles: (detail) => lab.notify("styles", detail),
    log: (detail) => lab.notify("log", detail),
    answer: (detail) => lab.notify("answer", detail),
    "loop-stopped": () => lab.notify("log", { level: "error", text: t("runner.loopStopped") }),
    request: ({ id: number, pending, ...request }) => {
      if (!lab.recording) return;
      const key = `${loads}-${number}`;
      const known = lab.requests.find((item) => item.key === key);
      const file = scene.files[request.name];
      const own = sizes()[request.name];
      const fromCache = cached() && request.status === 200 && ["stylesheet", "script", "img"].includes(request.kind);
      const details = { ...request, key, pending, fromCache, size: request.status === 404 ? 315 : file?.size ?? own ?? 0, type: request.kind === "img" ? (request.status === 200 ? file.type : "text/html") : request.kind };
      if (known) Object.assign(known, details);
      else lab.requests.push(details);
      lab.notify("requests");
    },
    "image-loaded": () => { if (lab.imageEdited) lab.emit("image"); },
    storage: ({ entries }) => { lab.entries = entries; lab.notify("storage"); },
    picked: ({ id: node }) => {
      inspectButton.setAttribute("aria-pressed", "false");
      showPanel("elements");
      lab.select(node);
      lab.emit("picked");
    },
    paused: (detail) => {
      lab.paused = detail;
      if (!lab.open) toggle(true);
      showPanel("sources");
      lab.notify("paused");
      lab.emit(`paused:${detail.line}`);
      detail.local.forEach(({ name }) => { if (/^tota/.test(name) && /^\d+$/.test(detail.local.find((item) => item.name === name).text)) lab.emit("total-seen"); });
    },
    resumed: () => { lab.paused = null; lab.notify("paused"); },
    loaded: (detail) => {
      viewport.setAttribute("aria-busy", "false");
      if (scene.cachedCss && lab.servedCss === scene.css) lab.emit("fresh");
      lab.notify("loaded", detail);
    },
    pressed: () => closeMenus(),
    "context-menu": ({ id: node, x, y }) => {
      const scale = frame.getBoundingClientRect().width / frame.offsetWidth;
      const area = viewport.getBoundingClientRect();
      const page = frame.getBoundingClientRect();
      contextMenu.style.left = `${Math.max(0, Math.min(page.left - area.left + x * scale, area.width - 210))}px`;
      contextMenu.style.top = `${Math.min(page.top - area.top + y * scale, area.height - 90)}px`;
      contextMenu.hidden = false;
      contextMenu.dataset.node = node;
      contextMenu.querySelector("button:last-child").focus({ preventScroll: true });
    },
  };
  window.addEventListener("message", ({ source, data }) => {
    if (!frame || source !== frame.contentWindow || typeof data?.type !== "string") return;
    const type = data.type.replace("devtools:", "");
    if (Object.hasOwn(messages, type)) messages[type](data);
  }, { signal });

  // ---- The browser around it ----
  const contextMenu = make("div.dt-menu.dt-menu--context", { role: "menu", hidden: true },
    make("button", { type: "button", role: "menuitem", onclick: () => { closeMenus(); lab.reload(); } }, t("devtools.reload")),
    make("button", {
      type: "button", role: "menuitem", onclick: () => {
        closeMenus();
        toggle(true);
        showPanel("elements");
        lab.select(Number(contextMenu.dataset.node));
        lab.emit("inspect");
      },
    }, t("devtools.inspect")));
  const browserMenu = make("div.dt-menu.dt-menu--browser", { role: "menu", hidden: true },
    make("button", { type: "button", role: "menuitem", onclick: () => { closeMenus(); toggle(!lab.open); if (lab.open) lab.emit("inspect"); } }, t("devtools.tools")));
  const menuButton = iconButton("ellipsis-vertical", t("devtools.menu"), () => {
    const wasHidden = browserMenu.hidden;
    closeMenus();
    browserMenu.hidden = !wasHidden;
    menuButton.setAttribute("aria-expanded", String(wasHidden));
  }, { "aria-haspopup": "menu", "aria-expanded": "false" });
  const bar = make("div.dt-browser", {},
    make("div.dt-browser__tabs", { "aria-hidden": "true" }, make("span.dt-browser__tab", {}, icon("train"), make("span", {}, scene.title), icon("xmark"))),
    make("div.dt-browser__bar", {},
      make("span.dt-browser__nav", { "aria-hidden": "true" }, icon("arrow-left"), icon("arrow-right")),
      iconButton("rotate-right", t("devtools.reload"), lab.reload),
      make("span.dt-browser__address", {}, icon("lock"), ORIGIN.replace("https://", "")),
      menuButton, browserMenu));

  // ---- Device toolbar ----
  const device = { on: false, kind: "responsive", width: 375, height: 667, scale: 1 };
  const deviceSelect = make("select", { "aria-label": "Dimensions", onchange: () => {
    device.kind = deviceSelect.value;
    const [, width, height] = DEVICES[device.kind];
    if (width) Object.assign(device, { width, height });
    layoutPage();
  } }, Object.entries(DEVICES).map(([value, [name]]) => make("option", { value }, name)));
  const sizeField = (side, label) => {
    const field = make("input", { type: "number", min: MIN_WIDTH, max: 1600, "aria-label": label, onchange: () => {
      device[side] = Math.min(1600, Math.max(MIN_WIDTH, Number(field.value) || MIN_WIDTH));
      device.kind = "responsive";
      layoutPage();
    } });
    return field;
  };
  const widthField = sizeField("width", t("devtools.width"));
  const heightField = sizeField("height", t("devtools.height"));
  const zoom = make("span.dt-device__zoom");
  const deviceBar = make("div.dt-device", { hidden: true }, make("label", {}, make("span", {}, "Dimensions: "), deviceSelect), widthField, make("span", { "aria-hidden": "true" }, "×"), heightField, zoom,
    iconButton("rotate", "Rotate", () => {
      [device.width, device.height] = [device.height, device.width];
      layoutPage();
    }));
  const handle = make("div.dt-handle", { "aria-hidden": "true", hidden: true });
  handle.addEventListener("pointerdown", (event) => {
    handle.setPointerCapture(event.pointerId);
    const start = { x: event.clientX, width: device.width };
    const move = ({ clientX }) => {
      // The page stays centred, so it grows on both sides.
      device.width = Math.round(Math.min(1200, Math.max(MIN_WIDTH, start.width + (clientX - start.x) * 2 / device.scale)));
      device.kind = "responsive";
      layoutPage();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", () => handle.removeEventListener("pointermove", move), { once: true });
  });
  const layoutPage = () => {
    deviceBar.hidden = !device.on;
    handle.hidden = !device.on;
    viewport.classList.toggle("is-device", device.on);
    const page = { width: "", height: "", transform: "", left: "" };
    if (device.on) {
      const room = viewport.clientWidth - 32;
      device.scale = Math.min(1, room / device.width);
      const height = Math.min(device.height, viewport.clientHeight / device.scale);
      const left = (viewport.clientWidth - device.width * device.scale) / 2;
      Object.assign(page, { width: `${device.width}px`, height: `${height}px`, transform: `scale(${device.scale})`, left: `${left}px` });
      handle.style.left = `${left + device.width * device.scale}px`;
      deviceSelect.value = device.kind;
      widthField.value = device.width;
      heightField.value = device.height;
      zoom.textContent = `${Math.round(device.scale * 100)}%`;
      if (device.width < 500) lab.emit("narrow");
    }
    for (const [name, value] of Object.entries(page)) viewport.style.setProperty(`--page-${name}`, value || "initial");
    if (lab.selected) lab.notify("select");
  };
  const deviceButton = iconButton("mobile-screen-button", "Toggle device toolbar", () => {
    device.on = !device.on;
    deviceButton.setAttribute("aria-pressed", String(device.on));
    if (device.on) lab.emit("device");
    layoutPage();
  }, { "aria-pressed": "false" });

  // ---- DevTools ----
  const inspectButton = iconButton("arrow-pointer", "Select an element in the page to inspect it", () => {
    const on = inspectButton.getAttribute("aria-pressed") !== "true";
    inspectButton.setAttribute("aria-pressed", String(on));
    lab.send("pick", { on });
  }, { "aria-pressed": "false" });
  inspectButton.classList.add("dt-icon--inspect");
  const tabs = new Map(TABS.map((name) => {
    const label = PANELS[name]?.[0] ?? TAB_NAMES[name];
    return [name, make("button.dt-tab", {
      type: "button", role: "tab", id: `${id}-tab-${name}`, "aria-controls": `${id}-panel`, onclick: () => showPanel(name),
    }, label)];
  }));
  const strip = make("div.dt-tabs", { role: "tablist", "aria-label": "DevTools" }, [...tabs.values()]);
  strip.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const names = TABS.filter((name) => !tabs.get(name).hidden);
    const next = names[(names.indexOf(lab.current) + step + names.length) % names.length];
    showPanel(next);
    tabs.get(next).focus({ preventScroll: true });
  });
  const more = make("select.dt-more", { "aria-label": "More tabs", onchange: () => { showPanel(more.value); } });
  const moreBox = make("span.dt-more-box", { hidden: true }, icon("angles-right"), more);
  const errorCount = make("button.dt-count", { type: "button", hidden: true, "aria-label": "Open Console", onclick: () => showPanel("console") });
  const toolbar = make("div.dt-toolbar", {}, inspectButton, deviceButton, strip, moreBox, errorCount,
    make("span.dt-still", { "aria-hidden": "true" }, icon("gear")),
    iconButton("xmark", "Close DevTools", () => toggle(false)));
  const stage = make("div.dt-panel", { role: "tabpanel", id: `${id}-panel` });
  const tools = make("div.dt-tools", { lang: "en" }, toolbar, stage);

  const panels = Object.fromEntries(Object.entries(PANELS).map(([name, [, create]]) => [name, create(lab)]));
  lab.countErrors = (count) => {
    errorCount.hidden = !count;
    errorCount.replaceChildren(icon("circle-xmark"), String(count));
    errorCount.setAttribute("aria-label", `${count} errors: open Console`);
    fitTabs();
  };

  // Tabs that do not fit go behind », as in Chrome.
  const fitTabs = () => {
    tabs.forEach((tab) => { tab.hidden = false; });
    moreBox.hidden = true;
    if (strip.scrollWidth > strip.clientWidth) moreBox.hidden = false;
    const order = TABS.filter((name) => name !== lab.current).reverse();
    const hiddenTabs = [];
    while (strip.scrollWidth > strip.clientWidth && order.length) {
      const name = order.shift();
      tabs.get(name).hidden = true;
      hiddenTabs.unshift(name);
    }
    more.replaceChildren(make("option", { value: "", disabled: true, selected: true }, "»"), ...hiddenTabs.map((name) => make("option", { value: name }, tabs.get(name).textContent)));
  };
  function showPanel(name) {
    lab.current = name;
    tabs.forEach((tab, key) => {
      tab.setAttribute("aria-selected", String(key === name));
      tab.tabIndex = key === name ? 0 : -1;
    });
    stage.setAttribute("aria-labelledby", `${id}-tab-${name}`);
    const content = panels[name]?.element ?? make("p.dt-empty", { lang: document.documentElement.lang }, t(`devtools.${name}`));
    if (stage.firstChild !== content) stage.replaceChildren(content);
    fitTabs();
    panels[name]?.shown?.();
    if (lab.started) lab.emit(`tab:${name}`);
  }
  function toggle(open) {
    lab.open = open;
    tools.hidden = !open;
    if (!open) {
      lab.send("pick", { on: false });
      inspectButton.setAttribute("aria-pressed", "false");
      lab.emit("closed");
    } else fitTabs();
    layoutPage();
  }
  function closeMenus() {
    contextMenu.hidden = true;
    browserMenu.hidden = true;
    menuButton.setAttribute("aria-expanded", "false");
  }

  viewport.append(contextMenu, handle);
  const browser = make("div.dt-window", {}, bar, deviceBar, viewport, tools);
  const again = make("button.devtools-lab__restart", { type: "button", onclick: () => { restore(); enhance(root); } }, t("devtools.restart"));
  const mount = root.querySelector(".devtools-lab__mount");
  mount.replaceChildren(browser, again);
  document.addEventListener("click", (event) => { if (!browser.contains(event.target)) closeMenus(); }, { signal });
  browser.addEventListener("click", (event) => { if (!event.target.closest(".dt-menu, [aria-haspopup]")) closeMenus(); });
  browser.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenus(); });
  tools.hidden = !lab.open;
  showPanel(lab.current);
  lab.started = true;
  const resizer = new ResizeObserver(() => { fitTabs(); layoutPage(); });
  resizer.observe(browser);

  // One page per window, and there are many: each starts when it gets close.
  const nearby = new IntersectionObserver((seen) => {
    if (!seen.some(({ isIntersecting }) => isIntersecting)) return;
    nearby.disconnect();
    load();
  }, { rootMargin: "600px 0px" });
  nearby.observe(root);
  root.classList.add("is-ready");

  function restore() {
    events.abort();
    nearby.disconnect();
    resizer.disconnect();
    frame = null;
    mount.replaceChildren();
    goals.forEach((goal) => goal.classList.remove("is-done"));
    root.classList.remove("is-ready");
  }
  labs.set(root, restore);
}

export default function initDevToolsLabs() {
  document.querySelectorAll(".devtools-lab").forEach(enhance);
}

// The translation walks the authored markup, so the windows leave and return.
window.addEventListener("codedge:lang-will-change", () => labs.forEach((restore) => restore()));
window.addEventListener("codedge:lang-changed", () => [...labs.keys()].forEach(enhance));
