import React, { useState } from 'react';
import { Smartphone, Terminal, Github, Activity, ShieldCheck, Sparkles, Cpu } from 'lucide-react';
import { DailyFortune } from '../ui/DailyFortune';
import { TelegramButton } from '../ui/TelegramButton';
import { Language, translations } from '../../data/translations';
import { logger, usePerfLogger } from '../../utils/logger';
import { usePWA } from '../../hooks/usePWA';
import { PwaInstallModal } from '../ui/PwaInstallModal';

interface FooterProps {
  lang: Language;
  setFeedbackOpen: (open: boolean) => void;
}

export const Footer: React.FC<FooterProps> = ({ lang, setFeedbackOpen }) => {
  const t = translations[lang];
  const { trackRender } = usePerfLogger('Footer');
  trackRender();

  const { isInstalled } = usePWA();
  const [pwaModalOpen, setPwaModalOpen] = useState(false);

  return (
    <>
      <footer className="w-full max-w-5xl mx-auto px-3 sm:px-4 mt-auto mb-8 relative z-10">
        <div className="glass-island border border-white/20 rounded-[2.5rem] p-6 sm:p-12 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1.5px_1px_rgba(255,255,255,0.35)]">
          <DailyFortune lang={lang} />
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
            <div className="glass-panel p-6 rounded-3xl border border-white/10">
              <h4 className="text-[#e04343] font-black uppercase tracking-wider text-xs mb-4 flex items-center gap-2">
                <Activity size={15} />
                <span>{t.systemStatus}</span>
              </h4>
              <ul className="space-y-3 text-xs text-gray-300">
                <li className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] animate-pulse"></span>
                  <span>{t.statusExpress}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] animate-pulse"></span>
                  <span>{t.statusDb}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee] animate-pulse"></span>
                  <span>{isInstalled 
                    ? (lang === 'ru' ? 'Web-App: Активно (Standalone)' : 'Web-App: Standalone Active')
                    : (lang === 'ru' ? 'Web-App PWA: Готово к установке' : 'Web-App PWA: Ready to install')}</span>
                </li>
              </ul>
            </div>
            
            <div className="glass-panel p-6 rounded-3xl border border-white/10 text-xs text-gray-300 flex flex-col items-start md:items-end justify-between gap-4">
              <div className="md:text-right">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill border border-white/10 font-mono text-[11px] mb-3 text-gray-300">
                  <Cpu size={12} className="text-[#e04343]" />
                  <span>Build: BETA-V03 (Liquid Glass)</span>
                </div>
                <p className="italic opacity-80 text-xs text-gray-400">«The Conductor always keeps things tidy!»</p>
              </div>

              <button
                onClick={() => setPwaModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2.5 glass-pill hover:bg-cyan-500/20 border border-cyan-500/30 hover:border-cyan-400 text-cyan-300 rounded-2xl text-xs font-bold transition-all cursor-pointer shadow-lg"
              >
                <Smartphone size={15} className="text-cyan-400 animate-pulse" />
                <span>{lang === 'ru' ? 'ПК & Мобильные Приложения' : 'PC & Mobile Apps Center'}</span>
              </button>
            </div>
          </div>
          
          {/* Official Telegram Channel Promo Card */}
          <div className="mt-8">
            <TelegramButton lang={lang} variant="card" />
          </div>

          <div className="mt-12 pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-gray-400">
            <p>&copy; 2026 クルシーP. {t.rights}</p>
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <button
                onClick={() => {
                  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', altKey: true }));
                }}
                className="hover:text-[#e04343] transition-colors text-xs font-mono border border-white/10 hover:border-[#e04343] px-3 py-1.5 rounded-xl glass-pill cursor-pointer flex items-center gap-1.5 text-gray-300"
                title="Открыть консоль дебага (Alt+D)"
              >
                <Terminal size={14} className="text-[#e04343]" />
                <span>{lang === 'ru' ? 'Дебаг [Alt+D]' : 'Debug [Alt+D]'}</span>
              </button>
              <button onClick={() => logger.exportLogs()} className="hover:text-[#e04343] transition-colors text-xs opacity-60 hover:opacity-100 cursor-pointer">
                Export Logs
              </button>
              
              <TelegramButton lang={lang} variant="compact" />

              <a href="https://github.com/qlswe" target="_blank" rel="noreferrer" className="hover:text-[#e04343] transition-colors text-xs px-3 py-1.5 rounded-xl glass-pill border border-white/10 flex items-center gap-1.5 text-gray-300">
                <Github size={13} />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </div>
      </footer>

      <PwaInstallModal 
        isOpen={pwaModalOpen} 
        onClose={() => setPwaModalOpen(false)} 
        lang={lang} 
      />
    </>
  );
};
