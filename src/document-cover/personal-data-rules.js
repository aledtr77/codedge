// Finds the personal data that follows a fixed format. Names and places have no
// format: those come from the language model in name-finder.js.

const MONTHS = 'gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre'
  + '|january|february|march|april|may|june|july|august|september|october|november|december';
const DATE = `(?:\\d{1,2}[./-]\\d{1,2}[./-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}(?:°|º|st|nd|rd|th)?\\s+(?:${MONTHS})\\s+\\d{4}|(?:${MONTHS})\\s+\\d{1,2},?\\s+\\d{4})`;
const STREET = '(?:via|viale|v\\.le|piazza|p\\.zza|piazzale|piazzetta|corso|c\\.so|largo|vicolo|strada|contrada|localit(?:à|a)|frazione|lungomare|lungotevere|borgo|salita)';
const STREET_EN = '(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|close|court|crescent|square|terrace|way|place|boulevard|blvd)';
// Titles and street words in any case, while the name after them keeps its
// capital: a case-insensitive pattern would swallow the words that follow.
const anyCase = (source) => source.replace(/\\.|[a-zà]/g, (match) => (match.length > 1 ? match : `[${match}${match.toUpperCase()}]`));
const WORD = "[\\p{Lu}\\d][\\p{L}\\d'’.]*";
const LINKING_WORD = "(?:di|dei|del|della|delle|dello|degli|dell['’]|da|la|le|il|san|santa)";

const TITLE = '(?:sig\\.?(?:\\s?(?:ra|na))?|signor(?:a|i|e)?|signorina|dott\\.?(?:\\s?ssa)?|dottor(?:e|essa)?|avv(?:\\.|ocat(?:o|a))|ing\\.|arch\\.|geom\\.|rag\\.|prof\\.?(?:\\s?ssa)?|professor(?:e|essa)?|mr|mrs|ms|miss|dr|prof|professor)';

