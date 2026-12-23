// Opens a PDF, shows its pages and exports them as pictures with the covers
// drawn into the pixels.

import * as pdfjs from 'pdfjs-dist';
import * as pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs';
import sansRegular from 'pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf';
import sansBold from 'pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf';
import sansItalic from 'pdfjs-dist/standard_fonts/LiberationSans-Italic.ttf';
import sansBoldItalic from 'pdfjs-dist/standard_fonts/LiberationSans-BoldItalic.ttf';
import serif from 'pdfjs-dist/standard_fonts/FoxitSerif.pfb';
import serifBold from 'pdfjs-dist/standard_fonts/FoxitSerifBold.pfb';
import serifItalic from 'pdfjs-dist/standard_fonts/FoxitSerifItalic.pfb';
import serifBoldItalic from 'pdfjs-dist/standard_fonts/FoxitSerifBoldItalic.pfb';
import fixed from 'pdfjs-dist/standard_fonts/FoxitFixed.pfb';
import fixedBold from 'pdfjs-dist/standard_fonts/FoxitFixedBold.pfb';
import fixedItalic from 'pdfjs-dist/standard_fonts/FoxitFixedItalic.pfb';
import fixedBoldItalic from 'pdfjs-dist/standard_fonts/FoxitFixedBoldItalic.pfb';
import symbol from 'pdfjs-dist/standard_fonts/FoxitSymbol.pfb';
import dingbats from 'pdfjs-dist/standard_fonts/FoxitDingbats.pfb';
import jbig2 from 'pdfjs-dist/wasm/jbig2.wasm';
import openjpeg from 'pdfjs-dist/wasm/openjpeg.wasm';
import qcms from 'pdfjs-dist/wasm/qcms_bg.wasm';

import { boxesBetween, joinGlyphs, readGlyphs } from './pdf-glyphs.js';
import { writePicturePdf } from './pdf-writer.js';

// pdf.js normally downloads its worker, fonts and decoders. The network is
// closed here, so they travel inside this bundle.
globalThis.pdfjsWorker = pdfWorker;
const BUNDLED = {
  'LiberationSans-Regular.ttf': sansRegular, 'LiberationSans-Bold.ttf': sansBold,
  'LiberationSans-Italic.ttf': sansItalic, 'LiberationSans-BoldItalic.ttf': sansBoldItalic,
  'FoxitSerif.pfb': serif, 'FoxitSerifBold.pfb': serifBold,
  'FoxitSerifItalic.pfb': serifItalic, 'FoxitSerifBoldItalic.pfb': serifBoldItalic,
  'FoxitFixed.pfb': fixed, 'FoxitFixedBold.pfb': fixedBold,
  'FoxitFixedItalic.pfb': fixedItalic, 'FoxitFixedBoldItalic.pfb': fixedBoldItalic,
  'FoxitSymbol.pfb': symbol, 'FoxitDingbats.pfb': dingbats,
  'jbig2.wasm': jbig2, 'openjpeg.wasm': openjpeg, 'qcms_bg.wasm': qcms,
};
class BundledDataFactory {
  async fetch({ filename }) {
    if (!BUNDLED[filename]) throw new Error(`${filename} is not bundled`);
    return BUNDLED[filename].slice();
  }
}

export const MAX_PAGES = 50;
const EXPORT_SCALE = 200 / 72;
const MAX_EXPORT_SIDE = 4000;
const COVER_MARGIN = 1.2;
const MIN_READABLE_CHARACTERS = 8;
const { OPS } = pdfjs;
const IMAGE_OPERATIONS = new Set([
  OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintInlineImageXObjectGroup,
  OPS.paintImageXObjectRepeat, OPS.paintImageMaskXObject, OPS.paintImageMaskXObjectGroup,
  OPS.paintImageMaskXObjectRepeat,
]);

// Fonts without a character table give symbols from the private area.
function isReadable(text) {
  const characters = [...text].filter((character) => character.trim());
  if (characters.length < MIN_READABLE_CHARACTERS) return false;
  const strange = characters.filter((character) => /[\p{Co}\p{Cc}\p{Cn}\uFFFD]/u.test(character));
  return strange.length < characters.length * 0.1;
}

