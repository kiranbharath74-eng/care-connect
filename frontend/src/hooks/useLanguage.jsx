import React, { createContext, useContext, useState } from 'react';
import {
  KANNADA_CATEGORIES,
  KANNADA_CLINICS,
  KANNADA_NAMES,
  KANNADA_SPECIALIZATIONS,
  KANNADA_STATUSES,
  localizeText,
  translations,
} from '../i18n/translations';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem('cc_lang');
    return saved === 'kn' ? 'kn' : 'en';
  });

  const setLanguage = (lang) => {
    const next = lang === 'kn' ? 'kn' : 'en';
    setLanguageState(next);
    localStorage.setItem('cc_lang', next);
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'kn' : 'en');
  };

  const t = (key) => translations[language]?.[key] || translations.en[key] || key;
  const tName = (name) => localizeText(name, KANNADA_NAMES, language);
  const tSpec = (spec) => localizeText(spec, KANNADA_SPECIALIZATIONS, language);
  const tClinic = (clinic) => localizeText(clinic, KANNADA_CLINICS, language);
  const tStatus = (status) => localizeText(status, KANNADA_STATUSES, language);
  const tCat = (cat) => localizeText(cat, KANNADA_CATEGORIES, language);

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t,
        tName,
        tSpec,
        tClinic,
        tStatus,
        tCat,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
