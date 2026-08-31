import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface LoadingScreenProps {
  isLoading: boolean;
  lang?: any;
  lowPerfMode?: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ isLoading, lowPerfMode }) => {
  const [progress, setProgress] = useState(15);

  useEffect(() => {
    if (!isLoading) {
      setProgress(100);
      return;
    }

    setProgress(20);
    const timer = setInterval(() => {
      setProgress(prev => {
        if (prev >= 98) return 98;
        const delta = Math.floor(Math.random() * 12) + 6;
        return Math.min(prev + delta, 98);
      });
    }, 120);

    return () => clearInterval(timer);
  }, [isLoading]);

  return (
    <AnimatePresence>
      {isLoading && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.02,
            filter: 'blur(10px)',
            transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
          }}
          className="fixed inset-0 z-[999999] bg-[#090611] text-white flex flex-col items-center justify-center p-6 select-none"
        >
          {/* Subtle Ambient Radial Glow */}
          {!lowPerfMode && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-[#e04343]/20 rounded-full blur-[100px] pointer-events-none" />
          )}

          {/* Minimalist Centered Loader */}
          <div className="relative z-10 flex flex-col items-center gap-7">
            {/* Elegant Circular Dual Ring Spinner */}
            <div className="relative w-20 h-20 flex items-center justify-center">
              {/* Outer Counter-rotating Ring */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border-2 border-white/10 border-t-[#e04343] border-r-[#e04343]/40"
              />

              {/* Inner Reverse Ring */}
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-2 rounded-full border-2 border-transparent border-t-white/70 border-b-[#e04343]/60"
              />

              {/* Pulsing Center Ruby Core */}
              <motion.div
                animate={{
                  scale: [0.85, 1.15, 0.85],
                  opacity: [0.6, 1, 0.6]
                }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                className="w-4 h-4 rounded-full bg-gradient-to-tr from-red-600 to-[#e04343] shadow-[0_0_16px_rgba(224,67,67,0.9)]"
              />
            </div>

            {/* Sleek Slim Progress Line */}
            <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden p-[1px]">
              <motion.div
                className="h-full bg-gradient-to-r from-[#e04343] via-rose-500 to-white rounded-full shadow-[0_0_10px_rgba(224,67,67,0.7)]"
                initial={{ width: '15%' }}
                animate={{ width: `${progress}%` }}
                transition={{ ease: 'easeOut', duration: 0.2 }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};


