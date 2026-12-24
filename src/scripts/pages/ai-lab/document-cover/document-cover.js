import { deleteEngine, isEngineSaved, loadEngine } from "./engine-download.js";

// This page prepares the engine and hands it to the isolated frame. It never
// receives the document: the frame only reports its own state.
const openSitePage = (frame) => { frame.src = `/document-cover/?lang=${document.documentElement.lang}`; };

export function initDocumentCover({ openPage = openSitePage } = {}) {
  const tool = document.querySelector("[data-document-cover]");
  const setup = tool.querySelector(".document-cover__setup");
  const prepare = tool.querySelector("[data-prepare]");
  const progress = tool.querySelector("progress");
  const status = tool.querySelector("[role='status']");
  const forget = document.querySelector("[data-forget]");
  const { downloading, starting, failed, forgotten } = tool.dataset;
  let frame = null;
  let wasClicked = false;

  const fail = () => {
    frame?.remove();
    frame = null;
    progress.hidden = true;
    prepare.hidden = false;
    prepare.disabled = false;
    status.textContent = failed;
  };

  async function start() {
    prepare.disabled = true;
    prepare.hidden = true;
    progress.hidden = false;
    status.textContent = downloading;
    try {
      const files = await loadEngine((share) => { progress.value = share; });
      progress.hidden = true;
      status.textContent = starting;
      frame = document.createElement("iframe");
      frame.className = "document-cover__frame";
      frame.title = tool.dataset.frameTitle;
      frame.setAttribute("sandbox", "allow-scripts allow-downloads");
      frame.setAttribute("referrerpolicy", "no-referrer");
      await openPage(frame);
      const states = {
        ready: () => frame.contentWindow.postMessage(
          { type: "document-cover:engine", files }, "*", Object.values(files).map(({ buffer }) => buffer),
        ),
        started: () => {
          setup.hidden = true;
          tool.classList.add("document-cover--started");
          if (wasClicked) frame.scrollIntoView({ block: "start" });
        },
        failed: fail,
        opened: () => {
          tool.classList.add("document-cover--open");
          frame.scrollIntoView({ block: "start" });
        },
        closed: () => tool.classList.remove("document-cover--open"),
      };
      window.addEventListener("message", ({ source, data }) => {
        if (!frame || source !== frame.contentWindow || typeof data?.type !== "string") return;
        states[data.type.replace("document-cover:", "")]?.();
      });
      tool.querySelector(".document-cover__place").append(frame);
    } catch {
      fail();
    }
  }

  prepare.addEventListener("click", () => {
    wasClicked = true;
    start();
  });
  forget.addEventListener("click", async () => {
    await deleteEngine();
    forget.disabled = true;
    forget.textContent = forgotten;
  });
  // A file dropped beside the frame would make the browser open it here.
  window.addEventListener("dragover", (event) => event.preventDefault());
  window.addEventListener("drop", (event) => event.preventDefault());

  isEngineSaved().then((saved) => { if (saved) start(); });
}
