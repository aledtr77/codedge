import Prism from "./syntax.js";
import { cssExperiments } from "./experiments.js";

const words = {
  it: { reset: "Ripristina", css: "CSS", html: "HTML dell’esempio", base: "Stili di base dell’anteprima", scaled: "Anteprima ridotta per entrare nello spazio disponibile. Le misure indicate sono in pixel CSS della finestra dell’esempio.", result: "Che cosa è successo", before: "Valore iniziale", changed: "Valore modificato", lines: "CSS dell’esempio" },
  en: { reset: "Reset", css: "CSS", html: "Example HTML", base: "Preview base styles", scaled: "Preview scaled down to fit the available space. Measurements are CSS pixels in the example viewport.", result: "What happened", before: "Initial value", changed: "Changed value", lines: "Example CSS" },
};

// Fixed examples only; no scripts run inside the previews. Each document has
// an independent viewport, so media queries and relative units are real CSS.
const baseCSS = `
  html { background: #fff8ec; }
  body { margin: 0; padding: 12px; color: #3b2a20; font: 16px/1.5 Georgia, serif; }
  p { margin: 0; }
  input { box-sizing: border-box; width: 100%; margin-bottom: 12px; font: inherit; }
`;
// The first preview shows what the browser does on its own, so it starts bare.
const bareCSS = `
  html { background: white; }
`;
// A bare "#section" inside srcdoc resolves against the guide's own address and
// would load the guide inside its preview.
const keepLinksInPreview = (html) => html.replaceAll('href="#', 'href="about:srcdoc#');

function showCode(code, source, result) {
  code.replaceChildren();
  const lines = source.split("\n");
  lines.forEach((text, index) => {
    const line = document.createElement("span");
    line.className = "css-lab__line";
    if (result.dimLines?.includes(index)) line.classList.add("css-lab__line--overridden");
    if (result.activeLines?.includes(index)) line.classList.add("css-lab__line--active");
    line.innerHTML = Prism.highlight(text, Prism.languages.css, "css") + (index < lines.length - 1 ? "\n" : "");
    code.append(line);
  });
}

const instances = new Map();
const TRANSFER_KEY = 'codedge:css-labs:language-transfer';

function readTransferredStates() {
  try {
    const transfer = JSON.parse(sessionStorage.getItem(TRANSFER_KEY) || 'null');
    sessionStorage.removeItem(TRANSFER_KEY);
    return transfer?.target === location.pathname ? transfer.states || {} : {};
  } catch {
    return {};
  }
}

function currentStates() {
  return Object.fromEntries([...instances].map(([key, instance]) => [key, { ...instance.state }]));
}

