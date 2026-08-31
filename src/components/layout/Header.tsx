import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, X, LogIn, LogOut, User as UserIcon, Bookmark, Trash2, Zap, ZapOff, Globe, Mail, Settings, Sparkles, RotateCw, Terminal, Smartphone, UserPlus, Bell, Target, Flame, Check, Radio, Award } from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { usePerfLogger } from '../../utils/logger';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ProfileModal } from '../ui/ProfileModal';
import { GoogleLoginButton } from '../ui/GoogleLoginButton';
import { EmailLoginModal } from '../ui/EmailLoginModal';
import { PwaInstallModal } from '../ui/PwaInstallModal';
import { TelegramButton } from '../ui/TelegramButton';
import { IPv6Modal } from '../ui/IPv6Modal';
import { AhaProtocolModal } from '../ui/AhaProtocolModal';
import { AhaEmbeddedBrowserModal } from '../ui/AhaEmbeddedBrowserModal';
import { NotificationDrawer } from '../notifications/NotificationDrawer';
import { useNotifications } from '../../hooks/useNotifications';
import { usePWA } from '../../hooks/usePWA';
import { useGamification } from '../../hooks/useGamification';
import { GamificationAvatarBadge } from '../gamification/GamificationAvatarBadge';
import { sdk } from '../../sdk';

