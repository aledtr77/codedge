import { spawnSync } from 'node:child_process';

// One sequence for GitHub and pre-push, so new checks cannot drift apart.
const checks = [
  ['Dependency audit', ['audit', '--audit-level=low']],
  ['Lint', ['run', 'lint']],
  ['Unit tests', ['test']],
  ['Test-count badge', ['run', 'badge:check']],
  ['English page language', ['run', 'i18n:lint']],
  ['Translation drift', ['run', 'i18n:drift'], true],
  ['Build', ['run', 'build']],
  ['Browser smoke test', ['run', 'test:smoke']],
  ['Security and offline behaviour', ['run', 'test:security']],
  ['Document cover: nothing leaves the page', ['run', 'test:document-cover']],
  ['CSS labs', ['run', 'test:css-labs']],
  ['JavaScript labs', ['run', 'test:js-labs']],
  ['DevTools, Git and GitHub labs', ['run', 'test:tool-labs']],
  ['Language switching', ['run', 'i18n:swap']],
  ['Language preferences', ['run', 'test:language']],
  ['Accessibility', ['run', 'test:a11y']],
];

for (const [name, args, warningOnly] of checks) {
  console.log(process.env.GITHUB_ACTIONS ? `::group::${name}` : `\nChecking: ${name}`);
  const result = spawnSync('npm', args, { stdio: 'inherit' });
  if (process.env.GITHUB_ACTIONS) console.log('::endgroup::');
  if (result.error) console.error(result.error.message);
  if (result.status !== 0 || result.error) {
    if (warningOnly) {
      console.warn(`${name}: warning (does not block deployment).`);
    } else {
      console.error(`${name} failed. Fix this before pushing.`);
      process.exit(result.status || 1);
    }
  }
}
