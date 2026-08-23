import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Target, X, Clock, Flame, Sparkles, CheckCircle2, 
  ArrowRight, RotateCw, BookOpen, Newspaper, MessageSquare, 
  Star, FileDown, Search, Share2, Layers, Gift, Trophy, 
  ChevronRight, Award, ShieldAlert, Zap
} from 'lucide-react';
import { Language } from '../../data/translations';
import { useDailyMissions } from '../../hooks/useDailyMissions';
import { DailyMission } from '../../types/dailyMissions';

interface DailyMissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  onNavigateSection: (section: 'theories' | 'blog' | 'forum' | 'warp', param?: string) => void;
}

export const DailyMissionsModal: React.FC<DailyMissionsModalProps> = ({
  isOpen,
  onClose,
  lang,
  onNavigateSection
}) => {
  const {
    missions,
    streak,
    timeRemaining,
    unclaimedCount,
    completedCount,
    totalCount,
    allCompleted,
    grandRewardClaimed,
    rerollsLeft,
    claimReward,
    claimAll,
    claimGrandChest,
    rerollMission
  } = useDailyMissions();

  const [rerollingId, setRerollingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleReroll = async (missionId: string) => {
    setRerollingId(missionId);
    setTimeout(() => {
      rerollMission(missionId);
      setRerollingId(null);
    }, 450);
  };

  const getMissionIcon = (iconName: string) => {
    switch (iconName) {
      case 'BookOpen': return BookOpen;
      case 'Newspaper': return Newspaper;
      case 'MessageSquare': return MessageSquare;
      case 'Star': return Star;
      case 'FileDown': return FileDown;
      case 'Search': return Search;
      case 'Share2': return Share2;
      case 'Layers': return Layers;
      default: return Target;
    }
  };

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'knowledge_base':
        return lang === 'ru' ? 'База Знаний' : 'Knowledge Base';
      case 'blog_engagement':
        return lang === 'ru' ? 'Блог-Диспатч' : 'Blog Dispatch';
      case 'ministry_dispatch':
        return lang === 'ru' ? 'Спецдиректива' : 'Ministry Wire';
      case 'archive_study':
        return lang === 'ru' ? 'Архив Лора' : 'Classified Lore';
      default:
        return lang === 'ru' ? 'Активность' : 'Engagement';
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 20 }}
        transition={{ type: 'spring', stiffness: 350, damping: 26 }}
        className="relative w-full max-w-2xl bg-[#140c22] border border-[#ff4d4d]/40 rounded-3xl shadow-[0_20px_70px_rgba(255,77,77,0.25)] overflow-hidden text-white flex flex-col max-h-[92vh]"
      >
        {/* Top Glowing Ambient Accents */}
        <div className="absolute -top-24 -left-24 w-60 h-60 bg-[#ff4d4d]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -top-24 -right-24 w-60 h-60 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="relative p-5 sm:p-6 border-b border-[#3d2b4f] flex items-start justify-between gap-4 shrink-0 bg-[#190f2b]/70 backdrop-blur-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#ff4d4d] to-purple-600 flex items-center justify-center text-white shadow-lg shadow-[#ff4d4d]/25 shrink-0">
              <Target size={24} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-white">
                  {lang === 'ru' ? 'Ежедневные Директивы' : 'Daily Directives'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ff4d4d]/20 text-[#ff4d4d] border border-[#ff4d4d]/30 text-[10px] font-black tracking-widest uppercase">
                  {lang === 'ru' ? 'Министерство' : 'Ministry'}
                </span>
              </div>
              <p className="text-xs text-gray-300 mt-0.5 font-medium">
                {lang === 'ru' 
                  ? 'Выполняйте задачи в Базе Знаний и Блоге для получения Звёздного Нефрита'
                  : 'Engage with the Knowledge Base & Blog dispatches to earn Stellar Jades'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#25163f] hover:bg-[#341e58] text-gray-400 hover:text-white transition-colors cursor-pointer border border-[#3d2b4f]"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Dynamic Status & Reset Bar */}
        <div className="px-5 sm:px-6 py-3 bg-[#180e28] border-b border-[#2d1e3d] flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Daily Streak Indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#26153d] border border-[#ff4d4d]/30 text-yellow-300 font-bold shadow-sm">
            <Flame size={15} className="text-[#ff4d4d] fill-[#ff4d4d] animate-bounce" />
            <span>
              {lang === 'ru' 
                ? `Серия активности: ${streak.currentStreak} дн.` 
                : `Active Streak: ${streak.currentStreak} days`}
            </span>
            {streak.bonusMultiplier > 1 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-yellow-400/20 text-yellow-300 font-black">
                {streak.bonusMultiplier}x {lang === 'ru' ? 'бонус' : 'bonus'}
              </span>
            )}
          </div>

          {/* Reset Countdown */}
          <div className="flex items-center gap-1.5 text-gray-300 font-mono text-[11px] bg-[#120a1f] px-3 py-1.5 rounded-xl border border-[#2d1e3d]">
            <Clock size={13} className="text-[#ff4d4d]" />
            <span>{lang === 'ru' ? 'Сброс через:' : 'Reset in:'}</span>
            <strong className="text-white tracking-wider">{timeRemaining}</strong>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Progress Summary & Grand Daily Cache Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#201138] to-[#1a0f2b] border border-[#3d2b4f] shadow-lg relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Trophy size={16} className="text-yellow-400" />
                  <span className="text-xs font-black uppercase tracking-wider text-white">
                    {lang === 'ru' ? 'Прогресс дня' : 'Daily Progress'}: {completedCount}/{totalCount}
                  </span>
                  {allCompleted && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                      {lang === 'ru' ? 'Все выполнены!' : 'All Complete!'}
                    </span>
                  )}
                </div>

                {/* Progress bar */}
                <div className="w-full sm:w-64 h-2 bg-[#120a1f] rounded-full overflow-hidden border border-white/5">
                  <div 
                    className="h-full bg-gradient-to-r from-[#ff4d4d] to-yellow-400 transition-all duration-500 rounded-full"
                    style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }}
                  />
                </div>
              </div>

              {/* Grand Cache Button */}
              {allCompleted ? (
                <button
                  type="button"
                  disabled={grandRewardClaimed}
                  onClick={claimGrandChest}
                  className={`px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg cursor-pointer ${
                    grandRewardClaimed
                      ? 'bg-[#25183a] text-gray-400 border border-[#3d2b4f] cursor-default'
                      : 'bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-[#140c22] shadow-yellow-500/20 animate-pulse'
                  }`}
                >
                  <Gift size={16} />
                  <span>
                    {grandRewardClaimed
                      ? (lang === 'ru' ? 'Тайник получен ✓' : 'Grand Cache Claimed ✓')
                      : (lang === 'ru' ? `Забрать Тайник (+${Math.round(350 * streak.bonusMultiplier)} ✦)` : `Claim Grand Cache (+${Math.round(350 * streak.bonusMultiplier)} ✦)`)}
                  </span>
                </button>
              ) : (
                <div className="flex items-center gap-2 text-xs text-gray-400 font-medium">
                  <Gift size={15} className="text-yellow-400" />
                  <span>{lang === 'ru' ? 'Награда за все 3 задачи' : 'Complete all 3 for Grand Cache'}: <strong className="text-yellow-300">+{Math.round(350 * streak.bonusMultiplier)} ✦</strong></span>
                </div>
              )}
            </div>
          </div>

          {/* Daily Missions List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-gray-300 flex items-center gap-2">
                <Layers size={14} className="text-[#ff4d4d]" />
                <span>{lang === 'ru' ? 'Список Активных Директив' : 'Active Directives List'}</span>
              </h3>
              {rerollsLeft > 0 && (
                <span className="text-[11px] text-gray-400 font-medium">
                  {lang === 'ru' ? `Доступно смен: ${rerollsLeft}` : `Rerolls left: ${rerollsLeft}`}
                </span>
              )}
            </div>

            {missions.map((mission: DailyMission) => {
              const IconComponent = getMissionIcon(mission.icon);
              const isRerolling = rerollingId === mission.id;
              const title = mission.title[lang] || mission.title['ru'] || mission.title['en'];
              const description = mission.description[lang] || mission.description['ru'] || mission.description['en'];
              const isDone = mission.completed;
              const isClaimed = mission.claimed;

              return (
                <motion.div
                  key={mission.id}
                  layout
                  className={`p-4 rounded-2xl border transition-all relative overflow-hidden ${
                    isClaimed
                      ? 'bg-[#150d24]/60 border-[#2d1e3d] opacity-75'
                      : isDone
                        ? 'bg-[#1e1033] border-[#ff4d4d]/50 shadow-lg shadow-[#ff4d4d]/10'
                        : 'bg-[#180f2b] border-[#3d2b4f] hover:border-[#ff4d4d]/30'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* Left: Icon & Narrative */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className={`p-3 rounded-2xl shrink-0 flex items-center justify-center ${
                        isClaimed
                          ? 'bg-[#25183a] text-gray-400 border border-[#3d2b4f]'
                          : isDone
                            ? 'bg-gradient-to-tr from-[#ff4d4d] to-purple-600 text-white shadow-md shadow-[#ff4d4d]/30'
                            : 'bg-[#25163f] text-[#ff4d4d] border border-[#ff4d4d]/20'
                      }`}>
                        <IconComponent size={20} />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#25163f] text-gray-300 font-bold uppercase tracking-wider border border-[#3d2b4f]">
                            {getCategoryLabel(mission.category)}
                          </span>
                          <h4 className="text-sm font-bold text-white tracking-tight">
                            {title}
                          </h4>
                          {mission.isRerolled && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                              {lang === 'ru' ? 'Сменено' : 'Rerolled'}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-gray-300 font-medium line-clamp-2">
                          {description}
                        </p>

                        {/* Progress meter & Reward tag */}
                        <div className="flex items-center gap-3 pt-1.5 flex-wrap">
                          <div className="flex items-center gap-1.5 text-xs text-gray-300">
                            <span className="font-mono font-bold text-white">
                              {mission.progress}/{mission.target}
                            </span>
                            <div className="w-20 h-1.5 bg-[#120a1f] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#ff4d4d] rounded-full transition-all duration-300"
                                style={{ width: `${Math.min(100, (mission.progress / mission.target) * 100)}%` }}
                              />
                            </div>
                          </div>

                          <span className="text-xs px-2 py-0.5 rounded-lg bg-yellow-400/10 text-yellow-300 font-extrabold border border-yellow-400/20 flex items-center gap-1">
                            +{mission.rewardPoints} ✦
                            <span className="text-[10px] text-gray-400 font-normal">+{mission.rewardXp} XP</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center sm:flex-col justify-end gap-2 shrink-0 border-t sm:border-t-0 border-[#2d1e3d] pt-3 sm:pt-0">
                      {isClaimed ? (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                          <CheckCircle2 size={15} />
                          <span>{lang === 'ru' ? 'Получено' : 'Claimed'}</span>
                        </div>
                      ) : isDone ? (
                        <button
                          type="button"
                          onClick={() => claimReward(mission.id)}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#ff4d4d] to-amber-500 hover:from-[#ff6666] hover:to-amber-400 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-[#ff4d4d]/30 transition-all flex items-center gap-1.5 cursor-pointer animate-pulse"
                        >
                          <Sparkles size={14} />
                          <span>{lang === 'ru' ? 'Забрать' : 'Claim'}</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          {rerollsLeft > 0 && !isDone && (
                            <button
                              type="button"
                              disabled={isRerolling}
                              onClick={() => handleReroll(mission.id)}
                              title={lang === 'ru' ? 'Сменить задание' : 'Reroll task'}
                              className="p-2 rounded-xl bg-[#25163f] hover:bg-[#331c54] text-gray-400 hover:text-white transition-colors cursor-pointer border border-[#3d2b4f]"
                            >
                              <RotateCw size={14} className={isRerolling ? 'animate-spin' : ''} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onNavigateSection(mission.targetSection, mission.targetParam);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#25163f] hover:bg-[#341e58] text-white font-bold text-xs flex items-center gap-1.5 border border-[#ff4d4d]/30 hover:border-[#ff4d4d] transition-all cursor-pointer shadow-sm"
                          >
                            <span>{lang === 'ru' ? 'К заданию' : 'Go to Task'}</span>
                            <ArrowRight size={13} className="text-[#ff4d4d]" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-[#3d2b4f] bg-[#190f2b]/80 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-gray-400 font-medium">
            {lang === 'ru' 
              ? 'Награды моментально зачисляются на счёт Нефрита'
              : 'Rewards are instantly credited to your Stellar Jade balance'}
          </div>

          <div className="flex items-center gap-2">
            {unclaimedCount > 0 && (
              <button
                type="button"
                onClick={claimAll}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-[#140c22] font-black text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-yellow-500/20 cursor-pointer"
              >
                <Sparkles size={14} />
                <span>{lang === 'ru' ? `Собрать всё (${unclaimedCount})` : `Claim All (${unclaimedCount})`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#25163f] hover:bg-[#341e58] text-gray-300 hover:text-white text-xs font-bold transition-colors cursor-pointer border border-[#3d2b4f]"
            >
              {lang === 'ru' ? 'Закрыть' : 'Close'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
