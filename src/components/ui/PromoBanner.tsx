import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Download, X, Smartphone, CheckCircle2 } from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { usePerfLogger } from '../../utils/logger';
import { usePWA } from '../../hooks/usePWA';
import { PwaInstallModal } from './PwaInstallModal';

interface PromoBannerProps {
  showBanner: boolean;
  lang: Language;
  setModalContent: (content: { id?: string; title: string; content: string }) => void;
  onClose: () => void;
}

const BANNER_TEXT: Record<Language, {
  title: string;
  desc: string;
  installed: string;
  oneClick: string;
  guide: string;
  details: string;
}> = {
  ru: {
    title: 'Установите Web-App',
    desc: 'Запустите приложение прямо с главного экрана. Полная офлайн-поддержка, мгновенная загрузка и удобство.',
    installed: 'Установлено',
    oneClick: 'Установить в 1 клик',
    guide: 'Установка Web-App',
    details: 'Подробнее'
  },
  en: {
    title: 'Install Web-App',
    desc: 'Launch directly from your home screen with full offline support and instant loading.',
    installed: 'Installed',
    oneClick: '1-Click Install',
    guide: 'Install Guide',
    details: 'Details'
  },
  by: {
    title: 'Усталюйце Web-App',
    desc: 'Запусціце праграму прама з галоўнага экрана. Поўная афлайн-падтрымка, імгненная загрузка і зручнасць.',
    installed: 'Усталявана',
    oneClick: 'Усталяваць у 1 клік',
    guide: 'Інструкцыя Web-App',
    details: 'Падрабязней'
  },
  de: {
    title: 'Web-App installieren',
    desc: 'Starten Sie direkt vom Startbildschirm mit vollständiger Offline-Unterstützung und sofortigem Laden.',
    installed: 'Installiert',
    oneClick: '1-Klick-Installation',
    guide: 'Web-App Anleitung',
    details: 'Details'
  },
  fr: {
    title: 'Installer la Web-App',
    desc: 'Lancez directement depuis votre écran d\'accueil avec un support hors-ligne complet et un chargement instantané.',
    installed: 'Installé',
    oneClick: 'Installation en 1 clic',
    guide: 'Guide Web-App',
    details: 'Détails'
  },
  zh: {
    title: '安装 Web-App',
    desc: '直接从主屏幕启动，提供完整的离线支持和即时快速加载。',
    installed: '已安装',
    oneClick: '一键安装',
    guide: '安装指南',
    details: '详情'
  }
};

export const PromoBanner: React.FC<PromoBannerProps> = ({ showBanner, lang, setModalContent, onClose }) => {
  const t = translations[lang];
  const { trackRender } = usePerfLogger('PromoBanner');
  trackRender();

  const { canInstall, isInstalled, installPWA } = usePWA();
  const [pwaModalOpen, setPwaModalOpen] = useState(false);

  const currentText = BANNER_TEXT[lang] || BANNER_TEXT.ru;

  const handleQuickInstall = async () => {
    if (canInstall) {
      await installPWA();
    } else {
      setPwaModalOpen(true);
    }
  };

  return (
    <>
      <AnimatePresence>
        {showBanner && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="relative glass-island border border-white/20 rounded-3xl p-5 sm:p-6 sm:pr-16 mb-8 flex flex-col sm:flex-row items-center gap-4 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.2)]"
          >
            <button
              onClick={onClose}
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-20 p-2 text-white/50 hover:text-white glass-pill border border-white/10 hover:border-white/30 rounded-full transition-all cursor-pointer active:scale-90"
              title="Close"
            >
              <X size={16} />
            </button>
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 shadow-inner">
              <Smartphone size={24} className="text-white/90" />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                <h3 className="text-lg font-black text-white tracking-tight">
                  {currentText.title}
                </h3>
                {isInstalled ? (
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase flex items-center gap-1">
                    <CheckCircle2 size={12} />
                    {currentText.installed}
                  </span>
                ) : (
                  <span className="bg-white/15 text-white border border-white/25 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase">
                    PWA Ready
                  </span>
                )}
              </div>
              <p className="text-xs text-white/70 leading-relaxed max-w-xl">
                {currentText.desc}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto shrink-0">
              <button
                onClick={handleQuickInstall}
                className="px-5 py-2.5 bg-white text-black hover:bg-white/90 rounded-2xl font-black text-xs uppercase tracking-wider whitespace-nowrap transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95 border border-white"
              >
                <Download size={16} />
                {canInstall ? currentText.oneClick : currentText.guide}
              </button>
              <button
                onClick={() => setPwaModalOpen(true)}
                className="glass-pill border border-white/20 hover:border-white/40 hover:bg-white/15 text-white px-4 py-2.5 rounded-2xl font-bold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer active:scale-95"
              >
                {currentText.details}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <PwaInstallModal
        isOpen={pwaModalOpen}
        onClose={() => setPwaModalOpen(false)}
        lang={lang}
      />
    </>
  );
};
