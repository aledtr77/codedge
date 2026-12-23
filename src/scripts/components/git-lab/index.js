import { t } from "@/i18n/ui.js";
import createRepository, { splitCommand } from "./repository.js";

// The page ships each lab as a list of commands with what they do, readable
// without JavaScript. This adds a terminal that runs them and a picture of
// where the files are: desk, tray, archive and, when asked for, GitHub.
//   data-files="index.html style.css"  files on the desk at the start
//   data-remote                        show GitHub as well
//   .git-lab__before                   steps already taken when it opens
// A step is the command written in it. Things done outside the terminal, like
// editing a file, carry a data-action instead.
const ROW = 46;
const labs = new Map();

const make = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

function zone(kind, icon) {
  const box = make("section", `git-lab__zone git-lab__zone--${kind}`);
  const title = make("p", "git-lab__zone-title");
  title.append(make("i", `fas ${icon}`), make("strong", "", t(`git.${kind}`)), make("small", "", t(`git.${kind}Name`)));
  title.firstChild.setAttribute("aria-hidden", "true");
  box.append(title);
  return box;
}

function fileList(files) {
  if (!files.length) return make("p", "git-lab__empty", t("git.empty"));
  const list = make("ul", "git-lab__files");
  files.forEach(({ name, state }) => {
    const item = make("li", `git-lab__file git-lab__file--${state}`);
    item.append(make("span", "", name), make("small", "", t(`git.file.${state}`)));
    list.append(item);
  });
  return list;
}

function commitList(commits, current) {
  if (!commits.length) return make("p", "git-lab__empty", t("git.empty"));
  const box = make("div", "git-lab__history");
  const row = new Map(commits.map(({ id }, position) => [id, position]));
  const x = (commit) => (commit.side ? 32 : 12);
  const y = (commit) => row.get(commit.id) * ROW + ROW / 2;
  const lines = commits.flatMap((commit) => commit.parents.map((id) => {
    const parent = commits[row.get(id)];
    return `<path d="M${x(commit)} ${y(commit)} L${Math.max(x(commit), x(parent))} ${y(commit) + (x(commit) === x(parent) ? 0 : ROW / 2)} L${x(parent)} ${y(parent)}"/>`;
  }));
  const dots = commits.map((commit) => `<circle cx="${x(commit)}" cy="${y(commit)}" r="6"${commit.side ? ' class="is-side"' : ""}/>`);
  box.innerHTML = `<svg width="44" height="${commits.length * ROW}" aria-hidden="true">${lines.join("")}${dots.join("")}</svg>`;
  const list = make("ol", "git-lab__commits");
  commits.forEach(({ message, branches }) => {
    const item = make("li");
    item.append(make("span", "git-lab__message", message));
    branches.forEach((name) => item.append(make("span", `git-lab__branch${name === current ? " is-current" : ""}`, name)));
    list.append(item);
  });
  box.append(list);
  return box;
}

// A goal counts only after the ones above it, and stays reached.
const GOALS = {
  repository: ({ initialized }) => initialized,
  commit: ({ commits }) => commits.length > 0,
  branch: ({ commits }) => commits.some(({ side }) => side),
  merged: ({ commits: [latest], branch }) => branch === "main" && latest.branches.includes("main")
    && (latest.branches.length > 1 || latest.parents.length > 1),
  online: ({ online, commits }) => Boolean(online?.length) && online[0].id === commits[0].id,
};

const commandOf = (step) => step.dataset.action ?? step.querySelector("code").textContent.trim();