// The order matters: the first rule that claims a stretch of text names it.
const RULES = [
  { type: 'email', pattern: /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/giu },
  { type: 'link', pattern: /(?:https?:\/\/|www\.)[^\s<>"')\]]+/giu },
  { type: 'link', pattern: /(?<![\p{L}\d@.])@[\p{L}\d_.]{3,}/gu },
  // Letters replace digits when two people share the same Italian tax code.
  { type: 'taxCode', pattern: /(?<![\p{L}\d])[A-Z]{6}\s?[\dL-NP-V]{2}\s?[A-EHLMPR-T]\s?[\dL-NP-V]{2}\s?[A-Z]\s?[\dL-NP-V]{3}\s?[A-Z](?![\p{L}\d])/giu },
  { type: 'code', pattern: /(?<![\p{L}\d])IT\d{3}E\d{8,9}(?![\p{L}\d])/gu },
  { type: 'iban', pattern: /(?<![\p{L}\d])[A-Z]{2}\d{2}(?:[ -]?[A-Z\d]{4}){2,7}(?:[ -]?[A-Z\d]{1,4})?(?![\p{L}\d])/gu },
  // UK National Insurance numbers and bank sort codes.
  { type: 'code', pattern: /(?<![\p{L}\d])(?:[A-Z]{2}(?: ?\d{2}){3} ?[A-D]|\d{2}-\d{2}-\d{2})(?![\p{L}\d-])/gu },
  { type: 'plate', pattern: /(?<![\p{L}\d])[A-HJ-NPR-TV-Z]{2}[ -]?\d{3}[ -]?[A-HJ-NPR-TV-Z]{2}(?![\p{L}\d])/gu },
  {
    type: 'address',
    pattern: new RegExp(`(?<![\\p{L}\\d])${anyCase(STREET)}\\s+(?:${LINKING_WORD}\\s*)*${WORD}(?:\\s+(?:${LINKING_WORD}\\s*)*${WORD}){0,4}(?:,?\\s*(?:[nN]\\.?|[nN]°|[nN]r\\.?|civico)?\\s*\\d+(?:\\s?[/-]?\\s?[a-zA-Z\\d]{1,3})?(?![\\p{L}\\d]))?(?:\\s*[,–-]?\\s*\\d{5}(?!\\d))?`, 'gu'),
  },
  { type: 'address', pattern: new RegExp(`(?<![\\p{L}\\d])\\d{1,5}[a-zA-Z]?,?\\s+(?:\\p{Lu}[\\p{L}'’]+\\s+){1,3}${anyCase(STREET_EN)}(?![\\p{L}\\d])`, 'gu') },
  { type: 'address', pattern: /(?<![\p{L}\d])[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}(?![\p{L}\d])/gu },
  // Postcode and town, as written on envelopes and labels: 16017 ISOLA DEL CANTONE (GE).
  { type: 'address', pattern: /(?<![\p{L}\d.,-])\d{5}[^\S\n]+\p{Lu}[\p{L}'’]+(?:[^\S\n]+(?:(?:di|del|della|dei|sul|sulla|in|al|d['’])[^\S\n]*)?\p{Lu}[\p{L}'’]+){0,3}(?:[^\S\n]*\([A-Z]{2}\))?/gu },
  // Reference codes that mix capitals and digits, like 1UW1WI.
  { type: 'code', pattern: /(?<![\p{L}\d])(?=[A-Z]*\d[A-Z]*\d)(?=\d*[A-Z])[A-Z\d]{6,}(?![\p{L}\d])/gu },
  {
    // The model can miss a surname that only follows a title.
    type: 'person',
    pattern: new RegExp(`(?<![\\p{L}\\d])${anyCase(TITLE)}\\.?[^\\S\\n]+((?:(?:de|di|del|della|van|von)\\s)?[\\p{Lu}][\\p{L}'’-]+(?:[^\\S\\n]+[\\p{Lu}][\\p{L}'’-]+){0,2})`, 'gu'),
  },
  {
    type: 'date',
    pattern: new RegExp(`(?:\\bnat[oaie]\\b|\\bnascita\\b|\\bborn\\b|\\bbirth\\b|\\bDOB\\b)[^.;\\n]{0,60}?(${DATE})`, 'giu'),
  },
  {
    type: 'phone',
    pattern: /(?<![\p{L}\d/.,-])(?:(?:\+|00)\d{1,3}[ .-]?)?\(?\d{2,5}\)?(?:[ ./-]?\d{2,8}){1,5}(?![\p{L}\d]|[.,/-]\d)/gu,
    accept: (value) => {
      const digits = value.replace(/\D/g, '');
      return digits.length >= 8 && digits.length <= 15 && !/^\d{11}$/.test(value) && /^[+(03]/.test(value) && !isDateOrYears(value);
    },
  },
  {
    type: 'code',
    pattern: /(?<![\p{L}\d])[A-Z\d](?:[A-Z\d]|[./_-](?=\d)|(?<=\d) (?=\d)){4,40}(?![\p{L}\d]|,\d)/giu,
    accept: (value, text, end) => value.replace(/\D/g, '').length >= 6
      && !isDateOrYears(value)
      && !/^\s*(?:€|euro|eur\b|usd|gbp)/i.test(text.slice(end, end + 8)),
  },
];

const datePattern = new RegExp(`^${DATE}$`, 'iu');
const isDateOrYears = (value) => datePattern.test(value) || /^(?:19|20)\d{2}[ /-](?:19|20)\d{2}$/.test(value);

/** Returns [{ type, value }] for every formatted piece of personal data. */
export function findFormattedData(text) {
  const claimed = [];
  const found = [];
  for (const { type, pattern, accept } of RULES) {
    for (const match of text.matchAll(pattern)) {
      const raw = match[1] ?? match[0];
      const value = raw.replace(/[\s.,;:–-]+$/u, '');
      const start = match.index + match[0].indexOf(raw);
      const end = start + value.length;
      if (!value || (accept && !accept(value, text, end))) continue;
      if (claimed.some(([from, to]) => start >= from && end <= to)) continue;
      claimed.push([start, end]);
      found.push({ type, value });
    }
  }
  return found;
}
