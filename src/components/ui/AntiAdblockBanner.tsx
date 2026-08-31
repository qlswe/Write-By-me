import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert, X, CheckCircle2, RefreshCw } from 'lucide-react';
import { checkAdBlockerActive } from '../../utils/telemetry';
import { Language } from '../../data/translations';

interface AntiAdblockBannerProps {
  lang?: Language | string;
}

const BANNER_STRINGS: Record<string, {
  title: string;
  successTitle: string;
  desc: string;
  successDesc: string;
  recheck: string;
  checking: string;
  gotIt: string;
  close: string;
}> = {
  ru: {
    title: 'Обнаружен блокировщик рекламы',
    successTitle: 'Блокировщик отключён!',
    desc: 'Ваш блокировщик может ограничивать работу онлайна, телеметрии и статистики. Вы можете отключить его или закрыть это уведомление.',
    successDesc: 'Спасибо! Телеметрия и аналитика работают штатно.',
    recheck: 'Проверить заново',
    checking: 'Проверка...',
    gotIt: 'Понятно',
    close: 'Закрыть'
  },
  en: {
    title: 'AdBlocker Detected',
    successTitle: 'AdBlocker Disabled!',
    desc: 'Your adblocker may intercept real-time analytics, telemetry, and live sync. You can disable it or close this notice.',
    successDesc: 'Thank you! Analytics and telemetry are running properly.',
    recheck: 'Re-check',
    checking: 'Checking...',
    gotIt: 'Got it',
    close: 'Close'
  },
  by: {
    title: 'Выяўлены блакіроўшчык рэкламы',
    successTitle: 'Блакіроўшчык адключаны!',
    desc: 'Ваш блакіроўшчык можа абмяжоўваць працу анлайну, тэлеметрыі і статыстыкі. Вы можаце адключыць яго ці закрыць гэта паведамленне.',
    successDesc: 'Дзякуй! Тэлеметрыя і аналітыка працуюць у штатным рэжыме.',
    recheck: 'Праверыць зноў',
    checking: 'Праверка...',
    gotIt: 'Зразумела',
    close: 'Закрыць'
  },
  de: {
    title: 'AdBlocker erkannt',
    successTitle: 'AdBlocker deaktiviert!',
    desc: 'Ihr AdBlocker könnte Echtzeit-Analysen, Telemetrie und Onlinedienste einschränken. Sie können ihn deaktivieren oder diese Meldung schließen.',
    successDesc: 'Vielen Dank! Telemetrie und Analysen funktionieren einwandfrei.',
    recheck: 'Erneut prüfen',
    checking: 'Prüfe...',
    gotIt: 'Verstanden',
    close: 'Schließen'
  },
  fr: {
    title: 'Bloqueur de publicité détecté',
    successTitle: 'Bloqueur désactivé !',
    desc: 'Votre bloqueur peut restreindre la télémétrie en temps réel et les statistiques. Vous pouvez le désactiver ou fermer cet avis.',
    successDesc: 'Merci ! La télémétrie et les analyses fonctionnent normalement.',
    recheck: 'Revérifier',
    checking: 'Vérification...',
    gotIt: 'Compris',
    close: 'Fermer'
  },
  zh: {
    title: '检测到广告拦截插件',
    successTitle: '广告拦截已解除！',
    desc: '您的广告拦截插件可能会干扰实时遥测、在线分析和数据同步。您可以关闭拦截插件或忽略此通知。' ,
    successDesc: '感谢配合！遥测与分析服务已恢复正常运行。',
    recheck: '重新检测',
    checking: '检测中...',
    gotIt: '我知道了',
    close: '关闭'
  }
};

export const AntiAdblockBanner: React.FC<AntiAdblockBannerProps> = ({ lang = 'ru' }) => {
  const [adblockDetected, setAdblockDetected] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [successMessage, setSuccessMessage] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      const local = localStorage.getItem('aha_adblock_banner_dismissed') === 'true';
      const session = sessionStorage.getItem('aha_adblock_banner_dismissed') === 'true';
      return local || session;
    } catch (e) {
      return false;
    }
  });

  const texts = BANNER_STRINGS[lang] || BANNER_STRINGS.ru;

  useEffect(() => {
    if (dismissed) return;
    let isMounted = true;

    // Run check once with slight initial delay to avoid false positives during initial asset hydration
    const timer = setTimeout(() => {
      checkAdBlockerActive().then((detected) => {
        if (isMounted && !dismissed && detected) {
          setAdblockDetected(true);
        }
      });
    }, 2500);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [dismissed]);

  const handleRecheck = async () => {
    setIsChecking(true);
    const isStillActive = await checkAdBlockerActive(true);
    setIsChecking(false);

    if (!isStillActive) {
      setSuccessMessage(true);
      setTimeout(() => {
        setAdblockDetected(false);
        setSuccessMessage(false);
        try {
          localStorage.setItem('aha_adblock_banner_dismissed', 'true');
          sessionStorage.setItem('aha_adblock_banner_dismissed', 'true');
        } catch (e) {}
      }, 1500);
    } else {
      setAdblockDetected(true);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    setAdblockDetected(false);
    try {
      localStorage.setItem('aha_adblock_banner_dismissed', 'true');
      sessionStorage.setItem('aha_adblock_banner_dismissed', 'true');
    } catch (e) {}
  };

  if (!adblockDetected || dismissed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.95 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[99] max-w-sm w-[92vw] sm:w-[380px] glass-panel border ${
          successMessage
            ? 'border-emerald-500/40 bg-emerald-950/80 shadow-emerald-950/50'
            : 'border-amber-500/40 bg-[#120a1f]/95 shadow-2xl'
        } backdrop-blur-2xl rounded-2xl p-4 shadow-2xl pointer-events-auto transition-colors duration-300`}
      >
        <div className="flex items-start gap-3">
          <div className={`p-2.5 rounded-xl shrink-0 mt-0.5 border ${
            successMessage
              ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/20 border-amber-500/30 text-amber-400'
          }`}>
            {successMessage ? <CheckCircle2 size={20} /> : <ShieldAlert size={20} />}
          </div>

          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-start justify-between gap-2">
              <h4 className={`text-xs font-black uppercase tracking-wider mb-1 leading-snug ${
                successMessage ? 'text-emerald-300' : 'text-amber-300'
              }`}>
                {successMessage ? texts.successTitle : texts.title}
              </h4>
              <button
                type="button"
                onClick={handleDismiss}
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer shrink-0 -mt-1 -mr-1"
                aria-label={texts.close}
                title={texts.close}
              >
                <X size={15} />
              </button>
            </div>

            <p className="text-[11px] text-gray-200 leading-relaxed mt-1">
              {successMessage ? texts.successDesc : texts.desc}
            </p>

            {!successMessage && (
              <div className="mt-3.5 flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleRecheck}
                  disabled={isChecking}
                  className="px-3 py-1.5 glass-pill hover:bg-white/20 text-gray-200 hover:text-white text-[11px] font-bold rounded-xl border border-white/15 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95"
                >
                  <RefreshCw size={12} className={isChecking ? 'animate-spin text-amber-400' : 'text-amber-400'} />
                  <span>{isChecking ? texts.checking : texts.recheck}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDismiss}
                  className="px-3.5 py-1.5 bg-amber-500/25 hover:bg-amber-500/40 text-amber-200 hover:text-white border border-amber-500/40 text-[11px] font-black rounded-xl transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  {texts.gotIt}
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
