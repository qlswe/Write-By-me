import React from 'react';
import { motion } from 'motion/react';
import { Target, Trophy, Sparkles, Flame, Clock, ArrowRight, CheckCircle2, ChevronRight } from 'lucide-react';
import { Language } from '../../data/translations';
import { useDailyMissions } from '../../hooks/useDailyMissions';
import { pickLang } from '../../utils/i18nHelpers';

interface DailyMissionsBannerProps {
  lang: Language;
  onOpenModal: () => void;
  filterSection?: 'theories' | 'blog';
}

export const DailyMissionsBanner: React.FC<DailyMissionsBannerProps> = ({
  lang,
  onOpenModal,
  filterSection
}) => {
  const {
    missions,
    streak,
    timeRemaining,
    unclaimedCount,
    completedCount,
    totalCount,
    allCompleted,
    claimAll
  } = useDailyMissions();

  const relevantMission = filterSection
    ? missions.find(m => m.targetSection === filterSection && !m.claimed) || missions.find(m => !m.claimed)
    : missions.find(m => !m.claimed);

  const activeMission = relevantMission || missions[0];

  if (!activeMission) return null;

  const title = activeMission.title[lang] || activeMission.title['ru'] || activeMission.title['en'];

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#1b102e]/90 via-[#23143c]/80 to-[#1b102e]/90 border border-[#ff4d4d]/30 hover:border-[#ff4d4d]/60 shadow-[0_8px_30px_rgba(255,77,77,0.12)] transition-all relative overflow-hidden backdrop-blur-xl group mb-6"
    >

      <div className="absolute top-0 right-0 w-48 h-48 bg-[#ff4d4d]/10 rounded-full blur-3xl pointer-events-none group-hover:bg-[#ff4d4d]/20 transition-all" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#ff4d4d] to-purple-600 flex items-center justify-center text-white shadow-md shadow-[#ff4d4d]/30 shrink-0">
            <Target size={20} className="animate-pulse" />
          </div>

          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ff4d4d]/20 text-[#ff4d4d] font-black uppercase tracking-wider border border-[#ff4d4d]/30">
                {pickLang(lang, {
                  ru: 'Ежедневная Директива',
                  en: 'Daily Directive',
                  by: 'Штодзённая Дырэктыва',
                  de: 'Tägliche Direktive',
                  fr: 'Directive quotidienne',
                  zh: '每日指令',
                })}
              </span>
              <div className="flex items-center gap-1 text-[11px] text-yellow-300 font-bold">
                <Flame size={13} className="text-[#ff4d4d] fill-[#ff4d4d]" />
                <span>{streak.currentStreak} {pickLang(lang, { ru: 'дн.', en: 'd', by: 'дз.', de: 'T.', fr: 'j', zh: '天' })}</span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-gray-400 font-mono">
                <Clock size={11} className="text-[#ff4d4d]" />
                <span>{timeRemaining}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
                {title}
              </h4>
              <span className="text-[11px] text-yellow-300 font-bold shrink-0">
                +{activeMission.rewardPoints} ✦
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 border-t sm:border-t-0 border-[#3d2b4f]/40 pt-3 sm:pt-0">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-300">
            <span>{completedCount}/{totalCount}</span>
            <div className="w-16 h-2 bg-[#120a1f] rounded-full overflow-hidden border border-white/5">
              <div
                className="h-full bg-gradient-to-r from-[#ff4d4d] to-yellow-400 rounded-full transition-all"
                style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenModal}
            className="px-4 py-2 rounded-xl bg-[#2b1747] hover:bg-[#3d1f66] text-white font-black text-xs uppercase tracking-wider border border-[#ff4d4d]/40 hover:border-[#ff4d4d] shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span>{pickLang(lang, {
              ru: 'Все задания',
              en: 'All Missions',
              by: 'Усе заданні',
              de: 'Alle Missionen',
              fr: 'Toutes les missions',
              zh: '全部任务',
            })}</span>
            <ChevronRight size={14} className="text-[#ff4d4d]" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
