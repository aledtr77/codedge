import Prism from "./syntax.js";
import createCssPreview from "./css-preview.js";
import createJavaScriptPreview from "./javascript-preview.js";

// Every example ships in the page as plain code and an explanation, readable
// without JavaScript. This turns the code into an editor and hands what the
// reader types to a preview:
//   createPreview(explorer) -> { render({ html, code, typed }), destroy() }
// `typed` tells a keystroke from a fresh start on an example.
const LANGUAGES = {
  css: { grammar: Prism.languages.css, createPreview: createCssPreview },
  javascript: { grammar: Prism.languages.javascript, createPreview: createJavaScriptPreview },
};

const live = new Map();

// Explorers made of ready pictures have no code to edit: only views to choose.
function createEditor(explorer) {
  const find = (selector) => explorer.querySelector(selector);
  const label = find(".code-explorer__edit-label");
  if (!label) return null;

  const language = explorer.classList.contains("code-explorer--script") ? "javascript" : "css";
  const { grammar, createPreview } = LANGUAGES[language];
  const textOf = (kind, piece) => find(`.code-explorer__${kind}[data-piece="${piece}"] code`)?.textContent ?? "";
  const reset = find(".code-explorer__reset");
  let piece = "";

  const editor = document.createElement("div");
  editor.className = "code-explorer__editor";
  editor.innerHTML = '<pre aria-hidden="true"><code></code></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>';
  const colored = editor.querySelector("code");
  const input = editor.querySelector("textarea");
  input.setAttribute("aria-label", label.textContent);
  label.after(editor);

  const preview = createPreview(explorer);

  const refresh = (typed) => {
    // The trailing newline keeps the last line as tall as the textarea's.
    colored.innerHTML = `${Prism.highlight(input.value, grammar, language)}\n`;
    reset.disabled = input.value === textOf("code", piece);
    preview.render({ html: textOf("html", piece), code: input.value, typed });
  };
  const show = (next) => {
    piece = next;
    input.value = textOf("code", piece);
    refresh(false);
  };

  const events = new AbortController();
  const { signal } = events;
  input.addEventListener("input", () => refresh(true), { signal });
  reset.addEventListener("click", () => show(piece), { signal });

  return {
    show,
    destroy: () => {
      events.abort();
      preview.destroy();
      editor.remove();
    },
  };
}

function enhance(explorer, initialPiece) {
  const buttons = [...explorer.querySelectorAll(".code-explorer__btn")];
  const panels = [...explorer.querySelectorAll(".code-explorer__panel")];
  const editor = createEditor(explorer);
  let piece = initialPiece || buttons[0].dataset.piece;

  const show = (next) => {
    piece = next;
    buttons.forEach((button) => {
      const active = button.dataset.piece === piece;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    panels.forEach((panel) => panel.classList.toggle("is-active", panel.dataset.piece === piece));
    editor?.show(piece);
  };

  const events = new AbortController();
  buttons.forEach((button) => button.addEventListener("click", () => show(button.dataset.piece), { signal: events.signal }));
  explorer.classList.add("is-ready");
  show(piece);

  live.set(explorer, {
    piece: () => piece,
    restore: () => {
      events.abort();
      editor?.destroy();
      explorer.classList.remove("is-ready");
    },
  });
}

export default function initCodeExplorers() {
  document.querySelectorAll(".code-explorer").forEach((explorer) => enhance(explorer));
}

// The language switch translates the authored markup in place. Give it back
// that markup first, then rebuild on the example the reader was looking at.
window.addEventListener("codedge:lang-will-change", () => live.forEach(({ restore }) => restore()));
window.addEventListener("codedge:lang-changed", () => {
  live.forEach(({ piece }, explorer) => enhance(explorer, piece()));
});
