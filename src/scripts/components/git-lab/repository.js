// A small Git that lives in memory: enough of the real rules for the commands
// the Git and GitHub guides teach, with the messages Git itself would print.
// It knows nothing about the page. `run` returns { output, note, failed }: `note`
// names the explanation the lab shows in the reader's language.

const commitId = (number) => ((number * 0x9e3779b1) >>> 0).toString(16).padStart(8, "0").slice(0, 7);
const same = (a, b) => (a ?? null) === (b ?? null);

export function splitCommand(line) {
  return [...line.matchAll(/"([^"]*)"|'([^']*)'|“([^”]*)”|(\S+)/g)].map(([, ...parts]) => parts.find((part) => part !== undefined));
}

export default function createRepository({ files = [], remote = false } = {}) {
  let edits = 0;
  let made = 0;
  const commits = new Map();
  const state = {
    initialized: false,
    branch: "main",
    branches: {},
    work: Object.fromEntries(files.map((name) => [name, "start"])),
    index: {},
    merging: null,
    conflicts: [],
    reflog: [],
    remote: { exists: remote, linked: false, branches: {}, seen: {}, tracked: new Set() },
  };

  const done = (output, note) => ({ output, note, failed: false });
  const fail = (output, note) => ({ output, note, failed: true });
  const head = () => state.branches[state.branch];
  const treeOf = (id) => ({ ...(commits.get(id)?.tree ?? {}) });
  const names = (...trees) => [...new Set(trees.flatMap(Object.keys))].sort();
  const changed = (a, b) => names(a, b).filter((name) => !same(a[name], b[name]));

  const history = (id) => {
    const found = new Set();
    const queue = [id];
    while (queue.length) {
      const next = queue.pop();
      if (!next || found.has(next)) continue;
      found.add(next);
      queue.push(...commits.get(next).parents);
    }
    return [...found].map((key) => commits.get(key)).sort((a, b) => b.number - a.number);
  };
  const contains = (id, ancestor) => !ancestor || history(id).some((commit) => commit.id === ancestor);
  const addCommit = (message, tree, parents) => {
    made += 1;
    const commit = { id: commitId(made), number: made, message, tree, parents: parents.filter(Boolean) };
    commits.set(commit.id, commit);
    return commit;
  };
  const moveHead = (id, reason) => {
    state.branches[state.branch] = id;
    state.reflog.unshift({ id, reason });
  };
  const resolve = (name) => {
    if (!name) return null;
    if (name === "HEAD") return head();
    const back = /^HEAD~(\d*)$/.exec(name);
    if (back) {
      let id = head();
      for (let step = Number(back[1] || 1); step > 0; step -= 1) id = commits.get(id)?.parents[0];
      return id ?? null;
    }
    const entry = /^HEAD@\{(\d+)\}$/.exec(name);
    if (entry) return state.reflog[Number(entry[1])]?.id ?? null;
    return state.branches[name] ?? state.remote.seen[name.replace(/^origin\//, "")] ?? commits.get(name)?.id ?? null;
  };

  const status = () => {
    const tree = treeOf(head());
    return {
      staged: changed(tree, state.index).filter((name) => !state.conflicts.includes(name)),
      modified: names(state.index, state.work).filter((name) => name in state.index && !same(state.index[name], state.work[name]) && !state.conflicts.includes(name)),
      untracked: Object.keys(state.work).filter((name) => !(name in state.index)).sort(),
      conflicts: [...state.conflicts],
    };
  };
  const isDirty = () => {
    const { staged, modified, conflicts } = status();
    return staged.length + modified.length + conflicts.length > 0;
  };
  // Changes the files to those of another commit, keeping untouched work.
  const checkOut = (from, to) => {
    for (const name of changed(from, to)) {
      for (const place of [state.index, state.work]) {
        if (name in to) place[name] = to[name];
        else delete place[name];
      }
    }
  };

  const mergeInto = (theirs, label) => {
    const ours = head();
    if (contains(ours, theirs)) return done("Already up to date.", "upToDate");
    if (isDirty()) return fail("error: commit your changes before you merge.", "dirty");
    if (contains(theirs, ours)) {
      checkOut(treeOf(ours), treeOf(theirs));
      moveHead(theirs, `merge ${label}: Fast-forward`);
      return done(`Updating ${(ours ?? "0000000")}..${theirs}\nFast-forward`, "fastForward");
    }
    const base = treeOf(history(ours).find((commit) => contains(theirs, commit.id))?.id);
    const mine = treeOf(ours);
    const other = treeOf(theirs);
    const conflicts = names(mine, other).filter((name) => !same(mine[name], other[name]) && !same(mine[name], base[name]) && !same(other[name], base[name]));
    const result = {};
    for (const name of names(mine, other)) {
      const content = same(mine[name], base[name]) ? other[name] : mine[name];
      if (content !== undefined) result[name] = content;
    }
    checkOut(mine, result);
    if (conflicts.length) {
      state.conflicts = conflicts;
      state.merging = { theirs, label };
      conflicts.forEach((name) => { state.work[name] = "conflict"; });
      return fail(`${conflicts.map((name) => `CONFLICT (content): Merge conflict in ${name}`).join("\n")}\nAutomatic merge failed; fix conflicts and then commit the result.`, "conflict");
    }
    const commit = addCommit(`Merge ${label}`, result, [ours, theirs]);
    moveHead(commit.id, `merge ${label}`);
    return done("Merge made by the 'ort' strategy.", "merged");
  };

  const commands = {
    init: () => {
      if (state.initialized) return done("Reinitialized existing Git repository", "initAgain");
      state.initialized = true;
      return done("Initialized empty Git repository", "init");
    },
    status: () => {
      const { staged, modified, untracked, conflicts } = status();
      const lines = [`On branch ${state.branch}`];
      const block = (title, list, word) => { if (list.length) lines.push(title, ...list.map((name) => `  ${word}${name}`)); };
      block("Changes to be committed:", staged, "");
      block("Unmerged paths:", conflicts, "both modified: ");
      block("Changes not staged for commit:", modified, "modified: ");
      block("Untracked files:", untracked, "");
      if (lines.length === 1) lines.push("nothing to commit, working tree clean");
      return done(lines.join("\n"), lines.length === 2 ? "statusClean" : "status");
    },
    diff: () => {
      const { modified } = status();
      return modified.length
        ? done(modified.map((name) => `--- ${name}\n- old line\n+ new line`).join("\n"), "diff")
        : done("", "diffEmpty");
    },
    add: (args) => {
      if (!args.length) return fail("Nothing specified, nothing added.", "addWhat");
      const chosen = args.some((arg) => arg === "." || arg === "-A") ? names(state.work, state.index) : args;
      const missing = chosen.find((name) => !(name in state.work) && !(name in state.index));
      if (missing) return fail(`fatal: pathspec '${missing}' did not match any files`, "noFile");
      if (chosen.some((name) => state.work[name] === "conflict")) return fail("error: the file still contains both versions", "conflictOpen");
      for (const name of chosen) {
        if (name in state.work) state.index[name] = state.work[name];
        else delete state.index[name];
      }
      state.conflicts = state.conflicts.filter((name) => !chosen.includes(name));
      return done("", "add");
    },
    commit: (args) => {
      if (state.conflicts.length) return fail("error: Committing is not possible because you have unmerged files.", "conflictOpen");
      const flag = args.findIndex((arg) => arg === "-m" || arg === "-am");
      const message = flag >= 0 ? args[flag + 1] : state.merging && `Merge ${state.merging.label}`;
      if (!message) return fail("Aborting commit due to empty commit message.", "needMessage");
      if (args[flag] === "-am") status().modified.forEach((name) => { state.index[name] = state.work[name]; });
      if (!status().staged.length && !state.merging) return fail("no changes added to commit", "nothingStaged");
      const commit = addCommit(message, { ...state.index }, [head(), state.merging?.theirs]);
      state.merging = null;
      moveHead(commit.id, `commit: ${message}`);
      return done(`[${state.branch} ${commit.id}] ${message}`, "commit");
    },
    log: () => {
      if (!head()) return fail(`fatal: your current branch '${state.branch}' does not have any commits yet`, "noCommits");
      return done(history(head()).map(({ id, message }) => `${id} ${message}`).join("\n"), "log");
    },
    branch: (args) => {
      if (args[0] === "-d") return commands.deleteBranch(args[1]);
      if (args.length) return commands.newBranch(args[0], false);
      return done(Object.keys(state.branches).sort().map((name) => `${name === state.branch ? "*" : " "} ${name}`).join("\n"), "branches");
    },
    newBranch: (name, move) => {
      if (!name) return fail("fatal: missing branch name", "branchName");
      if (!head()) return fail("fatal: not a valid object name: 'main'", "noCommits");
      if (name in state.branches) return fail(`fatal: a branch named '${name}' already exists`, "branchExists");
      state.branches[name] = head();
      if (!move) return done("", "branchMade");
      state.branch = name;
      return done(`Switched to a new branch '${name}'`, "branchNew");
    },
    deleteBranch: (name) => {
      if (!(name in state.branches)) return fail(`error: branch '${name ?? ""}' not found`, "noBranch");
      if (name === state.branch) return fail(`error: cannot delete branch '${name}' used by worktree`, "branchInUse");
      if (!contains(head(), state.branches[name])) return fail(`error: the branch '${name}' is not fully merged`, "branchNotMerged");
      delete state.branches[name];
      return done(`Deleted branch ${name}`, "branchDeleted");
    },
    switch: (args) => {
      if (args[0] === "-c" || args[0] === "-b") return commands.newBranch(args[1], true);
      const [name] = args;
      if (!(name in state.branches) && !(name in state.remote.seen)) return fail(`fatal: invalid reference: ${name ?? ""}`, "noBranch");
      if (state.merging) return fail("fatal: cannot switch branch while merging", "conflictOpen");
      const from = treeOf(head());
      const to = treeOf(state.branches[name] ?? state.remote.seen[name]);
      const { staged, modified } = status();
      const touched = changed(from, to);
      if ([...staged, ...modified].some((file) => touched.includes(file))) {
        return fail("error: Your local changes would be overwritten by checkout.\nPlease commit your changes before you switch branches.", "dirty");
      }
      state.branches[name] ??= state.remote.seen[name];
      checkOut(from, to);
      state.branch = name;
      state.reflog.unshift({ id: head(), reason: `checkout: moving to ${name}` });
      return done(`Switched to branch '${name}'`, "switch");
    },
    checkout: (args) => commands.switch(args),
    merge: (args) => {
      if (args[0] === "--abort") {
        if (!state.merging) return fail("fatal: There is no merge to abort", "noMerge");
        commands.reset(["--hard"]);
        return done("", "mergeAborted");
      }
      const id = resolve(args[0]);
      if (!id) return fail(`merge: ${args[0] ?? ""} - not something we can merge`, "noBranch");
      return mergeInto(id, `branch '${args[0]}'`);
    },
    restore: (args) => {
      const staged = args.includes("--staged");
      const chosen = args.filter((arg) => !arg.startsWith("-"));
      if (!chosen.length) return fail("fatal: you must specify path(s) to restore", "addWhat");
      const source = staged ? treeOf(head()) : state.index;
      const targets = chosen.includes(".") ? Object.keys(state.index) : chosen;
      const missing = targets.find((name) => !(name in state.index));
      if (missing) return fail(`error: pathspec '${missing}' did not match any file(s) known to git`, "noFile");
      for (const name of targets) {
        if (!staged) state.work[name] = source[name];
        else if (name in source) state.index[name] = source[name];
        else delete state.index[name];
      }
      return done("", staged ? "unstage" : "restore");
    },
    revert: (args) => {
      const commit = commits.get(resolve(args.find((arg) => !arg.startsWith("--"))));
      if (!commit) return fail("fatal: bad revision", "noCommit");
      if (isDirty()) return fail("error: your local changes would be overwritten by revert.", "dirty");
      const before = treeOf(commit.parents[0]);
      const now = treeOf(head());
      const touched = changed(before, commit.tree);
      if (touched.some((name) => !same(now[name], commit.tree[name]))) return fail(`error: could not revert ${commit.id}`, "revertOld");
      const tree = { ...now };
      for (const name of touched) {
        if (name in before) tree[name] = before[name];
        else delete tree[name];
      }
      checkOut(now, tree);
      const undo = addCommit(`Revert "${commit.message}"`, tree, [head()]);
      moveHead(undo.id, `revert: ${undo.message}`);
      return done(`[${state.branch} ${undo.id}] ${undo.message}`, "revert");
    },
    reset: (args) => {
      const target = resolve(args.find((arg) => !arg.startsWith("--")) ?? "HEAD");
      if (!target) return fail("fatal: ambiguous argument: unknown revision", "noCommit");
      const hard = args.includes("--hard");
      const soft = args.includes("--soft");
      const tree = treeOf(target);
      if (hard) {
        names(state.index).forEach((name) => { delete state.work[name]; });
        Object.assign(state.work, tree);
      }
      if (!soft) state.index = { ...tree };
      state.merging = null;
      state.conflicts = [];
      moveHead(target, "reset: moving to an earlier commit");
      return done(hard ? `HEAD is now at ${target} ${commits.get(target).message}` : "", hard ? "resetHard" : soft ? "resetSoft" : "resetMixed");
    },
    reflog: () => done(state.reflog.map(({ id, reason }, position) => `${id} HEAD@{${position}}: ${reason}`).join("\n"), "reflog"),
    remote: (args) => {
      if (args[0] !== "add") return done(state.remote.linked ? "origin" : "", "remotes");
      if (state.remote.linked) return fail("error: remote origin already exists.", "remoteExists");
      if (!args[1] || !args[2]) return fail("usage: git remote add <name> <url>", "remoteUsage");
      state.remote.linked = true;
      return done("", "remoteAdd");
    },
    push: (args) => {
      if (!state.remote.linked) return fail("fatal: No configured push destination.", "noRemote");
      if (!head()) return fail("error: src refspec main does not match any", "noCommits");
      if (!args.length && !state.remote.tracked.has(state.branch)) {
        return fail(`fatal: The current branch ${state.branch} has no upstream branch.\nTo push, use\n  git push -u origin ${state.branch}`, "noUpstream");
      }
      if (args.includes("-u")) state.remote.tracked.add(state.branch);
      const online = state.remote.branches[state.branch];
      if (online === head()) return done("Everything up-to-date", "upToDate");
      if (!contains(head(), online)) return fail("! [rejected] (fetch first)\nerror: failed to push some refs", "pushRejected");
      state.remote.branches[state.branch] = head();
      state.remote.seen[state.branch] = head();
      return done(`To github.com\n  ${state.branch} -> ${state.branch}`, "push");
    },
    fetch: () => {
      if (!state.remote.linked) return fail("fatal: 'origin' does not appear to be a git repository", "noRemote");
      const news = Object.entries(state.remote.branches).filter(([name, id]) => state.remote.seen[name] !== id);
      Object.assign(state.remote.seen, state.remote.branches);
      return done(news.map(([name]) => `  ${name} -> origin/${name}`).join("\n"), news.length ? "fetch" : "upToDate");
    },
    pull: (args) => {
      if (!state.remote.linked) return fail("fatal: 'origin' does not appear to be a git repository", "noRemote");
      commands.fetch();
      const online = state.remote.seen[state.branch];
      if (!online || (!args.length && !state.remote.tracked.has(state.branch))) {
        return fail("There is no tracking information for the current branch.", "noUpstream");
      }
      const result = mergeInto(online, `branch '${state.branch}' of github.com`);
      return result.note === "fastForward" || result.note === "merged" ? { ...result, note: "pull" } : result;
    },
  };
  const TYPED = new Set(Object.keys(commands).filter((name) => !["newBranch", "deleteBranch"].includes(name)));

  const run = (line) => {
    const [program, name, ...args] = splitCommand(line);
    if (program !== "git" || !TYPED.has(name)) return fail(`${program ?? ""} ${name ?? ""}`.trim(), "unknown");
    if (name !== "init" && !state.initialized) return fail("fatal: not a git repository", "notRepository");
    return commands[name](args);
  };

  const onlineCommit = (branch, message, change) => {
    const online = state.remote.branches[branch];
    const commit = addCommit(message, change(treeOf(online)), [online]);
    state.remote.branches[branch] = commit.id;
  };
  // Things that happen outside the terminal: in the editor or on github.com.
  const actions = {
    edit: (name) => {
      edits += 1;
      state.work[name] = `edit ${edits}`;
      return done("", "edited");
    },
    solve: (name) => {
      if (!state.conflicts.includes(name)) return fail("", "noConflict");
      edits += 1;
      state.work[name] = `edit ${edits}`;
      return done("", "solved");
    },
    online: (name, message) => {
      if (!state.remote.branches.main) return fail("", "nothingOnline");
      edits += 1;
      onlineCommit("main", message, (tree) => ({ ...tree, [name]: `edit ${edits}` }));
      return done("", "online");
    },
    pullRequest: (name) => {
      const { branches } = state.remote;
      if (!branches[name] || !branches.main) return fail("", "nothingOnline");
      if (contains(branches.main, branches[name])) return fail("", "upToDate");
      const base = treeOf(history(branches.main).find((commit) => contains(branches[name], commit.id))?.id);
      const theirs = treeOf(branches[name]);
      const tree = treeOf(branches.main);
      changed(base, theirs).forEach((file) => { tree[file] = theirs[file]; });
      const commit = addCommit(`Merge pull request: ${name}`, tree, [branches.main, branches[name]]);
      branches.main = commit.id;
      return done("", "pullRequest");
    },
  };

  const listed = (branches) => {
    const all = new Map(Object.values(branches).flatMap((id) => history(id)).map((commit) => [commit.id, commit]));
    const main = new Set();
    for (let id = branches.main; id; [id] = commits.get(id).parents) main.add(id);
    return [...all.values()].sort((a, b) => b.number - a.number).map(({ id, message, parents }) => ({
      id, message, parents, side: !main.has(id), branches: Object.keys(branches).filter((name) => branches[name] === id),
    }));
  };

  return {
    run,
    act: (name, ...args) => actions[name](...args),
    look: () => ({
      initialized: state.initialized,
      branch: state.branch,
      files: Object.keys(state.work).sort(),
      ...status(),
      commits: listed(state.branches),
      online: state.remote.exists ? listed(state.remote.branches) : null,
      linked: state.remote.linked,
    }),
  };
}
