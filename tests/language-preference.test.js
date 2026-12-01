import { describe, expect, it } from 'vitest';
import { browserLanguage, suggestedLanguage } from '../src/i18n/language-preference.mjs';

describe('reading language preference', () => {
  it('uses the first supported browser language, including regional variants', () => {
    expect(browserLanguage(['fr-FR', 'it-CH', 'en-US'])).toBe('it');
    expect(browserLanguage(['en-GB', 'it-IT'])).toBe('en');
    expect(browserLanguage(['IT-it'])).toBe('it');
  });

  it('falls back to English when the browser has no supported language', () => {
    expect(browserLanguage(['de-DE'])).toBe('en');
    expect(browserLanguage()).toBe('en');
  });

  it('gives an explicit choice priority over browser preferences', () => {
    expect(suggestedLanguage('en', 'en', ['it-IT'])).toBeNull();
    expect(suggestedLanguage('en', 'it', ['en-US'])).toBe('it');
    expect(suggestedLanguage('it', 'it', ['en-US'])).toBeNull();
  });

  it('suggests a change only when the preferred language differs from the page', () => {
    expect(suggestedLanguage('en', null, ['it-IT'])).toBe('it');
    expect(suggestedLanguage('it', null, ['it-IT'])).toBeNull();
    expect(suggestedLanguage('en', 'invalid', ['it-IT'])).toBe('it');
  });
});