interface HeaderProps {
  lang: Language;
  setLang: (lang: Language) => void;
  section: string;
  setSection: (section: any) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  navItems: readonly { id: string; label: string; icon: any }[];
  favorites: string[];
  clearFavorites: () => void;
  lowPerfMode?: boolean;
  toggleLowPerfMode?: () => void;
  role?: 'admin' | 'moderator' | 'user' | 'beta-tester';
  unreadCount?: number;
  onToggleConsole?: () => void;
  isConsoleOpen?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  section,
  setSection,
  mobileMenuOpen,
  setMobileMenuOpen,
  navItems,
  favorites,
  clearFavorites,
  lowPerfMode,
  toggleLowPerfMode,
  role,
  unreadCount = 0,
  onToggleConsole,
  isConsoleOpen = false
}) => {
  const t = translations[lang];
  const { user, loginWithGoogle, logout } = useAuth();
  const { canInstall, isInstalled, installPWA } = usePWA();
  const [profileOpen, setProfileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [emailLoginModalOpen, setEmailLoginModalOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [pwaModalOpen, setPwaModalOpen] = useState(false);
  const [ipv6ModalOpen, setIpv6ModalOpen] = useState(false);
  const [ahaProtocolModalOpen, setAhaProtocolModalOpen] = useState(false);
  const [embeddedBrowserOpen, setEmbeddedBrowserOpen] = useState(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);

  const {
    notifications,
    unreadCount: notifUnreadCount,
    loading: notifLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAll: clearAllNotifications
  } = useNotifications();

  const {
    badgeCount: gamificationBadgeCount,
    unclaimedCount: gamificationUnclaimed,
    points: gamificationPoints,
    level: gamificationLevel,
    claimAll: claimAllGamification
  } = useGamification();

  const handleNavigateToPost = (postId: string, targetSection = 'forum') => {
    setSection(targetSection);
    setTimeout(() => {
      const el = document.getElementById(`post-${postId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      window.dispatchEvent(new CustomEvent('aha_highlight_post', { detail: { postId } }));
    }, 350);
  };
  const { trackRender } = usePerfLogger('Header');
  trackRender();

  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (navRef.current) {
      const activeItem = navRef.current.querySelector(`[data-active="true"]`);
      if (activeItem) {
        activeItem.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center'
        });
      }
    }
  }, [section]);

  useEffect(() => {
    if (mobileMenuOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';

      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.width = '';
        document.body.style.overflow = '';
        document.body.style.touchAction = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleOpenEmailLogin = () => {
      setEmailLoginModalOpen(true);
    };
    const handleOpenBrowser = () => {
      setEmbeddedBrowserOpen(true);
    };
    window.addEventListener('openEmailLogin', handleOpenEmailLogin);
    window.addEventListener('openAhaBrowser', handleOpenBrowser);
    return () => {
      window.removeEventListener('openEmailLogin', handleOpenEmailLogin);
      window.removeEventListener('openAhaBrowser', handleOpenBrowser);
    };
  }, []);

  return (
    <>
      <header className="sticky top-2 sm:top-3 z-50 w-full max-w-7xl mx-auto px-2 sm:px-4 pointer-events-auto">
        <div className="glass-island px-3 sm:px-5 h-14 sm:h-16 rounded-2xl sm:rounded-full border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1.5px_1px_rgba(255,255,255,0.35)] flex items-center justify-between gap-2 box-border transition-all">
          <h1
            onClick={() => setSection('home')}
            className="text-base sm:text-xl md:text-2xl font-black text-white tracking-tighter shrink flex items-center gap-1.5 sm:gap-2 cursor-pointer select-none group min-w-0"
          >
            <motion.div
              whileHover={{ rotate: 180, scale: 1.2 }}
              whileTap={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 300, damping: 15 }}
              className="shrink-0"
            >
              <Zap className="text-[#e04343] fill-[#e04343] transition-all group-hover:drop-shadow-[0_0_15px_rgba(224,67,67,0.9)]" size={22} />
            </motion.div>
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-white via-gray-100 to-[#e04343] truncate font-black tracking-tight group-hover:drop-shadow-[0_0_12px_rgba(224,67,67,0.4)] transition-all">
              {t.siteName}
            </span>
          </h1>

          {/* Desktop & Tablet Nav */}
          <nav
            ref={navRef}
            className="hidden md:flex items-center gap-1.5 glass-island p-1.5 rounded-full border border-white/15 overflow-x-auto no-scrollbar scroll-smooth shadow-inner"
          >
            {navItems.map(item => {
              const isActive = section === item.id;
              return (
                <motion.button
                  key={item.id}
                  data-active={isActive}
                  onClick={() => {
                    setSection(item.id);
                    if (item.id === 'browser') {
                      setEmbeddedBrowserOpen(true);
                    }
                  }}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className={`relative flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-black tracking-wide transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'text-[#15101e] shadow-md'
                      : 'glass-pill text-white/90 hover:text-white hover:border-white/40 shadow-sm'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeNavTab"
                      className="absolute inset-0 bg-[#e04343] rounded-full shadow-[0_0_20px_rgba(224,67,67,0.4)] border border-white/40"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-1.5">
                    <item.icon size={15} className={`shrink-0 ${isActive ? 'text-[#15101e]' : 'text-white/90'}`} />
                    <span>{item.label}</span>
                    {item.id === 'chats' && unreadCount > 0 && (
                      <motion.span
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ repeat: Infinity, duration: 2 }}
                        className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none transition-colors ${
                          isActive
                            ? 'bg-[#15101e] text-[#e04343]'
                            : 'bg-[#e04343] text-white shadow-[0_0_8px_rgba(224,67,67,0.4)]'
                        }`}
                      >
                        {unreadCount}
                      </motion.span>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 ml-auto">
            {/* Custom Language Selector */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setLangOpen(!langOpen)}
                className="flex items-center gap-2 glass-pill border border-white/15 hover:border-[#e04343] text-gray-200 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all uppercase tracking-wider group cursor-pointer shrink-0 shadow-sm active:scale-95"
              >
                <Globe size={14} className="text-[#e04343] transition-transform group-hover:rotate-12 shrink-0" />
                <span>{lang.toUpperCase()}</span>
              </button>

              <AnimatePresence>
                {langOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 8 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    className="absolute right-0 top-full mt-2.5 w-64 max-w-[calc(100vw-1.5rem)] glass-panel rounded-2xl shadow-2xl overflow-hidden z-[999] p-3 border border-white/20 backdrop-blur-2xl"
                  >
                    <div className="px-3.5 py-2 mb-2 border-b border-white/10 flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-white/60">
                      <span className="flex items-center gap-2">
                        <Globe size={13} className="text-[#e04343]" />
                        Language / Язык
                      </span>
                      <span className="font-mono text-white/50 bg-white/5 px-2 py-0.5 rounded-md border border-white/10">{lang.toUpperCase()}</span>
                    </div>

                    <div className="flex flex-col gap-2">
                      {(['ru', 'en', 'by', 'de', 'fr', 'zh'] as Language[]).map(l => {
                        const langLabels: Record<Language, { name: string; code: string; nativeDesc: string }> = {
                          ru: { name: 'Русский', code: 'RU', nativeDesc: 'Russian' },
                          en: { name: 'English', code: 'EN', nativeDesc: 'English' },
                          by: { name: 'Беларуская', code: 'BY', nativeDesc: 'Belarusian' },
                          de: { name: 'Deutsch', code: 'DE', nativeDesc: 'German' },
                          fr: { name: 'Français', code: 'FR', nativeDesc: 'French' },
                          zh: { name: '中文', code: 'ZH', nativeDesc: 'Chinese' }
                        };
                        const isSelected = lang === l;
                        return (
                          <button
                            key={l}
                            type="button"
                            onClick={() => { setLang(l); setLangOpen(false); }}
                            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all cursor-pointer flex items-center justify-between group ${
                              isSelected
                                ? 'bg-gradient-to-r from-red-600 to-[#e04343] text-white shadow-lg shadow-red-600/30'
                                : 'text-gray-300 hover:text-white hover:bg-white/10 glass-pill border border-transparent hover:border-white/10'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className={`text-[10px] font-black font-mono w-8 h-5 rounded-md flex items-center justify-center tracking-wider transition-colors ${
                                isSelected ? 'bg-black/30 text-white shadow-inner' : 'bg-white/10 text-white/70 group-hover:bg-white/20 group-hover:text-white'
                              }`}>
                                {langLabels[l].code}
                              </span>
                              <span className="font-bold text-sm tracking-tight">{langLabels[l].name}</span>
                            </div>
                            {isSelected && <Check size={16} className="text-white shrink-0 stroke-[2.5]" />}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              onClick={() => sdk.reloadApp()}
              className="hidden md:flex items-center justify-center p-2 rounded-xl border bg-white/5 border-white/10 text-gray-300 hover:text-[#ff4d4d] hover:border-[#ff4d4d]/40 transition-all duration-300 active:scale-95 shadow-md"
              title={lang === 'ru' ? "Обновить сайт вручную (очистить кэш)" : "Force reload & clear cache"}
            >
              <RotateCw size={14} className="text-[#ff4d4d]" />
            </button>

            {/* Notification Shade Bell Button (Desktop) */}
            <button
              onClick={() => setNotificationDrawerOpen(true)}
              className={`hidden md:flex relative items-center justify-center p-2 rounded-xl border transition-all duration-300 active:scale-95 shadow-md cursor-pointer ${
                notifUnreadCount > 0
                  ? 'bg-[#ff4d4d]/10 border-[#ff4d4d]/50 text-[#ff4d4d] hover:bg-[#ff4d4d]/20 shadow-[0_0_12px_rgba(255,77,77,0.2)]'
                  : 'glass-pill border-white/10 text-white/80 hover:text-white hover:border-white/30'
              }`}
              title={lang === 'ru' ? "Шторка уведомлений (Активность постов)" : "Notification Shade (Post Activity)"}
            >
              <Bell size={16} className={notifUnreadCount > 0 ? "text-[#ff4d4d]" : ""} />
              {notifUnreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.2 min-w-[18px] h-[18px] flex items-center justify-center rounded-full text-[10px] font-black bg-[#ff4d4d] text-white shadow-[0_0_8px_rgba(255,77,77,0.8)]">
                  {notifUnreadCount > 99 ? '99+' : notifUnreadCount}
                </span>
              )}
            </button>

            <div className="hidden lg:block relative">
              {user ? (
                <div className="relative">
                  <button
                    onClick={() => setProfileOpen(!profileOpen)}
                    className="relative flex items-center gap-2.5 glass-pill border border-white/10 hover:border-[#e04343] text-gray-200 px-3 py-1.5 rounded-2xl text-xs font-bold transition-all group cursor-pointer"
                  >
                    <div className="relative">
                      <img src={user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.displayName || 'User')}`} alt="Avatar" className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 aspect-square rounded-full border border-white/20 object-cover" />
                      <GamificationAvatarBadge
                        lang={lang}
                        size="sm"
                        position="top-right"
                        onOpenChallenges={() => {
                          setSection('warp');
                          setProfileOpen(false);
                        }}
                      />
                    </div>
                    <span className="max-w-[100px] truncate font-bold text-white group-hover:text-[#e04343] transition-colors">{user.displayName}</span>
                    <div className="flex items-center gap-1 glass-pill px-2 py-0.5 rounded-lg text-[11px] font-black text-yellow-300 border border-yellow-500/30">
                      <span>{gamificationPoints}</span>
                      <Sparkles size={10} className="text-yellow-400 shrink-0" />
                    </div>
                  </button>

                  <AnimatePresence>
                    {profileOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute right-0 mt-2 w-72 glass-dropdown border border-white/15 rounded-3xl shadow-2xl overflow-hidden z-50 p-1"
                      >
                        <div className="p-4 border-b border-white/10 rounded-2xl bg-white/5 backdrop-blur-md">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="relative">
                              <img src={user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=1c1528&color=fff`} alt="Avatar" className="w-12 h-12 shrink-0 aspect-square rounded-full border border-white/20 object-cover" />
                              <GamificationAvatarBadge
                                lang={lang}
                                size="md"
                                position="top-right"
                                onOpenChallenges={() => {
                                  setSection('warp');
                                  setProfileOpen(false);
                                }}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-white truncate">{user.displayName}</div>
                              <div className="text-xs text-gray-400 truncate">{user.email}</div>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <div className="px-2 py-0.5 bg-gradient-to-r from-purple-500/20 to-pink-500/20 text-pink-300 border border-pink-500/30 rounded-md text-[10px] font-black uppercase">
                                  Ур. {gamificationLevel}
                                </div>
                                {role && role !== 'user' && (
                                  <div className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                                    role === 'admin' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                                  }`}>
                                    {role}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Interactive Gamification Points & Challenges Quick Card */}
                          <div className="mt-3 p-2.5 rounded-2xl glass-pill border border-white/10 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="p-1.5 rounded-xl bg-[#e04343]/20 text-[#e04343]">
                                <Sparkles size={14} className="animate-pulse" />
                              </div>
                              <div>
                                <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">Звёздный Нефрит</div>
                                <div className="text-sm font-black text-yellow-300 flex items-center gap-1">
                                  <span>{gamificationPoints}</span>
                                  <Sparkles size={11} className="text-yellow-400" />
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSection('warp');
                                setProfileOpen(false);
                              }}
                              className="px-2.5 py-1.5 bg-[#e04343] hover:bg-[#ff5252] text-white rounded-xl text-xs font-black tracking-wide transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-1"
                            >
                              <span>{gamificationUnclaimed > 0 ? `Забрать (${gamificationUnclaimed})` : 'Задания'}</span>
                            </button>
                          </div>
                        </div>
                        <div className="p-4">
                          <div className="flex items-start gap-2 text-sm text-gray-300 mb-4">
                            <UserIcon size={16} className="text-[#e04343] shrink-0 mt-0.5" />
                            <div>
                              <div className="font-bold text-white mb-1">{t.headerProfileInfo || "Profile Information"}</div>
                              <p className="text-xs text-gray-400 leading-relaxed">
                                {t.profileDesc || "Your language preferences and favorite articles are stored here. They sync across your devices."}
                              </p>
                            </div>
                          </div>

                          <button
                            onClick={() => { setProfileModalOpen(true); setProfileOpen(false); }}
                            className="w-full flex items-center justify-center gap-2 glass-pill hover:bg-white/15 text-white border border-white/10 hover:border-[#e04343] px-3 py-2 rounded-xl text-xs font-bold transition-colors mb-2 cursor-pointer"
                          >
                            <UserIcon size={15} />
                            {t.headerProfileSettings}
                          </button>

                          <button
                            onClick={() => { setSection('sdk'); setProfileOpen(false); }}
                            className="w-full flex items-center justify-center gap-2 bg-[#15101e] hover:bg-[#3d2b4f] text-white border border-[#3d2b4f] hover:border-[#ff4d4d] px-3 py-2 rounded-lg text-sm font-medium transition-colors mb-2"
                          >
                            <Settings size={16} />
                            {t.sdkSettings || "Настройки SDK"}
                          </button>

                          <button
                            onClick={() => { setSection('ai'); setProfileOpen(false); }}
                            className="w-full flex items-center justify-center gap-2 bg-[#15101e] hover:bg-[#3d2b4f] text-[#ff4d4d] border border-[#3d2b4f] hover:border-[#ff4d4d] px-3 py-2 rounded-lg text-sm font-medium transition-colors mb-2"
                          >
                            <Sparkles size={16} />
                            {t.sdkMinistryPanel || "ИИшка / Aha AI"}
                          </button>

                          <button
                            onClick={() => { setLogoutConfirmOpen(true); setProfileOpen(false); }}
                            className="w-full flex items-center justify-center gap-2 bg-[#15101e] hover:bg-red-500/20 text-red-400 hover:text-red-300 border border-[#3d2b4f] hover:border-red-500/50 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                          >
                            <LogOut size={16} />
                            {t.logout || "Logout"}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <GoogleLoginButton lang={lang} size="sm" onClick={() => setMobileMenuOpen(false)} />
                  <button
                    onClick={() => setEmailLoginModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 glass-pill hover:bg-[#ff4d4d] text-white hover:text-[#15101e] border border-white/20 hover:border-[#ff4d4d] rounded-xl font-black uppercase tracking-wider text-[11px] transition-all active:scale-95 cursor-pointer shadow-md h-[38px] group"
                    title={t.headerLoginEmail}
                  >
                    <UserPlus size={14} className="text-[#ff4d4d] group-hover:text-[#15101e] transition-colors" />
                    <span>{lang === 'ru' ? 'Вход' : 'Sign In'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Notification Shade Bell Button */}
            <button
              onClick={() => setNotificationDrawerOpen(true)}
              className={`md:hidden relative p-2 rounded-xl border transition-all duration-300 active:scale-95 cursor-pointer shrink-0 ${
                notifUnreadCount > 0
                  ? 'bg-[#ff4d4d]/10 border-[#ff4d4d]/50 text-[#ff4d4d]'
                  : 'bg-[#15101e] border-[#3d2b4f]/60 text-gray-300 hover:text-[#ff4d4d]'
              }`}
              title={lang === 'ru' ? "Шторка уведомлений" : "Notifications"}
            >
              <Bell size={20} className={notifUnreadCount > 0 ? "text-[#ff4d4d]" : ""} />
              {notifUnreadCount > 0 && (
                <span className="absolute -top-1 -right-1 px-1 min-w-[16px] h-[16px] flex items-center justify-center rounded-full text-[9px] font-black bg-[#ff4d4d] text-white shadow-[0_0_6px_rgba(255,77,77,0.8)]">
                  {notifUnreadCount > 99 ? '99+' : notifUnreadCount}
                </span>
              )}
            </button>

            <button
              className="md:hidden p-2 text-gray-300 hover:text-[#ff4d4d] shrink-0"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X size={26} /> : <Menu size={26} />}
            </button>
          </div>
        </div>

      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="md:hidden fixed top-20 inset-x-3 bottom-3 z-[200] glass-modal p-4 sm:p-5 pb-8 flex flex-col overflow-y-auto overflow-x-hidden box-border border border-white/20 shadow-2xl rounded-3xl overscroll-contain scroll-smooth"
          >
            <div className="flex flex-col gap-2 flex-1 shrink-0">
              {navItems.map(item => {
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSection(item.id);
                      if (item.id === 'browser') {
                        setEmbeddedBrowserOpen(true);
                      }
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center justify-between p-3.5 rounded-2xl text-base font-bold w-full transition-all cursor-pointer border ${
                      isActive
                        ? 'bg-[#e04343] text-white border-white/30 shadow-lg shadow-[#e04343]/30'
                        : 'glass-pill text-white hover:text-white hover:border-white/40 hover:bg-white/20 shadow-md'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon size={20} className={isActive ? 'text-white' : 'text-white/80'} />
                      <span className="tracking-tight">{item.label}</span>
                    </div>
                    {item.id === 'chats' && unreadCount > 0 && (
                      <span className="bg-[#e04343] text-white font-black text-xs px-2.5 py-0.5 rounded-full shadow-md">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-4 sm:p-6 border-t border-white/10 mt-auto shrink-0 flex flex-col gap-4">
              <div className="flex flex-col gap-3 p-4.5 glass-panel rounded-2xl border border-white/15 backdrop-blur-xl shadow-lg">
                <div className="flex items-center justify-between text-xs font-bold text-white/80">
                  <div className="flex items-center gap-2">
                    <Globe size={15} className="text-[#e04343]" />
                    <span>{lang === 'ru' ? 'Язык интерфейса' : 'Interface Language'}</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-white/50 bg-white/5 px-2 py-0.5 rounded border border-white/10 uppercase">{lang}</span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['ru', 'en', 'by', 'de', 'fr', 'zh'] as Language[]).map(l => {
                    const names: Record<Language, { label: string; sub: string }> = {
                      ru: { label: 'Русский', sub: 'RU' },
                      en: { label: 'English', sub: 'EN' },
                      by: { label: 'Беларуская', sub: 'BY' },
                      de: { label: 'Deutsch', sub: 'DE' },
                      fr: { label: 'Français', sub: 'FR' },
                      zh: { label: '中文', sub: 'ZH' }
                    };
                    const isSel = lang === l;
                    return (
                      <button
                        key={l}
                        onClick={() => setLang(l)}
                        className={`py-3 px-2 rounded-xl text-xs font-bold tracking-tight transition-all cursor-pointer border flex flex-col items-center justify-center gap-1 active:scale-95 ${
                          isSel
                            ? 'bg-gradient-to-br from-red-600 to-[#e04343] text-white border-white/30 shadow-md shadow-red-600/30 font-black'
                            : 'glass-pill text-white/80 border-white/10 hover:border-white/25 hover:bg-white/15 hover:text-white'
                        }`}
                      >
                        <span className="text-[11px] font-mono font-extrabold uppercase">{names[l].sub}</span>
                        <span className="text-[10px] opacity-90 font-medium truncate max-w-full">{names[l].label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Actions Grid for Mobile */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setIpv6ModalOpen(true); setMobileMenuOpen(false); }}
                  className="flex items-center justify-center gap-2 glass-pill border border-emerald-500/30 text-emerald-300 p-3 rounded-2xl text-xs font-bold hover:bg-emerald-500/10 transition-all cursor-pointer"
                >
                  <Globe size={16} className="text-emerald-400" />
                  <span>IPv6 Центр</span>
                </button>

                <button
                  onClick={() => { setAhaProtocolModalOpen(true); setMobileMenuOpen(false); }}
                  className="flex items-center justify-center gap-2 glass-pill border border-[#e04343]/30 text-[#e04343] p-3 rounded-2xl text-xs font-bold hover:bg-[#e04343]/10 transition-all cursor-pointer"
                >
                  <Zap size={16} className="text-[#e04343]" />
                  <span>AHA Protocol</span>
                </button>

                <button
                  onClick={() => { setEmbeddedBrowserOpen(true); setMobileMenuOpen(false); }}
                  className="flex items-center justify-center gap-2 glass-pill border border-purple-500/30 text-purple-300 p-3 rounded-2xl text-xs font-bold hover:bg-purple-500/10 transition-all cursor-pointer"
                >
                  <Globe size={16} className="text-purple-400" />
                  <span>{lang === 'ru' ? 'Браузер' : 'Browser'}</span>
                </button>

                <button
                  onClick={() => { setPwaModalOpen(true); setMobileMenuOpen(false); }}
                  className="flex items-center justify-center gap-2 glass-pill border border-cyan-500/30 text-cyan-300 p-3 rounded-2xl text-xs font-bold hover:bg-cyan-500/10 transition-all cursor-pointer"
                >
                  <Smartphone size={16} className="text-cyan-400" />
                  <span>{lang === 'ru' ? 'EXE, APK & App' : 'EXE, APK & App'}</span>
                </button>

                {onToggleConsole && (
                  <button
                    onClick={() => { onToggleConsole(); setMobileMenuOpen(false); }}
                    className="flex items-center justify-center gap-2 glass-pill border border-white/10 text-gray-200 p-3 rounded-2xl text-xs font-bold hover:text-[#e04343] hover:border-[#e04343] transition-all cursor-pointer"
                  >
                    <Terminal size={16} className="text-[#e04343]" />
                    <span>{lang === 'ru' ? 'Консоль' : 'Console'}</span>
                  </button>
                )}

                <button
                  onClick={() => { sdk.reloadApp(); setMobileMenuOpen(false); }}
                  className="flex items-center justify-center gap-2 glass-pill border border-white/10 text-gray-200 p-3 rounded-2xl text-xs font-bold hover:text-[#e04343] hover:border-[#e04343] transition-all cursor-pointer"
                >
                  <RotateCw size={16} className="text-[#e04343]" />
                  <span>{lang === 'ru' ? 'Обновить' : 'Reload'}</span>
                </button>
              </div>

              {user ? (
                <>
                  <div className="flex items-center gap-3 glass-panel p-3.5 rounded-2xl border border-white/10 relative">
                    <div className="relative shrink-0">
                      <img src={user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.displayName || 'User')}`} alt="Avatar" className="w-12 h-12 shrink-0 aspect-square rounded-full border border-white/20 object-cover" />
                      <GamificationAvatarBadge
                        lang={lang}
                        size="md"
                        position="top-right"
                        onOpenChallenges={() => {
                          setSection('warp');
                          setMobileMenuOpen(false);
                        }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-white font-bold truncate">{user.displayName}</div>
                      <div className="text-xs text-gray-400 truncate">{user.email}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-purple-500/20 text-pink-300 border border-pink-500/30">
                          Ур. {gamificationLevel}
                        </span>
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 flex items-center gap-1">
                          <span>{gamificationPoints}</span>
                          <Sparkles size={10} className="text-yellow-400" />
                        </span>
                        {role && role !== 'user' && (
                          <div className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                            role === 'admin' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                          }`}>
                            {role}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-sm text-gray-300 glass-pill p-3.5 rounded-2xl border border-white/10">
                    <div className="font-bold text-[#e04343] mb-1">{t.headerProfileInfo || "Profile Information"}</div>
                    <p className="text-xs opacity-80">{t.profileDesc || "Your language preferences and favorite articles are stored here. They sync across your devices."}</p>
                  </div>

                  <button
                    onClick={() => { setProfileModalOpen(true); setMobileMenuOpen(false); }}
                    className="w-full flex items-center justify-center gap-2 glass-pill hover:bg-white/15 text-white border border-white/10 px-4 py-3 rounded-2xl font-bold transition-colors cursor-pointer"
                  >
                    <UserIcon size={18} />
                    {t.headerProfileSettings}
                  </button>

                  <button
                    onClick={() => { setLogoutConfirmOpen(true); setMobileMenuOpen(false); }}
                    className="w-full flex items-center justify-center gap-2 glass-pill hover:bg-red-500/20 text-red-400 border border-red-500/20 px-4 py-3 rounded-2xl font-bold transition-colors cursor-pointer"
                  >
                    <LogOut size={18} />
                    {t.logout || "Logout"}
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => { setEmailLoginModalOpen(true); setMobileMenuOpen(false); }}
                    className="w-full flex items-center justify-center gap-3 glass-pill border border-white/20 hover:border-white/40 text-white px-4 py-4 rounded-2xl font-black transition-all active:scale-95 mb-3 cursor-pointer shadow-lg"
                  >
                    <UserPlus size={20} className="text-white/80" />
                    <span>{lang === 'ru' ? 'Регистрация и Вход по Почте' : 'Sign Up / Sign In (Email)'}</span>
                  </button>
                  <GoogleLoginButton lang={lang} className="w-full" onClick={() => setMobileMenuOpen(false)} />
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <ConfirmModal
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={logout}
        title={t.confirmLogoutTitle || "Log Out"}
        message={t.confirmLogoutMessage || "Are you sure you want to log out?"}
        confirmText={t.logout || "Logout"}
        cancelText={t.cancelBtn || "Cancel"}
        isDestructive={true}
      />
      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        lang={lang}
      />
      <EmailLoginModal
        isOpen={emailLoginModalOpen}
        onClose={() => setEmailLoginModalOpen(false)}
        lang={lang}
      />
      <PwaInstallModal
        isOpen={pwaModalOpen}
        onClose={() => setPwaModalOpen(false)}
        lang={lang}
      />
      <IPv6Modal
        isOpen={ipv6ModalOpen}
        onClose={() => setIpv6ModalOpen(false)}
        lang={lang}
      />
      <AhaProtocolModal
        isOpen={ahaProtocolModalOpen}
        onClose={() => setAhaProtocolModalOpen(false)}
        lang={lang}
      />
      <AhaEmbeddedBrowserModal
        isOpen={embeddedBrowserOpen}
        onClose={() => setEmbeddedBrowserOpen(false)}
        lang={lang}
      />
      <NotificationDrawer
        isOpen={notificationDrawerOpen}
        onClose={() => setNotificationDrawerOpen(false)}
        notifications={notifications}
        unreadCount={notifUnreadCount}
        loading={notifLoading}
        onMarkAsRead={markAsRead}
        onMarkAllAsRead={markAllAsRead}
        onDeleteNotification={deleteNotification}
        onClearAll={clearAllNotifications}
        lang={lang}
        onNavigateToPost={handleNavigateToPost}
      />
    </>
  );
};
