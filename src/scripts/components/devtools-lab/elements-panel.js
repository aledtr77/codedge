import { make, icon, checkbox, editInPlace } from "./dom.js";
import { isInherited, isShorthand, overridden, parseDeclarations, strongestFirst, writeDeclarations } from "./stylesheet.js";

const VOID = new Set(["img", "input", "br", "meta", "link", "hr"]);
const COLOR_NAMES = /color|background|border|fill/;
// The part of Chrome's own stylesheet that concerns these pages.
const BROWSER_RULES = {
  html: "display: block",
  body: "display: block; margin: 8px",
  h1: "display: block; font-size: 2em; margin-block: 0.67em; font-weight: bold",
  ul: "display: block; list-style-type: disc; margin-block: 1em; padding-inline-start: 40px",
  li: "display: list-item; text-align: -webkit-match-parent",
  p: "display: block; margin-block: 1em",
  nav: "display: block",
  img: "overflow-clip-margin: content-box; overflow: clip",
  button: "appearance: auto; color: buttontext; background-color: buttonface; padding: 1px 6px; border: 2px outset buttonborder; font: 13.3333px Arial; text-align: center; cursor: default; display: inline-block",
};
const browserRules = Object.fromEntries(Object.entries(BROWSER_RULES).map(([tag, text]) => [tag, parseDeclarations(text)]));
const isValid = ({ name, value }) => CSS.supports(name, value) || value.startsWith("-webkit-") || name === "overflow-clip-margin";
const round = (value) => String(+value.toFixed(2));

