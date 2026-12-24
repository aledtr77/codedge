import { make, icon } from "./dom.js";

const WAIT = 1400;
const CATEGORIES = ["Performance", "Accessibility", "Best Practices", "SEO"];
const level = (score) => (score >= 90 ? "good" : score >= 50 ? "fair" : "poor");

// The checks look at the page of the lab for real; the scores only show how
// Lighthouse weighs them.
function examine({ html, files }) {
  const heavy = Object.entries(files).filter(([name, { size, image }]) => image && size > 5e5 && html.includes(name));
  return [
    { category: "Performance", title: "Improve image delivery", ok: !heavy.length, cost: 38, detail: heavy.map(([name, { size }]) => `${name}: ${(size / 1e6).toFixed(1)} MB`).join(", ") },
    { category: "Accessibility", title: "Image elements do not have [alt] attributes", ok: !/<img(?![^>]*\balt=)/.test(html), cost: 14, detail: /<img[^>]*>/.exec(html)?.[0] },
    { category: "Accessibility", title: "<html> element does not have a [lang] attribute", ok: /<html[^>]*\blang=/.test(html), cost: 10, detail: "<html>" },
    { category: "SEO", title: "Document does not have a meta description", ok: /name="description"/.test(html), cost: 9, detail: "<head>" },
    { category: "SEO", title: "Does not have a <meta name=\"viewport\"> tag", ok: /name="viewport"/.test(html), cost: 9, detail: "<head>" },
  ];
}

export default function createLighthousePanel(lab) {
  const element = make("div.dt-lighthouse");
  let timer = 0;
  const start = () => {
    const boxes = CATEGORIES.map((name) => ({ name, input: make("input", { type: "checkbox", checked: true }) }));
    const device = (name, checked) => make("label.dt-check", {}, make("input", { type: "radio", name: `${lab.id}-device`, checked }), name);
    const run = make("button.dt-action.dt-action--main", { type: "button", onclick: () => {
      const wanted = boxes.filter(({ input }) => input.checked).map(({ name }) => name);
      if (!wanted.length) return;
      element.replaceChildren(make("div.dt-empty", { role: "status" }, make("strong", {}, `Auditing ${lab.origin.replace("https://", "")}…`), make("p", {}, "Lighthouse is loading your page")));
      timer = setTimeout(() => report(wanted), WAIT);
    } }, "Analyze page load");
    element.replaceChildren(make("div.dt-lighthouse__head", {}, make("strong", {}, "Generate a Lighthouse report"), run),
      make("div.dt-lighthouse__options", {},
        make("fieldset", {}, make("legend", {}, "Device"), device("Mobile", true), device("Desktop", false)),
        make("fieldset", {}, make("legend", {}, "Categories"), boxes.map(({ name, input }) => make("label.dt-check", {}, input, name)))));
  };
  const report = (wanted) => {
    const audits = examine(lab.scene);
    const failed = (category) => audits.filter((audit) => audit.category === category && !audit.ok);
    const scoreOf = (category) => 100 - failed(category).reduce((sum, { cost }) => sum + cost, 0);
    const gauges = wanted.map((category) => {
      const score = scoreOf(category);
      const ring = make(`span.dt-gauge.dt-gauge--${level(score)}`, {}, make("span", {}, String(score)));
      ring.style.setProperty("--score", score);
      return make("li", {}, ring, category);
    });
    element.replaceChildren(make("div.dt-bar", {}, make("button.dt-action", { type: "button", onclick: start }, "New report"), make("span.dt-dim", {}, lab.origin.replace("https://", ""))),
      make("ul.dt-gauges", {}, gauges),
      make("div.dt-audits", {}, wanted.filter((category) => failed(category).length).map((category) => [make("h4", {}, category), ...failed(category).map(({ title, detail }) => (
        make("details", { ontoggle: () => lab.emit("audit") }, make("summary", {}, icon("triangle-exclamation"), title), make("code", {}, detail))))])));
    lab.emit("report");
  };
  start();
  return { element, on: { clear: () => { clearTimeout(timer); } } };
}
