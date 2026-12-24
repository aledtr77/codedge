import Prism from "../code-explorer/syntax.js";
import { make, icon, iconButton } from "./dom.js";

const LANGUAGES = { "(index)": "markup", "script.js": "javascript", "style.css": "css" };
const ICONS = { "(index)": "file", "script.js": "file-code", "style.css": "palette" };

export default function createSourcesPanel(lab) {
  const { scene, id } = lab;
  const files = ["(index)", ...(scene.script === undefined ? [] : ["script.js"]), "style.css"];
  let current = scene.script === undefined ? "(index)" : "script.js";
  let marked = 0;

  const list = make("div.dt-files", { role: "group", "aria-label": "Page files" });
  const code = make("ol.dt-code", { tabindex: "0", "aria-label": "Source code" });
  const fileTab = make("div.dt-file-tab");
  const side = make("div.dt-debugger__state");
  const steps = [
    ["play", "Resume script execution", "run"],
    ["share", "Step over next function call", "over"],
    ["arrow-down", "Step into next function call", "into"],
    ["arrow-up", "Step out of current function", "out"],
  ].map(([name, label, mode]) => iconButton(name, label, () => { lab.emit(`step:${mode}`); lab.send("proceed", { mode }); }, { disabled: true }));
  const skip = iconButton("ban", "Deactivate breakpoints", () => {
    lab.skipBreakpoints = !lab.skipBreakpoints;
    skip.setAttribute("aria-pressed", String(lab.skipBreakpoints));
    lab.sendBreakpoints();
    draw();
  }, { "aria-pressed": "false" });
  const element = make("div.dt-sources", {}, make("div.dt-sources__files", {}, make("div.dt-caption", {}, "Page"), list),
    make("div.dt-sources__code", {}, fileTab, code),
    make("div.dt-debugger", {}, make("div.dt-bar", { role: "group", "aria-label": "Debugger" }, steps, skip), side));

  const textOf = (file) => ({ "(index)": scene.html, "script.js": scene.script, "style.css": lab.servedCss ?? scene.css })[file];
  // Only lines with code can hold a breakpoint; others move down, as in Chrome.
  const breakable = (line) => {
    const lines = scene.script.split("\n");
    for (let at = line; at <= lines.length; at += 1) {
      if (lines[at - 1].trim() && !/^(\}|function\b)/.test(lines[at - 1].trim())) return at;
    }
    return 0;
  };
  const toggle = (line) => {
    const at = lab.breakpoints.has(line) ? line : breakable(line);
    if (!at) return;
    if (lab.breakpoints.has(at)) lab.breakpoints.delete(at);
    else {
      lab.breakpoints.add(at);
      lab.emit("breakpoint");
      lab.emit(`breakpoint:${at}`);
    }
    lab.sendBreakpoints();
    draw();
    code.querySelector(`li:nth-child(${at}) button`)?.focus({ preventScroll: true });
  };

  const drawCode = () => {
    const language = LANGUAGES[current];
    // The snippets come from scenes.js and Prism escapes what it colours.
    const lines = textOf(current).split("\n").map((line) => Prism.highlight(line, Prism.languages[language], language));
    const script = current === "script.js";
    code.replaceChildren(...lines.map((html, index) => {
      const number = index + 1;
      const active = script && lab.paused?.line === number;
      const row = make("li", { "aria-current": active ? "step" : undefined });
      row.append(script
        ? make("button.dt-gutter", { type: "button", "aria-pressed": String(lab.breakpoints.has(number)), "aria-label": `Breakpoint, line ${number}`, onclick: () => toggle(number) }, String(number))
        : make("span.dt-gutter", { "aria-hidden": "true" }, String(number)));
      const text = make("span.dt-code__text");
      text.innerHTML = html;
      row.append(text);
      if (script && lab.paused) {
        const [, name] = /^\s*const (\w+) =/.exec(scene.script.split("\n")[index]) ?? [];
        const known = lab.paused.local.find((item) => item.name === name && item.text !== "<value unavailable>");
        if (known && number < lab.paused.line) row.append(make("span.dt-inline-value", {}, `${name} = ${known.text}`));
      }
      row.classList.toggle("is-paused", active);
      row.classList.toggle("is-marked", number === marked);
      row.classList.toggle("is-off", lab.skipBreakpoints);
      return row;
    }));
  };
  const variables = (items) => make("dl.dt-scope", {}, items.map(({ name, text, kind }) => make("div", {}, make("dt", {}, `${name}: `), make(`dd.dt-value--${kind}`, {}, text))));
  const drawSide = () => {
    const { paused } = lab;
    steps.forEach((button) => { button.disabled = !paused; });
    const marks = [...lab.breakpoints].sort((a, b) => a - b);
    side.replaceChildren(
      paused ? make("p.dt-paused", { role: "status" }, icon("circle-info"), paused.onBreakpoint ? "Paused on breakpoint" : "Debugger paused") : "",
      make("h4", {}, "▾ Breakpoints"),
      marks.length ? make("ul", {}, marks.map((line) => make("li", {}, make("button.dt-link", { type: "button", onclick: () => openFile("script.js", line) }, `script.js:${line}`), " ", make("code", {}, scene.script.split("\n")[line - 1].trim())))) : make("p.dt-dim", {}, "No breakpoints"),
      make("h4", {}, "▾ Scope"),
      ...(paused ? [paused.local.length ? make("strong", {}, "Local") : "", paused.local.length ? variables(paused.local) : "", make("strong", {}, "Script"), variables(paused.script)] : [make("p.dt-dim", {}, "Not paused")]),
      make("h4", {}, "▾ Call Stack"),
      paused ? make("ul", {}, paused.stack.map(({ name, line }) => make("li", {}, name, " ", make("span.dt-dim", {}, `script.js:${line}`)))) : make("p.dt-dim", {}, "Not paused"),
    );
  };
  function draw() {
    list.replaceChildren(make("div.dt-files__site", {}, icon("cloud"), lab.origin.replace("https://", "")), ...files.map((file) => make("button", { type: "button", "aria-current": file === current ? "true" : undefined, onclick: () => openFile(file) }, icon(ICONS[file]), file)));
    fileTab.textContent = current;
    fileTab.id = `${id}-file`;
    drawCode();
    drawSide();
  }
  function openFile(file, line = 0) {
    current = file;
    marked = line;
    draw();
    const row = line && code.children[line - 1];
    // scrollIntoView would move the guide too.
    if (row) code.scrollTop = row.offsetTop - code.clientHeight / 2;
  }
  draw();

  return {
    element,
    openFile,
    shown: draw,
    on: {
      clear: draw,
      paused: () => {
        if (lab.paused) openFile("script.js", 0);
        else draw();
        const row = lab.paused && code.children[lab.paused.line - 1];
        if (row) code.scrollTop = Math.max(0, row.offsetTop - code.clientHeight / 2);
      },
    },
  };
}
