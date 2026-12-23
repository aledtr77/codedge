// Projects, tools, components and guides link to each other down to the single
// chapter. Renaming an id breaks those links without breaking any page, so
// every internal address is checked against the files that will be published.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizeRoute, routePairs, sourceDirForRoute } from '@/i18n/routes.mjs';

const pagesRoot = path.resolve(import.meta.dirname, '../pages');
const pages = new Map(routePairs().flat().map((route) => {
  const html = fs.readFileSync(path.join(pagesRoot, sourceDirForRoute(route), 'index.html'), 'utf8');
  // Examples inside comments and code are text for the reader, not links.
  const markup = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[\s\S]*?<\/script>/gi, '');
  return [route, {
    ids: new Set([...markup.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id)),
    links: [...markup.matchAll(/<a\b[^>]*\shref="(\/[^"]*)"/g)].map(([, href]) => href),
  }];
}));

const isFile = (href) => path.extname(href.split(/[?#]/)[0]) !== '';

describe('internal links', () => {
  it('lead to a published page', () => {
    const broken = [];
    for (const [route, { links }] of pages) {
      for (const href of links) {
        if (!isFile(href) && !pages.has(normalizeRoute(href))) broken.push(`${route} -> ${href}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('lead to a section that exists', () => {
    const broken = [];
    for (const [route, { links }] of pages) {
      for (const href of links) {
        const id = href.split('#')[1];
        const target = pages.get(normalizeRoute(href));
        if (id && target && !target.ids.has(id)) broken.push(`${route} -> ${href}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('keep the reader in the language of the page', () => {
    const crossed = [];
    for (const [route, { links }] of pages) {
      const italian = route.startsWith('/it/');
      for (const href of links) {
        if (!isFile(href) && normalizeRoute(href).startsWith('/it/') !== italian) crossed.push(`${route} -> ${href}`);
      }
    }
    expect(crossed).toEqual([]);
  });
});
