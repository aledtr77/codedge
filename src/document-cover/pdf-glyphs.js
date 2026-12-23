// Turns the drawing instructions of a PDF page into text with the exact place of
// every character. The text layer of pdf.js only gives the width of a whole run,
// and a cover placed by estimate could leave part of a name visible.

const multiply = (a, b) => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function boundsOf(matrix, x0, y0, x1, y1) {
  const corners = [apply(matrix, x0, y0), apply(matrix, x1, y0), apply(matrix, x0, y1), apply(matrix, x1, y1)];
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const START = {
  textMatrix: [1, 0, 0, 1, 0, 0], x: 0, y: 0, lineX: 0, lineY: 0, size: 0, direction: 1,
  font: null, charSpacing: 0, wordSpacing: 0, scale: 1, leading: 0, rise: 0,
};

/** Returns [{ unicode, box, from, to, size }] in drawing order. */
export function readGlyphs({ fnArray, argsArray }, OPS, fontByName, viewportTransform) {
  const glyphs = [];
  const stack = [];
  let state = { ...START, matrix: viewportTransform };
  const save = () => stack.push(state);
  const restore = () => { state = stack.pop() ?? state; };
  const set = (changes) => { state = { ...state, ...changes }; };
  const transform = (matrix) => { if (matrix) set({ matrix: multiply(state.matrix, matrix) }); };
  const moveText = (x, y) => {
    const lineX = state.lineX + x;
    const lineY = state.lineY + y;
    set({ lineX, lineY, x: lineX, y: lineY });
  };
  const setFont = (name, size) => set({ font: fontByName(name), size: Math.abs(size), direction: size < 0 ? -1 : 1 });

  function show(items) {
    const { font, size, direction, charSpacing, wordSpacing } = state;
    if (!font || !size) return;
    const unit = size * (font.fontMatrix?.[0] || 0.001);
    const scaleX = state.scale * direction;
    const placed = multiply(multiply(state.matrix, state.textMatrix), [1, 0, 0, 1, state.x, state.y + state.rise]);
    let advance = 0;
    for (const glyph of items) {
      if (typeof glyph === 'number') {
        advance += (font.vertical ? 1 : -1) * glyph * size / 1000;
        continue;
      }
      if (!glyph) continue;
      const spacing = (glyph.isSpace ? wordSpacing : 0) + charSpacing;
      const width = font.vertical ? -(glyph.vmetric?.[0] ?? -1000) * unit : glyph.width * unit;
      const box = font.vertical
        ? boundsOf(placed, -size * 0.6, advance - width, size * 0.6, advance)
        : boundsOf(placed, advance * scaleX, -0.28 * size * direction, (advance + width) * scaleX, 0.95 * size * direction);
      const point = (at) => (font.vertical ? apply(placed, 0, at) : apply(placed, at * scaleX, 0));
      glyphs.push({
        unicode: glyph.unicode ?? '', box, from: point(advance), to: point(advance + width),
        size: Math.hypot(placed[2], placed[3]) * size,
      });
      advance += font.vertical ? spacing - width : width + spacing * direction;
    }
    set(font.vertical ? { y: state.y + advance } : { x: state.x + advance * scaleX });
  }

  const handlers = {
    [OPS.save]: save,
    [OPS.restore]: restore,
    [OPS.transform]: (...matrix) => transform(matrix),
    [OPS.paintFormXObjectBegin]: (matrix) => { save(); transform(matrix); },
    [OPS.paintFormXObjectEnd]: restore,
    [OPS.beginGroup]: (group) => { save(); transform(group.matrix); },
    [OPS.endGroup]: restore,
    [OPS.beginAnnotation]: (id, rect, matrix, own) => {
      save();
      state = { ...START, matrix: viewportTransform };
      transform(matrix);
      transform(own);
    },
    [OPS.endAnnotation]: restore,
    [OPS.beginText]: () => set({ textMatrix: START.textMatrix, x: 0, y: 0, lineX: 0, lineY: 0 }),
    [OPS.setCharSpacing]: (charSpacing) => set({ charSpacing }),
    [OPS.setWordSpacing]: (wordSpacing) => set({ wordSpacing }),
    [OPS.setHScale]: (scale) => set({ scale: scale / 100 }),
    [OPS.setLeading]: (leading) => set({ leading: -leading }),
    [OPS.setTextRise]: (rise) => set({ rise }),
    [OPS.setFont]: setFont,
    [OPS.setGState]: (states) => states.forEach(([key, value]) => { if (key === 'Font') setFont(...value); }),
    [OPS.moveText]: moveText,
    [OPS.setLeadingMoveText]: (x, y) => { set({ leading: y }); moveText(x, y); },
    [OPS.nextLine]: () => moveText(0, state.leading),
    [OPS.setTextMatrix]: (textMatrix) => set({ textMatrix, x: 0, y: 0, lineX: 0, lineY: 0 }),
    [OPS.showText]: show,
    [OPS.showSpacedText]: show,
    [OPS.nextLineShowText]: (items) => { moveText(0, state.leading); show(items); },
  };
  fnArray.forEach((operation, index) => handlers[operation]?.(...(argsArray[index] ?? [])));
  return glyphs;
}

/** Joins glyphs into { text, boxes }: boxes[i] is where text[i] is drawn. */
export function joinGlyphs(glyphs) {
  let text = '';
  const boxes = [];
  const push = (characters, box) => {
    for (let index = 0; index < characters.length; index += 1) boxes.push(box);
    text += characters;
  };
  let previous = null;
  for (const glyph of glyphs) {
    if (previous) {
      const [dx, dy] = [previous.to[0] - previous.from[0], previous.to[1] - previous.from[1]];
      const length = Math.hypot(dx, dy) || 1;
      const [gapX, gapY] = [glyph.from[0] - previous.to[0], glyph.from[1] - previous.to[1]];
      const along = (gapX * dx + gapY * dy) / length;
      const across = Math.abs(gapX * dy - gapY * dx) / length;
      const size = Math.max(previous.size, glyph.size, 1);
      if (across > size * 0.6 || along < -size) push('\n', null);
      else if (along > size * 2 && !/\s$/u.test(text)) push('\t', null);
      else if (along > size * 0.18 && !/\s$/u.test(text) && !/^\s/u.test(glyph.unicode)) push(' ', null);
    }
    const composed = /^\p{M}+$/u.test(glyph.unicode) && text ? (text.at(-1) + glyph.unicode).normalize('NFC') : '';
    if (composed.length === 1) text = text.slice(0, -1) + composed;
    else push(glyph.unicode.normalize('NFKC'), glyph.box);
    if (glyph.unicode.trim()) previous = glyph;
  }
  return { text, boxes };
}

/** One rectangle per line for the characters between start and end. */
export function boxesBetween(boxes, start, end) {
  const lines = [];
  for (const box of boxes.slice(start, end)) {
    if (!box) continue;
    const last = lines.at(-1);
    const sameLine = last && Math.min(last[3], box[3]) - Math.max(last[1], box[1]) > (box[3] - box[1]) * 0.5
      && box[0] - last[2] < (box[3] - box[1]) * 1.5 && box[0] >= last[0] - 1;
    if (sameLine) {
      last[1] = Math.min(last[1], box[1]);
      last[2] = Math.max(last[2], box[2]);
      last[3] = Math.max(last[3], box[3]);
    } else lines.push([...box]);
  }
  return lines;
}
