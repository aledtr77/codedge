// The isolated page that holds the reader's document. It is framed without
// allow-same-origin and served with connect-src 'none' (public/_headers): the
// document enters through the file picker and leaves only as a download.
// Messages to the outer page carry a state and nothing else.

import { createCoverage } from './coverage.js';
import { findFormattedData } from './personal-data-rules.js';
import { createNameFinder } from './name-finder.js';
import { openPdf } from './pdf-document.js';
import { openText } from './text-document.js';
import { openWord, readWordText } from './word-document.js';
import { fill, lang, messages } from './messages.js';
import './styles.css';

const MAX_FILE_BYTES = 30 * 1024 * 1024;
const TEXT_FILES = /\.(?:txt|md|markdown|csv|tsv|log|text)$/i;
const MIN_DRAWN_SIDE = 4;

const app = document.querySelector('#app');
document.documentElement.lang = lang;
document.title = messages.title;

let findNames = null;
let opened = null;
let coverage = null;

const tell = (state) => parent.postMessage({ type: `document-cover:${state}` }, '*');
const nextFrame = () => new Promise((resolve) => { setTimeout(resolve); });

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

const labelFor = (numbers) => (item) => `[${messages.types[item.type][1]} ${numbers.get(item)}]`;

// ---- Opening ---------------------------------------------------------------

const status = element('p', { className: 'status', role: 'status' });
const showStatus = (text, isError = false) => {
  status.textContent = text;
  status.classList.toggle('status--error', isError);
};

const picker = element('input', { type: 'file', id: 'document', accept: '.pdf,.docx,.txt,.md,.csv,.tsv,.log', className: 'drop__input' });
const drop = element(
  'label', { className: 'drop', htmlFor: 'document' }, picker,
  element('strong', { textContent: messages.choose }),
  element('span', { textContent: messages.formats }),
);
const start = element('section', { className: 'start' }, drop, element('p', { className: 'note', textContent: messages.offline }));
const workspace = element('section', { className: 'workspace', hidden: true });
app.append(start, status, workspace);

const failure = (key) => Object.assign(new Error(key), { key });

async function open(file) {
  if (/\.doc$/i.test(file.name)) throw failure('old');
  if (file.size > MAX_FILE_BYTES) throw failure('size');
  const kind = /\.pdf$/i.test(file.name) ? 'pdf' : /\.docx$/i.test(file.name) ? 'word' : TEXT_FILES.test(file.name) ? 'text' : null;
  if (!kind) throw failure('format');
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    if (kind === 'pdf') return await openPdf(bytes);
    return kind === 'word' ? openWord(bytes) : openText(bytes);
  } catch (error) {
    throw failure({ PasswordException: 'password', TooManyPages: 'pages', TooLarge: 'size' }[error.name] ?? 'open');
  }
}

async function detect(blocks) {
  const found = blocks.flatMap(findFormattedData);
  // Short lines say little alone: joined, they give the model its context.
  const text = blocks.filter((block) => block.trim()).join('\n');
  return [...found, ...await findNames(text, nextFrame)];
}

async function load(file) {
  if (!findNames || opened) return;
  drop.classList.add('drop--busy');
  picker.disabled = true;
  try {
    showStatus(messages.reading);
    await nextFrame();
    opened = await open(file);
    if (opened.kind !== 'pdf' && !opened.blocks.some((text) => text.trim())) throw failure('empty');
    showStatus(messages.searching);
    await nextFrame();
    coverage = createCoverage(opened.blocks);
    coverage.addFound(await detect(opened.blocks).catch(() => { throw failure('search'); }));
    start.hidden = true;
    showStatus('');
    await showWorkspace();
  } catch (error) {
    close();
    showStatus(messages.errors[error.key ?? 'open'], true);
  } finally {
    drop.classList.remove('drop--busy');
    picker.disabled = false;
    picker.value = '';
  }
}

function close() {
  opened?.close();
  opened = null;
  coverage = null;
  lastShown.clear();
  workspace.replaceChildren();
  workspace.hidden = true;
  start.hidden = false;
  showStatus('');
  tell('closed');
}

// ---- Preview ---------------------------------------------------------------

let refreshPreview = () => {};
let elementAt = () => null;
let isDrawing = false;

function change(action) {
  action();
  refreshPreview();
  refreshPanel();
}

