## Checks before pushing

Run `npm ci` after cloning. It installs the repository's pre-push hook automatically.
Each branch push runs `npm ci` and `npm run verify` in a temporary Git worktree
at the outgoing commit. A failed check blocks the push before GitHub receives it.
Local edits and installed packages cannot hide a failure in the committed version.
The temporary checkout is removed afterwards; your working files stay in place.
Chrome must be installed locally (or set `CHROME_PATH`). The Chromium installed
by `npx playwright-core install chromium` is also detected. Expect the full browser
suite to take a few minutes.

Use `npm run verify` while working to run the same checks against your current
files. GitHub calls this same command before deploying: dependency audit, lint,
unit tests, badge, language checks, build and all six browser suites. Translation
drift remains a warning, matching the existing deployment policy.

Newly disclosed dependency vulnerabilities can still stop a later run even after
a successful local check. Update the affected lockfile entry and rerun verification;
do not disable the audit or turn a failing check into a warning.
