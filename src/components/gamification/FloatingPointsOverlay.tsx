import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Trophy, CheckCircle2, Target, Zap, ArrowRight, X } from 'lucide-react';
import { useGamification } from '../../hooks/useGamification';
import { Language } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';

interface FloatingPointsOverlayProps {
  lang?: Language;
  onNavigateToWarp?: () => void;
}

interface FloatingBubble {
  id: string;
  amount: number;
  label?: string;
  type: 'jades' | 'xp' | 'badge';
  timestamp: number;
}

export const FloatingPointsOverlay: React.FC<FloatingPointsOverlayProps> = ({
  lang = 'ru',
  onNavigateToWarp
}) => {
  const { activeAlert } = useGamification();
  const [bubbles, setBubbles] = useState<FloatingBubble[]>([]);

  useEffect(() => {
    const handlePointsAwarded = (e: any) => {
      const { amount, reason, type } = e.detail || {};
      if (!amount) return;

      const bubbleId = `bubble_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newBubble: FloatingBubble = {
        id: bubbleId,
        amount,
        label: reason,
        type: type || 'jades',
        timestamp: Date.now()
      };

      setBubbles(prev => [...prev.slice(-4), newBubble]);

      // Remove after 3.2s
      setTimeout(() => {
        setBubbles(prev => prev.filter(b => b.id !== bubbleId));
      }, 3200);
    };

    window.addEventListener('aha_points_awarded', handlePointsAwarded);
    return () => {
      window.removeEventListener('aha_points_awarded', handlePointsAwarded);
    };
  }, []);

  const handleClickAlert = () => {
    if (onNavigateToWarp) {
      onNavigateToWarp();
    }
  };

  return (
    <div className="fixed top-20 right-4 sm:right-6 z-[999] pointer-events-none flex flex-col items-end gap-2 max-w-sm w-full">
      {/* Floating Animated Point Bubbles Spawning Upwards */}
      <div className="w-full flex flex-col items-end gap-2 mb-1">
        <AnimatePresence>
          {bubbles.map((bubble) => (
            <motion.div
              key={bubble.id}
              initial={{ opacity: 0, y: 20, scale: 0.6, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -25, scale: 0.8, filter: 'blur(6px)' }}
              transition={{ type: 'spring', stiffness: 500, damping: 28 }}
              className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-island border border-white/20 text-white shadow-lg backdrop-blur-xl"
            >
              <div className="w-5 h-5 rounded-full bg-white/20 border border-white/30 flex items-center justify-center text-white font-black text-[11px] shadow-sm">
                ✦
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black tracking-wide text-white">
                  +{bubble.amount}
                </span>
                <span className="text-[10px] font-bold text-white/70 uppercase tracking-wider">
                  {bubble.type === 'xp' ? 'XP' : pickLang(lang, { ru: 'Нефрит', en: 'Jades', by: 'Нефрыт', de: 'Jade', fr: 'Jades', zh: '星琼' })}
                </span>
              </div>
              {bubble.label && (
                <span className="text-[10px] text-white/60 font-medium border-l border-white/10 pl-1.5 max-w-[130px] truncate">
                  {bubble.label}
                </span>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main Alert Card for Gamification Unlocks */}
      <AnimatePresence>
        {activeAlert && (
          <motion.div
            key={activeAlert.id}
            initial={{ opacity: 0, x: 50, scale: 0.85 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 30, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className="pointer-events-auto glass-island border border-white/20 p-4 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-2xl flex items-center justify-between gap-3 text-white overflow-hidden relative group cursor-pointer w-full"
            onClick={handleClickAlert}
          >
            <div className="flex items-center gap-3 pl-1 min-w-0">
              <div className={`p-2.5 rounded-xl flex items-center justify-center shrink-0 shadow-inner ${
                activeAlert.type === 'challenge_unlocked'
                  ? 'bg-gradient-to-tr from-[#ff4d4d] to-[#ec4899] text-white shadow-[0_0_15px_rgba(255,77,77,0.6)]'
                  : 'bg-gradient-to-tr from-yellow-500 to-amber-600 text-white shadow-[0_0_15px_rgba(245,158,11,0.6)]'
              }`}>
                {activeAlert.type === 'challenge_unlocked' ? (
                  <Target size={18} className="animate-pulse text-white" />
                ) : (
                  <Sparkles size={18} className="animate-spin text-white" />
                )}
              </div>

              <div className="flex flex-col min-w-0">
                <div className="text-xs font-black tracking-tight text-white flex items-center gap-1.5 truncate">
                  <span>{activeAlert.title}</span>
                  {activeAlert.reward && (
                    <span className="text-[10px] px-1.5 py-0.2 bg-[#ff4d4d]/30 text-yellow-300 font-extrabold rounded-md border border-[#ff4d4d]/40 shrink-0">
                      +{activeAlert.reward} ✦
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-300 truncate font-medium mt-0.5">
                  {activeAlert.subtitle}
                </p>
              </div>
            </div>

            <div className="text-[10px] text-[#ff4d4d] font-black uppercase tracking-wider shrink-0 opacity-80 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 pl-2">
              <span>{pickLang(lang, { ru: 'Открыть', en: 'View', by: 'Адкрыць', de: 'Öffnen', fr: 'Voir', zh: '查看' })}</span>
              <span>→</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
