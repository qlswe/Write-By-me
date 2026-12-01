import React, { useState, useEffect, useLayoutEffect, useRef, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen,
  FileText,
  Home,
  Ticket,
  RefreshCw,
  User,
  MessageCircle,
  ServerCrash,
  Edit,
  Save,
  X,
  Shield,
  ChevronRight,
  Palette,
  BarChart2,
} from 'lucide-react';
import { doc, onSnapshot, setDoc, getDoc, enableNetwork } from 'firebase/firestore';
import { db } from './firebase';
import { logger } from './utils/logger';
import { handleFirestoreError, OperationType } from './utils/errorHandlers';
import { vercelFallback } from './utils/vercelFallback';
import { Starfield } from './components/Starfield';
import { Language, translations } from './data/translations';
import { useAuth } from './hooks/useAuth';
import { useUserData } from './hooks/useUserData';
import { useContent } from './hooks/useContent';
import { useTranslation } from 'react-i18next';
import { applyPrimaryAccentColor } from './utils/theme';
import { initPageVisibilityOptimizer } from './utils/performanceOptimizer';
import { applyFontSizeToDocument } from './hooks/useFontSize';
import { safeStorage } from './utils/securityStorage';
import { sanitizeFeedback } from './utils/sanitizer';
import { logUserTelemetry } from './utils/telemetry';
import { pickLang, getLocalizedSectionLabel } from './utils/i18nHelpers';

import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { ProfileModal } from './components/ui/ProfileModal';
import { ContentModal, ContentModalPayload } from './components/ui/ContentModal';
import { FeedbackModal } from './components/ui/FeedbackModal';
import { GlassMode } from './components/ui/SettingsModal';
import { TheoryEditor } from './components/sections/TheoryEditor';
import { BlogEditor } from './components/sections/BlogEditor';
import { EventEditor } from './components/sections/EventEditor';
import { PromoEditor } from './components/sections/PromoEditor';
import { UserData } from './hooks/useUsers';
import { MaintenanceScreen } from './components/ui/MaintenanceScreen';
import { BroadcastBanner } from './components/ui/BroadcastBanner';
import { SafeHtml } from './components/security/AhaSecurity';
import { PullToRefresh } from './components/ui/PullToRefresh';
import { Changelog } from './components/ui/Changelog';

import { TheoriesSection } from './components/sections/TheoriesSection';
import { BlogSection } from './components/sections/BlogSection';
import { PromoSection } from './components/sections/PromoSection';
import { UsersList } from './components/admin/UsersList';
import { ForumSection } from './components/sections/ForumSection';
import { CanvasSection } from './components/sections/CanvasSection';
import { TelemetrySection } from './components/sections/TelemetrySection';

type Section = 'home' | 'forum' | 'canvas' | 'theories' | 'blog' | 'promo' | 'users' | 'telemetry';

