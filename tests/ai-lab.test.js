// AI Lab guides share one editorial structure, and show the code of the scripts
// they offer for download: the two copies must stay the same.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { routePairs, sourceDirForRoute } from '@/i18n/routes.mjs';

const SECTIONS = ['needs', 'program', 'steps', 'expect'];
// A page that holds a working tool needs no steps, only what to know about it and
// where to install it as an app.
const TOOL_SECTIONS = ['privacy', 'limits', 'install', 'terms'];
// Second Brain is one message to paste, with nothing to install or download.
const MESSAGE_SECTIONS = ['how', 'know'];
// The document archive goes from what works alone to what adds the model.
const ARCHIVE_SECTIONS = ['needs', 'archive', 'model', 'know'];

const sectionsFor = (html) => {
  if (html.includes('data-document-cover')) return TOOL_SECTIONS;
  if (html.includes('id="archive"')) return ARCHIVE_SECTIONS;
  return html.includes('AGENTS.md') ? MESSAGE_SECTIONS : SECTIONS;
};

const pagesRoot = path.resolve(import.meta.dirname, '../pages');
const read = (route) => fs.readFileSync(path.join(pagesRoot, sourceDirForRoute(route), 'index.html'), 'utf8');

const projects = routePairs()
  .filter(([it]) => it.startsWith('/it/ai-lab/') && it !== '/it/ai-lab/')
  .flatMap(([it, en]) => [[it, '/it/ai-lab/'], [en, '/ai-lab/']]);

describe('AI Lab projects', () => {
  it.each(projects)('%s follows the editorial structure', (route) => {
    const html = read(route);
    const sections = [...html.matchAll(/<section class="lab-section" id="([^"]+)"/g)].map(([, id]) => id);
    expect(sections).toEqual(sectionsFor(html));
  });

  it.each(projects)('%s shows the same script it lets you download', (route) => {
    const html = read(route);
    const shown = [...html.matchAll(/<details class="lab-script">[\s\S]*?<code>([\s\S]*?)<\/code>/g)]
      .map(([, code]) => code.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'));
    const files = [...html.matchAll(/href="(\/downloads\/ai-lab\/[^"]+)"/g)]
      .map(([, href]) => fs.readFileSync(path.join(pagesRoot, '../public', href), 'utf8').trimEnd());
    expect(shown).toEqual(files);
  });

  it.each(projects)('%s has a card in %s', (route, index) => {
    const cards = read(index).split('<article class="lab-entry">').slice(1);
    expect(cards.filter((card) => card.includes(`href="${route}"`))).toHaveLength(1);
  });
});