function enhance(lab) {
  const steps = [...lab.querySelectorAll(".git-lab__step")];
  const goals = [...lab.querySelectorAll("[data-goal]")];
  const terminal = lab.querySelector(".git-lab__terminal");
  const scene = lab.querySelector(".git-lab__scene");
  const note = lab.querySelector(".git-lab__note");
  const authoredNote = note.innerHTML;
  const before = [...lab.querySelectorAll(".git-lab__before li")];
  const { files = "", remote } = lab.dataset;
  let repository;
  let position = 0;

  const screen = make("div", "git-lab__screen");
  screen.setAttribute("role", "log");
  const form = make("form", "git-lab__prompt");
  const input = make("input");
  input.type = "text";
  input.placeholder = "git status";
  input.autocomplete = "off";
  input.autocapitalize = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", t("git.prompt"));
  const send = make("button", "", t("git.run"));
  send.type = "submit";
  form.append(make("span", "", "$"), input, send);
  form.firstChild.setAttribute("aria-hidden", "true");
  terminal.append(screen, form);

  const draw = () => {
    const now = repository.look();
    const stateOf = (name) => {
      if (now.conflicts.includes(name)) return "conflict";
      if (now.untracked.includes(name)) return "new";
      return now.modified.includes(name) ? "modified" : now.staged.includes(name) ? "ready" : "saved";
    };
    const desk = zone("desk", "fa-pen-ruler");
    desk.append(fileList(now.files.map((name) => ({ name, state: now.initialized ? stateOf(name) : "plain" }))));
    const zones = [desk];
    if (now.initialized) {
      const tray = zone("tray", "fa-inbox");
      tray.append(fileList(now.staged.map((name) => ({ name, state: "ready" }))));
      const archive = zone("archive", "fa-box-archive");
      archive.append(commitList(now.commits, now.branch));
      zones.push(tray, archive);
    }
    if (now.online) {
      const online = zone("online", "fa-cloud");
      online.append(commitList(now.online, ""));
      zones.push(online);
    }
    scene.replaceChildren(...zones);
    const next = goals.find((goal) => !goal.classList.contains("is-done"));
    if (next && GOALS[next.dataset.goal](now)) next.classList.add("is-done");
    steps.forEach((step, index) => {
      step.classList.toggle("is-done", index < position);
      step.classList.toggle("is-next", index === position);
    });
  };

  const print = (line, { output, failed }) => {
    if (line) screen.append(make("p", "git-lab__typed", line));
    if (output) screen.append(make("pre", failed ? "git-lab__output is-failed" : "git-lab__output", output));
    screen.scrollTop = screen.scrollHeight;
  };
  const explain = (key, failed) => {
    note.textContent = t(`git.note.${key}`);
    note.classList.toggle("is-failed", failed);
  };
  const perform = (line) => {
    if (line.startsWith("git")) return repository.run(line);
    const [action, name] = splitCommand(line);
    return repository.act(action, name, t("git.onlineCommit"));
  };
  const execute = (line, label) => {
    const result = perform(line);
    print(label ? `# ${label}` : `$ ${line}`, result);
    if (steps[position] && commandOf(steps[position]) === line) position += 1;
    explain(result.note, result.failed);
    draw();
  };
  const restart = () => {
    repository = createRepository({ files: files.split(" ").filter(Boolean), remote: remote !== undefined });
    before.map(commandOf).forEach(perform);
    goals.forEach((goal) => goal.classList.remove("is-done"));
    position = 0;
    screen.replaceChildren();
    note.innerHTML = authoredNote;
    note.classList.remove("is-failed");
    draw();
  };

  const events = new AbortController();
  const { signal } = events;
  steps.forEach((step) => step.querySelector("button").addEventListener("click", () => {
    // The button's own words come first; the small print only explains them.
    execute(commandOf(step), step.dataset.action && step.querySelector("button").firstChild.textContent.trim());
  }, { signal }));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const line = input.value.trim().replace(/^\$\s*/, "");
    if (!line) return;
    // Only the buttons stand for things done outside the terminal.
    execute(line.startsWith("git ") ? line : `git ${line}`);
    input.value = "";
  }, { signal });
  lab.querySelector(".git-lab__restart").addEventListener("click", restart, { signal });
  lab.classList.add("is-ready");
  restart();

  labs.set(lab, () => {
    events.abort();
    screen.remove();
    form.remove();
    scene.replaceChildren();
    note.innerHTML = authoredNote;
    note.classList.remove("is-failed");
    [...steps, ...goals].forEach((item) => item.classList.remove("is-done", "is-next"));
    lab.classList.remove("is-ready");
  });
}

export default function initGitLabs() {
  document.querySelectorAll(".git-lab").forEach(enhance);
}

// As with the code examples: the translation needs the authored markup back.
window.addEventListener("codedge:lang-will-change", () => labs.forEach((restore) => restore()));
window.addEventListener("codedge:lang-changed", () => labs.forEach((restore, lab) => enhance(lab)));
