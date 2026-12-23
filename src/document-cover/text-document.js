// Plain text files. Most are UTF-8; older Windows files are not.

export function openText(bytes) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  if (bytes[0] === 0xff && bytes[1] === 0xfe) text = new TextDecoder('utf-16le').decode(bytes);
  text = text.normalize('NFC');
  if (text.includes('\0')) throw new Error('Not a text file');
  return {
    kind: 'text',
    blocks: [text],
    unreadablePages: [],
    hasImages: false,
    async export(coverage, labelFor) {
      let output = '';
      let position = 0;
      for (const { start, end, item } of coverage.rangesIn(0)) {
        output += text.slice(position, start) + labelFor(item);
        position = end;
      }
      return new Blob([output + text.slice(position)], { type: 'text/plain;charset=utf-8' });
    },
    close: () => {},
  };
}
