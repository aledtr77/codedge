import { spawnSync } from 'node:child_process';

if (!process.env.CI && !process.env.CODEDGE_SKIP_HOOK_INSTALL) {
  const repository = spawnSync('git', ['rev-parse', '--git-dir'], { encoding: 'utf8' });
  if (repository.status === 0) {
    const hooks = spawnSync('git', ['config', '--local', '--get', 'core.hooksPath'], { encoding: 'utf8' });
    if (hooks.stdout.trim() && hooks.stdout.trim() !== '.githooks') {
      console.error(`Cannot install pre-push checks: core.hooksPath is already ${hooks.stdout.trim()}.`);
      process.exit(1);
    }
    const installed = spawnSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
    if (installed.status !== 0) process.exit(1);
  }
}
