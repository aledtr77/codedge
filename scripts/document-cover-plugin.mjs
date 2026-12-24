// Builds the isolated page at /document-cover/ (src/document-cover) and prepares
// the files of the language model it uses.
//
// The page stays out of the normal Vite entries on purpose: those receive the
// navigation, inline scripts and shared chunks, and none of that belongs next to
// a reader's document.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import engine from '../src/document-cover/engine-files.json' with { type: 'json' };

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'src/document-cover');
const cacheDir = path.join(root, 'node_modules/.cache/document-engine');
const PAGE = '/document-cover/';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

/** The original file, from the local copy or downloaded once and checked. */
async function originalFile({ from, sha256: expected }) {
  if (!from.startsWith('https://')) {
    const bytes = fs.readFileSync(path.join(root, from));
    if (sha256(bytes) !== expected) throw new Error(`[document-cover] ${from} changed: update src/document-cover/engine-files.json`);
    return bytes;
  }
  const local = path.join(cacheDir, expected);
  if (fs.existsSync(local)) {
    const bytes = fs.readFileSync(local);
    if (sha256(bytes) === expected) return bytes;
  }
  console.log(`[document-cover] downloading ${from}`);
  const response = await fetch(from);
  if (!response.ok) throw new Error(`[document-cover] ${from}: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha256(bytes) !== expected) throw new Error(`[document-cover] ${from} is not the expected file`);
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(local, bytes);
  return bytes;
}

/** Cloudflare Pages refuses files over 25 MiB, so the model travels in parts. */
async function engineParts(name) {
  const file = engine.files[name];
  const bytes = await originalFile(file);
  return file.parts.map((part, index) => ({
    url: part.url,
    bytes: bytes.subarray(index * engine.partSize, (index + 1) * engine.partSize),
  }));
}

// The licences ask for their text to travel with the code and the model.
const LICENSES = {
  'PDF.js': 'pdfjs-dist/LICENSE',
  'Liberation fonts': 'pdfjs-dist/standard_fonts/LICENSE_LIBERATION',
  'Foxit fonts': 'pdfjs-dist/standard_fonts/LICENSE_FOXIT',
  'JBIG2 decoder': 'pdfjs-dist/wasm/LICENSE_JBIG2',
  OpenJPEG: 'pdfjs-dist/wasm/LICENSE_OPENJPEG',
  QCMS: 'pdfjs-dist/wasm/LICENSE_QCMS',
  fflate: 'fflate/LICENSE',
};
const licenseText = () => [
  `Language model: Davlan/distilbert-base-multilingual-cased-ner-hrl, converted by Xenova, unchanged.
Academic Free License 3.0: https://opensource.org/license/afl-3-0-php
Source: https://huggingface.co/Xenova/distilbert-base-multilingual-cased-ner-hrl`,
  `ONNX Runtime Web: Copyright (c) Microsoft Corporation, MIT License.
Source and full text: https://github.com/microsoft/onnxruntime/blob/main/LICENSE`,
  ...Object.entries(LICENSES).map(([name, file]) => `${name}\n\n${fs.readFileSync(path.join(root, 'node_modules', file), 'utf8')}`),
].join(`\n\n${'='.repeat(72)}\n\n`);

function bundlePage(outdir) {
  return build({
    entryPoints: { app: path.join(source, 'main.js') },
    outdir,
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2023',
    legalComments: 'linked',
    write: false,
    loader: { '.wasm': 'binary', '.ttf': 'binary', '.pfb': 'binary' },
    logLevel: 'error',
  });
}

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
      for (const name of Object.keys(engine.files)) {
        for (const { url, bytes } of await engineParts(name)) {
          const target = path.join(outRoot, url);
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.writeFileSync(target, bytes);
        }
      }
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
          const name = Object.keys(engine.files).find((key) => engine.files[key].parts.some(({ url }) => url === pathname));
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
