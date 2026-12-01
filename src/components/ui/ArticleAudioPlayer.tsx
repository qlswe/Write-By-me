import React from 'react';
import { Play, Pause, Square, Volume2, Sparkles } from 'lucide-react';
import { useTextToSpeech } from '../../hooks/useTextToSpeech';
import { Language } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';

interface ArticleAudioPlayerProps {
  title: string;
  content: string;
  summary?: string;
  lang: Language;
  className?: string;
}

export const ArticleAudioPlayer: React.FC<ArticleAudioPlayerProps> = ({
  title,
  content,
  summary,
  lang,
  className = ''
}) => {
  const tts = useTextToSpeech({ lang });

  if (!tts.isSupported) {
    return null;
  }

  const fullTextToRead = summary ? `${summary}. ${content}` : content;

  const getLabel = () => {
    if (!tts.isPlaying) {
      switch (lang) {
        case 'ru': return 'Слушать';
        case 'by': return 'Слухаць';
        case 'de': return 'Anhören';
        case 'fr': return 'Écouter';
        case 'zh': return '朗读';
        default: return 'Listen';
      }
    } else if (tts.isPaused) {
      switch (lang) {
        case 'ru': return 'Продолжить';
        case 'by': return 'Працягнуць';
        case 'de': return 'Fortsetzen';
        case 'fr': return 'Reprendre';
        case 'zh': return '继续';
        default: return 'Resume';
      }
    } else {
      switch (lang) {
        case 'ru': return 'Пауза';
        case 'by': return 'Паўза';
        case 'de': return 'Pause';
        case 'fr': return 'Pause';
        case 'zh': return '暂停';
        default: return 'Pause';
      }
    }
  };

  const cycleRate = () => {
    const rates = [1, 1.25, 1.5, 0.8];
    const currentIndex = rates.indexOf(tts.rate);
    const nextRate = rates[(currentIndex + 1) % rates.length];
    tts.changeRate(nextRate);
  };

  return (
    <div className={`inline-flex items-center gap-1.5 p-1 rounded-2xl glass-pill border border-white/15 backdrop-blur-xl ${className}`}>
      {/* Play / Pause Toggle Button */}
      <button
        onClick={() => tts.togglePlayPause(fullTextToRead, title)}
        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-2 cursor-pointer active:scale-95 ${
          tts.isPlaying && !tts.isPaused
            ? 'bg-white/20 text-white border border-white/30 shadow-md'
            : tts.isPaused
            ? 'bg-amber-500/30 text-amber-200 border border-amber-500/40'
            : 'text-white/80 hover:text-white hover:bg-white/10'
        }`}
        title={getLabel()}
      >
        {tts.isPlaying && !tts.isPaused ? (
          <>
            <Pause size={16} className="fill-current" />
            <span className="hidden sm:inline uppercase tracking-wider">{getLabel()}</span>
            {/* Animated Equalizer Waves */}
            <span className="flex items-end gap-0.5 h-3 ml-0.5">
              <span className="w-0.5 h-full bg-white animate-[bounce_0.6s_infinite_100ms] rounded-full" />
              <span className="w-0.5 h-2/3 bg-white animate-[bounce_0.6s_infinite_300ms] rounded-full" />
              <span className="w-0.5 h-full bg-white animate-[bounce_0.6s_infinite_200ms] rounded-full" />
            </span>
          </>
        ) : tts.isPaused ? (
          <>
            <Play size={16} className="fill-current" />
            <span className="hidden sm:inline uppercase tracking-wider">{getLabel()}</span>
          </>
        ) : (
          <>
            <Volume2 size={16} className="text-white/90 group-hover:scale-110 transition-transform" />
            <span className="uppercase tracking-wider">{getLabel()}</span>
          </>
        )}
      </button>

      {/* Stop & Speed controls when active */}
      {tts.isPlaying && (
        <>
          <button
            onClick={tts.stop}
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-all cursor-pointer active:scale-95"
            title={pickLang(lang, {
              ru: 'Остановить',
              en: 'Stop',
              by: 'Спыніць',
              de: 'Stoppen',
              fr: 'Arrêter',
              zh: '停止',
            })}
          >
            <Square size={14} className="fill-current" />
          </button>

          <button
            onClick={cycleRate}
            className="px-2 py-1 rounded-lg text-[10px] font-black tracking-widest text-white/90 glass-pill border border-white/20 hover:bg-white/15 transition-all cursor-pointer"
            title={pickLang(lang, {
              ru: 'Скорость воспроизведения',
              en: 'Playback Speed',
              by: 'Хуткасць прайгравання',
              de: 'Wiedergabegeschwindigkeit',
              fr: 'Vitesse de lecture',
              zh: '播放速度',
            })}
          >
            {tts.rate}x
          </button>
        </>
      )}
    </div>
  );
};
