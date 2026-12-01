import React from 'react';
import { Github, MessageSquare } from 'lucide-react';
import { TelegramButton } from '../ui/TelegramButton';
import { Language, translations } from '../../data/translations';

import { pickLang } from '../../utils/i18nHelpers';

interface FooterProps {
  lang: Language;
  setFeedbackOpen: (open: boolean) => void;
}

export const Footer: React.FC<FooterProps> = ({ lang, setFeedbackOpen }) => {
  const t = translations[lang];
  const feedbackLabel = pickLang(lang, {
    ru: 'Обратная связь',
    en: 'Feedback',
    by: 'Зваротная сувязь',
    de: 'Feedback',
    fr: 'Retour',
    zh: '意见反馈',
  });

  return (
    <footer className="w-full max-w-5xl mx-auto px-3 sm:px-4 mt-auto pb-24 md:pb-8 relative z-10">
      <div className="glass-panel rounded-2xl px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/60">
        <p>&copy; 2026 {t.siteName}. {t.rights}</p>

        <div className="flex items-center gap-2.5 flex-wrap justify-center">
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl glass-pill hover:text-white transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <MessageSquare size={13} />
            <span>{feedbackLabel}</span>
          </button>

          <TelegramButton lang={lang} variant="compact" />

          <a
            href="https://github.com/qlswe"
            target="_blank"
            rel="noreferrer"
            className="min-h-[36px] px-3 py-1.5 rounded-xl glass-pill hover:text-white transition-colors flex items-center gap-1.5"
          >
            <Github size={13} />
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </footer>
  );
};
