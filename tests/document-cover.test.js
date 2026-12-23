// The rules that decide what gets covered. The full path, with real files in an
// isolated page, is checked by scripts/document-cover-check.mjs.

import { describe, expect, it } from 'vitest';
import { createCoverage, findOccurrences } from '@/document-cover/coverage.js';
import { findFormattedData } from '@/document-cover/personal-data-rules.js';
import { createWordPiece, splitWords } from '@/document-cover/name-finder.js';
import { boxesBetween, joinGlyphs } from '@/document-cover/pdf-glyphs.js';
import { writePicturePdf } from '@/document-cover/pdf-writer.js';

const valuesOf = (text) => findFormattedData(text).map(({ value }) => value);

describe('personal data with a fixed format', () => {
  it.each([
    ['taxCode', 'C.F. BRTSLD50A01E289E', 'BRTSLD50A01E289E'],
    ['iban', 'su IT28 W030 6909 6061 0000 0123 456.', 'IT28 W030 6909 6061 0000 0123 456'],
    ['email', 'scrivi a carla.bertelli@example.com.', 'carla.bertelli@example.com'],
    ['phone', 'al 347 555 0199 oppure', '347 555 0199'],
    ['phone', 'Tel. +39 051 5550142', '+39 051 5550142'],
    ['plate', 'targa AB123CD', 'AB123CD'],
    ['address', 'abita in via dei Tigli 14, 40100 Bologna', 'via dei Tigli 14, 40100'],
    ['address', 'abita in via Roma con la madre', 'via Roma'],
    ['address', 'residente in VIA DEI TIGLI 14', 'VIA DEI TIGLI 14'],
    ['address', 'lives at 14 Linden Road now', '14 Linden Road'],
    ['address', '16017 ISOLA DEL CANTONE (GE)', '16017 ISOLA DEL CANTONE (GE)'],
    ['address', '40100 Bologna, Italia', '40100 Bologna'],
    ['code', 'Rif. 1UW1WI', '1UW1WI'],
    ['date', 'nato a Imola il 1 gennaio 1950', '1 gennaio 1950'],
    ['date', 'DOB: 04/05/1987', '04/05/1987'],
    ['code', 'POD IT001E12345678', 'IT001E12345678'],
    ['code', 'Partita IVA 01234567897', '01234567897'],
    ['code', 'sort code 20-00-00', '20-00-00'],
    ['person', 'Il geom. Rinaldi espone', 'Rinaldi'],
    ['person', 'Dear Dr Marlow,', 'Marlow'],
  ])('finds a %s in "%s"', (type, text, value) => {
    expect(findFormattedData(text)).toContainEqual({ type, value });
  });

  it.each([
    'Il totale è di 1.234.567,00 euro',
    'entro il 30 novembre 2026',
    'riunione del 12/03/2026',
    'anno scolastico 2025/2026',
    'il signor direttore arriva',
  ])('leaves "%s" readable', (text) => {
    expect(valuesOf(text)).toEqual([]);
  });
});

describe('coverage', () => {
  const coveredText = (text, found) => {
    const coverage = createCoverage([text]);
    coverage.addFound(found);
    return coverage.rangesIn(0).map(({ start, end }) => text.slice(start, end));
  };

  it('covers a surname that appears alone, in capitals or across two lines', () => {
    expect(coveredText('Osvaldo Bertelli. Il signor Bertelli, BERTELLI. Osvaldo\nBertelli', [{ type: 'person', value: 'Osvaldo Bertelli' }]))
      .toEqual(['Osvaldo Bertelli', 'Bertelli', 'BERTELLI', 'Osvaldo\nBertelli']);
  });

  it('does not take a flower for a person, nor a part of a word for a name', () => {
    expect(findOccurrences('Rosa ama la rosa di Rosanna', 'Rosa')).toEqual([[0, 4]]);
  });

  it('uncovers and covers again with a click', () => {
    const coverage = createCoverage(['Rossi vede la maestra e Rossi saluta']);
    coverage.addFound([{ type: 'person', value: 'Rossi' }]);
    coverage.toggleAt(0, 25);
    expect(coverage.rangesIn(0)).toHaveLength(0);
    coverage.toggleAt(0, 2);
    coverage.toggleAt(0, 16);
    expect(coverage.rangesIn(0)).toHaveLength(3);
  });

  it('gives a lone surname the number of its only owner', () => {
    const coverage = createCoverage(['Anna Conti e Luca Ferri. Conti parla.']);
    coverage.addFound([{ type: 'person', value: 'Anna Conti' }, { type: 'person', value: 'Luca Ferri' }]);
    const numbers = coverage.labels();
    expect(coverage.rangesIn(0).map(({ item }) => numbers.get(item))).toEqual([1, 2, 1]);
  });

  it('joins covers that overlap', () => {
    expect(coveredText('via Roma 3, 40100 Bologna', [{ type: 'address', value: 'via Roma 3, 40100' }, { type: 'place', value: '40100 Bologna' }]))
      .toEqual(['via Roma 3, 40100 Bologna']);
  });
});

describe('reading and writing', () => {
  it('splits words like the model expects', () => {
    expect(splitWords("D'Angelo, sì").map(({ text }) => text)).toEqual(['D', "'", 'Angelo', ',', 'sì']);
    const toIds = createWordPiece(new Map([['Ber', 1], ['##tel', 2], ['##li', 3]]));
    expect(toIds('Bertelli')).toEqual([1, 2, 3]);
    expect(toIds('Xyz')).toEqual([100]);
  });

  it('rebuilds spaces and lines from where the letters are drawn', () => {
    const glyph = (unicode, x, y) => ({ unicode, from: [x, y], to: [x + 6, y], box: [x, y - 10, x + 6, y + 3], size: 12 });
    const { text, boxes } = joinGlyphs([glyph('a', 0, 20), glyph('b', 6, 20), glyph('c', 18, 20), glyph('d', 0, 40)]);
    expect(text).toBe('ab c\nd');
    expect(boxesBetween(boxes, 0, 6)).toEqual([[0, 10, 24, 23], [0, 30, 6, 43]]);
  });

  it('writes a PDF whose table points at its objects', () => {
    const file = Buffer.from(writePicturePdf([{ jpeg: new Uint8Array([1, 2, 3]), pixelWidth: 1, pixelHeight: 1, width: 10, height: 20 }])).toString('latin1');
    const offsets = [...file.matchAll(/^(\d{10}) 00000 n /gm)].map(([, offset]) => Number(offset));
    expect(offsets).toHaveLength(5);
    offsets.forEach((offset, index) => expect(file.slice(offset)).toMatch(new RegExp(`^${index + 1} 0 obj`)));
    expect(Number(/startxref\n(\d+)/.exec(file)[1])).toBe(file.indexOf('xref\n'));
  });
});
