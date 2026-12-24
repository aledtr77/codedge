// The page inspected in the guide: always the same train timetable, with a
// different fault in each window. Written like the files of a real site, since
// the reader sees them in Elements, Sources and Network.

const PHOTO = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><path fill="#bfe3f7" d="M0 0h160v90H0z"/><path fill="#7fb77e" d="M0 58q40-22 80-6t80-8v46H0z"/><path fill="#5b6470" d="M0 74h160v4H0z"/><rect x="18" y="36" width="112" height="34" rx="9" fill="#d64541"/><path fill="#fff" d="M18 54h112v4H18z"/><g fill="#22384f"><rect x="28" y="42" width="16" height="9" rx="2"/><rect x="50" y="42" width="16" height="9" rx="2"/><rect x="72" y="42" width="16" height="9" rx="2"/><path d="M96 42h18q8 0 11 9H96z"/></g><g fill="#2c3440"><circle cx="38" cy="72" r="6"/><circle cx="58" cy="72" r="6"/><circle cx="98" cy="72" r="6"/><circle cx="116" cy="72" r="6"/></g></svg>`)}`;

const CSS = {
  body: "body {\n  margin: 16px;\n  font-family: sans-serif;\n  color: #222222;\n}",
  title: ".title {\n  margin: 0 0 12px;\n  font-size: 24px;\n}",
  photo: "img {\n  border-radius: 8px;\n}",
  button: ".button {\n  background-color: #1e3a5f;\n  color: white;\n  padding: 4px;\n  border: 0;\n  border-radius: 4px;\n}",
};
const ITALIAN_CLASSES = { title: "titolo", button: "pulsante", times: "orari", menu: "menu", price: "prezzo", dark: "scuro" };

