/** make("button.dt-tab", { type: "button" }, "Console", otherNode) */
export function make(description, attributes = {}, ...children) {
  const [tag, ...classes] = description.split(".");
  const element = document.createElement(tag);
  if (classes.length) element.className = classes.join(" ");
  for (const [name, value] of Object.entries(attributes)) {
    if (name.startsWith("on")) element.addEventListener(name.slice(2), value);
    else if (value === true) element.setAttribute(name, "");
    else if (value !== false && value !== undefined && value !== null) element.setAttribute(name, value);
  }
  element.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

export const icon = (name) => make(`i.fas.fa-${name}`, { "aria-hidden": "true" });

export const iconButton = (name, label, onclick, attributes = {}) => (
  make("button.dt-icon", { type: "button", "aria-label": label, title: label, onclick, ...attributes }, icon(name))
);

export const checkbox = (label, checked, onchange) => {
  const input = make("input", { type: "checkbox", checked, onchange: () => onchange(input.checked) });
  return make("label.dt-check", {}, input, label);
};

export const filterField = (label, oninput) => {
  const input = make("input", { type: "search", placeholder: "Filter", "aria-label": label, oninput: () => oninput(input.value.trim().toLowerCase()) });
  return make("span.dt-filter", {}, icon("filter"), input);
};

/** Turns a value into a field in place. Enter and leaving confirm, Esc undoes. */
export function editInPlace(element, { text, label, onInput, onDone, onKey }) {
  const input = make("input.dt-edit", { type: "text", "aria-label": label, autocapitalize: "off", autocomplete: "off", spellcheck: "false" });
  input.value = text;
  const fit = () => { input.style.width = `${Math.max(2, input.value.length + 1)}ch`; };
  let finished = false;
  const finish = (value) => {
    if (finished) return;
    finished = true;
    onDone(value);
  };
  input.addEventListener("input", () => { fit(); onInput?.(input.value); });
  input.addEventListener("blur", () => finish(input.value));
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      finish(input.value);
    } else if (event.key === "Escape") {
      onInput?.(text);
      finish(text);
    } else if (onKey?.(event, input)) {
      event.preventDefault();
      fit();
      onInput?.(input.value);
    }
  });
  fit();
  element.replaceWith(input);
  input.focus({ preventScroll: true });
  input.select();
  return input;
}
