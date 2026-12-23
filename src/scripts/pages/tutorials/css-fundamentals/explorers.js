import Prism from "./syntax.js";

// Every example ships in the page as plain code and an explanation, readable
// without JavaScript. This turns the CSS into an editor and applies what the
// reader types to a preview that runs no scripts.
const PREVIEW_CSS = `
  html { background: #111827; }
  body { margin: 0; padding: 16px; color: #e5e7eb; font: 16px/1.5 system-ui, sans-serif; }
  h3, p { margin: 0; }
  a { color: #7dd3fc; }
`;

// A bare "#" link inside srcdoc resolves against the guide's own address and
// would load the guide inside its preview.
const keepLinksInPreview = (html) => html.replaceAll('href="#', 'href="about:srcdoc#');

// On narrower screens the preview is scaled down instead of cut: the widest box
// in the examples (244px) must fit with the page's margins.
const MIN_PREVIEW_WIDTH = 280;

const live = new Map();

function enhance(explorer, initialPiece) {
  const find = (selector) => explorer.querySelector(selector);
  const buttons = [...explorer.querySelectorAll(".css-explorer__btn")];
  const panels = [...explorer.querySelectorAll(".css-explorer__panel")];
  const codeOf = (kind, piece) => find(`.css-explorer__${kind}[data-piece="${piece}"] code`).textContent;
  const label = find(".css-explorer__edit-label").textContent;
  const widthInput = find(".css-explorer__width input");
  const viewport = find(".css-explorer__viewport");
  let piece = initialPiece || buttons[0].dataset.piece;

  const editor = document.createElement("div");
  editor.className = "css-explorer__editor";
  editor.innerHTML = '<pre aria-hidden="true"><code></code></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>';
  const colored = editor.querySelector("code");
  const input = editor.querySelector("textarea");
  input.setAttribute("aria-label", label);
  find(".css-explorer__edit-label").after(editor);

  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.title = find(".css-explorer__page-title").textContent.trim();
  viewport.append(frame);

  const fit = () => {
    const doc = frame.contentDocument;
    if (!doc?.getElementById("reader-css") || !viewport.clientWidth) return;
    const width = widthInput ? Number(widthInput.value) : Math.max(MIN_PREVIEW_WIDTH, viewport.clientWidth);
    const scale = Math.min(1, viewport.clientWidth / width);
    frame.style.width = `${width}px`;
    const height = Math.max(180, Math.ceil(doc.documentElement.getBoundingClientRect().height));
    frame.style.height = `${height}px`;
    frame.style.transform = scale < 1 ? `scale(${scale})` : "";
    viewport.style.height = `${Math.ceil(height * scale)}px`;
    if (widthInput) find(".css-explorer__width output").textContent = `${width}px`;
    const measure = find(".css-explorer__measure");
    if (measure) {
      const target = doc.body.firstElementChild;
      measure.querySelector("output").textContent = target ? `${Math.round(target.offsetWidth)}px` : "–";
    }
  };

  const applyCSS = () => {
    // The trailing newline keeps the last line as tall as the textarea's.
    colored.innerHTML = `${Prism.highlight(input.value, Prism.languages.css, "css")}\n`;
    find(".css-explorer__reset").disabled = input.value === codeOf("css", piece);
    const style = frame.contentDocument?.getElementById("reader-css");
    if (style) style.textContent = input.value;
    fit();
  };

  const show = (next) => {
    piece = next;
    buttons.forEach((button) => {
      const active = button.dataset.piece === piece;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    panels.forEach((panel) => panel.classList.toggle("is-active", panel.dataset.piece === piece));
    input.value = codeOf("css", piece);
    if (frame.contentDocument?.getElementById("reader-css")) {
      frame.contentDocument.body.innerHTML = keepLinksInPreview(codeOf("html", piece));
    }
    applyCSS();
  };

  const events = new AbortController();
  const { signal } = events;
  buttons.forEach((button) => button.addEventListener("click", () => show(button.dataset.piece), { signal }));
  input.addEventListener("input", applyCSS, { signal });
  find(".css-explorer__reset").addEventListener("click", () => show(piece), { signal });
  widthInput?.addEventListener("input", fit, { signal });
  frame.addEventListener("load", () => show(piece), { signal });
  frame.srcdoc = `<!doctype html><html lang="${document.documentElement.lang}"><head><meta charset="utf-8"><style>${PREVIEW_CSS}</style><style id="reader-css"></style></head><body></body></html>`;

  const observer = new ResizeObserver(fit);
  observer.observe(viewport);
  explorer.classList.add("is-ready");
  show(piece);

  live.set(explorer, {
    piece: () => piece,
    restore: () => {
      events.abort();
      observer.disconnect();
      editor.remove();
      frame.remove();
      explorer.classList.remove("is-ready");
    },
  });
}

export default function initCssExplorers() {
  document.querySelectorAll(".css-explorer").forEach((explorer) => enhance(explorer));
}

// The language switch translates the authored markup in place. Give it back
// that markup first, then rebuild on the example the reader was looking at.
window.addEventListener("codedge:lang-will-change", () => live.forEach(({ restore }) => restore()));
window.addEventListener("codedge:lang-changed", () => {
  live.forEach(({ piece }, explorer) => enhance(explorer, piece()));
});
