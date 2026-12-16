import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed${result.error ? `: ${result.error.message}` : ''}`);
  }
}

const commits = new Set(readFileSync(0, 'utf8').trim().split('\n')
  .filter(Boolean)
  .map((line) => line.split(/\s+/))
  .filter(([, sha, remoteRef]) => remoteRef.startsWith('refs/heads/') && !/^0+$/.test(sha))
  .map(([, sha]) => sha));

for (const commit of commits) {
  const scratch = mkdtempSync(join(tmpdir(), 'codedge-pre-push-'));
  const checkout = join(scratch, 'checkout');
  try {
    // Validate the actual outgoing commit, including its lockfile. Local edits,
    // untracked files and an already-installed dependency must not mask failures.
    run('git', ['worktree', 'add', '--detach', checkout, commit]);
    const options = { cwd: checkout, env: { ...process.env, CODEDGE_SKIP_HOOK_INSTALL: '1' } };
    run('npm', ['ci'], options);
    run('npm', ['run', 'verify'], options);
  } catch (error) {
    console.error(`Push blocked: ${error.message}`);
    process.exitCode = 1;
    break;
  } finally {
    spawnSync('git', ['worktree', 'remove', '--force', checkout], { stdio: 'ignore' });
    rmSync(scratch, { recursive: true, force: true });
  }
}
