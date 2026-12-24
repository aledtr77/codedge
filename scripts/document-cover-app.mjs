// Builds the installable app of the document cover tool in dist-app/, apart from
// the site: it is meant for an address of its own.
//
//   node scripts/document-cover-app.mjs           builds
//   node scripts/document-cover-app.mjs --serve   builds and opens it on this computer

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { bundlePage, licenseText, root, source, writeEngine } from './lib/document-cover-files.mjs';
import { serveDist } from './lib/serve-dist.mjs';

const PORT = 5300;
const appSource = path.join(root, 'src/document-cover-app');
export const appDirectory = path.join(root, 'dist-app');

const sourceHash = (text) => `'sha256-${crypto.createHash('sha256').update(text).digest('base64')}'`;
const readSource = (name) => fs.readFileSync(path.join(appSource, name), 'utf8');

/** The isolated page as a single file, with its policy inside. */
function framePage(script, style) {
  const policy = `default-src 'none'; script-src ${sourceHash(script)} 'wasm-unsafe-eval'; style-src ${sourceHash(style)}; img-src data: blob:; font-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'`;
  // Functions, because "$" has a meaning in a replacement string.
  return fs.readFileSync(path.join(source, 'index.html'), 'utf8')
    .replace('<meta charset="utf-8">', () => `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${policy}">`)
    .replace('<link rel="stylesheet" href="app.css">', () => `<style>${style}</style>`)
    .replace('<script type="module" src="app.js" crossorigin></script>', () => `<script type="module">${script}</script>`);
}

export async function buildApp() {
  fs.rmSync(appDirectory, { recursive: true, force: true });
  fs.mkdirSync(path.join(appDirectory, 'document-cover'), { recursive: true });
  const write = (name, contents) => fs.writeFileSync(path.join(appDirectory, name), contents);

  const { outputFiles } = await bundlePage(path.join(appDirectory, 'document-cover'));
  const output = (name) => outputFiles.find((file) => path.basename(file.path) === name).text;
  const [script, style] = [output('app.js'), output('app.css')];
  write('frame.html', framePage(script, style));
  write('document-cover/app.js.LEGAL.txt', output('app.js.LEGAL.txt'));
  write('document-cover/LICENSES.txt', licenseText());

  await build({
    entryPoints: { app: path.join(appSource, 'app.js'), style: path.join(appSource, 'app.css') },
    entryNames: '[name]',
    outdir: appDirectory,
    alias: { '@': path.join(root, 'src') },
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2023',
    logLevel: 'error',
  });
  fs.renameSync(path.join(appDirectory, 'style.css'), path.join(appDirectory, 'app.css'));
  for (const name of ['index.html', 'manifest.webmanifest']) write(name, readSource(name));
  fs.cpSync(path.join(appSource, 'icons'), path.join(appDirectory, 'icons'), { recursive: true });
  write('_headers', readSource('_headers')
    .replace('__FRAME_SCRIPT__', () => sourceHash(script))
    .replace('__FRAME_STYLE__', () => sourceHash(style)));

  const saved = ['index.html', 'app.js', 'app.css', 'frame.html', 'manifest.webmanifest', 'document-cover/LICENSES.txt',
    ...fs.readdirSync(path.join(appDirectory, 'icons')).map((name) => `icons/${name}`)];
  const version = crypto.createHash('sha256');
  saved.forEach((name) => version.update(fs.readFileSync(path.join(appDirectory, name))));
  write('sw.js', readSource('sw.js')
    .replace('__VERSION__', version.digest('hex').slice(0, 12))
    .replace('__FILES__', JSON.stringify(saved.map((name) => (name === 'index.html' ? '/' : `/${name}`)))));

  await writeEngine(appDirectory);
}

if (process.argv[1] === import.meta.filename) {
  await buildApp();
  console.log(`Built in ${path.relative(root, appDirectory)}/`);
  if (process.argv.includes('--serve')) {
    await serveDist({ directory: appDirectory, port: PORT });
    console.log(`Open http://localhost:${PORT} (Ctrl+C to stop)`);
  }
}
