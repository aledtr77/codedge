// The document cover tool as files: its isolated page, the parts of its engine and
// the licences. The site and the installable app are both made from these.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import engine from '../../src/document-cover/engine-files.json' with { type: 'json' };

export const root = path.resolve(import.meta.dirname, '../..');
export const source = path.join(root, 'src/document-cover');
const cacheDir = path.join(root, 'node_modules/.cache/document-engine');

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
export async function engineParts(name) {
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
export const licenseText = () => [
  `Language model: Davlan/distilbert-base-multilingual-cased-ner-hrl, converted by Xenova, unchanged.
Academic Free License 3.0: https://opensource.org/license/afl-3-0-php
Source: https://huggingface.co/Xenova/distilbert-base-multilingual-cased-ner-hrl`,
  `ONNX Runtime Web: Copyright (c) Microsoft Corporation, MIT License.
Source and full text: https://github.com/microsoft/onnxruntime/blob/main/LICENSE`,
  ...Object.entries(LICENSES).map(([name, file]) => `${name}\n\n${fs.readFileSync(path.join(root, 'node_modules', file), 'utf8')}`),
].join(`\n\n${'='.repeat(72)}\n\n`);

export function bundlePage(outdir) {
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

export const engineNames = Object.keys(engine.files);
export const engineNameFor = (pathname) => engineNames.find((name) => engine.files[name].parts.some(({ url }) => url === pathname));

/** Writes every part of the engine where engine-files.json says it is served. */
export async function writeEngine(outRoot) {
  for (const name of engineNames) {
    for (const { url, bytes } of await engineParts(name)) {
      const target = path.join(outRoot, url);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, bytes);
    }
  }
}