export function sceneFor(name, lang) {
  const italian = lang === "it";
  const say = (it, en) => (italian ? it : en);
  const translateClasses = (css) => (italian ? css.replace(/\.(title|button|times|price|dark)\b/g, (whole, word) => `.${ITALIAN_CLASSES[word]}`) : css);
  const cls = (word) => (italian ? ITALIAN_CLASSES[word] : word);
  const photoName = say("treno.jpg", "train.jpg");
  const title = say("Orari dei treni", "Train times");

  const page = (body, { head = "", language = ` lang="${lang}"`, script = true } = {}) => `<!DOCTYPE html>
<html${language}>
  <head>
    <meta charset="utf-8">
    <title>${title}</title>${head}
    <link rel="stylesheet" href="style.css">
  </head>
  <body>
${body.split("\n").map((line) => `    ${line}`).join("\n")}${script ? '\n    <script src="script.js"></script>' : ""}
  </body>
</html>`;
  const heading = `<h1 class="${cls("title")}">${title}</h1>`;
  const photo = (address = photoName, alt = ` alt="${say("Un treno rosso", "A red train")}"`) => `<img src="${address}"${alt} width="160" height="90">`;
  const times = `<ul class="${cls("times")}">
  <li>${say("8:30 Bologna, binario 4", "8:30 Leeds, platform 4")}</li>
  <li>${say("9:15 Firenze, binario 2", "9:15 York, platform 2")}</li>
  <li>${say("9:40 Roma, binario 7", "9:40 London, platform 7")}</li>
</ul>`;
  const button = (text = say("Cerca", "Search")) => `<button class="${cls("button")}">${text}</button>`;
  const css = (...parts) => translateClasses(parts.join("\n\n"));
  const plain = css(CSS.body, CSS.title, CSS.photo, CSS.button);
  const image = { type: "jpeg", size: 48200, ms: 180, image: PHOTO };

  const base = {
    title,
    panel: "elements",
    open: true,
    recorded: true,
    html: page([heading, photo(), times, button()].join("\n"), { script: false }),
    css: plain,
    files: { [photoName]: image },
    entries: { local: [], session: [], cookies: [] },
  };

  const cartScript = say(`const prezzo = 20;
const sconto = 5;
const pulsante = document.querySelector(".pulsante");
const risultato = document.querySelector("#totale");

function calcolaTotale() {
  const totale = prezzo + sconto;
  return totale;
}

pulsante.addEventListener("click", () => {
  const totale = calcolaTotale();
  risultato.textContent = "Totale: " + totale + " euro";
});`, `const price = 20;
const discount = 5;
const button = document.querySelector(".button");
const result = document.querySelector("#total");

function findTotal() {
  const total = price + discount;
  return total;
}

button.addEventListener("click", () => {
  const total = findTotal();
  result.textContent = "Total: " + total + " euros";
});`);
  const ticket = `<p>${say("Biglietto: 20 euro. Sconto: 5 euro.", "Ticket: 20 euros. Discount: 5 euros.")}</p>
${button(say("Calcola il totale", "Work out the total"))}
<p id="${say("totale", "total")}">${say("Totale: da calcolare", "Total: not worked out yet")}</p>`;

  const scenes = {
    open: { open: false },
    elements: {},
    styles: { selected: "button" },
    struck: {
      selected: "button",
      html: page([heading, `<nav class="menu">\n  ${button()}\n</nav>`, times].join("\n"), { script: false }),
      css: css(CSS.body, CSS.title, ".menu .button {\n  color: #1e3a5f;\n}", ".button {\n  background-color: #1e3a5f;\n  color: white;\n  padding: 10px 18px;\n  border: 0;\n  bordr-radius: 8px;\n}"),
    },
    box: {
      selected: "button",
      side: "computed",
      html: page([heading, button(), times].join("\n"), { script: false }),
      css: css(CSS.body, CSS.title, ".button {\n  background-color: #1e3a5f;\n  color: white;\n  padding: 10px 24px;\n  margin-bottom: 32px;\n  border: 3px solid #f2a33a;\n}"),
    },
    device: {
      selected: "ul",
      html: page([heading, times].join("\n"), { script: false, head: '\n    <meta name="viewport" content="width=device-width">' }),
      css: css(CSS.body, CSS.title, ".times {\n  width: 560px;\n  padding: 12px 32px;\n  background-color: #ffe9a8;\n}", "@media (max-width: 500px) {\n  .title {\n    font-size: 18px;\n  }\n}"),
    },
    errors: {
      panel: "console",
      html: page([heading, `<p id="${say("avviso", "notice")}">${say("Avviso: in caricamento…", "Notice: loading…")}</p>`, button()].join("\n")),
      script: say(`console.log("Pagina pronta");

const avviso = document.querySelector("#avvisi");
avviso.textContent = "Tutti i treni sono in orario.";

const pulsante = document.querySelector(".pulsante");
pulsante.addEventListener("click", () => {
  avviso.textContent = "Ricerca in corso…";
});`, `console.log("Page ready");

const notice = document.querySelector("#notices");
notice.textContent = "All trains are on time.";

const button = document.querySelector(".button");
button.addEventListener("click", () => {
  notice.textContent = "Searching…";
});`),
    },
    ask: { panel: "console", html: page([heading, times].join("\n"), { script: false }) },
    network: {
      panel: "network",
      recorded: false,
      html: page([heading, photo(say("treno.jpeg", "train.jpeg")), button(say("Mostra i prezzi", "Show prices")), `<p id="${say("prezzi", "prices")}"></p>`].join("\n")),
      script: say(`const pulsante = document.querySelector(".pulsante");
const riga = document.querySelector("#prezzi");

pulsante.addEventListener("click", async () => {
  const risposta = await fetch("prezzi.json");
  const prezzi = await risposta.json();
  riga.textContent = "Bologna: " + prezzi.bologna + " euro";
});`, `const button = document.querySelector(".button");
const line = document.querySelector("#prices");

button.addEventListener("click", async () => {
  const answer = await fetch("prices.json");
  const prices = await answer.json();
  line.textContent = "Leeds: " + prices.leeds + " euros";
});`),
      files: { [photoName]: image, [say("prezzi.json", "prices.json")]: { type: "json", size: 46, ms: 120, body: say('{ "bologna": 20, "firenze": 34 }', '{ "leeds": 20, "york": 34 }') } },
    },
    cache: {
      panel: "network",
      cachedCss: plain,
      css: plain.replace("#1e3a5f", "#1f8a4c"),
    },
    storage: {
      panel: "application",
      html: page([heading, times, `<p id="${say("saluto", "greeting")}"></p>`].join("\n")),
      css: css(CSS.body, CSS.title, ".dark {\n  background-color: #1b2430;\n  color: #f1f5f9;\n}"),
      script: say(`const tema = localStorage.getItem("tema");
if (tema === "scuro") {
  document.body.classList.add("scuro");
}

const citta = localStorage.getItem("citta");
const saluto = document.querySelector("#saluto");
saluto.textContent = citta ? "Parti di nuovo da " + citta + "?" : "Da dove parti?";`, `const theme = localStorage.getItem("theme");
if (theme === "dark") {
  document.body.classList.add("dark");
}

const city = localStorage.getItem("city");
const greeting = document.querySelector("#greeting");
greeting.textContent = city ? "Leaving from " + city + " again?" : "Where are you leaving from?";`),
      entries: {
        local: say([["tema", "scuro"], ["citta", "Bologna"]], [["theme", "dark"], ["city", "Leeds"]]),
        session: say([["passo", "2 di 4"]], [["step", "2 of 4"]]),
        cookies: say([["sessione", "a81f3c"]], [["session", "a81f3c"]]),
      },
    },
    sources: { panel: "sources", html: page([heading, ticket].join("\n")), script: cartScript },
    lighthouse: {
      panel: "lighthouse",
      html: page([heading, photo(photoName, ""), times].join("\n"), { script: false }),
      files: { [photoName]: { ...image, size: 2411000, ms: 900 } },
    },
    challenge: {
      html: page([heading, photo(say("foto-treno.jpg", "train-photo.jpg")), ticket].join("\n")),
      css: css(CSS.body, CSS.title, CSS.photo, "p + .button {\n  color: #1e3a5f;\n}", CSS.button.replace("4px;", "10px 18px;")),
      script: cartScript,
      panel: "console",
    },
  };
  return { ...base, ...scenes[name] };
}
