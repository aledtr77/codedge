// Builds the isolated page at /document-cover/ (src/document-cover) and prepares
// the files of the language model it uses.
//
// The page stays out of the normal Vite entries on purpose: those receive the
// navigation, inline scripts and shared chunks, and none of that belongs next to
// a reader's document.

import fs from 'node:fs';
import path from 'node:path';
import { bundlePage, engineNameFor, engineParts, licenseText, root, source, writeEngine } from './lib/document-cover-files.mjs';

const PAGE = '/document-cover/';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

export default function documentCoverPlugin(outDir) {
  let outRoot;
  return {
    name: 'document-cover',
    configResolved(config) {
      outRoot = path.resolve(config.root, outDir);
    },
    async writeBundle() {
      const pageDir = path.join(outRoot, PAGE);
      fs.mkdirSync(pageDir, { recursive: true });
      const { outputFiles } = await bundlePage(pageDir);
      outputFiles.forEach((file) => fs.writeFileSync(file.path, file.contents));
      fs.copyFileSync(path.join(source, 'index.html'), path.join(pageDir, 'index.html'));
      fs.writeFileSync(path.join(pageDir, 'LICENSES.txt'), licenseText());
      await writeEngine(outRoot);
    },
    configureServer(server) {
      const [, policy] = /\n\/document-cover\/\*[\s\S]*?\n\s+Content-Security-Policy: (.+)/.exec(fs.readFileSync(path.join(root, 'public/_headers'), 'utf8'));
      server.middlewares.use(async (req, res, next) => {
        const { pathname } = new URL(req.url, 'http://localhost');
        try {
          if (pathname.startsWith(PAGE)) {
            const name = pathname.slice(PAGE.length) || 'index.html';
            const contents = name === 'index.html'
              ? fs.readFileSync(path.join(source, name))
              : (await bundlePage(source)).outputFiles.find((file) => path.basename(file.path) === name)?.contents;
            if (!contents) return next();
            res.setHeader('Content-Type', MIME[path.extname(name)] ?? 'text/plain; charset=utf-8');
            res.setHeader('Content-Security-Policy', policy);
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.end(contents);
            return undefined;
          }
          const name = engineNameFor(pathname);
          if (!name) return next();
          res.setHeader('Content-Type', 'application/octet-stream');
          res.end((await engineParts(name)).find(({ url }) => url === pathname).bytes);
          return undefined;
        } catch (error) {
          return next(error);
        }
      });
    },
  };
}
