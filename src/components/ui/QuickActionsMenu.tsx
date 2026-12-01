import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, X, BookOpen, FileText, Calendar, Sparkles } from 'lucide-react';
import { Language } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';

interface QuickActionsMenuProps {
  lang: Language;
  onCreateTheory: () => void;
  onCreateBlog: () => void;
}

export const QuickActionsMenu: React.FC<QuickActionsMenuProps> = ({
  lang,
  onCreateTheory,
  onCreateBlog
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const quickActionsLabel = pickLang(lang, {
    ru: 'Быстрые действия',
    en: 'Quick Actions',
    by: 'Хуткія дзеянні',
    de: 'Schnellaktionen',
    fr: 'Actions rapides',
    zh: '快捷操作',
  });

  const actions = [
    {
      id: 'theory',
      title: pickLang(lang, {
        ru: 'Создать теорию',
        en: 'Create Theory',
        by: 'Стварыць тэорыю',
        de: 'Theorie erstellen',
        fr: 'Créer une théorie',
        zh: '创建理论',
      }),
      desc: pickLang(lang, {
        ru: 'Гипотеза или сюжетный лор',
        en: 'Lore or story hypothesis',
        by: 'Гіпотэза ці сюжэтны лор',
        de: 'Lore- oder Story-Hypothese',
        fr: 'Hypothèse de lore ou d’histoire',
        zh: '设定考据或剧情猜想',
      }),
      icon: BookOpen,
      color: '#ff4d4d',
      action: onCreateTheory
    },
    {
      id: 'blog',
      title: pickLang(lang, {
        ru: 'Написать статью',
        en: 'New Blog Post',
        by: 'Напісаць артыкул',
        de: 'Neuer Beitrag',
        fr: 'Nouvel article',
        zh: '撰写文章',
      }),
      desc: pickLang(lang, {
        ru: 'Новость, патчноут или гайд',
        en: 'News, patch note or guide',
        by: 'Навіна, патчноўт ці гайд',
        de: 'Neuigkeit, Patchnote oder Guide',
        fr: 'Actualité, note de patch ou guide',
        zh: '新闻、更新说明或指南',
      }),
      icon: FileText,
      color: '#00f0ff',
      action: onCreateBlog
    }
  ];

  return (
    <div ref={containerRef} className="fixed bottom-4 sm:bottom-6 right-4 sm:right-6 z-40 flex flex-col items-end">
      {/* Expanded Quick Actions Popup */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 15 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="mb-3 p-3 glass-dropdown rounded-2xl w-64 sm:w-72 overflow-hidden"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 px-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                <Sparkles size={13} className="text-[#ff4d4d]" />
                {quickActionsLabel}
              </span>
              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-[#ff4d4d]/15 text-[#ff4d4d] border border-[#ff4d4d]/30 rounded-lg">
                FAST
              </span>
            </div>

            <div className="space-y-1.5">
              {actions.map((act) => {
                const Icon = act.icon;
                return (
                  <motion.button
                    key={act.id}
                    whileHover={{ scale: 1.02, x: 2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      setIsOpen(false);
                      act.action();
                    }}
                    className="w-full p-2.5 rounded-xl glass-panel hover:bg-white/10 transition-all flex items-center gap-3 text-left group cursor-pointer"
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 transition-all group-hover:scale-110"
                      style={{
                        backgroundColor: `${act.color}15`,
                        borderColor: `${act.color}40`,
                        color: act.color
                      }}
                    >
                      <Icon size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-gray-100 group-hover:text-white transition-colors truncate">
                        {act.title}
                      </div>
                      <div className="text-[10px] text-gray-400 truncate">
                        {act.desc}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Trigger FAB Button */}
      <motion.button
        id="quick-actions-fab-btn"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative group flex items-center gap-2.5 px-4 py-2.5 glass-island hover:bg-white/15 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-[0_10px_25px_rgba(0,0,0,0.5)] transition-all cursor-pointer active:scale-95 border border-white/20 hover:border-white/40"
      >

        <motion.div
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ duration: 0.2 }}
          className="w-6 h-6 rounded-xl bg-[#ff4d4d]/20 border border-[#ff4d4d]/40 flex items-center justify-center text-[#ff4d4d] group-hover:bg-[#ff4d4d] group-hover:text-white transition-colors"
        >
          {isOpen ? <X size={15} /> : <Plus size={15} />}
        </motion.div>

        <span className="font-extrabold tracking-wide hidden sm:inline text-white/90 group-hover:text-white">
          {quickActionsLabel}
        </span>
      </motion.button>
    </div>
  );
};