async function readPage(page) {
  const viewport = page.getViewport({ scale: 1 });
  const operations = await page.getOperatorList({ annotationMode: pdfjs.AnnotationMode.ENABLE });
  const fontByName = (name) => (page.commonObjs.has(name) ? page.commonObjs.get(name) : null);
  const { text, boxes } = joinGlyphs(readGlyphs(operations, OPS, fontByName, viewport.transform));
  return {
    page,
    text,
    boxes,
    width: viewport.width,
    height: viewport.height,
    hasImages: operations.fnArray.some((operation) => IMAGE_OPERATIONS.has(operation)),
    readable: isReadable(text),
    drawn: [],
  };
}

async function paint({ page }, scale, canvas = document.createElement('canvas')) {
  const viewport = page.getViewport({ scale });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport, annotationMode: pdfjs.AnnotationMode.ENABLE }).promise;
  return canvas;
}

export async function openPdf(bytes) {
  const task = pdfjs.getDocument({
    data: bytes,
    BinaryDataFactory: BundledDataFactory,
    standardFontDataUrl: 'bundled/',
    wasmUrl: 'bundled/',
    useWorkerFetch: false,
    isImageDecoderSupported: false,
    enableXfa: false,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
  const file = await task.promise;
  if (file.numPages > MAX_PAGES) {
    await task.destroy();
    throw Object.assign(new Error('Too many pages'), { name: 'TooManyPages' });
  }
  const pages = [];
  for (let number = 1; number <= file.numPages; number += 1) pages.push(await readPage(await file.getPage(number)));

  const coversOn = (index, coverage) => {
    const page = pages[index];
    const covers = coverage.rangesIn(index).flatMap((range) => boxesBetween(page.boxes, range.start, range.end)
      .map(([x0, y0, x1, y1]) => ({ item: range.item, box: [x0 - COVER_MARGIN, y0, x1 + COVER_MARGIN, y1] })));
    return [...covers, ...page.drawn.map((box) => ({ item: null, box }))];
  };

  return {
    kind: 'pdf',
    blocks: pages.map(({ text }) => text),
    pages,
    coversOn,
    paintPreview: (index, width, canvas) => paint(pages[index], width / pages[index].width, canvas),
    characterAt: (index, x, y) => pages[index].boxes
      .findIndex((box) => box && x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]),
    unreadablePages: pages.flatMap((page, index) => (page.readable ? [] : [index + 1])),
    hasImages: pages.some(({ hasImages }) => hasImages),
    async export(coverage, labelFor) {
      const pictures = [];
      for (const [index, page] of pages.entries()) {
        const scale = Math.min(EXPORT_SCALE, MAX_EXPORT_SIDE / Math.max(page.width, page.height));
        const canvas = await paint(page, scale);
        const context = canvas.getContext('2d');
        context.setTransform(1, 0, 0, 1, 0, 0);
        for (const { item, box } of coversOn(index, coverage)) {
          const [x0, y0] = [Math.floor(box[0] * scale), Math.floor(box[1] * scale)];
          const [x1, y1] = [Math.ceil(box[2] * scale), Math.ceil(box[3] * scale)];
          context.fillStyle = '#000';
          context.fillRect(x0, y0, x1 - x0, y1 - y0);
          if (!item) continue;
          const label = labelFor(item);
          const size = (y1 - y0) * 0.6;
          context.font = `${size}px sans-serif`;
          if (context.measureText(label).width > x1 - x0 - 6) continue;
          context.fillStyle = '#fff';
          context.textBaseline = 'middle';
          context.textAlign = 'center';
          context.fillText(label, (x0 + x1) / 2, (y0 + y1) / 2);
        }
        const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.88); });
        if (!blob) throw new Error('The page could not be saved');
        pictures.push({
          jpeg: new Uint8Array(await blob.arrayBuffer()),
          pixelWidth: canvas.width, pixelHeight: canvas.height, width: page.width, height: page.height,
        });
        canvas.width = 0;
      }
      return new Blob([writePicturePdf(pictures)], { type: 'application/pdf' });
    },
    close: () => task.destroy(),
  };
}
