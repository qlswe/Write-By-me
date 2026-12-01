import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Menu,
  X,
  LogOut,
  User as UserIcon,
  Globe,
  Settings,
  UserPlus,
  Bell,
  Check,
  Home,
  MessageCircle,
  BookOpen,
  FileText,
  Palette,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ProfileModal } from '../ui/ProfileModal';
import { GoogleLoginButton } from '../ui/GoogleLoginButton';
import { EmailLoginModal } from '../ui/EmailLoginModal';
import { SettingsModal, GlassMode } from '../ui/SettingsModal';
import { NotificationDrawer } from '../notifications/NotificationDrawer';
import { useNotifications } from '../../hooks/useNotifications';
import { pickLang, getLocalizedSectionLabel } from '../../utils/i18nHelpers';

interface HeaderProps {
  lang: Language;
  setLang: (lang: Language) => void;
  section: string;
  setSection: (section: any) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  navItems: readonly { id: string; label: string; icon: any }[];
  glassMode: GlassMode;
  setGlassMode: (mode: GlassMode) => void;
  isWindows?: boolean;
  role?: 'admin' | 'moderator' | 'user' | 'beta-tester';
  userAccentColor?: string;
  onUpdateUserAccentColor?: (color: string) => Promise<void>;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  section,
  setSection,
  mobileMenuOpen,
  setMobileMenuOpen,
  navItems,
  glassMode,
  setGlassMode,
  isWindows = false,
  role,
  userAccentColor,
  onUpdateUserAccentColor,
}) => {
  const t = translations[lang];
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [emailLoginModalOpen, setEmailLoginModalOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const [navScrollState, setNavScrollState] = useState({ left: false, right: false });

  const {
    notifications,
    unreadCount: notifUnreadCount,
    loading: notifLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAll: clearAllNotifications,
  } = useNotifications();

  const handleNavigateToPost = (postId: string, targetSection = 'forum') => {
    setSection(targetSection);
    setTimeout(() => {
      const el = document.getElementById(`post-${postId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      window.dispatchEvent(new CustomEvent('aha_highlight_post', { detail: { postId } }));
    }, 300);
  };

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleOpenEmailLogin = () => setEmailLoginModalOpen(true);
    window.addEventListener('openEmailLogin', handleOpenEmailLogin);
    return () => window.removeEventListener('openEmailLogin', handleOpenEmailLogin);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const updateNavScrollState = () => {
    const el = desktopNavRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setNavScrollState({
      left: el.scrollLeft > 4,
      right: maxScroll > 4 && el.scrollLeft < maxScroll - 4,
    });
  };

  useEffect(() => {
    const el = desktopNavRef.current;
    if (!el) return;

    updateNavScrollState();

    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;
      e.preventDefault();
      el.scrollLeft += delta;
      updateNavScrollState();
    };

    const ro = new ResizeObserver(() => {
      updateNavScrollState();
    });
    ro.observe(el);

    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', updateNavScrollState);

    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', updateNavScrollState);
      ro.disconnect();
    };
  }, [navItems.length, lang]);

  const scrollDesktopNav = (direction: 'left' | 'right') => {
    const el = desktopNavRef.current;
    if (!el) return;
    const step = Math.max(160, Math.round(el.clientWidth * 0.5));
    el.scrollBy({ left: direction === 'left' ? -step : step, behavior: 'smooth' });
  };

  const mobileBottomItems = [
    { id: 'home', label: t.navHome || getLocalizedSectionLabel('home', lang), icon: Home },
    { id: 'forum', label: t.navForum || getLocalizedSectionLabel('forum', lang), icon: MessageCircle },
    { id: 'canvas', label: getLocalizedSectionLabel('canvas', lang), icon: Palette },
    { id: 'theories', label: t.navTheories || getLocalizedSectionLabel('theories', lang), icon: BookOpen },
    { id: 'blog', label: t.navBlog || getLocalizedSectionLabel('blog', lang), icon: FileText },
  ];

  const secondaryNavItems = navItems.filter(
    (item) => !mobileBottomItems.some((b) => b.id === item.id)
  );

  const labelScrollLeft = pickLang(lang, {
    ru: 'Прокрутить меню влево',
    en: 'Scroll menu left',
    by: 'Пракруціць меню ўлева',
    de: 'Menü nach links scrollen',
    fr: 'Faire défiler le menu à gauche',
    zh: '向左滚动菜单',
  });
  const labelScrollRight = pickLang(lang, {
    ru: 'Прокрутить меню вправо',
    en: 'Scroll menu right',
    by: 'Пракруціць меню ўправа',
    de: 'Menü nach rechts scrollen',
    fr: 'Faire défiler le menu à droite',
    zh: '向右滚动菜单',
  });
  const labelSettings = pickLang(lang, {
    ru: 'Настройки',
    en: 'Settings',
    by: 'Налады',
    de: 'Einstellungen',
    fr: 'Paramètres',
    zh: '设置',
  });
  const labelInterfaceSettings = pickLang(lang, {
    ru: 'Настройки интерфейса',
    en: 'Interface Settings',
    by: 'Налады інтэрфейсу',
    de: 'Oberflächen-Einstellungen',
    fr: "Paramètres d'interface",
    zh: '界面设置',
  });
  const labelNotifications = pickLang(lang, {
    ru: 'Уведомления',
    en: 'Notifications',
    by: 'Апавяшчэнні',
    de: 'Benachrichtigungen',
    fr: 'Notifications',
    zh: '通知',
  });
  const labelSignIn = pickLang(lang, {
    ru: 'Вход',
    en: 'Sign In',
    by: 'Уваход',
    de: 'Anmelden',
    fr: 'Connexion',
    zh: '登录',
  });
  const labelSignInEmail = pickLang(lang, {
    ru: 'Вход по почте',
    en: 'Sign In with Email',
    by: 'Уваход па пошце',
    de: 'Mit E-Mail anmelden',
    fr: 'Connexion par e-mail',
    zh: '邮箱登录',
  });
  const labelProfile = pickLang(lang, {
    ru: 'Профиль',
    en: 'Profile',
    by: 'Профіль',
    de: 'Profil',
    fr: 'Profil',
    zh: '个人资料',
  });
  const labelMenu = pickLang(lang, {
    ru: 'Меню',
    en: 'Menu',
    by: 'Меню',
    de: 'Menü',
    fr: 'Menu',
    zh: '菜单',
  });

  return (
    <>
      <header className="sticky top-2 sm:top-3 z-50 w-full max-w-6xl mx-auto px-2 sm:px-4">
        <div className="glass-island min-h-[3.25rem] sm:h-14 px-2.5 sm:px-3.5 py-1.5 rounded-2xl flex items-center justify-between gap-2 sm:gap-3 w-full max-w-full">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setSection('home')}
            title={t.siteName}
            className="min-w-0 shrink truncate text-left text-sm min-[400px]:text-base lg:text-lg font-bold text-white tracking-tight max-w-[138px] min-[380px]:max-w-[172px] sm:max-w-[220px] md:max-w-[155px] lg:max-w-[205px] xl:max-w-none cursor-pointer hover:opacity-90 transition-opacity"
          >
            {t.siteName}
          </button>

          {/* Desktop Navigation (Scrollable with Mouse Wheel + Arrow Controls on PC) */}
          <div className="hidden md:flex items-center gap-1 min-w-0 flex-1">
            {navScrollState.left && (
              <button
                type="button"
                onClick={() => scrollDesktopNav('left')}
                aria-label={labelScrollLeft}
                className="w-7 h-7 rounded-xl glass-pill flex items-center justify-center text-white/75 hover:text-white hover:bg-white/12 transition-colors shrink-0 cursor-pointer"
              >
                <ChevronLeft size={15} />
              </button>
            )}

            <nav
              ref={desktopNavRef}
              onScroll={updateNavScrollState}
              className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {navItems.map((item) => {
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`relative flex items-center gap-1.5 px-2.5 lg:px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white/14 text-white border border-white/15'
                        : 'text-white/65 hover:text-white hover:bg-white/8 border border-transparent'
                    }`}
                  >
                    <item.icon size={15} className={isActive ? 'text-[#ff4d4d]' : 'text-white/60'} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {navScrollState.right && (
              <button
                type="button"
                onClick={() => scrollDesktopNav('right')}
                aria-label={labelScrollRight}
                className="w-7 h-7 rounded-xl glass-pill flex items-center justify-center text-white/75 hover:text-white hover:bg-white/12 transition-colors shrink-0 cursor-pointer"
              >
                <ChevronRight size={15} />
              </button>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Language Selector */}
            <div className="relative" ref={langDropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setLangOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-expanded={langOpen}
                className="min-h-[36px] sm:min-h-[40px] px-2 sm:px-2.5 flex items-center gap-1 sm:gap-1.5 rounded-xl glass-pill text-xs font-semibold text-white/85 hover:text-white transition-colors cursor-pointer"
                aria-label="Language"
              >
                <Globe size={14} className="text-[#ff4d4d] shrink-0" />
                <span>{lang.toUpperCase()}</span>
                <ChevronDown size={13} className={`text-white/55 transition-transform duration-150 ${langOpen ? 'rotate-180 text-[#ff4d4d]' : ''}`} />
              </button>

              <AnimatePresence>
                {langOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 top-full mt-2 w-48 glass-dropdown rounded-2xl p-1.5 z-[999] space-y-0.5"
                  >
                    {(['ru', 'en', 'by', 'de', 'fr', 'zh'] as Language[]).map((l) => {
                      const names: Record<Language, string> = {
                        ru: 'Русский',
                        en: 'English',
                        by: 'Беларуская',
                        de: 'Deutsch',
                        fr: 'Français',
                        zh: '中文',
                      };
                      const isSelected = lang === l;
                      return (
                        <button
                          key={l}
                          type="button"
                          onClick={() => {
                            setLang(l);
                            setLangOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-white/14 text-white'
                              : 'text-white/70 hover:text-white hover:bg-white/8'
                          }`}
                        >
                          <span>{names[l]}</span>
                          {isSelected && <Check size={14} className="text-[#ff4d4d]" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Settings */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hidden sm:flex min-w-[38px] min-h-[38px] lg:min-w-[40px] lg:min-h-[40px] items-center justify-center rounded-xl glass-pill text-white/75 hover:text-white transition-colors cursor-pointer"
              title={labelSettings}
              aria-label={labelSettings}
            >
              <Settings size={16} />
            </button>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => setNotificationDrawerOpen(true)}
              className="relative min-w-[36px] sm:min-w-[40px] min-h-[36px] sm:min-h-[40px] flex items-center justify-center rounded-xl glass-pill text-white/80 hover:text-white transition-colors cursor-pointer"
              title={labelNotifications}
              aria-label={labelNotifications}
            >
              <Bell size={16} className={notifUnreadCount > 0 ? 'text-[#ff4d4d]' : ''} />
              {notifUnreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 px-1 min-w-[16px] h-[16px] flex items-center justify-center rounded-full text-[10px] font-bold bg-[#ff4d4d] text-white tabular-nums">
                  {notifUnreadCount > 99 ? '99+' : notifUnreadCount}
                </span>
              )}
            </button>

            {/* Desktop Profile / Auth */}
            <div className="hidden md:block relative" ref={profileDropdownRef}>
              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen((prev) => !prev);
                      setLangOpen(false);
                    }}
                    aria-expanded={profileOpen}
                    className="min-h-[38px] lg:min-h-[40px] flex items-center gap-1.5 xl:gap-2 glass-pill px-2 xl:px-2.5 py-1 rounded-xl text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <img
                      src={
                        user.photoURL ||
                        `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                          user.displayName || 'User'
                        )}`
                      }
                      alt="Avatar"
                      className="w-6 h-6 rounded-full object-cover shrink-0"
                    />
                    <span className="hidden xl:inline max-w-[96px] truncate">{user.displayName}</span>
                    <ChevronDown size={13} className={`text-white/55 transition-transform duration-150 ${profileOpen ? 'rotate-180 text-[#ff4d4d]' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {profileOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.14 }}
                        className="absolute right-0 mt-2 w-60 glass-dropdown rounded-2xl p-2 z-50 space-y-1"
                      >
                        <div className="px-3 py-2 border-b border-white/10 mb-1">
                          <div className="font-semibold text-sm text-white truncate">{user.displayName}</div>
                          <div className="text-xs text-white/50 truncate">{user.email}</div>
                          {role && role !== 'user' && (
                            <div className="text-[11px] text-[#ff4d4d] font-medium mt-0.5 capitalize">{role}</div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setProfileModalOpen(true);
                            setProfileOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <UserIcon size={15} />
                          <span>{t.headerProfileSettings || labelProfile}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSettingsOpen(true);
                            setProfileOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Settings size={15} />
                          <span>{labelSettings}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setLogoutConfirmOpen(true);
                            setProfileOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:bg-red-500/15 transition-colors cursor-pointer"
                        >
                          <LogOut size={15} />
                          <span>{t.logout || 'Logout'}</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <GoogleLoginButton lang={lang} size="sm" onClick={() => setMobileMenuOpen(false)} />
                  <button
                    type="button"
                    onClick={() => setEmailLoginModalOpen(true)}
                    title={labelSignIn}
                    aria-label={labelSignIn}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 glass-pill hover:bg-white/12 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <UserPlus size={14} className="text-[#ff4d4d]" />
                    <span className="hidden xl:inline">{labelSignIn}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center rounded-xl glass-pill text-white/85 hover:text-white cursor-pointer"
              aria-label={labelMenu}
            >
              {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-[200]">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-3 bottom-3 top-20 glass-modal rounded-3xl p-4 flex flex-col gap-4 overflow-y-auto"
            >
              {/* Secondary Sections */}
              <div className="space-y-1.5">
                {secondaryNavItems.map((item) => {
                  const isActive = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#ff4d4d] text-white'
                          : 'glass-pill text-white/85 hover:text-white'
                      }`}
                    >
                      <item.icon size={18} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl glass-pill text-sm font-semibold text-white/85 hover:text-white transition-colors cursor-pointer"
                >
                  <Settings size={18} />
                  <span>{labelInterfaceSettings}</span>
                </button>
              </div>

              {/* Account Section */}
              <div className="mt-auto pt-4 border-t border-white/10 space-y-2.5">
                {user ? (
                  <>
                    <div className="flex items-center gap-3 p-3 rounded-2xl glass-panel">
                      <img
                        src={
                          user.photoURL ||
                          `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                            user.displayName || 'User'
                          )}`
                        }
                        alt="Avatar"
                        className="w-11 h-11 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-white truncate">{user.displayName}</div>
                        <div className="text-xs text-white/55 truncate">{user.email}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileModalOpen(true);
                          setMobileMenuOpen(false);
                        }}
                        className="min-h-[44px] flex items-center justify-center gap-2 glass-pill rounded-xl text-xs font-semibold text-white cursor-pointer"
                      >
                        <UserIcon size={15} />
                        <span>{labelProfile}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setLogoutConfirmOpen(true);
                          setMobileMenuOpen(false);
                        }}
                        className="min-h-[44px] flex items-center justify-center gap-2 glass-pill rounded-xl text-xs font-semibold text-red-400 cursor-pointer"
                      >
                        <LogOut size={15} />
                        <span>{t.logout || 'Logout'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEmailLoginModalOpen(true);
                        setMobileMenuOpen(false);
                      }}
                      className="w-full min-h-[48px] flex items-center justify-center gap-2 glass-pill rounded-2xl text-sm font-semibold text-white cursor-pointer"
                    >
                      <UserPlus size={18} />
                      <span>{labelSignInEmail}</span>
                    </button>
                    <GoogleLoginButton
                      lang={lang}
                      className="w-full"
                      onClick={() => setMobileMenuOpen(false)}
                    />
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Android 12+ Mobile Bottom Navigation Bar */}
      {!mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] pointer-events-none"
        >
          <div className="glass-island rounded-2xl h-16 grid grid-cols-5 items-center px-1 pointer-events-auto">
            {mobileBottomItems.map((item) => {
              const isActive = section === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className="relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none"
                >
                  <div
                    className={`relative px-3.5 py-1 rounded-full transition-colors ${
                      isActive ? 'bg-white/14 text-white' : 'text-white/60'
                    }`}
                  >
                    <Icon size={19} className={isActive ? 'text-[#ff4d4d]' : ''} />
                  </div>
                  <span
                    className={`text-[10px] font-medium truncate max-w-[64px] ${
                      isActive ? 'text-white' : 'text-white/55'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <ConfirmModal
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={logout}
        title={t.confirmLogoutTitle || 'Log Out'}
        message={t.confirmLogoutMessage || 'Are you sure you want to log out?'}
        confirmText={t.logout || 'Logout'}
        cancelText={t.cancelBtn || 'Cancel'}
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
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lang={lang}
        glassMode={glassMode}
        setGlassMode={setGlassMode}
        isWindows={isWindows}
        userAccentColor={userAccentColor}
        onUpdateUserAccentColor={onUpdateUserAccentColor}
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