export default function createElementsPanel(lab) {
  const { id, scene } = lab;
  const openNodes = new Set();
  let side = scene.side ?? "styles";
  let details = null;
  let inline = [];
  let editing = false;
  let computedFilter = "";
  let showAll = false;

  const tree = make("div.dt-tree", { role: "tree", "aria-label": "DOM tree", tabindex: "0" });
  const crumbs = make("div.dt-crumbs", { role: "group", "aria-label": "DOM path" });
  const sideTabs = ["styles", "computed"].map((name) => make("button.dt-tab", {
    type: "button", role: "tab", id: `${id}-side-${name}`, "aria-controls": `${id}-side`, onclick: () => showSide(name),
  }, name === "styles" ? "Styles" : "Computed"));
  const sidePane = make("div.dt-side__content", { role: "tabpanel", id: `${id}-side` });
  const element = make("div.dt-elements", {},
    make("div.dt-elements__dom", {}, tree, crumbs),
    make("div.dt-side", {}, make("div.dt-tabs", { role: "tablist", "aria-label": "Styles and Computed" }, sideTabs), sidePane));

  // ---- DOM tree ----
  const find = (node, test, path = []) => {
    if (!node) return null;
    if (test(node)) return [...path, node];
    for (const child of node.children ?? []) {
      const found = find(child, test, [...path, node]);
      if (found) return found;
    }
    return null;
  };
  const pathTo = (wanted) => find(lab.tree, (node) => node.id === wanted) ?? [];
  const isInline = ({ children }) => children.length === 0 || (children.length === 1 && children[0].text !== undefined && children[0].text.length < 70);

  const editText = (target, { id: node, text }) => {
    editing = true;
    editInPlace(target, { text, label: "Edit text", onDone: (value) => {
      editing = false;
      if (value !== text) {
        lab.send("text", { id: node, text: value });
        lab.emit("text");
      }
      drawTree();
    } });
  };
  const editAttribute = (target, node, name, value) => {
    editing = true;
    editInPlace(target, { text: value, label: `Edit ${name}`, onDone: (changed) => {
      editing = false;
      if (changed !== value) {
        if (name === "src") lab.imageEdited = true;
        lab.send("attribute", { id: node.id, name, value: changed });
        lab.emit(`attribute:${name}`);
      }
      drawTree();
    } });
  };
  // Double click with a mouse, a second tap on the selected line with a finger.
  const editable = (className, text, edit) => {
    const target = make(`span.${className}`, {}, text);
    target.addEventListener("dblclick", (event) => { event.stopPropagation(); edit(target); });
    return target;
  };
  const openingTag = (node) => make("span.dt-tag", {}, `<${node.tag}`,
    node.attributes.map(([name, value]) => [" ", make("span.dt-attribute", {}, name), '="', editable("dt-value", value, (target) => editAttribute(target, node, name, value)), '"']), ">");
  const textOf = (node) => editable("dt-text", node.text, (target) => editText(target, node));

  const row = (depth, node, content, { closing = false, expandable = false } = {}) => {
    const selected = node.id === lab.selected && !closing;
    const line = make("div.dt-row", {
      role: closing ? "presentation" : "treeitem", id: closing ? undefined : `${id}-node-${node.id}`,
      "aria-selected": closing ? undefined : String(selected), "aria-level": closing ? undefined : depth + 1,
      "aria-expanded": expandable && !closing ? String(openNodes.has(node.id)) : undefined,
      onclick: () => { if (lab.selected !== node.id) lab.select(node.id); tree.focus({ preventScroll: true }); },
      onpointerenter: () => lab.send("highlight", { id: node.id }),
    });
    line.style.setProperty("--depth", depth);
    line.append(expandable && !closing
      ? make("span.dt-arrow", { "aria-hidden": "true", onclick: (event) => { event.stopPropagation(); toggleNode(node); } }, openNodes.has(node.id) ? "▾" : "▸")
      : make("span.dt-arrow", { "aria-hidden": "true" }), ...content);
    if (selected) line.append(make("span.dt-dollar", {}, " == $0"));
    return line;
  };
  const rowsOf = (node, depth) => {
    if (node.text !== undefined) return [row(depth, node, [textOf(node)])];
    const end = `</${node.tag}>`;
    if (VOID.has(node.tag)) return [row(depth, node, [openingTag(node)])];
    if (isInline(node)) return [row(depth, node, [openingTag(node), ...node.children.map(textOf), make("span.dt-tag", {}, end)])];
    if (!openNodes.has(node.id)) return [row(depth, node, [openingTag(node), make("span.dt-dots", { "aria-hidden": "true" }, "⋯"), make("span.dt-tag", {}, end)], { expandable: true })];
    return [row(depth, node, [openingTag(node)], { expandable: true }), ...node.children.flatMap((child) => rowsOf(child, depth + 1)), row(depth, node, [make("span.dt-tag", {}, end)], { closing: true })];
  };
  function toggleNode(node) {
    if (openNodes.has(node.id)) openNodes.delete(node.id);
    else {
      openNodes.add(node.id);
      if (node.tag === "ul") lab.emit("expand");
    }
    drawTree();
  }
  function drawTree() {
    if (!lab.tree || editing) return;
    const top = tree.scrollTop;
    tree.replaceChildren(make("div.dt-row.dt-doctype", { role: "presentation" }, "<!DOCTYPE html>"), ...rowsOf(lab.tree, 0));
    tree.scrollTop = top;
    if (lab.selected) tree.setAttribute("aria-activedescendant", `${id}-node-${lab.selected}`);
    crumbs.replaceChildren(...pathTo(lab.selected).filter(({ tag }) => tag).map((node) => {
      const read = (name) => node.attributes.find(([key]) => key === name)?.[1];
      const label = `${node.tag}${read("id") ? `#${read("id")}` : ""}${(read("class") ?? "").split(/\s+/).filter(Boolean).map((name) => `.${name}`).join("")}`;
      return make("button", { type: "button", "aria-current": node.id === lab.selected ? "true" : undefined, onclick: () => lab.select(node.id) }, label);
    }));
  }
  // Not scrollIntoView: it would scroll the guide as well.
  function showSelected() {
    const line = tree.querySelector('[aria-selected="true"]');
    if (!line) return;
    const above = line.getBoundingClientRect().top - tree.getBoundingClientRect().top;
    const below = above + line.offsetHeight - tree.clientHeight;
    if (above < 0) tree.scrollTop += above;
    else if (below > 0) tree.scrollTop += below;
  }
  tree.addEventListener("pointerleave", () => lab.send("highlight", { id: 0 }));
  tree.addEventListener("keydown", (event) => {
    const visible = [...tree.querySelectorAll('[role="treeitem"]')].map((line) => Number(line.id.split("-").pop()));
    const at = visible.indexOf(lab.selected);
    const path = pathTo(lab.selected);
    const node = path.at(-1);
    const keys = {
      ArrowDown: () => lab.select(visible[Math.min(at + 1, visible.length - 1)]),
      ArrowUp: () => lab.select(visible[Math.max(at - 1, 0)]),
      ArrowRight: () => { if (node?.children?.length && !isInline(node) && !openNodes.has(node.id)) toggleNode(node); },
      ArrowLeft: () => { if (openNodes.has(node?.id)) toggleNode(node); else if (path.length > 1) lab.select(path.at(-2).id); },
      Delete: () => {
        if (path.length < 3) return;
        lab.send("remove", { id: node.id });
        lab.select(path.at(-2).id);
      },
      Enter: () => {
        const line = tree.querySelector(`#${CSS.escape(`${id}-node-${lab.selected}`)}`);
        line?.querySelector(".dt-text, .dt-value")?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      },
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    keys[event.key]();
    showSelected();
  });

  // ---- Styles ----
  const ask = () => {
    if (!lab.selected) return;
    lab.send("inspect", { id: lab.selected, selectors: lab.rules.map(({ selector }) => selector), media: lab.rules.map(({ media }) => media) });
  };
  const changed = (declaration, rule) => {
    if (rule) lab.applyCss();
    else lab.send("inline", { id: lab.selected, text: writeDeclarations(inline) });
    ask();
  };
  const report = (declaration) => {
    lab.emit("style");
    lab.emit(`style:${declaration.name}`);
    if (!declaration.on) lab.emit(`off:${declaration.name}`);
  };

  const colorField = (declaration, rule) => {
    if (!COLOR_NAMES.test(declaration.name) || !CSS.supports("color", declaration.value)) return null;
    const probe = make("canvas").getContext("2d");
    probe.fillStyle = declaration.value;
    const field = make("input.dt-swatch", { type: "color", "aria-label": `Color of ${declaration.name}` });
    field.value = /^#[0-9a-f]{6}$/i.test(probe.fillStyle) ? probe.fillStyle : "#000000";
    field.addEventListener("input", () => {
      declaration.value = field.value;
      if (rule) lab.applyCss();
      field.nextSibling.textContent = field.value;
    });
    field.addEventListener("change", () => { report(declaration); changed(declaration, rule); });
    return field;
  };
  const stepValue = (event, input) => {
    const step = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!step || !/-?\d/.test(input.value)) return false;
    input.value = input.value.replace(/-?\d+(\.\d+)?/, (number) => String(+(Number(number) + step * (event.shiftKey ? 10 : 1)).toFixed(2)));
    return true;
  };
  const editPart = (target, part, declaration, rule) => {
    editing = true;
    const before = declaration[part];
    editInPlace(target, {
      text: before, label: part === "value" ? `Value of ${declaration.name}` : "Property name",
      onKey: part === "value" ? stepValue : undefined,
      onInput: (text) => {
        declaration[part] = text.replace(/;\s*$/, "");
        if (rule) lab.applyCss();
        else lab.send("inline", { id: lab.selected, text: writeDeclarations(inline) });
      },
      onDone: (text) => {
        editing = false;
        declaration[part] = text.replace(/;\s*$/, "").trim();
        const list = rule ? rule.declarations : inline;
        if (!declaration.name) list.splice(list.indexOf(declaration), 1);
        else if (declaration[part] !== before || part === "value") report(declaration);
        if (part === "name" && declaration.name && !declaration.value) {
          drawStyles();
          const added = sidePane.querySelector(".dt-declaration.is-new .dt-declaration__value");
          if (added) { editPart(added, "value", declaration, rule); return; }
        }
        changed(declaration, rule);
      },
    });
  };

  const declarationRow = (declaration, rule, loses, locked) => {
    const valid = locked || isValid(declaration);
    const line = make("div.dt-declaration", {});
    line.classList.toggle("is-lost", loses || !valid || !declaration.on);
    line.classList.toggle("is-new", !declaration.value);
    const name = make(locked ? "span.dt-property" : "button.dt-property", locked ? {} : { type: "button", onclick: () => editPart(name, "name", declaration, rule) }, declaration.name);
    const value = make(locked ? "span.dt-declaration__value" : "button.dt-declaration__value", locked ? {} : { type: "button", onclick: () => editPart(value, "value", declaration, rule) }, declaration.value);
    if (!locked) {
      const box = make("input", { type: "checkbox", checked: declaration.on, "aria-label": `Toggle ${declaration.name}`, onchange: () => {
        declaration.on = box.checked;
        report(declaration);
        changed(declaration, rule);
      } });
      line.append(box);
    }
    if (!valid && declaration.value) line.append(make("span.dt-invalid", { role: "img", "aria-label": "Invalid property", title: CSS.supports(declaration.name, "inherit") ? "Invalid property value" : "Unknown property name" }, "⚠"));
    line.append(name, ": ");
    if (isShorthand(declaration.name)) line.append(make("span.dt-shorthand", { "aria-hidden": "true" }, "▸"));
    if (!locked) line.append(colorField(declaration, rule) ?? "");
    line.append(value, ";");
    return line;
  };
  const block = ({ selector, source, line, media, declarations, rule, locked, className = "" }, losers, visible = () => true) => {
    const box = make(`div.dt-rule${className}`);
    if (media) box.append(make("div.dt-media", {}, `@media ${media}`));
    const origin = line ? make("button.dt-link", { type: "button", onclick: () => lab.openSource("style.css", line) }, `${source}:${line}`) : source && make("em", {}, source);
    box.append(make("div.dt-rule__head", {}, make("span.dt-selector", {}, selector, " {"), origin));
    declarations.filter(visible).forEach((declaration) => box.append(declarationRow(declaration, rule, losers.has(declaration), locked)));
    const end = make("div.dt-rule__end", {}, "}");
    if (!locked) {
      end.append(make("button.dt-add", { type: "button", "aria-label": `Add a property to ${selector}`, title: "Add a property", onclick: () => {
        const declaration = { name: "", value: "", on: true };
        declarations.push(declaration);
        const target = make("span");
        end.before(make("div.dt-declaration", {}, target));
        editPart(target, "name", declaration, rule);
      } }, icon("plus")));
    }
    box.append(end);
    return box;
  };

  function drawStyles() {
    if (!details || editing) return;
    const [own, ...ancestors] = details.chain;
    const active = (level) => strongestFirst(lab.rules.filter((rule, index) => level.matched[index] && details.media[index]));
    const rules = active(own);
    const browserOwn = browserRules[own.tag];
    const groups = [inline, ...rules.map(({ declarations }) => declarations), browserOwn ?? []];
    const inherited = ancestors.map((level) => ({ level, rules: active(level).filter(({ declarations }) => declarations.some(({ name }) => isInherited(name))) })).filter((item) => item.rules.length);
    const inheritedOnly = (declaration) => isInherited(declaration.name);
    const losers = overridden([...groups, ...inherited.flatMap((item) => item.rules.map(({ declarations }) => declarations.filter(inheritedOnly)))], isValid);
    const top = sidePane.scrollTop;
    sidePane.replaceChildren(
      block({ selector: "element.style", declarations: inline, className: ".dt-rule--inline" }, losers),
      ...rules.map((rule) => block({ ...rule, rule, source: "style.css" }, losers)),
      browserOwn ? block({ selector: own.tag, source: "user agent stylesheet", declarations: browserOwn, locked: true, className: ".dt-rule--browser" }, losers) : "",
      ...inherited.flatMap((item) => [
        make("div.dt-inherited", {}, "Inherited from ", make("button.dt-link", { type: "button", onclick: () => lab.select(item.level.id) }, item.level.label)),
        ...item.rules.map((rule) => block({ ...rule, rule, source: "style.css" }, losers, inheritedOnly)),
      ]),
      boxModel(),
    );
    sidePane.scrollTop = top;
  }

  // ---- Box model and Computed ----
  function boxModel() {
    const { box } = details;
    const zone = (name, inner) => {
      const area = make(`div.dt-box.dt-box--${name}`, { onpointerover: (event) => {
        event.stopPropagation();
        lab.send("highlight", { id: lab.selected, only: name });
        lab.emit("box");
        lab.emit(`box:${name}`);
      } });
      if (name === "content") return area.appendChild(make("span", {}, `${round(box.width)}×${round(box.height)}`)).parentElement;
      const write = (index) => (box[name][index] ? round(box[name][index]) : name === "margin" || name === "border" ? "-" : "0");
      area.append(make("span.dt-box__name", {}, name), make("span.dt-box__top", {}, write(0)), make("span.dt-box__left", {}, write(3)), inner, make("span.dt-box__right", {}, write(1)), make("span.dt-box__bottom", {}, write(2)));
      return area;
    };
    const model = make("div.dt-boxes", { onpointerleave: () => lab.send("highlight", { id: 0 }) }, zone("margin", zone("border", zone("padding", zone("content")))));
    return model;
  }
  function drawComputed() {
    if (!details) return;
    const mine = new Set(lab.rules.filter((rule, index) => details.chain[0].matched[index]).flatMap(({ declarations }) => declarations.map(({ name }) => name)));
    const usual = new Set(["display", "width", "height", "color", "font-size", "font-family", "background-color", "margin-top", "margin-bottom", "padding-top", "padding-left"]);
    const list = make("dl.dt-computed");
    const fill = () => list.replaceChildren(...details.computed
      .filter(([name]) => (showAll || mine.has(name) || usual.has(name)) && name.includes(computedFilter))
      .map(([name, value]) => make("div", {}, make("dt", {}, name), make("dd", {}, value))));
    const input = make("input", { type: "search", placeholder: "Filter", "aria-label": "Filter computed properties", value: computedFilter, oninput: () => { computedFilter = input.value.trim().toLowerCase(); fill(); } });
    fill();
    sidePane.replaceChildren(boxModel(), make("div.dt-bar", {}, make("span.dt-filter", {}, icon("filter"), input), checkbox("Show all", showAll, (on) => { showAll = on; fill(); })), list);
  }
  function showSide(name) {
    side = name;
    sideTabs.forEach((tab, index) => {
      const active = ["styles", "computed"][index] === name;
      tab.setAttribute("aria-selected", String(active));
      if (active) sidePane.setAttribute("aria-labelledby", tab.id);
    });
    editing = false;
    if (name === "styles") drawStyles();
    else drawComputed();
    if (lab.started) lab.emit(`side:${name}`);
  }
  showSide(side);

  return {
    element,
    on: {
      tree: ({ first }) => {
        if (first) {
          openNodes.clear();
          details = null;
          inline = [];
          openNodes.add(lab.tree.id);
          const body = find(lab.tree, ({ tag }) => tag === "body")?.at(-1);
          if (body) openNodes.add(body.id);
          const wanted = find(lab.tree, ({ tag }) => tag === (scene.selected ?? "body"))?.at(-1);
          if (wanted) lab.select(wanted.id);
          return;
        }
        if (lab.selected && !pathTo(lab.selected).length) lab.selected = 0;
        drawTree();
        ask();
      },
      select: () => {
        pathTo(lab.selected).slice(0, -1).forEach((node) => openNodes.add(node.id));
        // A text line belongs to the element around it.
        if (pathTo(lab.selected).at(-1)?.text !== undefined) lab.selected = pathTo(lab.selected).at(-2).id;
        drawTree();
        showSelected();
        ask();
      },
      // Images change the measures when they arrive.
      loaded: ask,
      styles: (detail) => {
        if (detail.id !== lab.selected) return;
        const sameElement = details?.id === detail.id;
        details = detail;
        const written = parseDeclarations(detail.chain[0].inline);
        if (!sameElement || writeDeclarations(inline) !== writeDeclarations(written)) inline = written;
        if (side === "styles") drawStyles();
        else drawComputed();
      },
    },
  };
}
