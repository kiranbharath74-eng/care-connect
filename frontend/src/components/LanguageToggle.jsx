import React from 'react';
import { Languages } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';

export default function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      className="inline-flex items-center rounded-full bg-white/90 border border-slate-200 p-0.5 text-xs font-semibold shadow-sm"
      role="group"
      aria-label="Language switcher"
    >
      <Languages className="w-3.5 h-3.5 text-care-royal ml-2 mr-1" />
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={`px-2.5 py-1 rounded-full transition ${
          language === 'en'
            ? 'bg-care-royal text-white shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('kn')}
        className={`px-2.5 py-1 rounded-full transition ${
          language === 'kn'
            ? 'bg-care-teal text-white shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        ಕನ್ನಡ
      </button>
    </div>
  );
}