export default function App() {
  const { user, loading: authLoading, error: authError, isBlocked, deviceId } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [section, setSection] = useState<Section>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalContent, setModalContent] = useState<ContentModalPayload | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const {
    favorites,
    toggleFavorite,
    lang,
    updateLang,
    lowPerfMode,
    isDataLoaded,
    role,
    primaryAccentColor,
    updatePrimaryAccentColor,
  } = useUserData('ru');

  const [isWindows] = useState(() =>
    typeof navigator !== 'undefined' && /Win/i.test(navigator.platform || navigator.userAgent || '')
  );

  const [glassMode, setGlassModeState] = useState<GlassMode>(() => {
    const saved = safeStorage.getItem('aha_glass_mode');
    if (saved === 'auto' || saved === 'legacy' || saved === 'off') return saved;
    return 'auto';
  });

  const setGlassMode = (mode: GlassMode) => {
    const next = isWindows ? 'auto' : mode;
    setGlassModeState(next);
    safeStorage.setItem('aha_glass_mode', next);
  };

  const effectiveGlassMode: GlassMode = isWindows ? 'auto' : glassMode;
  const effectiveLowPerf = !isWindows && (effectiveGlassMode === 'off' || (lowPerfMode && !safeStorage.getItem('aha_glass_mode')));

  const {
    theories,
    blogPosts,
    events,
    promoCodes,
    isLoadingTheories,
    isLoadingBlog,
    refreshContent,
  } = useContent();

  const { i18n } = useTranslation();

  useEffect(() => {
    if (authError) setToast(authError);
  }, [authError]);

  useLayoutEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.removeProperty('overflow');
      document.body.style.removeProperty('pointer-events');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [section]);

  useEffect(() => {
    if (i18n.language !== lang) {
      i18n.changeLanguage(lang);
    }
  }, [lang, i18n]);

  useEffect(() => {
    const savedFont = safeStorage.getItem('aha_reading_font_size');
    if (savedFont) {
      const parsed = parseInt(savedFont, 10);
      if (!isNaN(parsed) && parsed >= 80 && parsed <= 150) {
        applyFontSizeToDocument(parsed);
      }
    }
  }, []);

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<'bug' | 'suggestion'>('bug');
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackImage, setFeedbackImage] = useState<string | null>(null);

  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  const [theoryCategory, setTheoryCategory] = useState('all');
  const [theorySearch, setTheorySearch] = useState('');
  const [blogCategory, setBlogCategory] = useState('all');
  const [blogSearch, setBlogSearch] = useState('');

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceReason, setMaintenanceReason] = useState('');
  const [maintenanceUpdatedAt, setMaintenanceUpdatedAt] = useState<number | undefined>(undefined);
  const [offlineMode, setOfflineMode] = useState(() => !!safeStorage.getItem('aha_quota_fallback'));

  const [editingTheory, setEditingTheory] = useState<any | null>(null);
  const [isCreatingTheory, setIsCreatingTheory] = useState(false);
  const [editingBlog, setEditingBlog] = useState<any | null>(null);
  const [isCreatingBlog, setIsCreatingBlog] = useState(false);
  const [editingEvent, setEditingEvent] = useState<any | null>(null);
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [editingPromo, setEditingPromo] = useState<any | null>(null);

  const [profileOpen, setProfileOpen] = useState(false);
  const [viewingUser, setViewingUser] = useState<UserData | null>(null);

  const [homeContent, setHomeContent] = useState<Record<string, string>>({});
  const [changelogContent, setChangelogContent] = useState<Record<string, string>>({});
  const [isEditingHome, setIsEditingHome] = useState(false);
  const [editedHomeContent, setEditedHomeContent] = useState('');
  const [isEditingChangelog, setIsEditingChangelog] = useState(false);
  const [editedChangelogContent, setEditedChangelogContent] = useState('');

  const t = translations[lang as Language];

  useEffect(() => {
    const handleNavigate = (e: any) => {
      const target = e.detail?.section as Section | undefined;
      const isPrivileged = role === 'admin' || role === 'moderator';
      if (target && ['home', 'forum', 'canvas', 'theories', 'blog', 'promo', 'users'].includes(target)) {
        setSection(target);
      } else if (target === 'telemetry' && isPrivileged) {
        setSection('telemetry');
      }
    };
    window.addEventListener('aha_navigate_section', handleNavigate);
    return () => window.removeEventListener('aha_navigate_section', handleNavigate);
  }, [role]);

  useEffect(() => {
    if (section === 'telemetry' && role !== 'admin' && role !== 'moderator') {
      setSection('home');
    }
  }, [section, role]);

  useEffect(() => {
    logUserTelemetry(
      user?.uid || 'anonymous',
      user?.email || 'anonymous',
      user?.displayName || 'Guest',
      section
    );
  }, [section, user?.uid, user?.email, user?.displayName]);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const fallbackHandler = () => setOfflineMode(true);
    window.addEventListener('aha_quota_fallback_active', fallbackHandler);
    return () => window.removeEventListener('aha_quota_fallback_active', fallbackHandler);
  }, []);

  useEffect(() => {
    initPageVisibilityOptimizer();
    try {
      const cachedAccent = safeStorage.getItem('aha_primary_accent');
      if (cachedAccent) applyPrimaryAccentColor(cachedAccent);
    } catch {}

    let isMounted = true;
    const unsub = onSnapshot(
      doc(db, 'settings', 'general'),
      (docSnap) => {
        if (!isMounted || !docSnap.exists()) return;
        const data = docSnap.data();
        setMaintenanceMode(data.maintenanceMode || false);
        setMaintenanceReason(data.maintenanceReason || '');
        setMaintenanceUpdatedAt(data.maintenanceUpdatedAt || undefined);

        const userCustomColor = safeStorage.getItem('aha_primary_accent');
        if (userCustomColor && /^#[0-9a-fA-F]{3,6}$/.test(userCustomColor)) {
          applyPrimaryAccentColor(userCustomColor);
        } else if (data.primaryAccentColor) {
          applyPrimaryAccentColor(data.primaryAccentColor);
        } else {
          applyPrimaryAccentColor('#ff4d4d');
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/general');
      }
    );

    return () => {
      isMounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const unsub = onSnapshot(
      doc(db, 'system_content', 'home_page'),
      (docSnap) => {
        if (!isMounted || !docSnap.exists()) return;
        const data = docSnap.data();
        setHomeContent(data.content || {});
        setChangelogContent(data.changelog_content || {});
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'system_content/home_page');
      }
    );
    return () => {
      isMounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.classList.toggle('is-windows', isWindows);

    document.body.classList.toggle('legacy-glass-mode', !isWindows && effectiveGlassMode === 'legacy');
    document.body.classList.toggle('low-perf-mode', effectiveLowPerf);

    const handleOpenProfileEvent = (e: any) => {
      setViewingUser(e.detail);
      setProfileOpen(true);
    };

    window.addEventListener('openProfile', handleOpenProfileEvent);

    const loaderTimer = setTimeout(() => setIsLoading(false), 700);
    if (!authLoading && isDataLoaded) {
      setIsLoading(false);
      clearTimeout(loaderTimer);
    }

    return () => {
      clearTimeout(loaderTimer);
      window.removeEventListener('openProfile', handleOpenProfileEvent);
    };
  }, [authLoading, isDataLoaded, isWindows, effectiveGlassMode, effectiveLowPerf]);

  useEffect(() => {
    const handleToast = ((e: CustomEvent) => setToast(e.detail)) as EventListener;
    window.addEventListener('aha_toast', handleToast);
    return () => window.removeEventListener('aha_toast', handleToast);
  }, []);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const handleGlobalPullRefresh = async () => {
    try {
      await refreshContent(true);
      try {
        await enableNetwork(db);
      } catch {}
      setToast(
        pickLang(lang, {
          ru: 'Данные обновлены',
          en: 'Content synced',
          by: 'Даныя абноўлены',
          de: 'Daten synchronisiert',
          fr: 'Données synchronisées',
          zh: '内容已同步',
        })
      );
    } catch {}
  };

  const handleSyncNow = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      await enableNetwork(db);
      await getDoc(doc(db, 'settings', 'general'));
      if (navigator.onLine) {
        setIsOffline(false);
        localStorage.removeItem('aha_quota_fallback');
        setOfflineMode(false);
        setToast(
          pickLang(lang, {
            ru: 'Соединение восстановлено',
            en: 'Connection restored',
            by: 'Злучэнне адноўлена',
            de: 'Verbindung wiederhergestellt',
            fr: 'Connexion rétablie',
            zh: '连接已恢复',
          })
        );
      }
    } catch {
      setToast(
        pickLang(lang, {
          ru: 'Нет подключения к сети',
          en: 'Network unavailable',
          by: 'Няма падключэння да сеткі',
          de: 'Netzwerk nicht verfügbar',
          fr: 'Réseau indisponible',
          zh: '网络不可用',
        })
      );
    } finally {
      setTimeout(() => setIsSyncing(false), 500);
    }
  };

  const isPrivilegedAnalytics = role === 'admin' || role === 'moderator';
  const navItems = [
    { id: 'home', label: t.navHome || getLocalizedSectionLabel('home', lang), icon: Home },
    { id: 'forum', label: t.navForum || getLocalizedSectionLabel('forum', lang), icon: MessageCircle },
    { id: 'canvas', label: t.navCanvas || getLocalizedSectionLabel('canvas', lang), icon: Palette },
    { id: 'theories', label: t.navTheories || getLocalizedSectionLabel('theories', lang), icon: BookOpen },
    { id: 'blog', label: t.navBlog || getLocalizedSectionLabel('blog', lang), icon: FileText },
    { id: 'promo', label: t.navPromo || getLocalizedSectionLabel('promo', lang), icon: Ticket },
    { id: 'users', label: t.navUsers || getLocalizedSectionLabel('users', lang), icon: User },
    ...(isPrivilegedAnalytics
      ? [{ id: 'telemetry', label: getLocalizedSectionLabel('telemetry', lang), icon: BarChart2 }]
      : []),
  ];

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setToast(t.copySuccess);
  };

  const handleFeedbackSubmit = async () => {
    if (!feedbackText.trim()) return;
    try {
      const sanitized = sanitizeFeedback({
        type: feedbackType,
        feedbackText,
        image: feedbackImage,
      });
      const logsString = logger.getLogsString();
      const subject = encodeURIComponent(`Feedback (${sanitized.type})`);
      const body = encodeURIComponent(`Type: ${sanitized.type}\n\nMessage:\n${sanitized.feedbackText}`);
      const blob = new Blob([logsString], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'crashlog.txt';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      window.location.href = `mailto:support@ministry.aha?subject=${subject}&body=${body}`;
      setFeedbackOpen(false);
      setFeedbackText('');
      setFeedbackImage(null);
      setToast(t.feedbackSuccess || 'Opening email client...');
    } catch {
      setToast('Error submitting feedback');
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setToast('Image too large (max 5MB)');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setFeedbackImage(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSaveHomeContent = async () => {
    if (!role || (role !== 'admin' && role !== 'moderator')) return;
    try {
      const payload = { content: { ...homeContent, [lang]: editedHomeContent } };
      if (vercelFallback.isAvailable()) {
        await vercelFallback.lpush(
          'system_content_home_page',
          JSON.stringify({ content: payload.content, changelog_content: changelogContent })
        );
      } else {
        await setDoc(doc(db, 'system_content', 'home_page'), payload, { merge: true });
      }
      setIsEditingHome(false);
      setToast(pickLang(lang, { ru: 'Сохранено', en: 'Saved', by: 'Захавана', de: 'Gespeichert', fr: 'Enregistré', zh: '已保存' }));
    } catch {
      setToast(pickLang(lang, { ru: 'Ошибка сохранения', en: 'Error saving changes', by: 'Памылка захавання', de: 'Fehler beim Speichern', fr: 'Erreur lors de la sauvegarde', zh: '保存失败' }));
    }
  };

  const handleSaveChangelogContent = async () => {
    if (!role || (role !== 'admin' && role !== 'moderator')) return;
    try {
      const payload = { changelog_content: { ...changelogContent, [lang]: editedChangelogContent } };
      if (vercelFallback.isAvailable()) {
        await vercelFallback.lpush(
          'system_content_home_page',
          JSON.stringify({ content: homeContent, changelog_content: payload.changelog_content })
        );
      } else {
        await setDoc(doc(db, 'system_content', 'home_page'), payload, { merge: true });
      }
      setIsEditingChangelog(false);
      setToast(pickLang(lang, { ru: 'Сохранено', en: 'Saved', by: 'Захавана', de: 'Gespeichert', fr: 'Enregistré', zh: '已保存' }));
    } catch {
      setToast(pickLang(lang, { ru: 'Ошибка сохранения', en: 'Error saving changes', by: 'Памылка захавання', de: 'Fehler beim Speichern', fr: 'Erreur lors de la sauvegarde', zh: '保存失败' }));
    }
  };

  const isAuthorizedForMaintenance = role === 'admin' || role === 'moderator' || role === 'beta-tester';

  if (isBlocked && role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#0b0c12] text-white flex items-center justify-center p-6 relative overflow-hidden font-sans">
        <Starfield lowPerfMode={false} />
        <div className="max-w-md w-full glass-modal rounded-3xl p-8 text-center space-y-5 relative z-10">
          <div className="w-14 h-14 bg-red-500/15 border border-red-500/30 text-red-400 rounded-2xl flex items-center justify-center mx-auto">
            <Shield size={28} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-white">
              {(t as any).accessBlocked || 'Access Blocked'}
            </h1>
            <p className="text-xs text-white/60 leading-relaxed">
              {(t as any).accessBlockedDesc || 'Your account or device identifier has been blocked.'}
            </p>
          </div>
          {deviceId && (
            <div className="glass-panel p-3 rounded-2xl text-left">
              <code className="text-xs font-mono text-white/75 break-all block">{deviceId}</code>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!isLoading && maintenanceMode && !isAuthorizedForMaintenance) {
    return (
      <MaintenanceScreen
        lang={lang as Language}
        customReason={maintenanceReason}
        updatedAt={maintenanceUpdatedAt}
      />
    );
  }

  const quickNavCards = [
    {
      id: 'forum' as const,
      title: t.navForum || getLocalizedSectionLabel('forum', lang),
      desc: pickLang(lang, {
        ru: 'Обсуждения, посты и реакции',
        en: 'Discussions & community feed',
        by: 'Абмеркаванні, пасты і рэакцыі',
        de: 'Diskussionen & Community-Feed',
        fr: 'Discussions et fil communautaire',
        zh: '讨论、帖子与互动',
      }),
      icon: MessageCircle,
    },
    {
      id: 'canvas' as const,
      title: t.navCanvas || getLocalizedSectionLabel('canvas', lang),
      desc: pickLang(lang, {
        ru: 'Пиксель-арт студия и экспорт',
        en: 'Pixel art studio & export',
        by: 'Піксель-арт студыя і экспарт',
        de: 'Pixel-Art-Studio & Export',
        fr: 'Studio Pixel Art & export',
        zh: '像素画工作室与导出',
      }),
      icon: Palette,
    },
    {
      id: 'theories' as const,
      title: t.navTheories || getLocalizedSectionLabel('theories', lang),
      desc: pickLang(lang, {
        ru: 'Гипотезы и лор вселенной',
        en: 'Lore hypotheses & analysis',
        by: 'Гіпотэзы і лор сусвету',
        de: 'Lore-Hypothesen & Analyse',
        fr: 'Hypothèses et analyse du lore',
        zh: '背景推论与解析',
      }),
      icon: BookOpen,
    },
    {
      id: 'blog' as const,
      title: t.navBlog || getLocalizedSectionLabel('blog', lang),
      desc: pickLang(lang, {
        ru: 'Статьи, гайды и новости',
        en: 'Articles, guides & news',
        by: 'Артыкулы, гайды і навіны',
        de: 'Artikel, Guides & Neuigkeiten',
        fr: 'Articles, guides et actualités',
        zh: '文章、攻略与资讯',
      }),
      icon: FileText,
    },
    {
      id: 'promo' as const,
      title: t.navPromo || getLocalizedSectionLabel('promo', lang),
      desc: pickLang(lang, {
        ru: 'Актуальные промокоды',
        en: 'Active promo codes',
        by: 'Актуальныя промакоды',
        de: 'Aktuelle Gutscheincodes',
        fr: 'Codes promo actifs',
        zh: '最新兑换码',
      }),
      icon: Ticket,
    },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col relative overflow-x-clip font-sans text-white/90">
      <LoadingScreen isLoading={isLoading} lang={lang as Language} lowPerfMode={effectiveLowPerf} />
      <Starfield lowPerfMode={effectiveLowPerf} />

      <BroadcastBanner lang={lang as Language} />

      <Header
        lang={lang as Language}
        setLang={updateLang}
        section={section}
        setSection={setSection}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        navItems={navItems}
        glassMode={effectiveGlassMode}
        setGlassMode={setGlassMode}
        isWindows={isWindows}
        role={role}
        userAccentColor={primaryAccentColor}
        onUpdateUserAccentColor={updatePrimaryAccentColor}
      />

      {isOffline && (
        <div className="glass-panel border-b border-yellow-500/30 text-yellow-300 px-4 py-2 text-center text-xs flex flex-wrap items-center justify-center gap-3 relative z-20">
          <span>{(t as any).noConnectionOffline || 'Offline mode'}</span>
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={isSyncing}
            className="px-3 py-1 bg-yellow-400 text-black font-semibold text-xs rounded-lg cursor-pointer flex items-center gap-1.5"
          >
            <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
            <span>
              {isSyncing
                ? pickLang(lang, { ru: 'Проверка...', en: 'Checking...', by: 'Праверка...', de: 'Prüfung...', fr: 'Vérification...', zh: '检查中...' })
                : pickLang(lang, { ru: 'Повторить', en: 'Retry', by: 'Паўтарыць', de: 'Erneut', fr: 'Réessayer', zh: '重试' })}
            </span>
          </button>
        </div>
      )}

      {offlineMode && !isOffline && (
        <div className="glass-panel border-b border-red-500/30 text-red-300 px-4 py-2 text-center text-xs flex items-center justify-center gap-3 relative z-20">
          <ServerCrash size={14} />
          <span>{(t as any).dbErrorQuota || 'Database fallback active'}</span>
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={isSyncing}
            className="px-2.5 py-1 glass-pill rounded-lg text-white text-xs cursor-pointer"
          >
            {pickLang(lang, { ru: 'Синхронизировать', en: 'Sync', by: 'Сінхранізаваць', de: 'Sync', fr: 'Synchroniser', zh: '同步' })}
          </button>
        </div>
      )}

      <main className="flex-1 w-full mx-auto px-3 sm:px-4 py-6 relative z-10 max-w-5xl">
        <PullToRefresh onRefresh={handleGlobalPullRefresh} lang={lang as Language} id="app-main-pull-to-refresh">
          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              className="section-container"
              initial={effectiveLowPerf ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={effectiveLowPerf ? { opacity: 1 } : { opacity: 0, y: -8 }}
              transition={effectiveLowPerf ? { duration: 0 } : { duration: 0.16, ease: 'easeOut' }}
            >
              <Suspense
                fallback={
                  <div className="flex justify-center p-12">
                    <div className="w-8 h-8 border-2 border-[#ff4d4d] border-t-transparent rounded-full animate-spin" />
                  </div>
                }
              >
                {section === 'home' && (
                  <div className="space-y-6">
                    <section className="glass-card rounded-3xl p-6 sm:p-8">
                      <div className="flex justify-between items-start gap-4 mb-4">
                        <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                          {t.homeTitle}
                        </h2>
                        {role && (role === 'admin' || role === 'moderator') && !isEditingHome && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditedHomeContent(homeContent[lang] || t.homeDesc);
                              setIsEditingHome(true);
                            }}
                            className="p-2 rounded-xl glass-pill text-white/65 hover:text-white transition-colors cursor-pointer"
                            title="Edit"
                          >
                            <Edit size={16} />
                          </button>
                        )}
                      </div>

                      {isEditingHome ? (
                        <div className="space-y-3">
                          <textarea
                            value={editedHomeContent}
                            onChange={(e) => setEditedHomeContent(e.target.value)}
                            className="w-full glass-input rounded-2xl p-4 text-sm min-h-[140px]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setIsEditingHome(false)}
                              className="px-4 py-2 rounded-xl glass-pill text-xs font-semibold cursor-pointer"
                            >
                              <X size={14} className="inline mr-1" /> {t.cancelBtn || 'Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveHomeContent}
                              className="px-4 py-2 bg-[#ff4d4d] text-white rounded-xl text-xs font-semibold cursor-pointer"
                            >
                              <Save size={14} className="inline mr-1" /> {t.saveBtn || 'Save'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <SafeHtml
                          html={homeContent[lang] || t.homeDesc}
                          className="text-white/75 text-sm sm:text-base leading-relaxed"
                        />
                      )}
                    </section>

                    {/* Quick Section Grid */}
                    <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {quickNavCards.map((card) => {
                        const Icon = card.icon;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            onClick={() => setSection(card.id)}
                            className="glass-card rounded-2xl p-5 text-left flex items-center justify-between gap-4 hover:bg-white/[0.08] transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-11 h-11 rounded-2xl glass-pill flex items-center justify-center shrink-0 text-[#ff4d4d]">
                                <Icon size={20} />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-base text-white truncate">{card.title}</div>
                                <div className="text-xs text-white/55 truncate">{card.desc}</div>
                              </div>
                            </div>
                            <ChevronRight
                              size={18}
                              className="text-white/35 group-hover:text-white/80 group-hover:translate-x-0.5 transition-all shrink-0"
                            />
                          </button>
                        );
                      })}
                    </section>

                    {/* Changelog */}
                    <section className="relative group">
                      {role && (role === 'admin' || role === 'moderator') && !isEditingChangelog && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditedChangelogContent(changelogContent[lang] || '');
                            setIsEditingChangelog(true);
                          }}
                          className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 p-2 rounded-xl glass-pill text-white/70 hover:text-white transition-all cursor-pointer"
                          title="Edit Changelog"
                        >
                          <Edit size={15} />
                        </button>
                      )}
                      {isEditingChangelog ? (
                        <div className="glass-card rounded-3xl p-5 space-y-3">
                          <textarea
                            value={editedChangelogContent}
                            onChange={(e) => setEditedChangelogContent(e.target.value)}
                            className="w-full glass-input rounded-2xl p-4 text-sm min-h-[200px] font-mono"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setIsEditingChangelog(false)}
                              className="px-4 py-2 rounded-xl glass-pill text-xs font-semibold cursor-pointer"
                            >
                              {t.cancelBtn || 'Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveChangelogContent}
                              className="px-4 py-2 bg-[#ff4d4d] text-white rounded-xl text-xs font-semibold cursor-pointer"
                            >
                              {t.saveBtn || 'Save'}
                            </button>
                          </div>
                        </div>
                      ) : changelogContent[lang] ? (
                        <div className="glass-card rounded-3xl p-6 text-white/80 leading-relaxed">
                          <SafeHtml html={changelogContent[lang]} />
                        </div>
                      ) : (
                        <Changelog lang={lang as Language} />
                      )}
                    </section>
                  </div>
                )}

                {section === 'forum' && (
                  <ForumSection
                    lang={lang as Language}
                    role={role}
                    lowPerfMode={effectiveLowPerf}
                    events={events}
                    promoCodes={promoCodes}
                    handleCopy={handleCopy}
                    onEditEvent={setEditingEvent}
                    onCreateEvent={() => setIsCreatingEvent(true)}
                    onEditPromo={setEditingPromo}
                    onCreatePromo={() => setEditingPromo({} as any)}
                  />
                )}

                {section === 'canvas' && <CanvasSection lang={lang as Language} />}

                {section === 'theories' && (
                  <TheoriesSection
                    lang={lang as Language}
                    theoryCategory={theoryCategory}
                    setTheoryCategory={setTheoryCategory}
                    theorySearch={theorySearch}
                    setTheorySearch={setTheorySearch}
                    favorites={favorites}
                    toggleFavorite={toggleFavorite}
                    lowPerfMode={effectiveLowPerf}
                    loading={isLoadingTheories}
                    theories={theories}
                    onEdit={setEditingTheory}
                    onCreate={() => setIsCreatingTheory(true)}
                    role={role}
                  />
                )}

                {section === 'blog' && (
                  <BlogSection
                    lang={lang as Language}
                    blogCategory={blogCategory}
                    setBlogCategory={setBlogCategory}
                    blogSearch={blogSearch}
                    setBlogSearch={setBlogSearch}
                    favorites={favorites}
                    toggleFavorite={toggleFavorite}
                    lowPerfMode={effectiveLowPerf}
                    loading={isLoadingBlog}
                    blogPosts={blogPosts}
                    onEdit={setEditingBlog}
                    onCreate={() => setIsCreatingBlog(true)}
                    role={role}
                  />
                )}

                {section === 'promo' && (
                  <PromoSection
                    lang={lang as Language}
                    handleCopy={handleCopy}
                    promoCodes={promoCodes}
                    role={role}
                    onOpenEditor={() => setEditingPromo({})}
                    onEdit={setEditingPromo}
                  />
                )}

                {section === 'users' && (
                  <div className="space-y-5">
                    <h2 className="text-2xl font-bold text-white">{t.navUsers}</h2>
                    <UsersList
                      lang={lang as Language}
                      onViewProfile={(u) => {
                        setViewingUser(u);
                        setProfileOpen(true);
                      }}
                    />
                  </div>
                )}

                {section === 'telemetry' && isPrivilegedAnalytics && (
                  <TelemetrySection lang={lang as Language} />
                )}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </PullToRefresh>
      </main>

      <Footer lang={lang as Language} setFeedbackOpen={setFeedbackOpen} />

      <FeedbackModal
        lang={lang as Language}
        feedbackOpen={feedbackOpen}
        setFeedbackOpen={setFeedbackOpen}
        feedbackType={feedbackType}
        setFeedbackType={setFeedbackType}
        feedbackText={feedbackText}
        setFeedbackText={setFeedbackText}
        feedbackImage={feedbackImage}
        setFeedbackImage={setFeedbackImage}
        handleImageUpload={handleImageUpload}
        handleFeedbackSubmit={handleFeedbackSubmit}
      />

      <ContentModal modalContent={modalContent} setModalContent={setModalContent} lang={lang as Language} />

      <ProfileModal
        isOpen={profileOpen}
        onClose={() => {
          setProfileOpen(false);
          setViewingUser(null);
        }}
        lang={lang as Language}
        viewUser={viewingUser}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 12, x: '-50%' }}
            transition={{ duration: 0.16 }}
            className="fixed bottom-20 md:bottom-6 left-1/2 z-[999999] glass-modal px-5 py-3 rounded-2xl text-white text-xs sm:text-sm font-medium max-w-[90vw] sm:max-w-md text-center"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(isCreatingTheory || editingTheory) && (
          <TheoryEditor
            theory={editingTheory}
            onClose={() => {
              setIsCreatingTheory(false);
              setEditingTheory(null);
            }}
            lang={lang as Language}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(isCreatingBlog || editingBlog) && (
          <BlogEditor
            post={editingBlog}
            onClose={() => {
              setIsCreatingBlog(false);
              setEditingBlog(null);
            }}
            lang={lang as Language}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(isCreatingEvent || editingEvent) && (
          <EventEditor
            event={editingEvent}
            onClose={() => {
              setIsCreatingEvent(false);
              setEditingEvent(null);
            }}
            lang={lang as Language}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingPromo && (
          <PromoEditor
            lang={lang as Language}
            role={role}
            initialPromo={editingPromo.id ? editingPromo : null}
            onClose={() => setEditingPromo(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
