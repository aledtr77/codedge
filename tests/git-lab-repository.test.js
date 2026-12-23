import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import createRepository, { splitCommand } from '../src/scripts/components/git-lab/repository.js';
import { STRINGS } from '../src/i18n/ui.js';

const play = (options, ...lines) => {
  const repository = createRepository(options);
  const results = lines.map((line) => (line.startsWith('git') ? repository.run(line) : repository.act(...line.split(' '))));
  return { repository, look: repository.look(), last: results.at(-1), results };
};
const START = ['git init', 'git add .', 'git commit -m "Start"'];
const files = ['index.html', 'style.css'];
const messages = (commits) => commits.map(({ message }) => message);

describe('Git lab repository', () => {
  it('keeps quoted messages together, straight or curly', () => {
    expect(splitCommand('git commit -m "Add the menu"')).toEqual(['git', 'commit', '-m', 'Add the menu']);
    expect(splitCommand('git commit -m “Add the menu”').at(-1)).toBe('Add the menu');
  });

  it('refuses to work before git init', () => {
    expect(play({ files }, 'git status').last).toMatchObject({ failed: true, note: 'notRepository' });
  });

  it('moves files from the desk to the tray to the archive', () => {
    expect(play({ files }, 'git init').look).toMatchObject({ untracked: files, staged: [], commits: [] });
    expect(play({ files }, 'git init', 'git add index.html').look).toMatchObject({ untracked: ['style.css'], staged: ['index.html'] });
    const { look } = play({ files }, ...START);
    expect(look).toMatchObject({ untracked: [], staged: [], modified: [] });
    expect(messages(look.commits)).toEqual(['Start']);
  });

  it('does not commit without something on the tray or without a message', () => {
    expect(play({ files }, ...START, 'edit index.html', 'git commit -m "x"').last.note).toBe('nothingStaged');
    expect(play({ files }, ...START, 'edit index.html', 'git add .', 'git commit').last.note).toBe('needMessage');
    expect(messages(play({ files }, ...START, 'edit index.html', 'git commit -am "x"').look.commits)).toEqual(['x', 'Start']);
  });

  it('shows each branch its own files', () => {
    const steps = [...START, 'git switch -c menu', 'edit menu.html', 'git add .', 'git commit -m "Menu"'];
    expect(play({ files }, ...steps).look.files).toContain('menu.html');
    expect(play({ files }, ...steps, 'git switch main').look.files).not.toContain('menu.html');
    expect(play({ files }, ...steps, 'git switch main', 'git branch -d menu').last.note).toBe('branchNotMerged');
    const { last, look } = play({ files }, ...steps, 'git switch main', 'git merge menu');
    expect(last.note).toBe('fastForward');
    expect(look.files).toContain('menu.html');
    expect(look.commits[0].branches).toEqual(['main', 'menu']);
  });

  it('keeps unsaved work when a switch would overwrite it', () => {
    const { last } = play({ files }, ...START, 'git switch -c menu', 'edit index.html', 'git commit -am "Menu"', 'edit index.html', 'git switch main');
    expect(last).toMatchObject({ failed: true, note: 'dirty' });
  });

  it('joins two roads with a merge commit', () => {
    const { last, look } = play({ files }, ...START, 'git switch -c menu', 'edit style.css', 'git commit -am "Menu"', 'git switch main', 'edit index.html', 'git commit -am "Title"', 'git merge menu');
    expect(last.note).toBe('merged');
    expect(look.commits[0].parents).toHaveLength(2);
    expect(look).toMatchObject({ staged: [], modified: [], untracked: [] });
  });

  it('stops on a conflict until the file is chosen and added, or the merge is cancelled', () => {
    const clash = [...START, 'git switch -c menu', 'edit index.html', 'git commit -am "Menu"', 'git switch main', 'edit index.html', 'git commit -am "Title"', 'git merge menu'];
    expect(play({ files }, ...clash)).toMatchObject({ last: { note: 'conflict' }, look: { conflicts: ['index.html'] } });
    expect(play({ files }, ...clash, 'git add .').last.note).toBe('conflictOpen');
    expect(play({ files }, ...clash, 'git commit -m "x"').last.note).toBe('conflictOpen');
    const solved = play({ files }, ...clash, 'solve index.html', 'git add .', 'git commit -m "Merge"').look;
    expect(solved.conflicts).toEqual([]);
    expect(solved.commits[0].parents).toHaveLength(2);
    expect(play({ files }, ...clash, 'git merge --abort').look).toMatchObject({ conflicts: [], modified: [], staged: [] });
  });

  it('undoes at every stage', () => {
    expect(play({ files }, ...START, 'edit index.html', 'git restore index.html').look.modified).toEqual([]);
    expect(play({ files }, ...START, 'edit index.html', 'git add .', 'git restore --staged index.html').look).toMatchObject({ staged: [], modified: ['index.html'] });
    const reverted = play({ files }, ...START, 'edit offer.html', 'git add .', 'git commit -m "Offer"', 'git revert HEAD').look;
    expect(reverted.files).toEqual(files);
    expect(messages(reverted.commits)).toEqual(['Revert "Offer"', 'Offer', 'Start']);
  });

  it('finds a commit again after reset --hard', () => {
    const lost = [...START, 'edit offer.html', 'git add .', 'git commit -m "Offer"', 'git reset --hard HEAD~1'];
    expect(play({ files }, ...lost).look).toMatchObject({ files });
    expect(play({ files }, ...lost, 'git reflog').last.output).toContain('HEAD@{1}: commit: Offer');
    expect(messages(play({ files }, ...lost, 'git reset --hard HEAD@{1}').look.commits)).toEqual(['Offer', 'Start']);
  });

  it('asks for the full push once per branch, then keeps both sides in line', () => {
    const remote = { files, remote: true };
    const linked = [...START, 'git remote add origin https://github.com/you/site.git'];
    expect(play(remote, ...START, 'git push').last.note).toBe('noRemote');
    expect(play(remote, ...linked, 'git push').last.note).toBe('noUpstream');
    const pushed = [...linked, 'git push -u origin main'];
    expect(messages(play(remote, ...pushed).look.online)).toEqual(['Start']);
    expect(play(remote, ...pushed, 'edit index.html', 'git commit -am "x"', 'git push').last.note).toBe('push');
    const ahead = [...pushed, 'online README.md Readme', 'edit index.html', 'git commit -am "x"'];
    expect(play(remote, ...ahead, 'git push').last.note).toBe('pushRejected');
    expect(play(remote, ...ahead, 'git pull').look.files).toContain('README.md');
    expect(play(remote, ...ahead, 'git pull', 'git push').last.note).toBe('push');
  });

  it('merges a pull request online and brings it home with pull', () => {
    const { look } = play({ files, remote: true }, ...START, 'git remote add origin url', 'git push -u origin main', 'git switch -c contact',
      'edit contact.html', 'git add .', 'git commit -m "Contact"', 'git push -u origin contact', 'pullRequest contact', 'git switch main', 'git pull');
    expect(look.files).toContain('contact.html');
    expect(look.commits[0].id).toBe(look.online[0].id);
  });

  it('answers only with explanations the page has, and the page has no unused ones', () => {
    const source = readFileSync(new URL('../src/scripts/components/git-lab/repository.js', import.meta.url), 'utf8');
    const answers = [...source.matchAll(/(?:done|fail)\(.*, "(\w+)"\)/g)].map(([, note]) => note);
    const written = Object.keys(STRINGS.it).filter((key) => key.startsWith('git.note.')).map((key) => key.replace('git.note.', ''));
    expect(answers.filter((note) => !written.includes(note))).toEqual([]);
    expect(written.filter((note) => !source.includes(`"${note}"`))).toEqual([]);
  });
});
