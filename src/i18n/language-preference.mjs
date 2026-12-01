import { LANGS, ROOT_LANG } from './routes.mjs';

export const LANGUAGE_STORAGE_KEY = 'codedge:lang';

export function browserLanguage(languages = []) {
  for (const locale of languages) {
    const language = String(locale).toLowerCase().split(/[-_]/)[0];
    if (LANGS.includes(language)) return language;
  }
  return ROOT_LANG;
}

export function suggestedLanguage(current, saved, languages) {
  const preferred = LANGS.includes(saved) ? saved : browserLanguage(languages);
  return preferred === current ? null : preferred;
}