export default function initCssLabs(savedStates = readTransferredStates()) {
  const lang = document.documentElement.lang === "en" ? "en" : "it";
  const w = words[lang];
  const experiments = cssExperiments(lang);
  document.querySelectorAll("[data-css-lab]").forEach((lab) => {
    if (lab.dataset.ready) return;
    const key = lab.dataset.cssLab;
    const experiment = experiments[key];
    if (!experiment) return;
    const initialState = { ...experiment.initial, ...Object.fromEntries(experiment.controls.map((c) => [c.name, String(c.value)])) };
    const state = { ...initialState };
    for (const control of experiment.controls) {
      const value = savedStates[key]?.[control.name];
      // Session storage is reader-controlled. Restore only values that the
      // current lesson's controls actually allow.
      if (control.options?.some((option) => option.value === value)) state[control.name] = value;
      else if (!control.options && Number.isFinite(Number(value)) && Number(value) >= control.min && Number(value) <= control.max) state[control.name] = value;
    }
    const baseline = experiment.render(initialState);
    const initial = experiment.render(state);
    const body = document.createElement("div");
    body.className = "css-lab__interactive";
    body.innerHTML = `
      <div class="css-lab__workspace">
        <div class="css-lab__visual">
          <div class="css-lab__window-bar"><span class="css-lab__window-dot" aria-hidden="true"></span><span class="css-lab__window-name"></span></div>
          <div class="css-lab__viewport"><iframe sandbox="allow-same-origin"></iframe></div>
          <div class="css-lab__readings" aria-live="off"></div>
        </div>
        <div class="css-lab__tools">
          <div class="css-lab__choose">
            <form><div class="css-lab__controls"></div><button type="reset" class="css-lab__reset">↺ ${w.reset}</button></form>
            <div class="css-lab__feedback"><strong>${w.result}</strong><p aria-live="polite" aria-atomic="true"></p></div>
          </div>
          <div class="css-lab__source"><div class="css-lab__source-heading"><span>${w.css}</span><span class="css-lab__state"></span></div><pre tabindex="0" role="region" aria-label="${w.lines}"><code></code></pre></div>
        </div>
        <div class="css-lab__html"><strong>${w.html}</strong><pre tabindex="0" role="region" aria-label="HTML"><code></code></pre></div>
      </div>
      <p class="css-lab__scale-note" hidden>${w.scaled}</p>
      <details class="css-lab__base"><summary>${w.base}</summary><pre tabindex="0" role="region" aria-label="${w.base}"><code></code></pre></details>
    `;
    body.querySelector(".css-lab__window-name").textContent = experiment.scene;
    const previewCSS = `${experiment.preserveBrowserStyles ? bareCSS : baseCSS}${experiment.base || ""}`;
    body.querySelector(".css-lab__base code").textContent = previewCSS.trim().replace(/^ {2}/gm, "");
    body.querySelector("form").hidden = experiment.controls.length === 0;
    const controls = body.querySelector(".css-lab__controls");
    const syncControls = [];
    const change = (patch) => {
      Object.assign(state, patch);
      syncControls.forEach((sync) => sync());
      update();
    };
    for (const control of experiment.controls) {
      const group = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = control.label;
      group.append(legend);
      if (control.options) {
        const choices = document.createElement("div");
        choices.className = "css-lab__choices";
        if (control.swatches) choices.classList.add("css-lab__choices--swatches");
        for (const option of control.options) {
          const button = document.createElement("button");
          button.type = "button";
          button.name = control.name;
          button.value = option.value;
          button.className = "css-lab__choice";
          if (control.swatches) {
            const dot = document.createElement("span");
            dot.className = "css-lab__swatch";
            dot.style.backgroundColor = option.value;
            dot.setAttribute("aria-hidden", "true");
            button.append(dot);
          }
          const text = document.createElement("span");
          text.textContent = option.label;
          button.append(text);
          if (option.detail) {
            const detail = document.createElement("small");
            detail.textContent = option.detail;
            button.append(detail);
          }
          syncControls.push(() => button.setAttribute("aria-pressed", String(state[control.name] === option.value)));
          button.addEventListener("click", () => change({ [control.name]: option.value }));
          choices.append(button);
        }
        group.append(choices);
      } else {
        const wrap = document.createElement("div");
        wrap.className = "css-lab__range";
        const input = document.createElement("input");
        const id = `css-${key}-${control.name}`;
        const label = document.createElement("label");
        label.htmlFor = id;
        label.className = "sr-only";
        label.textContent = control.label;
        input.id = id;
        input.name = control.name;
        input.type = "range";
        input.min = control.min;
        input.max = control.max;
        input.step = control.step || 1;
        const output = document.createElement("output");
        output.htmlFor = id;
        syncControls.push(() => {
          input.value = state[control.name];
          output.textContent = `${state[control.name]}${control.unit || ""}`;
        });
        input.addEventListener("input", () => change({ [control.name]: input.value }));
        wrap.append(label, input, output);
        group.append(wrap);
        if (control.presets) {
          const presets = document.createElement("div");
          presets.className = "css-lab__presets";
          for (const preset of control.presets) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = preset.label;
            button.addEventListener("click", () => change({ [control.name]: String(preset.value) }));
            presets.append(button);
          }
          group.append(presets);
        }
      }
      controls.append(group);
    }
    const frame = body.querySelector("iframe");
    frame.title = experiment.scene;
    const viewport = body.querySelector(".css-lab__viewport");
    const cssCode = body.querySelector(".css-lab__source code");
    const htmlCode = body.querySelector(".css-lab__html code");
    const note = body.querySelector(".css-lab__feedback p");
    const readings = body.querySelector(".css-lab__readings");
    const fit = () => {
      const available = viewport.clientWidth;
      if (!available) return;
      const width = key === "responsive" ? Number(state.width) : Math.max(experiment.minWidth || 0, available);
      const scale = Math.min(1, available / width);
      body.querySelector(".css-lab__scale-note").hidden = scale === 1;
      frame.style.width = `${width}px`;
      frame.style.height = `${experiment.height}px`;
      const height = Math.max(experiment.height, Math.ceil(frame.contentDocument?.documentElement?.getBoundingClientRect().height || 0));
      frame.style.height = `${height}px`;
      frame.style.transform = `scale(${scale})`;
      frame.style.marginLeft = `${Math.max(0, (available - width * scale) / 2)}px`;
      viewport.style.height = `${Math.ceil(height * scale)}px`;
    };
    const inspect = () => {
      if (!frame.contentDocument?.getElementById("experiment")) return;
      readings.replaceChildren();
      for (const reading of experiment.inspect?.(frame.contentDocument, state) || []) {
        const item = document.createElement("div");
        const label = document.createElement("span");
        const value = document.createElement("strong");
        label.textContent = reading.label;
        value.textContent = reading.value;
        item.append(label, value);
        readings.append(item);
      }
    };
    const update = () => {
      const result = experiment.render(state);
      showCode(cssCode, result.css, result);
      htmlCode.innerHTML = Prism.highlight(result.html, Prism.languages.markup, "markup");
      note.textContent = result.note;
      body.querySelector(".css-lab__state").textContent = result.css === baseline.css ? w.before : w.changed;
      const doc = frame.contentDocument;
      const style = doc?.getElementById("experiment");
      if (style) {
        style.textContent = result.css;
        experiment.sync?.(doc, state);
      }
      fit();
      inspect();
    };
    frame.addEventListener("load", () => {
      experiment.bind?.(frame.contentDocument, change, state);
      update();
    });
    frame.srcdoc = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${previewCSS}</style><style id="experiment">${initial.css}</style></head><body>${keepLinksInPreview(initial.html)}</body></html>`;
    body.querySelector("form").addEventListener("submit", (event) => event.preventDefault());
    body.querySelector("form").addEventListener("reset", (event) => {
      event.preventDefault();
      change(initialState);
    });
    lab.append(body);
    syncControls.forEach((sync) => sync());
    const observer = new ResizeObserver(() => { fit(); inspect(); });
    observer.observe(viewport);
    instances.set(key, { lab, body, observer, state });
    lab.dataset.ready = "true";
    update();
  });
}

// The site's language switch keeps the DOM alive. Rebuild generated labels
// and frame content in the new language while retaining each reader choice.
window.addEventListener("codedge:lang-changed", () => {
  const states = currentStates();
  for (const instance of instances.values()) {
    instance.observer.disconnect();
    instance.body.remove();
    delete instance.lab.dataset.ready;
  }
  instances.clear();
  initCssLabs(states);
});

// When the authored pages differ, switching language loads a new document.
// Carry lesson choices across that one navigation without retaining them for
// future visits, and consume them only on the intended destination route.
window.addEventListener('codedge:lang-will-navigate', (event) => {
  try {
    sessionStorage.setItem(TRANSFER_KEY, JSON.stringify({ target: event.detail.href, states: currentStates() }));
  } catch {
    // Lesson interaction still works when browser storage is disabled.
  }
});
