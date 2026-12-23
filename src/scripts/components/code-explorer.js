// Every example ships in the page as plain code and an explanation, readable
// without JavaScript. This turns the code into an editor and hands what the
// reader types to a preview. Each guide brings its own preview:
//   createPreview(explorer) -> { render({ html, code, typed }), destroy() }
// `typed` tells a keystroke from a fresh start on an example.
const live = new Map();

function enhance(explorer, options, initialPiece) {
  const { highlight, createPreview } = options;
  const find = (selector) => explorer.querySelector(selector);
  const buttons = [...explorer.querySelectorAll(".code-explorer__btn")];
  const panels = [...explorer.querySelectorAll(".code-explorer__panel")];
  const textOf = (kind, piece) => find(`.code-explorer__${kind}[data-piece="${piece}"] code`)?.textContent ?? "";
  const reset = find(".code-explorer__reset");
  let piece = initialPiece || buttons[0].dataset.piece;

  const editor = document.createElement("div");
  editor.className = "code-explorer__editor";
  editor.innerHTML = '<pre aria-hidden="true"><code></code></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>';
  const colored = editor.querySelector("code");
  const input = editor.querySelector("textarea");
  const label = find(".code-explorer__edit-label");
  input.setAttribute("aria-label", label.textContent);
  label.after(editor);

  const preview = createPreview(explorer);

  const refresh = (typed) => {
    // The trailing newline keeps the last line as tall as the textarea's.
    colored.innerHTML = `${highlight(input.value)}\n`;
    reset.disabled = input.value === textOf("code", piece);
    preview.render({ html: textOf("html", piece), code: input.value, typed });
  };

  const show = (next) => {
    piece = next;
    buttons.forEach((button) => {
      const active = button.dataset.piece === piece;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    panels.forEach((panel) => panel.classList.toggle("is-active", panel.dataset.piece === piece));
    input.value = textOf("code", piece);
    refresh(false);
  };

  const events = new AbortController();
  const { signal } = events;
  buttons.forEach((button) => button.addEventListener("click", () => show(button.dataset.piece), { signal }));
  input.addEventListener("input", () => refresh(true), { signal });
  reset.addEventListener("click", () => show(piece), { signal });
  explorer.classList.add("is-ready");
  show(piece);

  live.set(explorer, {
    options,
    piece: () => piece,
    restore: () => {
      events.abort();
      preview.destroy();
      editor.remove();
      explorer.classList.remove("is-ready");
    },
  });
}

export default function initCodeExplorers(options) {
  document.querySelectorAll(".code-explorer").forEach((explorer) => enhance(explorer, options));
}

// The language switch translates the authored markup in place. Give it back
// that markup first, then rebuild on the example the reader was looking at.
window.addEventListener("codedge:lang-will-change", () => live.forEach(({ restore }) => restore()));
window.addEventListener("codedge:lang-changed", () => {
  live.forEach(({ options, piece }, explorer) => enhance(explorer, options, piece()));
});
