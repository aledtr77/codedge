import { make, icon, iconButton, editInPlace } from "./dom.js";

const STORES = { local: "Local storage", session: "Session storage", cookies: "Cookies" };
const DATA = { "Local and session storage": ["local", "session"], Cookies: ["cookies"] };

export default function createApplicationPanel(lab) {
  let current = "local";
  let chosen = "";
  let editing = false;
  const menu = make("div.dt-files", { role: "group", "aria-label": "Storage" });
  const view = make("div.dt-storage__view");
  const element = make("div.dt-storage", {}, menu, view);

  const entry = (name, label, picture) => make("button", { type: "button", "aria-current": name === current ? "true" : undefined, onclick: () => {
    current = name;
    chosen = "";
    lab.emit(`store:${name}`);
    draw();
  } }, icon(picture), label);

  const change = (next) => lab.setEntries({ ...lab.entries, [current]: next });
  const edit = (target, key, part, value) => {
    editing = true;
    editInPlace(target, { text: value, label: `${part} of ${key}`, onDone: (text) => {
      editing = false;
      if (text !== value) lab.emit("storage-edit");
      change(lab.entries[current].map(([name, content]) => {
        if (name !== key) return [name, content];
        return part === "Key" ? [text, content] : [name, text];
      }));
    } });
  };
  const drawTable = () => {
    const rows = lab.entries[current];
    const cell = (key, part, value) => {
      const target = make("button.dt-cell", { type: "button", title: "Double-click to edit", onclick: () => {
        // A second click on the chosen row edits, so a finger can do it too.
        if (chosen === key) edit(target, key, part, value);
        else { chosen = key; draw(); view.querySelector('[aria-selected="true"] button')?.focus({ preventScroll: true }); }
      } }, value);
      return make("td", {}, target);
    };
    view.replaceChildren(make("div.dt-bar", {}, iconButton("rotate-right", "Refresh", draw),
      iconButton("ban", "Clear all", () => { lab.emit("storage-clear"); change([]); }),
      iconButton("xmark", "Delete selected", () => { lab.emit("storage-delete"); change(lab.entries[current].filter(([name]) => name !== chosen)); chosen = ""; draw(); }, { disabled: !chosen })),
    make("p.dt-origin", {}, lab.origin),
    make("table", {}, make("thead", {}, make("tr", {}, [current === "cookies" ? "Name" : "Key", "Value"].map((name) => make("th", { scope: "col" }, name)))),
      make("tbody", {}, rows.map(([key, value]) => make("tr", { "aria-selected": key === chosen ? "true" : undefined }, cell(key, "Key", key), cell(key, "Value", value))))),
    rows.length ? "" : make("p.dt-empty", {}, current === "cookies" ? "No cookies" : "No data"));
  };
  const drawClear = () => {
    const boxes = Object.keys(DATA).map((label) => {
      const input = make("input", { type: "checkbox", checked: true });
      return { label, input, field: make("label.dt-check", {}, input, label) };
    });
    view.replaceChildren(make("div.dt-clear", {}, make("strong", {}, "Storage"), make("p", {}, lab.origin), boxes.map(({ field }) => field),
      make("button.dt-action", { type: "button", onclick: () => {
        const cleared = boxes.filter(({ input }) => input.checked).flatMap(({ label }) => DATA[label]);
        lab.setEntries(Object.fromEntries(Object.entries(lab.entries).map(([name, items]) => [name, cleared.includes(name) ? [] : items])));
        lab.emit("storage-clear");
      } }, "Clear site data")));
  };
  function draw() {
    if (editing) return;
    menu.replaceChildren(make("div.dt-caption", {}, "Application"), entry("all", "Storage", "database"),
      make("div.dt-caption", {}, "Storage"), ...Object.entries(STORES).map(([name, label]) => entry(name, label, name === "cookies" ? "cookie-bite" : "table-cells")));
    if (current === "all") drawClear();
    else drawTable();
  }
  draw();
  return { element, shown: draw, on: { storage: () => { if (current !== "all") draw(); }, clear: draw } };
}
