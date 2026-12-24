import { deleteEngine, isEngineSaved, loadEngine } from "./engine-download.js";

// This page prepares the engine and hands it to the isolated frame. It never
// receives the document: the frame only reports its own state.
export function initDocumentCover() {
  const tool = document.querySelector("[data-document-cover]");
  const setup = tool.querySelector(".document-cover__setup");
  const place = tool.querySelector(".document-cover__place");
  const prepare = tool.querySelector("[data-prepare]");
  const progress = tool.querySelector("progress");
  const status = tool.querySelector("[role='status']");
  const forget = document.querySelector("[data-forget]");
  const { downloading, starting, failed, forgotten } = tool.dataset;
  let frame = null;

  const fail = () => {
    frame?.remove();
    frame = null;
    progress.hidden = true;
    prepare.hidden = false;
    prepare.disabled = false;
    status.textContent = failed;
  };

  async function start({ isSaved = false } = {}) {
    prepare.disabled = true;
    prepare.hidden = true;
    progress.hidden = isSaved;
    status.textContent = isSaved ? starting : downloading;
    try {
      const files = await loadEngine((share) => { progress.value = share; });
      progress.hidden = true;
      status.textContent = starting;
      frame = document.createElement("iframe");
      frame.className = "document-cover__frame";
      frame.title = tool.dataset.frameTitle;
      frame.setAttribute("sandbox", "allow-scripts allow-downloads");
      frame.setAttribute("referrerpolicy", "no-referrer");
      frame.src = `/document-cover/?lang=${document.documentElement.lang}`;
      const states = {
        ready: () => frame.contentWindow.postMessage(
          { type: "document-cover:engine", files }, "*", Object.values(files).map(({ buffer }) => buffer),
        ),
        started: () => {
          setup.hidden = true;
          tool.classList.add("document-cover--started");
        },
        failed: fail,
        opened: () => {
          tool.classList.add("document-cover--open");
          place.scrollIntoView({ block: "start" });
        },
        closed: () => tool.classList.remove("document-cover--open"),
      };
      window.addEventListener("message", ({ source, data }) => {
        if (!frame || source !== frame.contentWindow || typeof data?.type !== "string") return;
        states[data.type.replace("document-cover:", "")]?.();
      });
      place.append(frame);
    } catch {
      fail();
    }
  }

  prepare.addEventListener("click", () => start());
  forget.addEventListener("click", async () => {
    await deleteEngine();
    forget.disabled = true;
    forget.textContent = forgotten;
  });
  // A file dropped beside the frame would make the browser open it here.
  window.addEventListener("dragover", (event) => event.preventDefault());
  window.addEventListener("drop", (event) => event.preventDefault());

  isEngineSaved().catch(() => false).then((isSaved) => {
    if (isSaved) start({ isSaved });
    setup.classList.add("document-cover__setup--ready");
  });
}
