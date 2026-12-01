import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  CheckCheck,
  Trash2,
  X,
  Share2,
  Sparkles,
  ExternalLink,
  ThumbsUp
} from 'lucide-react';
import { NotificationItem } from '../../utils/notificationService';
import { TimeAgo } from '../ui/TimeAgo';
import { Language } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  onMarkAsRead: (id: string) => Promise<void>;
  onMarkAllAsRead: () => Promise<void>;
  onDeleteNotification: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  lang: Language;
  onNavigateToPost?: (postId: string, section?: string) => void;
}

type FilterTab = 'all' | 'posts' | 'reactions' | 'system';

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  unreadCount,
  loading,
  onMarkAsRead,
  onMarkAllAsRead,
  onDeleteNotification,
  onClearAll,
  lang,
  onNavigateToPost,
}) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';

      return () => {
        document.documentElement.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  // Filter items according to tab
  const filteredNotifications = notifications.filter((item) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'posts') return item.type === 'post_reaction' || item.type === 'post_share';
    if (activeTab === 'reactions') return item.type === 'post_reaction';
    if (activeTab === 'system') return item.type === 'system' || item.type === 'mention';
    return true;
  });

  const getActionIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'post_reaction':
        return <ThumbsUp size={11} className="text-blue-400" />;
      case 'post_share':
        return <Share2 size={14} className="text-amber-400" />;
      case 'system':
      default:
        return <Sparkles size={14} className="text-[#ff4d4d]" />;
    }
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      await onMarkAsRead(item.id);
    }
    if (item.postId) {
      onNavigateToPost?.(item.postId, item.targetSection || 'forum');
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm z-[990] transition-opacity"
          />

          {/* Curtain / Drawer container */}
          <motion.div
            ref={drawerRef}
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="fixed top-16 right-2 sm:right-6 md:right-8 w-[calc(100vw-1rem)] sm:w-[460px] max-h-[85vh] glass-modal border border-white/15 rounded-3xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] z-[999] flex flex-col overflow-hidden box-border overscroll-contain touch-pan-y"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 glass-panel rounded-t-3xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 shrink-0 rounded-2xl bg-[#ff4d4d]/15 border border-[#ff4d4d]/30 flex items-center justify-center text-[#ff4d4d] shadow-sm">
                  <Bell size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                      {pickLang(lang, {
                        ru: 'Уведомления',
                        en: 'Notifications',
                        by: 'Апавяшчэнні',
                        de: 'Benachrichtigungen',
                        fr: 'Notifications',
                        zh: '通知',
                      })}
                    </h2>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ff4d4d] text-white shadow-md shadow-[#ff4d4d]/25 shrink-0 tabular-nums">
                        {unreadCount}{' '}
                        {pickLang(lang, {
                          ru: 'новых',
                          en: 'new',
                          by: 'новых',
                          de: 'neu',
                          fr: 'nouvelles',
                          zh: '条新消息',
                        })}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/55 font-medium truncate">
                    {pickLang(lang, {
                      ru: 'Активность под вашими постами и аккаунтом',
                      en: 'Activity on your posts & account',
                      by: 'Актыўнасць пад вашымі пастамі і акаўнтам',
                      de: 'Aktivität bei Ihren Beiträgen & Konto',
                      fr: 'Activité sur vos posts et compte',
                      zh: '您的帖子和账号动态',
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {unreadCount > 0 && (
                  <button
                    onClick={() => onMarkAllAsRead()}
                    title={pickLang(lang, {
                      ru: 'Отметить все как прочитанные',
                      en: 'Mark all as read',
                      by: 'Пазначыць усе як прачытаныя',
                      de: 'Alle als gelesen markieren',
                      fr: 'Tout marquer comme lu',
                      zh: '全部标为已读',
                    })}
                    className="p-2 rounded-xl glass-pill hover:bg-white/15 text-white/85 hover:text-white border border-white/15 transition-all cursor-pointer"
                  >
                    <CheckCheck size={16} />
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    onClick={() => onClearAll()}
                    title={pickLang(lang, {
                      ru: 'Очистить все уведомления',
                      en: 'Clear all',
                      by: 'Ачысціць усе апавяшчэнні',
                      de: 'Alle löschen',
                      fr: 'Tout effacer',
                      zh: '清空全部',
                    })}
                    className="p-2 rounded-xl glass-pill hover:bg-rose-500/20 text-white/85 hover:text-rose-300 border border-white/15 transition-all cursor-pointer"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-2 rounded-xl glass-pill hover:bg-white/15 text-white/75 hover:text-white border border-white/15 transition-all cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center flex-wrap sm:flex-nowrap gap-1.5 bg-white/[0.03]">
              {[
                {
                  id: 'all',
                  label: pickLang(lang, { ru: 'Все', en: 'All', by: 'Усе', de: 'Alle', fr: 'Tout', zh: '全部' }),
                },
                {
                  id: 'posts',
                  label: pickLang(lang, { ru: 'Посты', en: 'Posts', by: 'Пасты', de: 'Beiträge', fr: 'Posts', zh: '帖子' }),
                },
                {
                  id: 'reactions',
                  label: pickLang(lang, { ru: 'Лайки', en: 'Likes', by: 'Лайкі', de: 'Likes', fr: "J'aime", zh: '点赞' }),
                },
                {
                  id: 'system',
                  label: pickLang(lang, { ru: 'Система', en: 'System', by: 'Сістэма', de: 'System', fr: 'Système', zh: '系统' }),
                },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as FilterTab)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#ff4d4d] text-white border border-white/20 shadow-md shadow-[#ff4d4d]/20'
                        : 'text-white/75 hover:text-white hover:bg-white/10 border border-white/5 hover:border-white/15'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 max-h-[58vh] no-scrollbar">
              {loading ? (
                <div className="p-8 text-center text-white/50 text-sm flex flex-col items-center justify-center gap-2">
                  <div className="w-6 h-6 border-2 border-[#ff4d4d] border-t-transparent rounded-full animate-spin" />
                  <span>
                    {pickLang(lang, {
                      ru: 'Загрузка уведомлений...',
                      en: 'Loading notifications...',
                      by: 'Загрузка апавяшчэнняў...',
                      de: 'Benachrichtigungen werden geladen...',
                      fr: 'Chargement des notifications...',
                      zh: '正在加载通知...',
                    })}
                  </span>
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="p-10 text-center flex flex-col items-center justify-center gap-3 text-white/45">
                  <div className="w-14 h-14 rounded-3xl glass-card border border-white/15 flex items-center justify-center text-white/35">
                    <Bell size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold text-white/85 text-sm">
                      {pickLang(lang, {
                        ru: 'Нет уведомлений',
                        en: 'No notifications',
                        by: 'Няма апавяшчэнняў',
                        de: 'Keine Benachrichtigungen',
                        fr: 'Aucune notification',
                        zh: '暂无通知',
                      })}
                    </h3>
                    <p className="text-xs text-white/50 mt-1 max-w-[240px]">
                      {pickLang(lang, {
                        ru: 'Когда кто-то поставит лайк вашему посту или поделится им, вы увидите это здесь!',
                        en: 'When someone likes or shares your posts, you will see it right here!',
                        by: 'Калі нехта паставіць лайк вашаму пасту або падзеліцца ім, вы ўбачыце гэта тут!',
                        de: 'Wenn jemand Ihren Beitrag likt oder teilt, sehen Sie es hier!',
                        fr: "Lorsque quelqu'un aime ou partage vos posts, vous le verrez ici !",
                        zh: '当有人点赞或分享您的帖子时，会显示在这里！',
                      })}
                    </p>
                  </div>
                </div>
              ) : (
                filteredNotifications.map((item) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    onClick={() => handleNotificationClick(item)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative group flex items-start gap-3 overflow-hidden glass-card ${
                      !item.isRead
                        ? 'border-[#ff4d4d]/45 bg-white/[0.06] shadow-lg shadow-[#ff4d4d]/10 hover:border-[#ff4d4d]'
                        : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    {/* Actor Avatar with Action Badge */}
                    <div className="relative shrink-0 mt-0.5">
                      <img
                        src={
                          item.actorPhoto ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            item.actorName || 'User'
                          )}&background=18181b&color=fff`
                        }
                        alt={item.actorName}
                        className="w-10 h-10 shrink-0 aspect-square rounded-full border border-white/20 object-cover"
                      />
                      <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-zinc-900/90 border border-white/20 flex items-center justify-center shadow">
                        {getActionIcon(item.type)}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 pr-6">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="font-bold text-xs text-white truncate max-w-[160px]">
                          {item.actorName}
                        </span>
                        <span className="text-[10px] text-white/40">•</span>
                        <span className="text-[10px] text-white/50 shrink-0">
                          <TimeAgo date={item.createdAt} lang={lang} />
                        </span>
                      </div>

                      <p className="text-xs text-white/85 line-clamp-2 leading-relaxed break-words">
                        {item.message}
                      </p>

                      {item.postTitle && (
                        <div className="mt-2 text-[11px] font-bold text-[#ff6b6b] inline-flex items-center gap-1.5 bg-[#ff4d4d]/10 border border-[#ff4d4d]/30 px-2.5 py-1 rounded-xl max-w-full overflow-hidden shadow-sm">
                          <span className="truncate max-w-[240px]">{item.postTitle}</span>
                          <ExternalLink size={10} className="shrink-0" />
                        </div>
                      )}
                    </div>

                    {/* Unread indicator & Quick Delete */}
                    <div className="absolute right-3 top-3.5 flex flex-col items-end gap-2">
                      {!item.isRead && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[#ff4d4d] shadow-[0_0_8px_rgba(255,77,77,0.8)]" />
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNotification(item.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-white/45 hover:text-rose-400 transition-opacity rounded-lg cursor-pointer"
                        title={pickLang(lang, {
                          ru: 'Удалить',
                          en: 'Delete',
                          by: 'Выдаліць',
                          de: 'Löschen',
                          fr: 'Supprimer',
                          zh: '删除',
                        })}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
              <div className="p-3 border-t border-white/10 glass-panel rounded-b-3xl flex items-center justify-between text-xs text-white/55 px-4">
                <span className="tabular-nums">
                  {notifications.length}{' '}
                  {pickLang(lang, {
                    ru: 'уведомлений всего',
                    en: 'total',
                    by: 'апавяшчэнняў усяго',
                    de: 'insgesamt',
                    fr: 'au total',
                    zh: '条通知',
                  })}
                </span>
                <button
                  onClick={() => onMarkAllAsRead()}
                  className="text-[#ff6b6b] hover:text-white transition-colors font-bold cursor-pointer"
                >
                  {pickLang(lang, {
                    ru: 'Отметить все прочитанными',
                    en: 'Mark all as read',
                    by: 'Пазначыць усе прачытанымі',
                    de: 'Alle als gelesen markieren',
                    fr: 'Tout marquer comme lu',
                    zh: '全部标为已读',
                  })}
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
