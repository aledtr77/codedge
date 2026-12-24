// The window of the installable app. It prepares the engine and holds the same
// isolated frame as the site: the document never reaches this page.

import { initDocumentCover } from '@/scripts/pages/ai-lab/document-cover/document-cover.js';
import { TEXTS } from './texts.js';

const lang = navigator.language.startsWith('it') ? 'it' : 'en';
const texts = TEXTS[lang];

document.documentElement.lang = lang;
document.querySelectorAll('[data-text]').forEach((node) => { node.textContent = texts[node.dataset.text]; });
document.querySelectorAll('[data-link]').forEach((node) => { node.href = texts.links[node.dataset.link]; });
document.querySelector('progress').setAttribute('aria-label', texts.progress);
Object.assign(document.querySelector('[data-document-cover]').dataset, texts.states);

// A sandboxed frame has no origin, so the service worker cannot answer for it
// and its address would fail offline. This page can read the file, and passes it.
async function openSavedPage(frame) {
  const response = await fetch('/frame.html');
  if (!response.ok) throw new Error(`frame.html: ${response.status}`);
  frame.srcdoc = (await response.text()).replace('<html lang="en">', `<html lang="${lang}">`);
}

const install = document.querySelector('[data-install]');
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  install.hidden = false;
});
window.addEventListener('appinstalled', () => { install.hidden = true; });
install.addEventListener('click', async () => {
  install.hidden = true;
  await installPrompt.prompt();
});

// Asks the browser not to clear the engine when the disk fills up.
document.querySelector('[data-prepare]').addEventListener('click', () => { navigator.storage?.persist?.(); });

navigator.serviceWorker?.register('/sw.js', { updateViaCache: 'none' });
initDocumentCover({ openPage: openSavedPage });
