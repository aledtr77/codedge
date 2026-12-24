import { make, icon, iconButton, checkbox, filterField } from "./dom.js";

const KINDS = { All: null, "Fetch/XHR": ["fetch"], Doc: ["document"], CSS: ["stylesheet"], JS: ["script"], Img: ["img"], Other: ["other"] };
const SPEEDS = { "No throttling": 1, "Fast 4G": 4, "Slow 4G": 12, Offline: 0 };
const ICONS = { document: "file-lines", stylesheet: "palette", script: "file-code", img: "image", fetch: "right-left" };
const REASONS = { 200: "OK", 404: "Not Found", 500: "Internal Server Error" };
const MIME = { document: "text/html; charset=utf-8", stylesheet: "text/css", script: "text/javascript", img: "image/jpeg", fetch: "application/json" };

const readSize = (bytes) => (bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${(bytes / 1000).toFixed(1)} kB` : `${(bytes / 1e6).toFixed(1)} MB`);
const readTime = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`);

export default function createNetworkPanel(lab) {
  let filter = "";
  let kind = "All";
  let chosen = null;
  let view = "Headers";
  let finish = 0;

  const table = make("div.dt-network__list");
  const detail = make("div.dt-network__detail", { hidden: true });
  const status = make("div.dt-status");
  const pills = Object.keys(KINDS).map((name) => make("button.dt-pill", { type: "button", "aria-pressed": String(name === "All"), onclick: () => {
    kind = name;
    pills.forEach((pill) => pill.setAttribute("aria-pressed", String(pill.textContent === name)));
    lab.emit(`filter:${name}`);
    draw();
  } }, name));
  const speed = make("select", { "aria-label": "Throttling", onchange: () => {
    lab.speed = SPEEDS[speed.value];
    lab.send("speed", { value: lab.speed });
    if (lab.speed !== 1) lab.emit("throttling");
  } }, Object.keys(SPEEDS).map((name) => make("option", {}, name)));
  const element = make("div.dt-network", {},
    make("div.dt-bar", {}, make("span.dt-record", { role: "img", "aria-label": "Recording network log" }),
      iconButton("ban", "Clear network log", () => { lab.requests = []; chosen = null; draw(); }),
      checkbox("Preserve log", lab.keepLog, (on) => { lab.keepLog = on; }),
      checkbox("Disable cache", lab.cacheOff, (on) => { lab.cacheOff = on; if (on) lab.emit("cache-off"); }), speed),
    make("div.dt-bar", {}, filterField("Filter requests", (text) => { filter = text; draw(); }), make("div.dt-pills", { role: "group", "aria-label": "Request type" }, pills)),
    make("div.dt-network__body", {}, table, detail), status);

  const nameOf = ({ name }) => name || lab.origin.replace("https://", "");
  const isBad = ({ status: code, pending }) => !pending && (code === 0 || code >= 400);
  const initiator = ({ initiator: { file, line } }) => {
    if (!file) return make("span.dt-dim", {}, "Other");
    const label = line ? `${file}:${line}` : file;
    return make("button.dt-link", { type: "button", onclick: (event) => { event.stopPropagation(); lab.openSource(file, line); } }, label);
  };
  const open = (request) => {
    chosen = request.key;
    view = "Headers";
    draw();
    lab.emit("request");
    lab.emit(`request:${request.status}`);
    if (request.kind === "fetch") lab.emit("request:fetch");
    detail.querySelector("button")?.focus({ preventScroll: true });
  };

  const bodyOf = ({ name, kind: type, status: code }) => {
    if (code === 0) return "";
    if (code === 404) return "<h1>404 Not Found</h1>";
    if (type === "document") return lab.scene.html;
    if (type === "stylesheet") return lab.servedCss;
    if (type === "script") return lab.scene.script;
    return lab.scene.files[name]?.body ?? "";
  };
  const pair = (name, value) => make("div", {}, make("dt", {}, name), make("dd", {}, value));
  const views = {
    Headers: (request) => [
      make("h4", {}, "▾ General"),
      make("dl.dt-headers", {}, pair("Request URL", `${lab.origin}/${request.name}`), pair("Request Method", "GET"),
        request.status ? pair("Status Code", make(`span.${isBad(request) ? "dt-bad" : "dt-good"}`, {}, `${request.status} ${REASONS[request.status]}${request.fromCache ? " (from memory cache)" : ""}`)) : ""),
      request.status ? make("h4", {}, "▾ Response Headers") : "",
      request.status ? make("dl.dt-headers", {}, pair("Content-Length", String(request.size)), pair("Content-Type", request.status === 404 ? "text/html" : MIME[request.kind])) : make("p.dt-empty", {}, "net::ERR_INTERNET_DISCONNECTED"),
    ],
    Preview: (request) => {
      const { image } = lab.scene.files[request.name] ?? {};
      return [image && request.status === 200 ? make("img", { src: image, alt: request.name, width: 160, height: 90 }) : make("pre", {}, bodyOf(request))];
    },
    Response: (request) => [make("pre", {}, bodyOf(request) || "Failed to load response data")],
  };
  const drawDetail = (request) => {
    detail.hidden = !request;
    element.classList.toggle("has-detail", Boolean(request));
    if (!request) return;
    const tabs = Object.keys(views).map((name) => make("button.dt-tab", { type: "button", role: "tab", "aria-selected": String(name === view), onclick: () => {
      view = name;
      if (name === "Response") lab.emit("response");
      drawDetail(request);
    } }, name));
    detail.replaceChildren(make("div.dt-toolbar", {}, iconButton("xmark", "Close", () => { chosen = null; draw(); }), make("div.dt-tabs", { role: "tablist", "aria-label": "Request details" }, tabs)), make("div.dt-network__view", {}, views[view](request)));
  };

  function draw() {
    const { requests } = lab;
    const request = requests.find(({ key }) => key === chosen);
    drawDetail(request);
    if (!requests.length) {
      table.replaceChildren(make("div.dt-empty", {}, make("strong", {}, "No network activity recorded"), make("p", {}, "Record network log to display network activity by reloading the page."), make("button.dt-action", { type: "button", onclick: lab.reload }, "Reload page")));
      status.replaceChildren();
      return;
    }
    const wanted = KINDS[kind];
    const rows = requests.filter((item) => (!wanted || wanted.includes(item.kind)) && nameOf(item).toLowerCase().includes(filter));
    const end = Math.max(...requests.map(({ start, duration }) => start + duration), 1);
    const line = (item) => {
      const bar = make("span.dt-fall", {});
      bar.style.marginLeft = `${item.start / end * 100}%`;
      bar.style.width = `${Math.max(2, item.duration / end * 100)}%`;
      const row = make("tr", { onclick: () => open(item) },
        make("td", {}, make("button.dt-name", { type: "button", "aria-current": item.key === chosen ? "true" : undefined }, isBad(item) ? icon("circle-xmark") : icon(ICONS[item.kind] ?? "file"), make("span", {}, nameOf(item)))),
        make("td", {}, item.pending ? "(pending)" : item.status ? String(item.status) : "(failed)"),
        make("td", {}, item.type), make("td", {}, initiator(item)),
        make("td", {}, item.pending || !item.status ? "0 B" : item.fromCache ? make("span.dt-dim", {}, "(memory cache)") : readSize(item.size)),
        make("td", {}, item.pending ? "Pending" : readTime(item.fromCache ? 0 : item.duration)),
        make("td", {}, bar));
      row.classList.toggle("is-bad", isBad(item));
      row.classList.toggle("is-selected", item.key === chosen);
      return row;
    };
    table.replaceChildren(make("table", {}, make("thead", {}, make("tr", {}, ["Name", "Status", "Type", "Initiator", "Size", "Time", "Waterfall"].map((name) => make("th", { scope: "col" }, name)))), make("tbody", {}, rows.map(line))));
    const moved = requests.filter(({ status: code, fromCache }) => code && !fromCache).reduce((sum, { size }) => sum + size, 0);
    status.replaceChildren(...[`${rows.length === requests.length ? "" : `${rows.length} / `}${requests.length} requests`, `${readSize(moved)} transferred`, finish && `Finish: ${readTime(finish)}`].filter(Boolean).map((text) => make("span", {}, text)));
  }
  draw();

  return {
    element,
    shown: draw,
    on: {
      clear: () => { chosen = null; finish = 0; draw(); },
      requests: draw,
      loaded: (detailOfLoad) => { finish = detailOfLoad.finish; draw(); },
    },
  };
}
