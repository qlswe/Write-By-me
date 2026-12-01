import React from 'react';
import { Send, ExternalLink } from 'lucide-react';
import { Language } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';

interface TelegramButtonProps {
  lang?: Language;
  variant?: 'full' | 'compact' | 'pill' | 'card';
  className?: string;
  channelUrl?: string;
  handle?: string;
}

export const TelegramButton: React.FC<TelegramButtonProps> = ({
  lang = 'ru',
  variant = 'compact',
  className = '',
  channelUrl = 'https://t.me/radio_aha',
  handle = '@radio_aha'
}) => {
  if (variant === 'card') {
    return (
      <a
        href={channelUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`group relative overflow-hidden flex flex-col sm:flex-row items-center justify-between p-4 sm:p-5 rounded-2xl glass-card border border-[#229ED9]/30 hover:border-[#229ED9] transition-all shadow-[0_10px_30px_rgba(0,0,0,0.4)] hover:shadow-[0_0_25px_rgba(34,158,217,0.3)] cursor-pointer gap-4 w-full ${className}`}
      >
        <div className="flex items-center gap-3.5 w-full sm:w-auto">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#0088cc] to-[#229ED9] text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform shrink-0">
            <Send size={20} className="-rotate-12 translate-x-0.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-sm sm:text-base">
                {pickLang(lang, {
                  ru: 'Telegram Канал',
                  en: 'Telegram Channel',
                  by: 'Telegram-канал',
                  de: 'Telegram-Kanal',
                  fr: 'Chaîne Telegram',
                  zh: 'Telegram 频道',
                })}
              </span>
            </div>
            <p className="text-xs text-cyan-200/80 font-mono truncate">
              {handle}
            </p>
          </div>
        </div>

        <div className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#229ED9]/20 group-hover:bg-[#229ED9] text-cyan-200 group-hover:text-white font-bold text-xs transition-all shrink-0 border border-[#229ED9]/40">
          <span>{pickLang(lang, {
            ru: 'Перейти в канал',
            en: 'Open Channel',
            by: 'Перайсці ў канал',
            de: 'Kanal öffnen',
            fr: 'Ouvrir la chaîne',
            zh: '打开频道',
          })}</span>
          <ExternalLink size={14} />
        </div>
      </a>
    );
  }

  // Single streamlined Telegram button with logo
  return (
    <a
      href={channelUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#229ED9]/20 hover:bg-[#229ED9] text-[#229ED9] hover:text-white border border-[#229ED9]/30 hover:border-[#229ED9] font-bold text-xs transition-all shadow-sm active:scale-95 cursor-pointer backdrop-blur-md ${className}`}
      title={`${pickLang(lang, {
        ru: 'Telegram-канал',
        en: 'Telegram Channel',
        by: 'Telegram-канал',
        de: 'Telegram-Kanal',
        fr: 'Chaîne Telegram',
        zh: 'Telegram 频道',
      })} ${handle}`}
    >
      <Send size={14} className="-rotate-12 shrink-0" />
      <span className="whitespace-nowrap">Telegram</span>
    </a>
  );
};
