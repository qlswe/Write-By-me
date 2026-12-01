import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Sparkles, Calendar, Ticket, Palette, Clock, Copy, Check, Smile, Flame, Shield, ArrowRight, Eye } from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { getEventProgress, formatCountdown } from '../../utils/time';
import { safeStorage } from '../../utils/securityStorage';
import { useStories, UserStory } from '../../hooks/useStories';
import { CreateStoryModal } from './CreateStoryModal';
import { StoryViewerModal } from './StoryViewerModal';

interface StoriesBarProps {
  lang: Language;
  events?: any[];
  promoCodes?: any[];
  handleCopy?: (text: string) => void;
  onOpenCanvas?: () => void;
  onOpenAi?: () => void;
  onSelectEvent?: (event: any) => void;
}

export const StoriesBar: React.FC<StoriesBarProps> = React.memo(({
  lang,
  events = [],
  promoCodes = [],
  handleCopy,
  onOpenCanvas,
  onOpenAi,
  onSelectEvent
}) => {
  const { user } = useAuth();
  const t = translations[lang];
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const {
    stories,
    createStory,
    markStoryViewed,
    toggleLikeStory,
    deleteStory
  } = useStories();

  const [createStoryModalOpen, setCreateStoryModalOpen] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerStartIndex, setViewerStartIndex] = useState(0);
  const storiesTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = storiesTrackRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;
      e.preventDefault();
      el.scrollLeft += delta;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const [myVibe, setMyVibe] = useState(() => {
    return safeStorage.getItem(`user_vibe_${user?.uid || 'guest'}`) || '🎭 На волне Радости';
  });
  const [isSettingVibe, setIsSettingVibe] = useState(false);
  const [newVibeText, setNewVibeText] = useState('');

  const nextEvent = events.length > 0 ? events[0] : null;
  const nextPromo = promoCodes.length > 0 ? promoCodes[0] : null;

  const { eventCountdown } = React.useMemo(() => {
    const now = new Date();
    const progress = nextEvent ? getEventProgress(nextEvent, now) : null;
    const countdown = progress && nextEvent ? formatCountdown(progress.nextDate, t, lang, now) : null;
    return { eventCountdown: countdown };
  }, [nextEvent, t, lang]);

  const handleSaveVibe = (vibe: string) => {
    setMyVibe(vibe);
    safeStorage.setItem(`user_vibe_${user?.uid || 'guest'}`, vibe);
    setIsSettingVibe(false);
    setNewVibeText('');
  };

  const quickVibes = [
    '🎭 На волне Радости',
    '🔥 Жду патч и крутки',
    '💡 Строю безумные теории',
    '☕ Отдыхаю на Экспрессе',
    '🎮 Фармлю реликвии',
    '🤡 Троллю КММ'
  ];

  const { myStories, otherStories } = React.useMemo(() => {
    const mine = stories.filter(s => s.authorId === user?.uid);
    const others = stories.filter(s => s.authorId !== user?.uid);
    return { myStories: mine, otherStories: others };
  }, [stories, user?.uid]);
  const userActiveStory = myStories[0];

  const handleOpenMyStory = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (myStories.length > 0) {
      const idx = stories.findIndex(s => s.id === myStories[0].id);
      setViewerStartIndex(idx >= 0 ? idx : 0);
      setViewerOpen(true);
    } else {
      setCreateStoryModalOpen(true);
    }
  };

  const handleOpenOtherStory = (storyId: string) => {
    const idx = stories.findIndex(s => s.id === storyId);
    setViewerStartIndex(idx >= 0 ? idx : 0);
    setViewerOpen(true);
  };

  return (
    <div className="w-full relative mb-6">
      {/* Horizontal Stories Track */}
      <div ref={storiesTrackRef} className="flex gap-4 overflow-x-auto pb-4 pt-2 px-1 no-scrollbar">

        {/* Story 1: My Profile & Story Creator */}
        <div
          onClick={myStories.length > 0 ? () => handleOpenMyStory() : () => setCreateStoryModalOpen(true)}
          className="min-w-[155px] sm:min-w-[170px] w-40 sm:w-44 h-52 sm:h-56 rounded-2xl glass-card border border-[#ff4d4d]/40 p-3.5 flex flex-col justify-between shrink-0 cursor-pointer shadow-xl relative overflow-hidden group select-none transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] hover:border-[#ff4d4d]"
        >
          {userActiveStory?.mediaUrl && (
            <div className="absolute inset-0 z-0">
              <img src={userActiveStory.mediaUrl} alt="" loading="lazy" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/50" />
            </div>
          )}

          <div className="relative z-10 flex items-center justify-between">
            <div
              onClick={handleOpenMyStory}
              className="relative p-1 inline-flex items-center justify-center cursor-pointer group/avatar"
              title={myStories.length > 0 ? (lang === 'ru' ? 'Смотреть мою историю' : 'View my story') : (lang === 'ru' ? 'Создать историю' : 'Create story')}
            >
              {myStories.length > 0 && (
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-amber-400 via-[#ff4d4d] to-fuchsia-500 p-0.5 shadow-md" />
              )}

              <img
                src={user?.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user?.displayName || 'User')}`}
                alt="My Avatar"
                className={`w-10 h-10 shrink-0 aspect-square rounded-full object-cover relative z-10 ${myStories.length > 0 ? 'border border-black' : 'border-2 border-[#ff4d4d]'}`}
              />

              <div
                onClick={(e) => { e.stopPropagation(); setCreateStoryModalOpen(true); }}
                className="absolute bottom-0 right-0 z-20 w-4 h-4 bg-[#ff4d4d] hover:bg-white text-white hover:text-[#15101e] rounded-full flex items-center justify-center shadow-lg border border-black/40 transition-transform group-hover/avatar:scale-110"
                title={lang === 'ru' ? 'Создать историю' : 'Add story'}
              >
                <Plus size={11} className="stroke-[3.5]" />
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setIsSettingVibe(true); }}
              className="text-[10px] font-black uppercase tracking-wider text-[#ff6b6b] bg-[#ff4d4d]/15 hover:bg-[#ff4d4d]/25 border border-[#ff4d4d]/30 px-2 py-0.5 rounded-full shadow-sm transition-colors cursor-pointer"
            >
              {lang === 'ru' ? 'Статус' : 'Status'}
            </button>
          </div>

          <div className="relative z-10 space-y-1.5 bg-black/60 border border-white/15 group-hover:border-[#ff4d4d]/50 rounded-xl p-2.5 transition-colors">
            <div className="text-xs font-black text-white leading-snug line-clamp-2">
              {myStories.length > 0 ? (userActiveStory?.text || (lang === 'ru' ? '🔥 Ваша история активна' : '🔥 Story is active')) : myVibe}
            </div>
            <div className="text-[10px] text-white/50 font-bold flex items-center justify-between">
              <span
                onClick={(e) => { e.stopPropagation(); setCreateStoryModalOpen(true); }}
                className="flex items-center gap-1 text-[#ff6b6b] hover:underline cursor-pointer"
              >
                <Plus size={11} className="stroke-[3]" />
                {lang === 'ru' ? 'Создать историю' : 'Create story'}
              </span>
            </div>
          </div>
        </div>

        {/* Stories from other Community Members */}
        {otherStories.map((story) => (
          <div
            key={story.id}
            onClick={() => handleOpenOtherStory(story.id)}
            className={`min-w-[155px] sm:min-w-[170px] w-40 sm:w-44 h-52 sm:h-56 rounded-2xl p-3.5 flex flex-col justify-between shrink-0 cursor-pointer shadow-xl relative overflow-hidden group select-none transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] border border-white/20 hover:border-white/50 ${
              story.gradient || 'bg-gradient-to-b from-[#ff2d55] via-[#8e24aa] to-[#240046]'
            }`}
          >
            {story.mediaUrl && (
              <div className="absolute inset-0 z-0">
                <img src={story.mediaUrl} alt="" loading="lazy" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/50" />
              </div>
            )}

            <div className="relative z-10 flex items-center justify-between">
              <div className="relative shrink-0 p-0.5 rounded-full bg-gradient-to-tr from-amber-400 via-[#ff4d4d] to-fuchsia-500 shadow-md">
                <img
                  src={story.authorPhoto || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(story.authorName || 'User')}`}
                  alt={story.authorName}
                  loading="lazy"
                  className="w-9 h-9 shrink-0 aspect-square rounded-full object-cover border border-black/40"
                />
              </div>

              <span className="text-[9px] font-black uppercase tracking-wider text-white/90 bg-black/55 border border-white/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Eye size={10} />
                <span>{story.views?.length || 1}</span>
              </span>
            </div>

            <div className="relative z-10 space-y-1 bg-black/60 border border-white/15 rounded-xl p-2.5">
              <h4 className="text-[11px] font-black text-white truncate">
                {story.authorName}
              </h4>
              <p className="text-[10px] text-white/85 font-medium line-clamp-2 leading-tight">
                {story.text || (lang === 'ru' ? '📷 Фото-история' : '📷 Photo story')}
              </p>
            </div>
          </div>
        ))}

        {nextEvent && (
          <div
            onClick={() => onSelectEvent?.(nextEvent)}
            className="min-w-[155px] sm:min-w-[170px] w-40 sm:w-44 h-52 sm:h-56 rounded-2xl glass-card border border-indigo-500/35 p-3.5 flex flex-col justify-between shrink-0 cursor-pointer shadow-xl relative overflow-hidden group select-none transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] hover:border-indigo-400"
          >
            <div className="relative z-10 flex items-center justify-between">
              <div className="w-10 h-10 rounded-full bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-400 shadow-md">
                <Calendar size={18} />
              </div>
              <span className="text-[9px] font-black uppercase text-indigo-300 bg-indigo-500/20 border border-indigo-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Clock size={10} /> {lang === 'ru' ? 'Ивент' : 'Event'}
              </span>
            </div>

            <div className="relative z-10 space-y-1 bg-black/55 border border-indigo-500/30 rounded-xl p-2.5">
              <h4 className="text-xs font-black text-white line-clamp-1 leading-tight">
                {nextEvent.title?.[lang] || nextEvent.title?.['en'] || 'Хроника событий'}
              </h4>
              <div className="text-[9px] font-bold text-indigo-300/80 uppercase">
                {lang === 'ru' ? 'До сброса:' : 'Resets in:'}
              </div>
              <div className="text-xs font-black text-indigo-300 truncate font-mono">
                {eventCountdown || 'Active'}
              </div>
            </div>
          </div>
        )}

        {nextPromo && (
          <div
            onClick={() => {
              if (handleCopy) handleCopy(nextPromo.code);
              setCopiedCode(nextPromo.code);
              setTimeout(() => setCopiedCode(null), 2000);
            }}
            className="min-w-[155px] sm:min-w-[170px] w-40 sm:w-44 h-52 sm:h-56 rounded-2xl glass-card border border-amber-500/35 p-3.5 flex flex-col justify-between shrink-0 cursor-pointer shadow-xl relative overflow-hidden group select-none transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] hover:border-amber-400"
          >
            <div className="relative z-10 flex items-center justify-between">
              <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shadow-md">
                <Ticket size={18} />
              </div>
              <span className="text-[9px] font-black uppercase text-amber-300 bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles size={10} /> {lang === 'ru' ? 'Промо' : 'Promo'}
              </span>
            </div>

            <div className="relative z-10 space-y-1 bg-black/55 border border-amber-500/30 rounded-xl p-2.5">
              <div className="text-[10px] text-amber-300/80 font-bold uppercase truncate">
                {nextPromo.description?.[lang] || nextPromo.description?.['en'] || 'Stellar Jade'}
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-black text-amber-300 font-mono tracking-wider truncate">
                  {nextPromo.code}
                </span>
                {copiedCode === nextPromo.code ? (
                  <Check size={14} className="text-emerald-400 shrink-0" />
                ) : (
                  <Copy size={13} className="text-amber-400/70 group-hover:text-amber-300 shrink-0" />
                )}
              </div>
              <div className="text-[9px] text-white/40 font-medium truncate">
                {copiedCode === nextPromo.code ? (lang === 'ru' ? 'Скопировано!' : 'Copied!') : (lang === 'ru' ? 'Клик для копирования' : 'Click to copy')}
              </div>
            </div>
          </div>
        )}

      </div>

      {createStoryModalOpen && (
        <CreateStoryModal
          isOpen={createStoryModalOpen}
          onClose={() => setCreateStoryModalOpen(false)}
          lang={lang}
          onPublishStory={async (params) => {
            await createStory(params);
          }}
        />
      )}

      {viewerOpen && (
        <StoryViewerModal
          isOpen={viewerOpen}
          onClose={() => setViewerOpen(false)}
          stories={stories}
          initialIndex={viewerStartIndex}
          lang={lang}
          onLikeStory={toggleLikeStory}
          onDeleteStory={deleteStory}
          onMarkViewed={markStoryViewed}
        />
      )}

      {isSettingVibe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md glass-modal border border-white/15 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Smile className="text-[#ff4d4d]" size={20} />
                {lang === 'ru' ? 'Ваш статус и настроение' : 'Set Your Status / Vibe'}
              </h3>
              <button
                onClick={() => setIsSettingVibe(false)}
                className="text-white/50 hover:text-white text-sm font-bold p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-white/60">
              {lang === 'ru' ? 'Выберите готовый статус или напишите свой для ленты:' : 'Choose a quick vibe or type your own for the community feed:'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {quickVibes.map((v) => (
                <button
                  key={v}
                  onClick={() => handleSaveVibe(v)}
                  className="p-3 glass-card hover:bg-[#ff4d4d]/15 border border-white/10 hover:border-[#ff4d4d]/40 rounded-xl text-left text-xs font-bold text-white/90 transition-all cursor-pointer"
                >
                  {v}
                </button>
              ))}
            </div>

            <div className="pt-2 space-y-2">
              <input
                type="text"
                value={newVibeText}
                onChange={(e) => setNewVibeText(e.target.value)}
                placeholder={lang === 'ru' ? 'Или свой статус...' : 'Or enter custom status...'}
                maxLength={60}
                className="w-full glass-input border border-white/15 rounded-xl p-3 text-sm text-white placeholder-white/40 focus:outline-none focus:border-[#ff4d4d]"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setIsSettingVibe(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white/50 hover:text-white cursor-pointer"
                >
                  {lang === 'ru' ? 'Отмена' : 'Cancel'}
                </button>
                <button
                  onClick={() => {
                    if (newVibeText.trim()) handleSaveVibe(newVibeText.trim());
                  }}
                  disabled={!newVibeText.trim()}
                  className="px-5 py-2 bg-[#ff4d4d] text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all disabled:opacity-50 hover:bg-white hover:text-[#15101e] cursor-pointer"
                >
                  {lang === 'ru' ? 'Сохранить' : 'Save'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
});
