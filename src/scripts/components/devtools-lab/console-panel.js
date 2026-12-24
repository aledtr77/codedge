import { t } from "@/i18n/ui.js";
import { make, icon, iconButton, filterField } from "./dom.js";
import guardLoops from "../code-explorer/loop-guard.js";
import { consoleCode } from "./instrument.js";

const ICONS = { error: "circle-xmark", network: "circle-xmark", warn: "triangle-exclamation" };

export default function createConsolePanel(lab) {
  const history = [];
  let position = 0;
  let errors = 0;
  let filter = "";

  const output = make("ol.dt-log", { role: "log", "aria-label": "Console messages" });
  const input = make("input.dt-prompt__field", { type: "text", "aria-label": t("devtools.prompt"), autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
  const run = make("button.dt-prompt__run", { type: "submit" }, t("devtools.run"));
  const form = make("form.dt-prompt", {}, make("span", { "aria-hidden": "true" }, "›"), input, run);
  const screen = make("div.dt-console__screen", { onclick: (event) => {
    if (event.target === screen && !getSelection().toString()) input.focus({ preventScroll: true });
  } }, output, form);
  const clear = () => {
    output.replaceChildren();
    errors = 0;
    lab.countErrors?.(0);
  };
  const applyFilter = () => [...output.children].forEach((line) => { line.hidden = !line.textContent.toLowerCase().includes(filter); });
  const element = make("div.dt-console", {},
    make("div.dt-bar", {}, iconButton("ban", "Clear console", clear), make("span.dt-still", { "aria-hidden": "true" }, "top ▾"),
      filterField("Filter console messages", (text) => { filter = text; applyFilter(); }), make("span.dt-still.dt-wide-only", { "aria-hidden": "true" }, "Default levels ▾")),
    screen);

  const add = (kind, content, link) => {
    const mark = ICONS[kind] ? icon(ICONS[kind]) : make("span.dt-line__mark", { "aria-hidden": "true" }, { typed: "›", answer: "‹" }[kind] ?? "");
    output.append(make(`li.dt-line.dt-line--${kind}`, {}, mark, make("span.dt-line__text", {}, content), link));
    applyFilter();
    screen.scrollTop = screen.scrollHeight;
  };
  const sourceLink = (line) => line && make("button.dt-link", { type: "button", onclick: () => lab.openSource("script.js", line) }, `script.js:${line}`);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const typed = input.value.trim();
    if (!typed) return;
    history.push(typed);
    position = history.length;
    input.value = "";
    add("typed", typed);
    if (/^clear\(\);?$/.test(typed)) {
      clear();
      return;
    }
    const names = lab.paused ? [...new Set([...lab.paused.script, ...lab.paused.local].filter(({ text }) => text !== "<value unavailable>").map(({ name }) => name))] : [];
    lab.send("evaluate", { code: guardLoops(consoleCode(typed, names)) });
  });
  input.addEventListener("keydown", (event) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step || !history.length) return;
    event.preventDefault();
    position = Math.min(history.length, Math.max(0, position + step));
    input.value = history[position] ?? "";
  });

  return {
    element,
    on: {
      clear,
      log: ({ level, text, line }) => {
        if (level === "error" || level === "network") {
          errors += 1;
          lab.countErrors(errors);
        }
        const link = level === "network"
          ? make("button.dt-link", { type: "button", onclick: () => lab.show("network") }, "(index)")
          : sourceLink(line);
        add(level, level === "error" && line ? `${text}\n    at script.js:${line}` : text, link);
      },
      answer: ({ text, kind, failed }) => {
        if (failed) return;
        add("answer", make(`span.dt-value--${kind}`, {}, text));
        lab.emit("answer");
        lab.emit(`answer:${kind}`);
      },
    },
  };
}
