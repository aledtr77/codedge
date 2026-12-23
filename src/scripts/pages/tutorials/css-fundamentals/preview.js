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

// Applies the reader's CSS to a page that runs no scripts.
export default function createCssPreview(explorer) {
  const find = (selector) => explorer.querySelector(selector);
  const widthInput = find(".code-explorer__width input");
  const viewport = find(".code-explorer__viewport");
  let current = { html: "", code: "" };

  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.title = find(".code-explorer__page-title").textContent.trim();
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
    if (widthInput) find(".code-explorer__width output").textContent = `${width}px`;
    const measure = find(".code-explorer__measure");
    if (measure) {
      const target = doc.body.firstElementChild;
      measure.querySelector("output").textContent = target ? `${Math.round(target.offsetWidth)}px` : "–";
    }
  };

  const render = ({ html, code, typed }) => {
    current = { html, code };
    const doc = frame.contentDocument;
    const style = doc?.getElementById("reader-css");
    if (!style) return;
    if (!typed) doc.body.innerHTML = keepLinksInPreview(html);
    style.textContent = code;
    fit();
  };

  const events = new AbortController();
  const { signal } = events;
  widthInput?.addEventListener("input", fit, { signal });
  frame.addEventListener("load", () => render(current), { signal });
  frame.srcdoc = `<!doctype html><html lang="${document.documentElement.lang}"><head><meta charset="utf-8"><style>${PREVIEW_CSS}</style><style id="reader-css"></style></head><body></body></html>`;

  const observer = new ResizeObserver(fit);
  observer.observe(viewport);

  return {
    render,
    destroy: () => {
      events.abort();
      observer.disconnect();
      frame.remove();
    },
  };
}
