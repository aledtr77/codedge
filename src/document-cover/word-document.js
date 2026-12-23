// Reads a .docx and writes a new one that holds only the visible text and its
// formatting. Word keeps a lot out of sight: comments, deleted text, the author,
// links, field codes. Whatever is not on the lists below does not get copied.

import { strToU8, strFromU8, unzipSync, zipSync } from 'fflate';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MATH = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
const XML = 'http://www.w3.org/XML/1998/namespace';
const XMLNS = 'http://www.w3.org/2000/xmlns/';
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
export const WORD_MIME = `${CONTENT_TYPE}.document`;
const MAX_UNPACKED_BYTES = 80 * 1024 * 1024;

const COPIED_PARTS = /^word\/(document|styles|numbering|header\d*|footer\d*|footnotes|endnotes)\.xml$/;
const TEXT_PARTS = /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/;

const REMOVED = new Set([
  'del', 'moveFrom', 'delText', 'delInstrText', 'instrText', 'fldChar', 'ffData', 'commentReference', 'annotationRef',
  'drawing', 'pict', 'object', 'control', 'contentPart', 'altChunk', 'subDoc', 'bookmarkStart', 'bookmarkEnd',
  'proofErr', 'permStart', 'permEnd', 'lastRenderedPageBreak', 'sdtPr', 'sdtEndPr', 'smartTagPr', 'customXmlPr',
  'tblCaption', 'tblDescription', 'numberingChange', 'cellIns', 'cellDel', 'cellMerge', 'numPicBullet', 'lvlPicBulletId',
  // Hidden text becomes visible, so the reader can judge it too.
  'vanish', 'webHidden', 'specVanish',
]);
const REMOVED_ENDINGS = /(?:Change|RangeStart|RangeEnd)$/;
const UNWRAPPED = new Set(['ins', 'moveTo', 'hyperlink', 'sdt', 'sdtContent', 'smartTag', 'customXml', 'fldSimple', 'dir', 'bdo']);
const REMOVED_ATTRIBUTES = /^(?:rsid.*|author|date|initials|tooltip)$/i;

const isWord = (node, name) => node.namespaceURI === W && node.localName === name;
const elements = (root, namespace, name) => [...root.getElementsByTagNameNS(namespace, name)];

function parse(bytes) {
  const xml = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('Damaged Word file');
  return xml;
}

// Text boxes sit inside drawings: their paragraphs move into the page text.
function moveOutTextBoxes(xml) {
  for (const box of elements(xml, W, 'txbxContent').reverse()) {
    let holder = box.parentNode;
    let isFallback = false;
    while (holder && !isWord(holder, 'p')) {
      if (holder.localName === 'Fallback') isFallback = true;
      holder = holder.parentNode;
    }
    if (holder && !isFallback) holder.after(...box.childNodes);
  }
}

function clean(node) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType !== Node.ELEMENT_NODE) {
      if (child.nodeType !== Node.TEXT_NODE) child.remove();
      continue;
    }
    if (child.namespaceURI === MATH && /^oMath(?:Para)?$/.test(child.localName)) {
      const run = child.ownerDocument.createElementNS(W, 'w:r');
      const text = child.ownerDocument.createElementNS(W, 'w:t');
      text.textContent = child.textContent;
      run.append(text);
      child.replaceWith(run);
      continue;
    }
    if (child.namespaceURI !== W || REMOVED.has(child.localName) || REMOVED_ENDINGS.test(child.localName)) {
      child.remove();
      continue;
    }
    clean(child);
    if (UNWRAPPED.has(child.localName)) {
      child.replaceWith(...child.childNodes);
      continue;
    }
    for (const attribute of [...child.attributes]) {
      const isReference = attribute.namespaceURI === R && /^(?:header|footer)Reference$/.test(child.localName);
      const kept = attribute.namespaceURI === XMLNS || attribute.namespaceURI === XML || isReference
        || (attribute.namespaceURI === W && !REMOVED_ATTRIBUTES.test(attribute.localName));
      if (!kept) child.removeAttributeNode(attribute);
    }
  }
}

function cleanPart(xml) {
  moveOutTextBoxes(xml);
  clean(xml.documentElement);
  for (const attribute of [...xml.documentElement.attributes]) {
    if (attribute.namespaceURI !== XMLNS) xml.documentElement.removeAttributeNode(attribute);
  }
}

const SPACERS = { tab: '\t', ptab: '\t', br: '\n', cr: '\n', noBreakHyphen: '-', softHyphen: '' };

function readParagraph(paragraph) {
  const pieces = [];
  let text = '';
  for (const node of paragraph.getElementsByTagNameNS(W, '*')) {
    if (node.parentNode.localName !== 'r') continue;
    let content;
    if (node.localName === 't') {
      content = node.textContent.normalize('NFC');
      node.textContent = content;
    } else content = SPACERS[node.localName];
    if (content === undefined) continue;
    pieces.push({ node, start: text.length, end: text.length + content.length });
    text += content;
  }
  return { text, pieces };
}

