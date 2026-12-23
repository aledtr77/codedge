import { t } from "@/i18n/ui.js";

const RUNNER_URL = "/js-runner/";
const TYPING_PAUSE = 400;
const RUNNER_TIMEOUT = 8000;
const MIN_HEIGHT = 120;

// Runs the reader's JavaScript in the isolated page at /js-runner/ and shows
// both the page it produces and what it writes to the console. Every run gets
// a new frame, exactly like reloading a page.
export default function createJavaScriptPreview(explorer) {
  const find = (selector) => explorer.querySelector(selector);
  const viewport = find(".code-explorer__viewport");
  const log = find(".code-explorer__log");
  const title = find(".code-explorer__page-title").textContent.trim();
  let example = { html: "", code: "" };
  let entries = [];
  let frame = null;
  let runnable = null;
  let nearby = false;
  let latestRun = 0;
  let pause = 0;
  let timeout = 0;

  const addLine = (level, text) => {
    const item = document.createElement("li");
    item.className = `code-explorer__line code-explorer__line--${level}`;
    item.textContent = text;
    log.append(item);
    log.scrollTop = log.scrollHeight;
  };

  const run = async () => {
    clearTimeout(pause);
    if (!nearby) return;
    latestRun += 1;
    const thisRun = latestRun;
    const { default: guardLoops } = await import("./loop-guard.js");
    if (thisRun !== latestRun) return;

    const { html, code } = example;
    frame?.remove();
    log.replaceChildren();
    viewport.hidden = !html;
    frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-forms");
    frame.title = title;
    frame.src = RUNNER_URL;
    runnable = { html, code: guardLoops(code) };
    viewport.append(frame);
    clearTimeout(timeout);
    timeout = setTimeout(() => addLine("error", t("runner.unavailable")), RUNNER_TIMEOUT);
  };

  const messages = {
    // A submitted form or a link reloads the frame: it asks to start again.
    ready: () => {
      clearTimeout(timeout);
      log.replaceChildren();
      frame.contentWindow.postMessage({
        type: "js-runner:run", ...runnable, entries, lang: document.documentElement.lang,
      }, "*");
    },
    log: ({ level, text, line }) => addLine(level, line ? t("runner.line", { line, text }) : text),
    "loop-stopped": () => addLine("error", t("runner.loopStopped")),
    storage: (data) => { entries = data.entries; },
    height: ({ height }) => {
      const fitted = `${Math.max(MIN_HEIGHT, height)}px`;
      frame.style.height = fitted;
      viewport.style.height = fitted;
    },
  };

  const events = new AbortController();
  const { signal } = events;
  window.addEventListener("message", ({ source, data }) => {
    if (!frame || source !== frame.contentWindow || typeof data?.type !== "string") return;
    messages[data.type.replace("js-runner:", "")]?.(data);
  }, { signal });
  find(".code-explorer__restart").addEventListener("click", run, { signal });

  // Dozens of examples share the guide: each one starts when it gets close.
  const observer = new IntersectionObserver((seen) => {
    if (!seen.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    nearby = true;
    run();
  }, { rootMargin: "600px 0px" });
  observer.observe(explorer);

  return {
    render: ({ html, code, typed }) => {
      example = { html, code };
      clearTimeout(pause);
      if (typed) {
        pause = setTimeout(run, TYPING_PAUSE);
      } else {
        entries = [];
        run();
      }
    },
    destroy: () => {
      latestRun += 1;
      clearTimeout(pause);
      clearTimeout(timeout);
      events.abort();
      observer.disconnect();
      frame?.remove();
      log.replaceChildren();
      viewport.hidden = false;
      viewport.style.height = "";
    },
  };
}
