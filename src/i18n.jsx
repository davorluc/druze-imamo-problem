import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { chooseLocale, languages, makeTranslator } from './translate.js';
import catalogs from './locales/index.js';
import { labSeat } from './lab-bridge.js';

const LanguageContext = createContext(null);
export const useI18n = () => useContext(LanguageContext);

export function LanguageProvider({ children }) {
  // Each display remembers its own preference, even when both run on one device.
  const key = labSeat ? `druze-language-lab-${labSeat}` : location.pathname.startsWith('/play') ? 'druze-language-player' : 'druze-language-host';
  const [locale, setLocale] = useState(() => {
    let saved;
    try { saved = localStorage.getItem(key); } catch { /* storage disabled */ }
    return chooseLocale(saved, navigator.languages || [navigator.language]);
  });
  const t = useMemo(() => makeTranslator(locale, ...catalogs), [locale]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = `Druže, imamo problem — ${t('Resistance operations')}`;
    try { localStorage.setItem(key, locale); } catch { /* storage disabled */ }
  }, [key, locale, t]);
  return <LanguageContext.Provider value={{ t, locale, setLocale }}>{children}</LanguageContext.Provider>;
}

export function LanguagePicker() {
  const { t, locale, setLocale } = useI18n();
  return <select className="language-picker" aria-label={t('Language')} title={t('Language')} value={locale}
    onChange={e => setLocale(e.target.value)}>
    {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
  </select>;
}