function writeCovers(pieces, ranges, labelFor) {
  for (const { start, end, item } of [...ranges].reverse()) {
    let label = labelFor(item);
    for (const piece of pieces) {
      if (piece.end <= start || piece.start >= end) continue;
      if (piece.node.localName !== 't') {
        piece.node.remove();
        continue;
      }
      const text = piece.node.textContent;
      const from = Math.max(0, start - piece.start);
      // Later covers in the same piece are already written, so count from the end
      // of the untouched part.
      const to = Math.min(piece.end, end) - piece.start;
      piece.node.textContent = text.slice(0, from) + label + text.slice(to);
      piece.node.setAttributeNS(XML, 'xml:space', 'preserve');
      label = '';
    }
  }
}

const partType = (path) => /^word\/([a-z]+)/.exec(path)[1];
const relationships = (list) => `${DECLARATION}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list
  .map(({ id, type, target }) => `<Relationship Id="${id}" Type="${R}/${type}" Target="${target}"/>`).join('')}</Relationships>`;

export function openWord(bytes) {
  let unpacked = 0;
  const files = unzipSync(bytes, {
    filter: ({ name, originalSize }) => {
      const wanted = COPIED_PARTS.test(name) || name === 'word/_rels/document.xml.rels';
      if (wanted) unpacked += originalSize;
      if (unpacked > MAX_UNPACKED_BYTES) throw Object.assign(new Error('Too large'), { name: 'TooLarge' });
      return wanted;
    },
  });
  if (!files['word/document.xml']) throw new Error('Not a Word file');

  const parts = Object.keys(files).filter((name) => COPIED_PARTS.test(name)).map((path) => ({ path, xml: parse(files[path]) }));
  const hasImages = parts.some(({ xml }) => ['drawing', 'pict', 'object'].some((name) => elements(xml, W, name).length));
  parts.forEach(({ xml }) => cleanPart(xml));

  const headerIds = new Map();
  if (files['word/_rels/document.xml.rels']) {
    for (const relation of parse(files['word/_rels/document.xml.rels']).getElementsByTagName('Relationship')) {
      headerIds.set(`word/${relation.getAttribute('Target').replace(/^\/?(?:word\/)?/, '')}`, relation.getAttribute('Id'));
    }
  }
  const order = parts.filter(({ path }) => TEXT_PARTS.test(path))
    .sort((a, b) => Number(b.path.includes('header')) - Number(a.path.includes('header')) || a.path.localeCompare(b.path));
  const originals = new Map(parts.map((part) => [part, part.xml]));
  const paragraphs = order.flatMap((part) => elements(part.xml, W, 'p').map((node) => ({ part, node, ...readParagraph(node) })));

  return {
    kind: 'word',
    blocks: paragraphs.map(({ text }) => text),
    unreadablePages: [],
    hasImages,
    async export(coverage, labelFor) {
      const copies = new Map([...originals].map(([part, xml]) => [part, xml.cloneNode(true)]));
      const position = new Map();
      paragraphs.forEach(({ part }, block) => {
        const index = position.get(part) ?? 0;
        position.set(part, index + 1);
        const copy = elements(copies.get(part), W, 'p')[index];
        writeCovers(readParagraph(copy).pieces, coverage.rangesIn(block), labelFor);
      });

      const output = {};
      const overrides = [];
      const links = [];
      parts.forEach((part, index) => {
        output[part.path] = strToU8(DECLARATION + new XMLSerializer().serializeToString(copies.get(part).documentElement));
        const type = partType(part.path);
        overrides.push(`<Override PartName="/${part.path}" ContentType="${CONTENT_TYPE}.${type === 'document' ? 'document.main' : type}+xml"/>`);
        if (type !== 'document') links.push({ id: headerIds.get(part.path) ?? `part${index}`, type, target: part.path.replace('word/', '') });
      });
      output['[Content_Types].xml'] = strToU8(`${DECLARATION}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${overrides.join('')}</Types>`);
      output['_rels/.rels'] = strToU8(relationships([{ id: 'document', type: 'officeDocument', target: 'word/document.xml' }]));
      output['word/_rels/document.xml.rels'] = strToU8(relationships(links));
      // A fixed date: the zip would otherwise record when the copy was made.
      return new Blob([zipSync(output, { mtime: '1980-01-02' })], { type: WORD_MIME });
    },
    close: () => {},
  };
}

/** The text a reader of the finished file could extract, for the final check. */
export async function readWordText(blob) {
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  return Object.entries(files).filter(([path]) => COPIED_PARTS.test(path)).map(([, bytes]) => {
    const xml = parse(bytes);
    const attributes = [...xml.getElementsByTagName('*')].flatMap((node) => [...node.attributes].map(({ value }) => value));
    return [...elements(xml, W, 'p').map((node) => readParagraph(node).text), ...attributes].join('\n');
  }).join('\n');
}