function textPreview() {
  const holder = element('div', { className: 'paper' });
  const paragraphs = opened.blocks.map((_text, block) => {
    const paragraph = element('p');
    paragraph.dataset.block = block;
    return paragraph;
  });
  holder.append(...paragraphs);
  holder.addEventListener('click', ({ target }) => {
    const spot = target.closest('[data-offset]');
    if (spot) change(() => coverage.toggleAt(Number(spot.closest('p').dataset.block), Number(spot.dataset.offset)));
  });
  refreshPreview = () => {
    const label = labelFor(coverage.labels());
    paragraphs.forEach((paragraph, block) => {
      const text = opened.blocks[block];
      const nodes = [];
      const addPlain = (from, to) => {
        let position = from;
        for (const match of text.slice(from, to).matchAll(/[\p{L}\p{N}](?:[\p{L}\p{N}]|['’.@_-](?=[\p{L}\p{N}]))*/gu)) {
          const at = from + match.index;
          nodes.push(text.slice(position, at));
          const word = element('span', { className: 'word', textContent: match[0] });
          word.dataset.offset = at;
          nodes.push(word);
          position = at + match[0].length;
        }
        nodes.push(text.slice(position, to));
      };
      let position = 0;
      for (const { start: from, end, item } of coverage.rangesIn(block)) {
        addPlain(position, from);
        const cover = element('mark', { className: 'cover', textContent: label(item), title: text.slice(from, end) });
        cover.dataset.offset = from;
        nodes.push(cover);
        position = end;
      }
      addPlain(position, text.length);
      paragraph.replaceChildren(...nodes);
    });
  };
  elementAt = ({ block, start: from }) => [...paragraphs[block].querySelectorAll('[data-offset]')]
    .findLast(({ dataset }) => Number(dataset.offset) <= from);
  refreshPreview();
  return holder;
}

function placeOn(node, page, box) {
  Object.assign(node.style, {
    left: `${box[0] / page.width * 100}%`, top: `${box[1] / page.height * 100}%`,
    width: `${(box[2] - box[0]) / page.width * 100}%`, height: `${(box[3] - box[1]) / page.height * 100}%`,
  });
}

async function pdfPreview(holder) {
  const width = Math.min(820, Math.max(280, holder.clientWidth - 24));
  const layers = [];
  refreshPreview = () => {
    const label = labelFor(coverage.labels());
    layers.forEach((layer, index) => {
      const page = opened.pages[index];
      layer.replaceChildren(...opened.coversOn(index, coverage).map(({ item, box }) => {
        const cover = element('span', { className: 'page__cover', title: item ? label(item) : '' });
        placeOn(cover, page, box);
        return cover;
      }));
    });
  };

  // Lies over the page only while it is being shown.
  const pointer = element('span', { className: 'page__spot' });
  elementAt = (spot) => {
    const box = opened.boxOf(spot);
    const sheet = layers[spot.block]?.parentElement;
    if (!box || !sheet) return null;
    placeOn(pointer, opened.pages[spot.block], box);
    sheet.append(pointer);
    return pointer;
  };

  const current = opened;
  for (const [index, page] of current.pages.entries()) {
    const canvas = await current.paintPreview(index, width * Math.min(2, devicePixelRatio));
    if (opened !== current) return;
    const layer = element('div', { className: 'page__covers' });
    const sheet = element('div', { className: 'page' }, canvas, layer);
    sheet.style.maxWidth = `${width}px`;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', fill(messages.page, { n: index + 1 }));
    layers.push(layer);
    holder.append(sheet);

    const pointOf = ({ clientX, clientY }) => {
      const area = sheet.getBoundingClientRect();
      const clamp = (value) => Math.min(1, Math.max(0, value));
      return [clamp((clientX - area.left) / area.width) * page.width, clamp((clientY - area.top) / area.height) * page.height];
    };
    sheet.addEventListener('click', (event) => {
      if (isDrawing) return;
      const [x, y] = pointOf(event);
      const drawn = page.drawn.findIndex((box) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]);
      if (drawn >= 0) {
        change(() => page.drawn.splice(drawn, 1));
        return;
      }
      const offset = current.characterAt(index, x, y);
      if (offset >= 0) change(() => coverage.toggleAt(index, offset));
    });
    sheet.addEventListener('pointerdown', (event) => {
      if (!isDrawing || !event.isPrimary) return;
      event.preventDefault();
      sheet.setPointerCapture(event.pointerId);
      const [startX, startY] = pointOf(event);
      const box = [startX, startY, startX, startY];
      page.drawn.push(box);
      const stretch = (move) => {
        const [x, y] = pointOf(move);
        box.splice(0, 4, Math.min(x, startX), Math.min(y, startY), Math.max(x, startX), Math.max(y, startY));
        refreshPreview();
      };
      const finish = () => {
        sheet.removeEventListener('pointermove', stretch);
        sheet.removeEventListener('pointerup', finish);
        sheet.removeEventListener('pointercancel', finish);
        const tooSmall = box[2] - box[0] < MIN_DRAWN_SIDE || box[3] - box[1] < MIN_DRAWN_SIDE;
        change(() => { if (tooSmall) page.drawn.splice(page.drawn.indexOf(box), 1); });
      };
      sheet.addEventListener('pointermove', stretch);
      sheet.addEventListener('pointerup', finish);
      sheet.addEventListener('pointercancel', finish);
    });
    refreshPreview();
  }
}

// ---- Side panel ------------------------------------------------------------

const list = element('div', { className: 'found' });
const reviewed = element('input', { type: 'checkbox', id: 'reviewed' });
const save = element('button', { type: 'button', className: 'button button--main', textContent: messages.download, disabled: true });
const outcome = element('p', { className: 'status', role: 'status' });

// Every press goes to the next place where the value appears.
const lastShown = new Map();
function showInDocument(key) {
  const preview = workspace.querySelector('.preview');
  const spots = coverage.spots(key);
  const turn = ((lastShown.get(key) ?? -1) + 1) % spots.length;
  lastShown.set(key, turn);
  const target = elementAt(spots[turn]);
  if (!target) return;
  const area = preview.getBoundingClientRect();
  const { top, height } = target.getBoundingClientRect();
  preview.scrollTop += top - area.top - (area.height - height) / 2;
  // On a narrow screen the list is below the document.
  if (area.bottom < 0 || area.top < 0) preview.scrollIntoView();
  target.animate([{ outline: '4px solid #ff9f1c', outlineOffset: '3px' }, { outline: '4px solid transparent', outlineOffset: '3px' }], { duration: 1800, easing: 'ease-in' });
}

function refreshPanel() {
  // A change after the reread asks for another look.
  reviewed.checked = false;
  save.disabled = true;
  outcome.textContent = '';
  outcome.classList.remove('status--error');
  const items = coverage.list();
  const focused = document.activeElement?.dataset?.key;
  const groups = Object.entries(messages.types).flatMap(([type, [heading]]) => {
    const ofType = items.filter((item) => item.type === type);
    if (!ofType.length) return [];
    return [element('fieldset', {}, element('legend', { textContent: heading }), ...ofType.map((item) => {
      const box = element('input', { type: 'checkbox', checked: item.covered });
      box.dataset.key = item.key;
      box.addEventListener('change', () => change(() => coverage.setCovered(item.key, box.checked)));
      const times = item.count > 1 ? [element('small', { textContent: fill(messages.times, { n: item.count }) })] : [];
      const show = element('button', { type: 'button', className: 'found__show', textContent: messages.show });
      show.setAttribute('aria-label', fill(messages.showLabel, { value: item.value }));
      show.addEventListener('click', () => showInDocument(item.key));
      return element('div', { className: 'found__item' }, element('label', {}, box, element('span', { textContent: item.value }), ...times), show);
    }))];
  });
  list.replaceChildren(...(groups.length ? groups : [element('p', { className: 'note', textContent: messages.nothingFound })]));
  if (focused) [...list.querySelectorAll('input')].find((box) => box.dataset.key === focused)?.focus();
}

function addForm() {
  const input = element('input', { type: 'text', id: 'extra', autocomplete: 'off', spellcheck: false });
  const hint = element('p', { className: 'status status--error', role: 'status' });
  const add = element('button', { type: 'button', className: 'button', textContent: messages.add });
  const submit = () => {
    const value = input.value.trim();
    if (!value) return;
    let item;
    change(() => {
      item = coverage.add('other', value);
      if (item) item.covered = true;
    });
    hint.textContent = item ? '' : fill(messages.notFound, { value });
    if (item) input.value = '';
  };
  add.addEventListener('click', submit);
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter') submit(); });
  return element('div', { className: 'extra' }, element('label', { htmlFor: 'extra', textContent: messages.addLabel }), element('div', { className: 'extra__row' }, input, add), hint);
}

function notes() {
  const texts = [];
  if (opened.unreadablePages.length) texts.push(fill(messages.unreadable, { pages: opened.unreadablePages.join(', ') }));
  // Many barcodes are plain lines, not pictures: every PDF gets the notice.
  if (opened.kind === 'pdf') texts.push(messages.images);
  else if (opened.hasImages) texts.push(messages.wordImages);
  return texts.map((textContent) => element('p', { className: 'warning', textContent }));
}

async function showWorkspace() {
  const preview = element('div', { className: 'preview', tabIndex: 0 });
  preview.setAttribute('aria-label', messages.preview);
  preview.setAttribute('role', 'region');
  const tools = element('div', { className: 'tools' }, element('p', { textContent: messages.previewHelp }));
  isDrawing = false;
  if (opened.kind === 'pdf') {
    const draw = element('button', { type: 'button', className: 'button', textContent: messages.draw });
    draw.setAttribute('aria-pressed', 'false');
    draw.addEventListener('click', () => {
      isDrawing = !isDrawing;
      draw.setAttribute('aria-pressed', String(isDrawing));
      preview.classList.toggle('preview--drawing', isDrawing);
      tools.firstChild.textContent = isDrawing ? messages.drawing : messages.previewHelp;
    });
    tools.append(draw);
  }
  const another = element('button', { type: 'button', className: 'button', textContent: messages.another });
  another.addEventListener('click', close);
  tools.append(another);

  const panel = element(
    'aside', { className: 'panel' }, element('h2', { textContent: messages.found }), ...notes(), list, addForm(),
    element('label', { className: 'review', htmlFor: 'reviewed' }, reviewed, element('span', { textContent: messages.review })), save, outcome,
  );
  workspace.replaceChildren(tools, preview, panel);
  workspace.hidden = false;
  tell('opened');
  refreshPanel();
  if (opened.kind === 'pdf') await pdfPreview(preview);
  else preview.append(textPreview());
}

// ---- Saving ----------------------------------------------------------------

/** Reads the finished copy again: a covered value must not be in it. */
async function hasLeftovers(blob) {
  if (opened.kind === 'pdf') return false;
  const names = Object.values(messages.types).map(([, name]) => name).join('|');
  const text = (opened.kind === 'word' ? await readWordText(blob) : await blob.text()).replace(new RegExp(`\\[(?:${names}) \\d+\\]`, 'g'), '\n');
  const check = createCoverage([text]);
  return coverage.list().some((item) => item.covered && check.add(item.type, item.value));
}

async function saveCopy() {
  save.disabled = true;
  outcome.classList.remove('status--error');
  outcome.textContent = messages.saving;
  await nextFrame();
  try {
    const blob = await opened.export(coverage, labelFor(coverage.labels()));
    if (await hasLeftovers(blob)) throw failure('leftover');
    const link = element('a', { href: URL.createObjectURL(blob), download: `${messages.outputName}.${{ pdf: 'pdf', word: 'docx', text: 'txt' }[opened.kind]}` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    outcome.textContent = messages.done;
  } catch (error) {
    outcome.classList.add('status--error');
    outcome.textContent = messages.errors[error.key ?? 'save'];
  }
  save.disabled = !reviewed.checked;
}

reviewed.addEventListener('change', () => { save.disabled = !reviewed.checked; });
save.addEventListener('click', saveCopy);
picker.addEventListener('change', () => { if (picker.files[0]) load(picker.files[0]); });
window.addEventListener('dragover', (event) => {
  event.preventDefault();
  drop.classList.toggle('drop--over', !opened);
});
window.addEventListener('dragleave', () => drop.classList.remove('drop--over'));
window.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('drop--over');
  if (event.dataTransfer.files[0]) load(event.dataTransfer.files[0]);
});
// Leaving the page must not keep the document in the back/forward cache.
window.addEventListener('pagehide', close);

window.addEventListener('message', async ({ source, data }) => {
  if (source !== parent || data?.type !== 'document-cover:engine' || findNames) return;
  try {
    findNames = await createNameFinder(data.files);
    tell('started');
  } catch {
    tell('failed');
  }
});
tell('ready');
