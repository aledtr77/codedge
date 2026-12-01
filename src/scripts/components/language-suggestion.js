import { LANGUAGE_STORAGE_KEY, suggestedLanguage } from '@/i18n/language-preference.mjs';

let sessionPreference = null;

function savedLanguage() {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY) || sessionPreference;
  } catch {
    return sessionPreference;
  }
}

export function rememberLanguage(language) {
  sessionPreference = language;
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // The choice still applies to this document when storage is unavailable.
  }
  document.querySelector('.language-suggestion')?.remove();
}

export default function showLanguageSuggestion(control) {
  if (control.dataset.langFallback === 'true' || document.querySelector('.language-suggestion')) return;

  const current = document.documentElement.lang;
  const saved = savedLanguage();
  const language = suggestedLanguage(current, saved, navigator.languages?.length ? navigator.languages : [navigator.language]);
  if (!language || control.hreflang !== language) return;

  const copy = language === 'it' ? {
    label: 'Lingua di lettura',
    message: saved === 'it'
      ? 'Hai scelto l’italiano. Vuoi leggere questa pagina in italiano?'
      : 'Il tuo browser preferisce l’italiano. Vuoi leggere questa pagina in italiano?',
    accept: 'Leggi in italiano',
    stay: 'Continua in inglese'
  } : {
    label: 'Reading language',
    message: saved === 'en'
      ? 'You chose English. Would you like to read this page in English?'
      : 'This page is also available in English. Would you like to switch?',
    accept: 'Read in English',
    stay: 'Continue in Italian'
  };

  const suggestion = document.createElement('aside');
  suggestion.className = 'language-suggestion';
  suggestion.lang = language;
  suggestion.setAttribute('aria-label', copy.label);

  const message = document.createElement('p');
  message.textContent = copy.message;
  const actions = document.createElement('div');
  actions.className = 'language-suggestion-actions';
  const accept = document.createElement('a');
  accept.href = control.getAttribute('href') + location.search + location.hash;
  accept.hreflang = language;
  accept.textContent = copy.accept;
  accept.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      rememberLanguage(language);
      return;
    }
    event.preventDefault();
    // Reuse the navbar switch so anchors, metadata and live components survive.
    control.click();
  });
  const stay = document.createElement('button');
  stay.type = 'button';
  stay.textContent = copy.stay;
  stay.addEventListener('click', () => {
    rememberLanguage(current);
    control.focus({ preventScroll: true });
  });
  actions.append(accept, stay);
  suggestion.append(message, actions);
  document.querySelector('header')?.append(suggestion);
}
