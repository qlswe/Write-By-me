import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity, Search, ShieldCheck, Database, Trash2,
  Monitor, Cpu, Globe, Clock, Mail, Lock,
  BarChart2, RefreshCw, Eye, X, Filter,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  Printer, FileSpreadsheet, CheckCircle2, RotateCcw,
  LayoutGrid, Table2, Copy, Check, Server, MapPin, Wifi
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { auth } from '../../firebase';
import { Language } from '../../data/translations';
import { GoogleLoginButton } from '../ui/GoogleLoginButton';
import { AdminAuditLogs } from '../admin/AdminAuditLogs';
import { logAdminAction } from '../../utils/auditLogger';
import { printHtmlReport } from '../../utils/printReport';
import { AnalyticsCharts } from '../telemetry/AnalyticsCharts';
import { CustomSelect } from '../ui/CustomSelect';
import { ConfirmModal } from '../ui/ConfirmModal';
import { extractRegionFromDeviceId } from '../../utils/deviceId';
import { pickLang, getIntlLocale, getLocalizedSectionLabel } from '../../utils/i18nHelpers';

export interface TelemetryLog {
  id: string;
  createdAt?: number;
  timestampIso?: string;
  userId: string;
  userEmail: string;
  displayName: string;
  deviceId?: string;
  regionCode?: string;
  ipAddress?: string;
  ipForwarded?: string;
  ipCity?: string;
  ipCountry?: string;
  ipIsp?: string;
  fingerprint?: string;
  adblockDetected?: boolean;
  userAgent: string;
  platform: string;
  screen: string;
  viewport: string;
  language: string;
  timezone: string;
  timezoneOffset?: number;
  cores: string | number;
  memory: string | number;
  connectionType: string;
  downlinkMbps?: string | number;
  rttMs?: string | number;
  gpuVendor?: string;
  gpuRenderer?: string;
  batteryLevel?: string;
  batteryCharging?: string;
  audioSampleRate?: string;
  touchPoints?: number;
  colorDepth?: string;
  orientation?: string;
  pwaStandalone?: boolean;
  pdfViewerEnabled?: boolean;
  saveData?: boolean;
  cookieEnabled?: boolean;
  doNotTrack?: string;
  referrer: string;
  localTime: string;
  currentSection: string;
  eventName?: string;
  eventDetails?: string;
  timestamp?: any;
  sessionId: string;
}

export interface IpRegistryRecord {
  ipAddress: string;
  regionCode: string;
  countryName: string;
  city: string;
  isp: string;
  firstSeen: number;
  lastSeen: number;
  hitCount: number;
  lastUserId: string;
  lastUserEmail: string;
  lastDisplayName: string;
  lastDeviceId: string;
  userIds: string[];
  deviceIds: string[];
  lastUserAgent: string;
}

const SECTION_CONFIG: Record<string, { labelRu: string; labelEn: string; color: string }> = {
  home: { labelRu: 'Главная', labelEn: 'Home', color: '#ff4d4d' },
  chats: { labelRu: 'Чаты', labelEn: 'Chats', color: '#00f0ff' },
  chat: { labelRu: 'Чаты', labelEn: 'Chat', color: '#00f0ff' },
  ai: { labelRu: 'Ahi AI', labelEn: 'Ahi AI', color: '#a855f7' },
  streams: { labelRu: 'Стримы', labelEn: 'Streams', color: '#10b981' },
  forum: { labelRu: 'Форум', labelEn: 'Forum', color: '#f59e0b' },
  canvas: { labelRu: 'Aha Canvas', labelEn: 'Aha Canvas', color: '#ec4899' },
  theories: { labelRu: 'Теории', labelEn: 'Theories', color: '#3b82f6' },
  blog: { labelRu: 'Блог', labelEn: 'Blog', color: '#14b8a6' },
  chronicle: { labelRu: 'Хроника', labelEn: 'Chronicle', color: '#8b5cf6' },
  telemetry: { labelRu: 'Телеметрия', labelEn: 'Telemetry', color: '#f43f5e' },
  users: { labelRu: 'Пользователи', labelEn: 'Users', color: '#6366f1' },
  sdk: { labelRu: 'SDK', labelEn: 'SDK', color: '#eab308' }
};

const PIE_COLORS = ['#ff4d4d', '#00f0ff', '#a855f7', '#10b981', '#f59e0b', '#ec4899', '#3b82f6', '#8b5cf6'];

const getSectionLabel = (sec: string, lang: Language) => getLocalizedSectionLabel(sec, lang);

const getLogTimestampMs = (log: TelemetryLog): number | null => {
  if (typeof log.createdAt === 'number' && !isNaN(log.createdAt)) return log.createdAt;
  if (log.timestamp) {
    if (typeof log.timestamp.toDate === 'function') return log.timestamp.toDate().getTime();
    if (log.timestamp.seconds) return log.timestamp.seconds * 1000;
    if (typeof log.timestamp === 'number') return log.timestamp;
    if (typeof log.timestamp === 'string') {
      const d = new Date(log.timestamp);
      if (!isNaN(d.getTime())) return d.getTime();
    }
  }
  if (log.timestampIso) {
    const d = new Date(log.timestampIso);
    if (!isNaN(d.getTime())) return d.getTime();
  }
  if (log.localTime) {
    const d = new Date(log.localTime);
    if (!isNaN(d.getTime())) return d.getTime();
  }
  return null;
};

const formatShortDateTime = (ms: number | null | undefined, fallback?: string, lang: Language = 'ru') => {
  const locale = getIntlLocale(lang);
  if (ms && !isNaN(ms)) {
    const d = new Date(ms);
    return {
      time: d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      date: d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: '2-digit' })
    };
  }
  const parts = (fallback || '').split(', ');
  return {
    time: parts[1] || fallback || '—',
    date: parts[0] || ''
  };
};

const buildPaginationRange = (current: number, total: number): (number | 'ellipsis')[] => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis');
  for (let i = left; i <= right; i++) pages.push(i);
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
};

export const TelemetrySection: React.FC<{ lang: Language }> = ({ lang }) => {
  const { user, role, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'telemetry' | 'ip_registry' | 'audit_logs'>('telemetry');
  const [viewMode, setViewMode] = useState<'preview' | 'table'>('preview');
  const [logs, setLogs] = useState<TelemetryLog[]>([]);
  const [ipRegistry, setIpRegistry] = useState<IpRegistryRecord[]>([]);
  const [dbEngine, setDbEngine] = useState<string>('SQLite (aha_analytics.sqlite)');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<string>('ALL');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | 'all'>('7d');
  const [selectedLog, setSelectedLog] = useState<TelemetryLog | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [logsPerPage, setLogsPerPage] = useState(15);
  const [ipPage, setIpPage] = useState(1);
  const [ipsPerPage] = useState(18);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [resetNotice, setResetNotice] = useState<{ message: string; type: 'success' | 'warn' } | null>(null);
  const [isLiveSyncActive, setIsLiveSyncActive] = useState<boolean>(true);
  const [autoRefreshIntervalSec] = useState<number>(15);
  const [logToDeleteId, setLogToDeleteId] = useState<string | null>(null);
  const [resetConfirmMode, setResetConfirmMode] = useState<'local' | 'purge' | null>(null);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const copyToClipboard = useCallback((value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedValue(value);
    setTimeout(() => setCopiedValue((prev) => (prev === value ? null : prev)), 1500);
  }, []);

  // Horizontal wheel scroll helper for tab bar and table container
  const attachWheelHorizontalScroll = (el: HTMLDivElement | null) => {
    if (!el) return () => {};
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  };

  useEffect(() => attachWheelHorizontalScroll(tabsScrollRef.current), []);
  useEffect(() => attachWheelHorizontalScroll(tableContainerRef.current), [viewMode, activeTab]);

  const resetDataFetchingTimers = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  }, []);

  const fetchTelemetryData = useCallback(async (silent: boolean = false) => {
    if (!user || (role !== 'admin' && role !== 'moderator')) {
      setLoading(false);
      return;
    }
    if (!silent) setIsRefreshing(true);

    try {
      const currentFbUser = auth.currentUser;
      const token = currentFbUser ? await currentFbUser.getIdToken() : '';
      if (!token) {
        setLoading(false);
        setIsRefreshing(false);
        return;
      }

      const res = await fetch('/api/telemetry?limit=1000', {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const payload = await res.json();
      if (Array.isArray(payload?.logs)) {
        setLogs(payload.logs);
      }
      if (Array.isArray(payload?.ipRegistry)) {
        setIpRegistry(payload.ipRegistry);
      }
      if (typeof payload?.dbEngine === 'string' && payload.dbEngine) {
        setDbEngine(payload.dbEngine);
      }
    } catch {
      // keep existing state cleanly on transient error
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [user, role]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || (role !== 'admin' && role !== 'moderator')) {
      setLoading(false);
      return;
    }

    fetchTelemetryData(false);

    resetDataFetchingTimers();
    if (isLiveSyncActive && autoRefreshIntervalSec > 0) {
      pollingIntervalRef.current = setInterval(() => {
        fetchTelemetryData(true);
      }, autoRefreshIntervalSec * 1000);
    }

    return () => {
      resetDataFetchingTimers();
    };
  }, [user, role, authLoading, isLiveSyncActive, autoRefreshIntervalSec, fetchTelemetryData, resetDataFetchingTimers]);

  const timeFilteredLogs = useMemo(() => {
    if (timeRange === 'all') return logs;
    const now = Date.now();
    let limitMs = 7 * 24 * 60 * 60 * 1000;
    if (timeRange === '24h') limitMs = 24 * 60 * 60 * 1000;
    if (timeRange === '30d') limitMs = 30 * 24 * 60 * 60 * 1000;

    return logs.filter((log) => {
      const timeMs = getLogTimestampMs(log);
      if (!timeMs) return true;
      return now - timeMs <= limitMs;
    });
  }, [logs, timeRange]);

  const {
    activeSections,
    totalVisits,
    topSection,
    activeUsersCount,
    osDistribution
  } = useMemo(() => {
    const sectionsSet = new Set<string>();
    const uniqueUsersSet = new Set<string>();
    const osMap: Record<string, number> = {};
    const sectionTotals: Record<string, number> = {};

    timeFilteredLogs.forEach((log) => {
      const sec = (log.currentSection || 'home').toLowerCase();
      sectionsSet.add(sec);
      sectionTotals[sec] = (sectionTotals[sec] || 0) + 1;

      if (log.userId && log.userId !== 'anonymous') {
        uniqueUsersSet.add(log.userId);
      } else if (log.deviceId) {
        uniqueUsersSet.add(log.deviceId);
      }

      let platformName = log.platform || 'Unknown';
      if (log.userAgent) {
        const ua = log.userAgent.toLowerCase();
        if (ua.includes('windows')) platformName = 'Windows';
        else if (ua.includes('macintosh') || ua.includes('mac os')) platformName = 'macOS';
        else if (ua.includes('android')) platformName = 'Android';
        else if (ua.includes('iphone') || ua.includes('ipad')) platformName = 'iOS';
        else if (ua.includes('linux')) platformName = 'Linux';
      }
      osMap[platformName] = (osMap[platformName] || 0) + 1;
    });

    let topSecName = 'home';
    let topSecCount = -1;
    Object.entries(sectionTotals).forEach(([sec, count]) => {
      if (count > topSecCount) {
        topSecCount = count;
        topSecName = sec;
      }
    });

    return {
      activeSections: Array.from(sectionsSet),
      totalVisits: timeFilteredLogs.length,
      topSection: getSectionLabel(topSecName, lang),
      activeUsersCount: uniqueUsersSet.size,
      osDistribution: Object.entries(osMap).map(([name, value]) => ({ name, value }))
    };
  }, [timeFilteredLogs, lang]);

  const filteredLogs = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return timeFilteredLogs.filter((log) => {
      const matchesSearch = !term || (
        (log.displayName || '').toLowerCase().includes(term) ||
        (log.userEmail || '').toLowerCase().includes(term) ||
        (log.deviceId || '').toLowerCase().includes(term) ||
        (log.regionCode || '').toLowerCase().includes(term) ||
        (log.ipAddress || '').toLowerCase().includes(term) ||
        (log.ipCity || '').toLowerCase().includes(term) ||
        (log.ipCountry || '').toLowerCase().includes(term) ||
        (log.currentSection || '').toLowerCase().includes(term) ||
        (log.platform || '').toLowerCase().includes(term) ||
        (log.timezone || '').toLowerCase().includes(term) ||
        (log.userAgent || '').toLowerCase().includes(term)
      );

      const matchesSection =
        selectedSectionFilter === 'ALL' ||
        (log.currentSection || '').toLowerCase() === selectedSectionFilter.toLowerCase();

      return matchesSearch && matchesSection;
    });
  }, [timeFilteredLogs, searchQuery, selectedSectionFilter]);

  const filteredIps = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return ipRegistry;
    return ipRegistry.filter((item) => (
      item.ipAddress.toLowerCase().includes(term) ||
      item.regionCode.toLowerCase().includes(term) ||
      item.countryName.toLowerCase().includes(term) ||
      item.city.toLowerCase().includes(term) ||
      item.isp.toLowerCase().includes(term) ||
      item.lastDisplayName.toLowerCase().includes(term) ||
      item.lastUserEmail.toLowerCase().includes(term) ||
      item.lastDeviceId.toLowerCase().includes(term)
    ));
  }, [ipRegistry, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / logsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedLogs = useMemo(() => {
    const start = (safeCurrentPage - 1) * logsPerPage;
    return filteredLogs.slice(start, start + logsPerPage);
  }, [filteredLogs, safeCurrentPage, logsPerPage]);

  const totalIpPages = Math.max(1, Math.ceil(filteredIps.length / ipsPerPage));
  const safeIpPage = Math.min(ipPage, totalIpPages);

  const paginatedIps = useMemo(() => {
    const start = (safeIpPage - 1) * ipsPerPage;
    return filteredIps.slice(start, start + ipsPerPage);
  }, [filteredIps, safeIpPage, ipsPerPage]);

  const selectedLogIndex = useMemo(() => {
    if (!selectedLog) return -1;
    return filteredLogs.findIndex((item) => item.id === selectedLog.id);
  }, [selectedLog, filteredLogs]);

  // Keyboard navigation inside Full Card modal
  useEffect(() => {
    if (!selectedLog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedLog(null);
      } else if (e.key === 'ArrowLeft' && selectedLogIndex > 0) {
        setSelectedLog(filteredLogs[selectedLogIndex - 1]);
      } else if (e.key === 'ArrowRight' && selectedLogIndex >= 0 && selectedLogIndex < filteredLogs.length - 1) {
        setSelectedLog(filteredLogs[selectedLogIndex + 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLog, selectedLogIndex, filteredLogs]);

  const handleDeleteLog = (id: string) => {
    setLogToDeleteId(id);
  };

  const confirmDeleteLog = async () => {
    if (!logToDeleteId) return;
    const id = logToDeleteId;
    setLogToDeleteId(null);
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      const res = await fetch(`/api/telemetry/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Delete failed');

      setLogs((prev) => prev.filter((item) => item.id !== id));
      if (selectedLog?.id === id) setSelectedLog(null);

      logAdminAction(user, 'DELETE_TELEMETRY_LOG', 'system', {
        targetId: id,
        details: `Удалена запись телеметрии ${id} из SQLite DB`
      });
    } catch {
      setResetNotice({
        message: pickLang(lang, {
          ru: 'Не удалось удалить запись телеметрии.',
          en: 'Failed to delete telemetry record.',
          by: 'Не атрымалася выдаліць запіс тэлеметрыі.',
          de: 'Telemetrie-Eintrag konnte nicht gelöscht werden.',
          fr: 'Impossible de supprimer l\'entrée de télémétrie.',
          zh: '删除遥测记录失败。',
        }),
        type: 'warn'
      });
    }
  };

  const handleResetTrafficData = (purgeDatabase: boolean = false) => {
    setResetConfirmMode(purgeDatabase ? 'purge' : 'local');
  };

  const executeResetTrafficData = async (purgeDatabase: boolean) => {
    setResetConfirmMode(null);

    setLogs([]);
    if (purgeDatabase) setIpRegistry([]);
    setSelectedLog(null);
    setSearchQuery('');
    setSelectedSectionFilter('ALL');
    setCurrentPage(1);
    setIpPage(1);

    resetDataFetchingTimers();

    if (typeof window !== 'undefined' && typeof window.performance?.clearResourceTimings === 'function') {
      try {
        window.performance.clearResourceTimings();
      } catch {
        // ignore
      }
    }

    if (isLiveSyncActive && autoRefreshIntervalSec > 0) {
      pollingIntervalRef.current = setInterval(() => {
        fetchTelemetryData(true);
      }, autoRefreshIntervalSec * 1000);
    }

    setResetNotice({
      message: purgeDatabase
        ? pickLang(lang, {
            ru: 'База телеметрии и реестр IP очищены.',
            en: 'Analytics database and IP registry purged.',
            by: 'База тэлеметрыі і рэестр IP ачышчаны.',
            de: 'Analyse-Datenbank und IP-Register geleert.',
            fr: 'Base analytique et registre IP purgés.',
            zh: '分析数据库与 IP 注册表已清空。',
          })
        : pickLang(lang, {
            ru: 'Локальный экран телеметрии и счётчики сброшены.',
            en: 'Local telemetry screen and timers reset.',
            by: 'Лакальны экран тэлеметрыі і лічыльнікі скінуты.',
            de: 'Lokale Telemetrieansicht zurückgesetzt.',
            fr: 'Vue locale et compteurs réinitialisés.',
            zh: '本地遥测视图与计时器已重置。',
          }),
      type: 'success'
    });
    setTimeout(() => setResetNotice(null), 5000);

    if (purgeDatabase && role === 'admin') {
      setIsDeletingAll(true);
      try {
        const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
        const res = await fetch('/api/telemetry?includeIps=true', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Purge failed');
        const result = await res.json();
        logAdminAction(user, 'CLEAR_TELEMETRY', 'system', {
          details: `Cleared ${result?.deleted ?? 0} records from ${dbEngine}`
        });
      } catch (err: any) {
        setResetNotice({
          message: `${pickLang(lang, {
            ru: 'Ошибка очистки БД:',
            en: 'Database purge error:',
            by: 'Памылка ачысткі БД:',
            de: 'Fehler beim Leeren der DB:',
            fr: 'Erreur de purge de la BD :',
            zh: '清空数据库错误：',
          })} ${err?.message || 'error'}`,
          type: 'warn'
        });
      } finally {
        setIsDeletingAll(false);
      }
    }
  };

  const exportToCSV = () => {
    if (filteredLogs.length === 0) return;

    const headers = [
      'ID записи', 'Дата и Время (UTC)', 'Локальное Время', 'Регион', 'IP Адрес',
      'Страна (GeoIP)', 'Город (GeoIP)', 'Провайдер (ISP)', 'Forwarded Chain',
      'ID Пользователя', 'Email', 'Имя', 'Device ID', 'Раздел', 'Событие',
      'Платформа / ОС', 'Экран', 'Viewport', 'Язык', 'Часовой Пояс',
      'Ядра CPU', 'ОЗУ (ГБ)', 'Сеть', 'Downlink Mbps', 'RTT ms',
      'GPU', 'Батарея', 'AdBlock', 'Fingerprint', 'ID Сессии', 'User Agent'
    ];

    const escapeCsv = (val: any) => {
      if (val === null || val === undefined) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    };

    const csvRows = [headers.map(escapeCsv).join(';')];

    filteredLogs.forEach((log) => {
      const ms = getLogTimestampMs(log);
      const utcFormatted = ms ? new Date(ms).toISOString() : (log.timestampIso || '');
      const region = log.regionCode || extractRegionFromDeviceId(log.deviceId);
      const secLabel = getSectionLabel(log.currentSection || 'home', lang);

      csvRows.push([
        log.id,
        utcFormatted,
        log.localTime || '',
        region,
        log.ipAddress || '',
        log.ipCountry || '',
        log.ipCity || '',
        log.ipIsp || '',
        log.ipForwarded || '',
        log.userId || '',
        log.userEmail || '',
        log.displayName || '',
        log.deviceId || '',
        secLabel,
        log.eventName || '',
        log.platform || '',
        log.screen || '',
        log.viewport || '',
        log.language || '',
        log.timezone || '',
        log.cores ?? '',
        log.memory ?? '',
        log.connectionType || '',
        log.downlinkMbps ?? '',
        log.rttMs ?? '',
        log.gpuRenderer || '',
        log.batteryLevel || '',
        log.adblockDetected ? 'Да' : 'Нет',
        log.fingerprint || '',
        log.sessionId || '',
        log.userAgent || ''
      ].map(escapeCsv).join(';'));
    });

    const blob = new Blob(['\uFEFF' + csvRows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `telemetry_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const triggerPrintTelemetry = () => {
    if (filteredLogs.length === 0) return;

    const dateStr = new Date().toLocaleString(getIntlLocale(lang));
    const adBlockPct = filteredLogs.length > 0
      ? Math.round((filteredLogs.filter((l) => l.adblockDetected).length / filteredLogs.length) * 100)
      : 0;

    const osRows = osDistribution.map((os) => {
      const pct = totalVisits > 0 ? Math.round((os.value / totalVisits) * 100) : 0;
      return `<tr>
        <td style="font-weight: 500;">${os.name}</td>
        <td style="text-align: right; font-weight: bold;">${os.value}</td>
        <td style="text-align: right; color: #4b5563;">${pct}%</td>
      </tr>`;
    }).join('');

    const tableRows = filteredLogs.slice(0, 200).map((log, idx) => {
      const ms = getLogTimestampMs(log);
      const formattedTime = ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 19) : (log.localTime || '');
      const secName = getSectionLabel(log.currentSection || 'home', lang);
      const userDisplay = log.displayName || log.userEmail ? `${log.displayName || 'Guest'} (${log.userEmail || ''})` : 'Guest';
      const region = log.regionCode || extractRegionFromDeviceId(log.deviceId);

      return `<tr>
        <td style="color: #6b7280;">${idx + 1}</td>
        <td style="font-weight: bold; white-space: nowrap;">${formattedTime}</td>
        <td><strong>${userDisplay}</strong></td>
        <td style="font-family: monospace;">${log.ipAddress || '—'} (${region})</td>
        <td style="font-weight: bold; color: #dc2626;">${secName}</td>
        <td>${log.platform || '-'}</td>
        <td>${log.screen || log.viewport || '-'}</td>
        <td>${log.adblockDetected ? '<span class="badge" style="background: #fee2e2; color: #991b1b;">AdBlock</span>' : '<span class="badge" style="background: #dcfce7; color: #166534;">Clean</span>'}</td>
      </tr>`;
    }).join('');

    const html = `
      <div class="header-box">
        <div>
          <div style="font-size: 10px; font-weight: 800; color: #dc2626; text-transform: uppercase; letter-spacing: 1px;">AHA RADIO STATION — ANALYTICS (${dbEngine})</div>
          <h1>${pickLang(lang, {
            ru: 'Официальный Статистический Отчет',
            en: 'Official Analytics & Telemetry Report',
            by: 'Афіцыйная Статыстычная Справаздача',
            de: 'Offizieller Analyse- und Telemetriebericht',
            fr: 'Rapport Officiel Analytique & Télémétrie',
            zh: '官方分析与遥测报告',
          })}</h1>
          <div style="font-size: 10px; color: #4b5563; margin-top: 2px;">
            ${pickLang(lang, { ru: 'Дата формирования:', en: 'Generated:', by: 'Сфарміравана:', de: 'Erstellt:', fr: 'Généré :', zh: '生成日期：' })} ${dateStr} | ${pickLang(lang, { ru: 'Оператор:', en: 'Operator:', by: 'Аператар:', de: 'Bediener:', fr: 'Opérateur :', zh: '操作员：' })} ${user?.email || 'Admin'}
          </div>
        </div>
        <div style="text-align: right; font-size: 10px; font-family: monospace;">
          <div>${pickLang(lang, { ru: 'Период:', en: 'Period:', by: 'Перыяд:', de: 'Zeitraum:', fr: 'Période :', zh: '周期：' })} <strong>${timeRange.toUpperCase()}</strong></div>
          <div>${pickLang(lang, { ru: 'Записей:', en: 'Records:', by: 'Запісаў:', de: 'Einträge:', fr: 'Entrées :', zh: '记录数：' })} <strong>${filteredLogs.length}</strong> | IP: <strong>${ipRegistry.length}</strong></div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-title">${pickLang(lang, { ru: 'Всего визитов', en: 'Total Visits', by: 'Усяго візітаў', de: 'Besuche gesamt', fr: 'Visites totales', zh: '总访问量' })}</div>
          <div class="kpi-val">${totalVisits}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">${pickLang(lang, { ru: 'Уникальные юзеры', en: 'Unique Users', by: 'Унікальныя карыст.', de: 'Einzelne Nutzer', fr: 'Utilisateurs uniques', zh: '独立用户' })}</div>
          <div class="kpi-val">${activeUsersCount}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">${pickLang(lang, { ru: 'Сохранено IP', en: 'Saved IPs', by: 'Захавана IP', de: 'Gespeicherte IPs', fr: 'IP enregistrées', zh: '已存 IP' })}</div>
          <div class="kpi-val">${ipRegistry.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">${pickLang(lang, { ru: 'Доля AdBlock', en: 'AdBlock Share', by: 'Доля AdBlock', de: 'AdBlock-Anteil', fr: 'Part AdBlock', zh: 'AdBlock 占比' })}</div>
          <div class="kpi-val">${adBlockPct}%</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h2>${pickLang(lang, { ru: 'Распределение по ОС', en: 'OS Distribution', by: 'Размеркаванне па АС', de: 'OS-Verteilung', fr: 'Répartition par OS', zh: '系统分布' })}</h2>
          <table>
            <thead>
              <tr>
                <th>${pickLang(lang, { ru: 'ОС', en: 'OS', by: 'АС', de: 'OS', fr: 'OS', zh: '系统' })}</th>
                <th style="text-align: right;">${pickLang(lang, { ru: 'Визиты', en: 'Visits', by: 'Візіты', de: 'Besuche', fr: 'Visites', zh: '访问' })}</th>
                <th style="text-align: right;">${pickLang(lang, { ru: 'Доля', en: 'Share', by: 'Доля', de: 'Anteil', fr: 'Part', zh: '占比' })}</th>
              </tr>
            </thead>
            <tbody>${osRows}</tbody>
          </table>
        </div>
        <div class="card">
          <h2>${pickLang(lang, { ru: 'Параметры базы и фильтра', en: 'Database & Filter Info', by: 'Параметры базы і фільтра', de: 'Datenbank- & Filterinfos', fr: 'Infos base & filtres', zh: '数据库与筛选信息' })}</h2>
          <div style="font-size: 10px; line-height: 1.8; color: #374151; font-family: monospace;">
            <div>• <strong>DB:</strong> ${dbEngine}</div>
            <div>• <strong>${pickLang(lang, { ru: 'Выборка', en: 'Filtered', by: 'Выбарка', de: 'Auswahl', fr: 'Sélection', zh: '筛选' })}:</strong> ${filteredLogs.length} / ${logs.length}</div>
            <div>• <strong>IP:</strong> ${ipRegistry.length}</div>
            <div>• <strong>${pickLang(lang, { ru: 'Топ раздел', en: 'Top section', by: 'Топ раздзел', de: 'Top-Bereich', fr: 'Section top', zh: '热门版块' })}:</strong> ${topSection}</div>
          </div>
        </div>
      </div>

      <h2>${pickLang(lang, { ru: 'Детализированный Реестр Телеметрии', en: 'Detailed Telemetry Registry', by: 'Дэталізаваны Рэестр Тэлеметрыі', de: 'Detailliertes Telemetrie-Register', fr: 'Registre Détaillé de Télémétrie', zh: '详细遥测记录' })}</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>${pickLang(lang, { ru: 'Дата / Время', en: 'Date / Time', by: 'Дата / Час', de: 'Datum / Zeit', fr: 'Date / Heure', zh: '日期/时间' })}</th>
            <th>${pickLang(lang, { ru: 'Пользователь', en: 'User', by: 'Карыстальнік', de: 'Benutzer', fr: 'Utilisateur', zh: '用户' })}</th>
            <th>IP / ${pickLang(lang, { ru: 'Регион', en: 'Region', by: 'Рэгіён', de: 'Region', fr: 'Région', zh: '地区' })}</th>
            <th>${pickLang(lang, { ru: 'Раздел', en: 'Section', by: 'Раздзел', de: 'Bereich', fr: 'Section', zh: '版块' })}</th>
            <th>${pickLang(lang, { ru: 'ОС', en: 'OS', by: 'АС', de: 'OS', fr: 'OS', zh: '系统' })}</th>
            <th>${pickLang(lang, { ru: 'Экран', en: 'Screen', by: 'Экран', de: 'Bildschirm', fr: 'Écran', zh: '屏幕' })}</th>
            <th>${pickLang(lang, { ru: 'Статус', en: 'Status', by: 'Статус', de: 'Status', fr: 'Statut', zh: '状态' })}</th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>

      <div class="footer">
        <div>Aha Radio Station Analytics &copy; 2026</div>
        <div>CONFIDENTIAL — INTERNAL USE ONLY</div>
      </div>
    `;

    printHtmlReport(html, `Aha_Telemetry_Report_${new Date().toISOString().slice(0, 10)}`);
  };

  if (authLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="w-8 h-8 border-4 border-[#ff4d4d] border-t-transparent rounded-full animate-spin shadow-[0_0_15px_rgba(255,77,77,0.3)]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="glass-island border border-white/20 rounded-3xl p-6 sm:p-10 text-center max-w-xl mx-auto my-12 shadow-2xl">
        <div className="w-16 h-16 rounded-full glass-island border border-[#ff4d4d]/30 text-[#ff4d4d] flex items-center justify-center mx-auto mb-5 shadow-[0_0_20px_rgba(255,77,77,0.25)]">
          <Lock size={32} />
        </div>
        <h4 className="text-xl font-black text-white uppercase tracking-wider mb-2">
          {pickLang(lang, { ru: 'Авторизация', en: 'Authorization', by: 'Аўтарызацыя', de: 'Autorisierung', fr: 'Autorisation', zh: '身份验证' })}
        </h4>
        <p className="text-gray-300/80 mb-6 font-bold uppercase tracking-wider text-xs max-w-sm mx-auto leading-relaxed">
          {pickLang(lang, {
            ru: 'Войдите в систему, чтобы получить доступ к разделу аналитики.',
            en: 'Please sign in to access the analytics section.',
            by: 'Увайдзіце ў сістэму, каб атрымаць доступ да раздзела аналітыкі.',
            de: 'Bitte melden Sie sich an, um auf die Analytik zuzugreifen.',
            fr: 'Veuillez vous connecter pour accéder à la section analytique.',
            zh: '请登录以访问分析版块。',
          })}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-center w-full max-w-md mx-auto">
          <GoogleLoginButton lang={lang} className="w-full sm:w-auto" size="md" />
          <button
            onClick={() => window.dispatchEvent(new Event('openEmailLogin'))}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full glass-pill border border-white/20 text-white font-black uppercase tracking-wider text-xs hover:bg-[#ff4d4d] hover:text-white hover:border-[#ff4d4d] transition-all active:scale-95 shadow-xl cursor-pointer"
          >
            <Mail size={16} />
            {pickLang(lang, {
              ru: 'Войти по почте',
              en: 'Sign in with email',
              by: 'Увайсці па пошце',
              de: 'Mit E-Mail anmelden',
              fr: 'Connexion par e-mail',
              zh: '邮箱登录',
            })}
          </button>
        </div>
      </div>
    );
  }

  const pageNumbers = buildPaginationRange(safeCurrentPage, totalPages);

  return (
    <div className="max-w-6xl mx-auto space-y-5 selection:bg-[#ff4d4d]/30 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-[#ff4d4d] to-pink-500 uppercase flex items-center gap-3 tracking-widest">
            <Activity className="w-7 h-7 sm:w-8 sm:h-8 text-[#ff4d4d] shrink-0" />
            {pickLang(lang, {
              ru: 'Телеметрия и Аналитика',
              en: 'Telemetry & Analytics',
              by: 'Тэлеметрыя і Аналітыка',
              de: 'Telemetrie & Analytik',
              fr: 'Télémétrie & Analytique',
              zh: '遥测与分析',
            })}
          </h2>
          <div className="flex items-center gap-2.5 flex-wrap mt-1">
            <p className="text-xs sm:text-sm text-gray-300/85">
              {pickLang(lang, {
                ru: 'Мониторинг визитов, устройств, регионов и IP-адресов.',
                en: 'User visits, device IDs, regions and IP registry.',
                by: 'Маніторынг візітаў, прылад, рэгіёнаў і IP-адрасоў.',
                de: 'Überwachung von Besuchen, Geräten, Regionen und IPs.',
                fr: 'Suivi des visites, appareils, régions et adresses IP.',
                zh: '访问、设备标识、地区及 IP 注册表监控。',
              })}
            </p>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[10px] font-mono font-bold">
              <Server size={11} />
              {dbEngine}
            </span>
          </div>
        </div>

        {/* Actions & Search */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-full glass-island border border-white/20 text-[11px] font-mono">
            <button
              onClick={() => fetchTelemetryData(false)}
              disabled={isRefreshing}
              className="p-1 rounded-full text-gray-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
              title={pickLang(lang, { ru: 'Обновить сейчас', en: 'Refresh now', by: 'Абнавіць зараз', de: 'Jetzt aktualisieren', fr: 'Actualiser', zh: '立即刷新' })}
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin text-[#ff4d4d]' : ''} />
            </button>
            <button
              onClick={() => {
                resetDataFetchingTimers();
                const next = !isLiveSyncActive;
                setIsLiveSyncActive(next);
                if (next && autoRefreshIntervalSec > 0) {
                  pollingIntervalRef.current = setInterval(() => fetchTelemetryData(true), autoRefreshIntervalSec * 1000);
                }
              }}
              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase transition-colors cursor-pointer ${
                isLiveSyncActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' : 'bg-white/5 text-gray-400'
              }`}
              title={pickLang(lang, { ru: 'Авто-обновление (15с)', en: 'Auto-sync (15s)', by: 'Аўта-абнаўленне (15с)', de: 'Auto-Sync (15s)', fr: 'Synchro auto (15s)', zh: '自动刷新 (15秒)' })}
            >
              {isLiveSyncActive ? pickLang(lang, { ru: 'Авто 15с', en: 'Auto 15s', by: 'Аўта 15с', de: 'Auto 15s', fr: 'Auto 15s', zh: '自动 15s' }) : 'OFF'}
            </button>
          </div>

          <div className="relative flex-1 min-w-[180px] sm:w-60">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input
              type="text"
              placeholder={pickLang(lang, {
                ru: 'Поиск: IP, юзер, регион, dev...',
                en: 'Search IP, user, region, dev...',
                by: 'Пошук: IP, юзер, рэгіён...',
                de: 'Suche: IP, Nutzer, Region...',
                fr: 'Rechercher IP, utilisateur, région...',
                zh: '搜索 IP、用户、地区、设备...',
              })}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
                setIpPage(1);
              }}
              className="w-full glass-island border border-white/20 focus:border-[#ff4d4d] text-white pl-9 pr-8 py-2 rounded-full text-xs font-medium outline-none transition-all placeholder:text-gray-400"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                  setIpPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <button
            onClick={() => handleResetTrafficData(false)}
            className="px-3 py-2 rounded-full glass-island hover:bg-amber-500/20 text-amber-300 border border-amber-500/35 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
            title={pickLang(lang, { ru: 'Очистить локальный вид и фильтры', en: 'Reset local view', by: 'Скінуць выгляд', de: 'Ansicht zurücksetzen', fr: 'Réinitialiser la vue', zh: '重置视图' })}
          >
            <RotateCcw size={13} />
            <span className="hidden sm:inline">{pickLang(lang, { ru: 'Сброс', en: 'Reset', by: 'Скід', de: 'Reset', fr: 'Reset', zh: '重置' })}</span>
          </button>

          <button
            onClick={exportToCSV}
            disabled={filteredLogs.length === 0}
            className="px-3 py-2 rounded-full glass-island hover:bg-[#ff4d4d] text-gray-200 hover:text-white border border-white/20 hover:border-[#ff4d4d] text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 cursor-pointer"
            title="CSV"
          >
            <FileSpreadsheet size={13} />
            <span className="hidden sm:inline">CSV</span>
          </button>

          <button
            onClick={triggerPrintTelemetry}
            disabled={filteredLogs.length === 0}
            className="px-3 py-2 rounded-full glass-island hover:bg-[#a855f7] text-gray-200 hover:text-white border border-white/20 hover:border-[#a855f7] text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 cursor-pointer"
            title={pickLang(lang, { ru: 'Печать / PDF', en: 'Print / PDF', by: 'Друк / PDF', de: 'Drucken / PDF', fr: 'Imprimer / PDF', zh: '打印 / PDF' })}
          >
            <Printer size={13} />
            <span className="hidden sm:inline">{pickLang(lang, { ru: 'Печать', en: 'Print', by: 'Друк', de: 'Drucken', fr: 'Imprimer', zh: '打印' })}</span>
          </button>

          {role === 'admin' && (
            <button
              onClick={() => handleResetTrafficData(true)}
              disabled={isDeletingAll}
              className="px-3 py-2 rounded-full glass-island hover:bg-red-600 text-red-400 hover:text-white border border-red-500/40 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 cursor-pointer"
              title={pickLang(lang, { ru: 'Полная очистка SQLite базы и IP', en: 'Purge SQLite database & IPs', by: 'Поўная ачыстка БД і IP', de: 'SQLite-DB & IPs leeren', fr: 'Purger la BD SQLite & IPs', zh: '清空数据库与 IP' })}
            >
              <Trash2 size={13} />
              <span className="hidden sm:inline">
                {isDeletingAll ? '...' : pickLang(lang, { ru: 'Очистить БД', en: 'Purge DB', by: 'Ачысціць БД', de: 'DB leeren', fr: 'Purger BD', zh: '清空库' })}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Notice Banner */}
      <AnimatePresence>
        {resetNotice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs font-bold ${
              resetNotice.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>{resetNotice.message}</span>
            </div>
            <button onClick={() => setResetNotice(null)} className="p-1 rounded-full hover:bg-white/10 text-gray-300">
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Balanced Horizontal Sub-Tab Bar */}
      <div
        ref={tabsScrollRef}
        className="flex items-center gap-2 glass-island border border-white/20 p-1.5 rounded-full overflow-x-auto no-scrollbar max-w-full shadow-inner"
      >
        <button
          onClick={() => setActiveTab('telemetry')}
          className={`shrink-0 flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'telemetry'
              ? 'bg-gradient-to-r from-red-600 to-[#ff4d4d] text-white shadow-[0_4px_14px_rgba(255,77,77,0.35)]'
              : 'text-gray-300 hover:text-white hover:bg-white/10'
          }`}
        >
          <BarChart2 size={15} />
          <span>{pickLang(lang, { ru: 'Телеметрия и Визиты', en: 'Telemetry & Visits', by: 'Тэлеметрыя і Візіты', de: 'Telemetrie & Besuche', fr: 'Télémétrie & Visites', zh: '遥测与访问' })}</span>
          <span className="px-1.5 py-0.5 rounded-full bg-black/25 text-[10px] font-mono tabular-nums">{logs.length}</span>
        </button>

        <button
          onClick={() => setActiveTab('ip_registry')}
          className={`shrink-0 flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'ip_registry'
              ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-[0_4px_14px_rgba(6,182,212,0.35)]'
              : 'text-gray-300 hover:text-white hover:bg-white/10'
          }`}
        >
          <Globe size={15} />
          <span>{pickLang(lang, { ru: 'Реестр IP-адресов', en: 'IP Registry', by: 'Рэестр IP-адрасоў', de: 'IP-Register', fr: 'Registre IP', zh: 'IP 注册表' })}</span>
          <span className="px-1.5 py-0.5 rounded-full bg-black/25 text-[10px] font-mono tabular-nums">{ipRegistry.length}</span>
        </button>

        <button
          onClick={() => setActiveTab('audit_logs')}
          className={`shrink-0 flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'audit_logs'
              ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-[0_4px_14px_rgba(168,85,247,0.35)]'
              : 'text-gray-300 hover:text-white hover:bg-white/10'
          }`}
        >
          <ShieldCheck size={15} />
          <span>{pickLang(lang, { ru: 'Журнал Админов', en: 'Admin Audit', by: 'Журнал Адмінаў', de: 'Admin-Audit', fr: 'Audit Admin', zh: '管理审计' })}</span>
        </button>
      </div>

      {activeTab === 'audit_logs' ? (
        <AdminAuditLogs lang={lang} />
      ) : activeTab === 'ip_registry' ? (
        /* IP REGISTRY SECTION */
        <div className="glass-island border border-white/20 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Globe className="text-cyan-400" size={20} />
                {pickLang(lang, {
                  ru: 'Сохранённые IP-адреса и Гео-профили',
                  en: 'Persisted IP Addresses & Geo Profiles',
                  by: 'Захаваныя IP-адрасы і Геа-профілі',
                  de: 'Gespeicherte IPs & Geo-Profile',
                  fr: 'Adresses IP & Profils Géo enregistrés',
                  zh: '已保存的 IP 与地理信息',
                })}
                <span className="text-xs font-mono text-gray-400 tabular-nums">({filteredIps.length})</span>
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                {pickLang(lang, {
                  ru: 'Каждый зафиксированный IP сохраняется в выделенной БД с привязкой к региону, аккаунтам и Device ID.',
                  en: 'Every observed IP is persisted in the dedicated analytics DB with region, accounts and Device IDs.',
                  by: 'Кожны зафіксаваны IP захоўваецца ў БД з прывязкай да рэгіёна, акаўнтаў і Device ID.',
                  de: 'Jede erfasste IP wird mit Region, Konten und Geräte-IDs in der Datenbank gespeichert.',
                  fr: 'Chaque IP observée est stockée avec sa région, ses comptes et Device ID.',
                  zh: '每个检测到的 IP 都会连同地区、账号和设备 ID 保存在分析数据库中。',
                })}
              </p>
            </div>
          </div>

          {filteredIps.length === 0 ? (
            <div className="py-14 text-center text-gray-400 text-sm">
              <Globe className="w-10 h-10 mx-auto mb-2 text-gray-500" />
              {pickLang(lang, {
                ru: 'Сохранённые IP-адреса пока не найдены.',
                en: 'No saved IP records found yet.',
                by: 'Захаваныя IP-адрасы пакуль не знойдзены.',
                de: 'Noch keine gespeicherten IPs gefunden.',
                fr: 'Aucune adresse IP enregistrée pour le moment.',
                zh: '暂未找到已保存的 IP 记录。',
              })}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {paginatedIps.map((ipItem) => {
                  const lastSeenDt = formatShortDateTime(ipItem.lastSeen, undefined, lang);
                  const firstSeenDt = formatShortDateTime(ipItem.firstSeen, undefined, lang);
                  const region = ipItem.regionCode || extractRegionFromDeviceId(ipItem.lastDeviceId);

                  return (
                    <div
                      key={ipItem.ipAddress}
                      className="rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/15 hover:border-cyan-400/40 p-4 transition-all flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2 py-0.5 rounded-lg bg-red-500/20 border border-red-400/35 text-[#ff6b6b] font-mono text-[11px] font-black shrink-0">
                              {region}
                            </span>
                            <span className="font-mono text-sm font-black text-white truncate tabular-nums">
                              {ipItem.ipAddress}
                            </span>
                            <button
                              onClick={() => copyToClipboard(ipItem.ipAddress)}
                              className="p-1 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                              title="Copy IP"
                            >
                              {copiedValue === ipItem.ipAddress ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                            </button>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[10px] font-mono font-bold tabular-nums shrink-0">
                            {ipItem.hitCount} {pickLang(lang, { ru: 'хит.', en: 'hits', by: 'хіт.', de: 'Hits', fr: 'clics', zh: '次' })}
                          </span>
                        </div>

                        <div className="text-[11px] text-gray-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={11} className="text-rose-400" />
                            {ipItem.city !== 'Unknown' ? `${ipItem.city}, ` : ''}{ipItem.countryName || 'Unknown'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-gray-400 truncate max-w-full">
                            <Wifi size={11} className="text-amber-400 shrink-0" />
                            <span className="truncate">{ipItem.isp || 'Unknown ISP'}</span>
                          </span>
                        </div>

                        <div className="rounded-xl bg-black/25 border border-white/10 p-2.5 space-y-1 text-[11px]">
                          <div className="text-white font-bold truncate">
                            {ipItem.lastDisplayName || 'Guest'}
                            {ipItem.lastUserEmail && ipItem.lastUserEmail !== 'anonymous' && (
                              <span className="text-gray-400 font-normal ml-1.5">({ipItem.lastUserEmail})</span>
                            )}
                          </div>
                          {ipItem.lastDeviceId && (
                            <div className="font-mono text-[10px] text-purple-300 truncate" title={ipItem.lastDeviceId}>
                              DEV: {ipItem.lastDeviceId}
                            </div>
                          )}
                          <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono tabular-nums pt-0.5">
                            <span>{pickLang(lang, { ru: 'Аккаунтов:', en: 'Users:', by: 'Акаўнтаў:', de: 'Nutzer:', fr: 'Comptes :', zh: '账号：' })} {ipItem.userIds.length}</span>
                            <span>{pickLang(lang, { ru: 'Устройств:', en: 'Devices:', by: 'Прылад:', de: 'Geräte:', fr: 'Appareils :', zh: '设备：' })} {ipItem.deviceIds.length}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[10px] font-mono text-gray-400 tabular-nums">
                        <div>
                          <div>{pickLang(lang, { ru: 'Первый:', en: 'First:', by: 'Першы:', de: 'Erste:', fr: 'Première :', zh: '首次：' })} {firstSeenDt.date} {firstSeenDt.time}</div>
                          <div>{pickLang(lang, { ru: 'Посл.:', en: 'Last:', by: 'Апош.:', de: 'Letzte:', fr: 'Dernière :', zh: '最近：' })} {lastSeenDt.date} {lastSeenDt.time}</div>
                        </div>
                        <button
                          onClick={() => {
                            setSearchQuery(ipItem.ipAddress);
                            setCurrentPage(1);
                            setActiveTab('telemetry');
                          }}
                          className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#ff4d4d] text-white font-sans font-bold text-[11px] transition-colors cursor-pointer shrink-0"
                        >
                          {pickLang(lang, { ru: 'Логи IP', en: 'Filter Logs', by: 'Логі IP', de: 'IP-Logs', fr: 'Journaux IP', zh: '筛选日志' })}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* IP Pagination */}
              {totalIpPages > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                  <span className="text-gray-400 font-mono tabular-nums">
                    {pickLang(lang, {
                      ru: `Стр. ${safeIpPage} из ${totalIpPages}`,
                      en: `Page ${safeIpPage} of ${totalIpPages}`,
                      by: `Стар. ${safeIpPage} з ${totalIpPages}`,
                      de: `Seite ${safeIpPage} von ${totalIpPages}`,
                      fr: `Page ${safeIpPage} sur ${totalIpPages}`,
                      zh: `第 ${safeIpPage} / ${totalIpPages} 页`,
                    })}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={safeIpPage <= 1}
                      onClick={() => setIpPage((p) => Math.max(1, p - 1))}
                      className="p-2 rounded-full glass-island border border-white/20 text-gray-200 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      disabled={safeIpPage >= totalIpPages}
                      onClick={() => setIpPage((p) => Math.min(totalIpPages, p + 1))}
                      className="p-2 rounded-full glass-island border border-white/20 text-gray-200 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        /* TELEMETRY & ENGAGEMENT TAB */
        <>
          <AnalyticsCharts
            logs={logs}
            lang={lang}
            timeRange={timeRange}
            onTimeRangeChange={setTimeRange}
            selectedSection={selectedSectionFilter}
            onSectionChange={setSelectedSectionFilter}
            uniqueIpsCount={ipRegistry.length}
            dbEngine={dbEngine}
          />

          {/* Quick Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 glass-island border border-white/20 p-3.5 rounded-3xl shadow-lg">
            <div className="flex items-center gap-2 flex-wrap">
              <Filter size={15} className="text-[#ff4d4d] ml-1" />
              <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                {pickLang(lang, { ru: 'Период:', en: 'Period:', by: 'Перыяд:', de: 'Zeitraum:', fr: 'Période :', zh: '周期：' })}
              </span>
              <div className="flex items-center glass-island border border-white/15 rounded-full p-1 shadow-inner">
                {(['24h', '7d', '30d', 'all'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      setTimeRange(p);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      timeRange === p
                        ? 'bg-gradient-to-r from-red-600 to-[#ff4d4d] text-white shadow-md font-black'
                        : 'text-gray-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {p.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {/* View Switcher: Preview Cards vs Compact Scrollable Table */}
              <div className="flex items-center glass-island border border-white/15 rounded-full p-1">
                <button
                  onClick={() => setViewMode('preview')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    viewMode === 'preview' ? 'bg-[#ff4d4d] text-white font-black' : 'text-gray-300 hover:text-white'
                  }`}
                >
                  <LayoutGrid size={13} />
                  <span>{pickLang(lang, { ru: 'Превью', en: 'Preview', by: 'Прэв’ю', de: 'Vorschau', fr: 'Aperçu', zh: '预览' })}</span>
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    viewMode === 'table' ? 'bg-[#ff4d4d] text-white font-black' : 'text-gray-300 hover:text-white'
                  }`}
                >
                  <Table2 size={13} />
                  <span>{pickLang(lang, { ru: 'Таблица', en: 'Table', by: 'Табліца', de: 'Tabelle', fr: 'Tableau', zh: '表格' })}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                  {pickLang(lang, { ru: 'Раздел:', en: 'Section:', by: 'Раздзел:', de: 'Bereich:', fr: 'Section :', zh: '版块：' })}
                </span>
                <div className="w-36 sm:w-44">
                  <CustomSelect
                    value={selectedSectionFilter}
                    onChange={(val) => {
                      setSelectedSectionFilter(val);
                      setCurrentPage(1);
                    }}
                    className="!glass-island !border-white/20 !text-gray-200 !text-xs !rounded-full !px-3.5 !py-1.5"
                    options={[
                      { value: 'ALL', label: pickLang(lang, { ru: 'Все разделы', en: 'All Sections', by: 'Усе раздзелы', de: 'Alle Bereiche', fr: 'Toutes sections', zh: '所有版块' }) },
                      ...activeSections.map((sec) => ({
                        value: sec,
                        label: getSectionLabel(sec, lang)
                      }))
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* DATA PREVIEW / TABLE VIEW */}
          <div className="glass-island border border-white/20 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4">
            {/* Top Bar with Counts + Page Size + Pagination */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <Database className="text-[#ff4d4d]" size={19} />
                <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
                  {viewMode === 'preview'
                    ? pickLang(lang, { ru: 'Превью событий', en: 'Telemetry Preview', by: 'Прэв’ю падзей', de: 'Ereignisvorschau', fr: 'Aperçu télémétrie', zh: '事件预览' })
                    : pickLang(lang, { ru: 'Таблица событий', en: 'Telemetry Table', by: 'Табліца падзей', de: 'Ereignistabelle', fr: 'Tableau télémétrie', zh: '事件表格' })}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-mono text-gray-200 tabular-nums">
                  {filteredLogs.length}
                </span>
              </div>

              <div className="flex items-center gap-3 flex-wrap justify-between sm:justify-end">
                <div className="flex items-center gap-1.5 text-xs text-gray-300">
                  <span className="text-gray-400">{pickLang(lang, { ru: 'На стр.:', en: 'Per page:', by: 'На стар.:', de: 'Pro Seite:', fr: 'Par page :', zh: '每页：' })}</span>
                  {[15, 30, 50].map((size) => (
                    <button
                      key={size}
                      onClick={() => {
                        setLogsPerPage(size);
                        setCurrentPage(1);
                      }}
                      className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                        logsPerPage === size ? 'bg-[#ff4d4d] text-white' : 'bg-white/5 text-gray-300 hover:bg-white/15'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                {viewMode === 'table' && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => tableContainerRef.current?.scrollBy({ left: -260, behavior: 'smooth' })}
                      className="p-1.5 rounded-full glass-island border border-white/20 text-gray-200 hover:text-white cursor-pointer"
                      title={pickLang(lang, { ru: 'Листать таблицу влево', en: 'Scroll left', by: 'Гаротаць улева', de: 'Nach links', fr: 'Défiler à gauche', zh: '向左滚动' })}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      onClick={() => tableContainerRef.current?.scrollBy({ left: 260, behavior: 'smooth' })}
                      className="p-1.5 rounded-full glass-island border border-white/20 text-gray-200 hover:text-white cursor-pointer"
                      title={pickLang(lang, { ru: 'Листать таблицу вправо', en: 'Scroll right', by: 'Гаротаць управа', de: 'Nach rechts', fr: 'Défiler à droite', zh: '向右滚动' })}
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-48">
                <span className="text-gray-300 text-sm">
                  {pickLang(lang, { ru: 'Загрузка аналитики...', en: 'Loading analytics...', by: 'Загрузка аналітыкі...', de: 'Analytik wird geladen...', fr: 'Chargement analytique...', zh: '加载分析数据...' })}
                </span>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center text-gray-400">
                <Database className="w-11 h-11 text-gray-500 mb-2" />
                <p className="text-sm">{pickLang(lang, { ru: 'Записи не найдены или список пуст.', en: 'No telemetry logs found.', by: 'Запісы не знойдзены.', de: 'Keine Einträge gefunden.', fr: 'Aucune entrée trouvée.', zh: '未找到遥测记录。' })}</p>
              </div>
            ) : viewMode === 'preview' ? (
              /* COMPACT BALANCED PREVIEW CARDS (ZERO CLIPPING) */
              <div className="space-y-2.5">
                {paginatedLogs.map((log) => {
                  const region = log.regionCode || extractRegionFromDeviceId(log.deviceId);
                  const ms = getLogTimestampMs(log);
                  const dt = formatShortDateTime(ms, log.localTime, lang);
                  const shortDev = log.deviceId
                    ? (log.deviceId.length > 26 ? `${log.deviceId.slice(0, 26)}…` : log.deviceId)
                    : 'N/A';

                  return (
                    <div
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className="rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/12 hover:border-[#ff4d4d]/45 p-3.5 sm:p-4 transition-all cursor-pointer group"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        {/* Identity & Region + Device ID */}
                        <div className="min-w-0 lg:w-[30%] space-y-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2 py-0.5 rounded-md bg-red-500/20 border border-red-400/40 text-[#ff7070] font-mono text-[10px] font-black shrink-0">
                              {region}
                            </span>
                            <span className="font-bold text-sm text-white truncate group-hover:text-[#ff6b6b] transition-colors">
                              {log.displayName || 'Guest User'}
                            </span>
                          </div>
                          <div className="text-[11px] text-gray-400 truncate">
                            {log.userEmail || 'anonymous'}
                          </div>
                          <div className="text-[10px] font-mono text-purple-300/90 truncate" title={log.deviceId || ''}>
                            ID: {shortDev}
                          </div>
                        </div>

                        {/* IP + Geo + Section + Hardware Preview */}
                        <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 font-mono text-[11px] font-bold truncate tabular-nums">
                                <Globe size={11} className="shrink-0" />
                                <span className="truncate">{log.ipAddress || 'unknown'}</span>
                              </span>
                              {log.ipAddress && log.ipAddress !== 'unknown' && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyToClipboard(log.ipAddress!);
                                  }}
                                  className="p-1 rounded-full text-gray-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                                  title="Copy IP"
                                >
                                  {copiedValue === log.ipAddress ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                                </button>
                              )}
                            </div>
                            <div className="text-[10px] text-gray-400 truncate">
                              {[log.ipCity, log.ipCountry, log.timezone].filter((v) => v && v !== 'Unknown').slice(0, 2).join(' · ') || '—'}
                            </div>
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-full bg-[#ff4d4d]/15 border border-[#ff4d4d]/35 text-[#ff6b6b] font-black uppercase text-[10px]">
                                {getSectionLabel(log.currentSection || 'home', lang)}
                              </span>
                              {log.eventName && (
                                <span className="px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/30 text-purple-300 font-mono text-[10px] truncate max-w-[140px]">
                                  {log.eventName}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-gray-400 font-mono truncate tabular-nums">
                              {log.platform || 'Web'} · {log.screen || '—'} · {log.cores || '?'}c / {log.memory || '?'}GB
                            </div>
                          </div>
                        </div>

                        {/* Time & Actions (Always Visible, Never Clipped) */}
                        <div
                          className="flex items-center justify-between lg:justify-end gap-2.5 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/10 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="text-left lg:text-right font-mono tabular-nums">
                            <div className="text-xs font-bold text-gray-100">{dt.time}</div>
                            <div className="text-[10px] text-gray-400">{dt.date}</div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => setSelectedLog(log)}
                              className="px-3 py-1.5 rounded-full glass-island border border-white/20 hover:border-cyan-400/60 text-cyan-300 hover:text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Eye size={13} />
                              <span>{pickLang(lang, { ru: 'Карточка', en: 'Card', by: 'Картка', de: 'Karte', fr: 'Fiche', zh: '卡片' })}</span>
                            </button>
                            {(role === 'admin' || role === 'moderator') && (
                              <button
                                onClick={() => handleDeleteLog(log.id)}
                                className="p-2 rounded-full glass-island border border-white/20 hover:border-red-500/60 text-gray-400 hover:text-red-400 transition-colors cursor-pointer"
                                title={pickLang(lang, { ru: 'Удалить', en: 'Delete', by: 'Выдаліць', de: 'Löschen', fr: 'Supprimer', zh: '删除' })}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* HORIZONTAL SCROLLABLE TABLE WITH STICKY ACTIONS */
              <div
                ref={tableContainerRef}
                className="overflow-x-auto rounded-2xl border border-white/15"
              >
                <table className="w-full min-w-[980px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-white/5 border-b border-white/10 text-gray-300 uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-3.5 font-bold">{pickLang(lang, { ru: 'Юзер & Устройство', en: 'User & Device', by: 'Юзер і Прылада', de: 'Nutzer & Gerät', fr: 'Utilisateur & Appareil', zh: '用户与设备' })}</th>
                      <th className="py-3 px-3.5 font-bold">IP &amp; Geo</th>
                      <th className="py-3 px-3.5 font-bold">{pickLang(lang, { ru: 'Раздел', en: 'Section', by: 'Раздзел', de: 'Bereich', fr: 'Section', zh: '版块' })}</th>
                      <th className="py-3 px-3.5 font-bold">{pickLang(lang, { ru: 'Платформа', en: 'Platform', by: 'Платформа', de: 'Plattform', fr: 'Plateforme', zh: '平台' })}</th>
                      <th className="py-3 px-3.5 font-bold">{pickLang(lang, { ru: 'Экран', en: 'Screen', by: 'Экран', de: 'Bildschirm', fr: 'Écran', zh: '屏幕' })}</th>
                      <th className="py-3 px-3.5 font-bold">{pickLang(lang, { ru: 'Железо', en: 'Hardware', by: 'Жалеза', de: 'Hardware', fr: 'Matériel', zh: '硬件' })}</th>
                      <th className="py-3 px-3.5 font-bold text-right sticky right-0 bg-[#14141f]/95 backdrop-blur-md">
                        {pickLang(lang, { ru: 'Время & Действия', en: 'Time & Actions', by: 'Час і Дзеянні', de: 'Zeit & Aktionen', fr: 'Heure & Actions', zh: '时间与操作' })}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {paginatedLogs.map((log) => {
                      const region = log.regionCode || extractRegionFromDeviceId(log.deviceId);
                      const ms = getLogTimestampMs(log);
                      const dt = formatShortDateTime(ms, log.localTime, lang);
                      return (
                        <tr
                          key={log.id}
                          onClick={() => setSelectedLog(log)}
                          className="hover:bg-white/10 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-3.5">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-[#ff6b6b] font-mono text-[10px] font-black">
                                {region}
                              </span>
                              <span className="font-bold text-white max-w-[140px] truncate">{log.displayName || 'Guest'}</span>
                            </div>
                            <div className="text-[10px] text-gray-400 max-w-[170px] truncate">{log.userEmail || 'anonymous'}</div>
                            {log.deviceId && (
                              <div className="text-[9px] text-purple-300 font-mono max-w-[170px] truncate">{log.deviceId}</div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 font-mono tabular-nums">
                            <div className="text-cyan-300 font-bold">{log.ipAddress || 'unknown'}</div>
                            <div className="text-[10px] text-gray-400 max-w-[140px] truncate">
                              {[log.ipCity, log.ipCountry].filter((v) => v && v !== 'Unknown').join(', ') || '—'}
                            </div>
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="px-2 py-0.5 rounded-full bg-[#ff4d4d]/15 border border-[#ff4d4d]/30 text-[#ff6b6b] text-[10px] font-black uppercase">
                              {getSectionLabel(log.currentSection || 'home', lang)}
                            </span>
                            {log.eventName && (
                              <div className="text-[10px] text-cyan-300 font-mono mt-1 truncate max-w-[130px]">{log.eventName}</div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-gray-200">
                            <div className="font-semibold flex items-center gap-1">
                              <Monitor size={12} className="text-[#ff4d4d]" />
                              {log.platform || 'Web'}
                            </div>
                            <div className="text-[10px] text-gray-400">{log.language} · {log.timezone}</div>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-gray-200 tabular-nums">
                            <div>{log.screen || '—'}</div>
                            <div className="text-[10px] text-gray-400">{log.viewport || '—'}</div>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-[10px] text-gray-300 tabular-nums">
                            <div><Cpu size={11} className="inline text-cyan-400 mr-1" />{log.cores || '?'}c · {log.memory || '?'} GB</div>
                            <div className="text-gray-400">{log.connectionType || '—'}</div>
                          </td>
                          <td
                            className="py-3 px-3.5 text-right sticky right-0 bg-[#14141f]/95 backdrop-blur-md"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-end gap-2">
                              <div className="text-right font-mono tabular-nums">
                                <div className="text-[11px] font-bold text-gray-100">{dt.time}</div>
                                <div className="text-[9px] text-gray-400">{dt.date}</div>
                              </div>
                              <button
                                onClick={() => setSelectedLog(log)}
                                className="p-1.5 rounded-full glass-island border border-white/20 text-cyan-300 hover:text-white cursor-pointer"
                                title={pickLang(lang, { ru: 'Открыть карточку', en: 'Inspect', by: 'Адкрыць картку', de: 'Details', fr: 'Inspecter', zh: '查看卡片' })}
                              >
                                <Eye size={13} />
                              </button>
                              {(role === 'admin' || role === 'moderator') && (
                                <button
                                  onClick={() => handleDeleteLog(log.id)}
                                  className="p-1.5 rounded-full glass-island border border-white/20 text-gray-400 hover:text-red-400 cursor-pointer"
                                  title={pickLang(lang, { ru: 'Удалить', en: 'Delete', by: 'Выдаліць', de: 'Löschen', fr: 'Supprimer', zh: '删除' })}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Enhanced Numbered Pagination Bar */}
            {filteredLogs.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10">
                <div className="text-xs text-gray-400 font-mono tabular-nums">
                  {(() => {
                    const from = (safeCurrentPage - 1) * logsPerPage + 1;
                    const to = Math.min(safeCurrentPage * logsPerPage, filteredLogs.length);
                    const total = filteredLogs.length;
                    return pickLang(lang, {
                      ru: `Показано ${from}–${to} из ${total}`,
                      en: `Showing ${from}–${to} of ${total}`,
                      by: `Паказана ${from}–${to} з ${total}`,
                      de: `Zeige ${from}–${to} von ${total}`,
                      fr: `Affichage ${from}–${to} sur ${total}`,
                      zh: `显示 ${from}–${to} / ${total}`,
                    });
                  })()}
                </div>

                <div className="flex items-center gap-1 flex-wrap justify-center">
                  <button
                    disabled={safeCurrentPage === 1}
                    onClick={() => setCurrentPage(1)}
                    className="p-2 rounded-full glass-island border border-white/20 text-gray-300 hover:text-white disabled:opacity-30 cursor-pointer"
                    aria-label="First page"
                  >
                    <ChevronsLeft size={14} />
                  </button>
                  <button
                    disabled={safeCurrentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-2 rounded-full glass-island border border-white/20 text-gray-300 hover:text-white disabled:opacity-30 cursor-pointer"
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={14} />
                  </button>

                  {pageNumbers.map((item, idx) =>
                    item === 'ellipsis' ? (
                      <span key={`el-${idx}`} className="px-2 text-xs text-gray-500">…</span>
                    ) : (
                      <button
                        key={item}
                        onClick={() => setCurrentPage(item)}
                        className={`min-w-[32px] h-8 px-2 rounded-full text-xs font-mono font-bold transition-all cursor-pointer tabular-nums ${
                          item === safeCurrentPage
                            ? 'bg-gradient-to-r from-red-600 to-[#ff4d4d] text-white shadow-md'
                            : 'glass-island border border-white/15 text-gray-300 hover:text-white hover:border-white/30'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}

                  <button
                    disabled={safeCurrentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-2 rounded-full glass-island border border-white/20 text-gray-300 hover:text-white disabled:opacity-30 cursor-pointer"
                    aria-label="Next page"
                  >
                    <ChevronRight size={14} />
                  </button>
                  <button
                    disabled={safeCurrentPage >= totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                    className="p-2 rounded-full glass-island border border-white/20 text-gray-300 hover:text-white disabled:opacity-30 cursor-pointer"
                    aria-label="Last page"
                  >
                    <ChevronsRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* FULL-DETAIL CARD MODAL ("внутри вся инфа как в карточке") */}
      <AnimatePresence>
        {selectedLog && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md"
            onClick={() => setSelectedLog(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-modal border border-white/20 rounded-3xl p-5 sm:p-7 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-5"
            >
              {/* Modal Top Bar + Card Flipping Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-[#ff4d4d]/15 border border-[#ff4d4d]/40 text-[#ff4d4d] flex items-center justify-center shrink-0">
                    <Activity size={20} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-400/35 text-[#ff6b6b] font-mono text-[11px] font-black">
                        {selectedLog.regionCode || extractRegionFromDeviceId(selectedLog.deviceId)}
                      </span>
                      <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wider truncate">
                        {selectedLog.displayName || 'Guest User'}
                      </h3>
                    </div>
                    <p className="text-[11px] font-mono text-gray-400 truncate">ID: {selectedLog.id}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedLogIndex >= 0 && (
                    <div className="flex items-center gap-1 bg-white/5 border border-white/15 rounded-full p-1">
                      <button
                        disabled={selectedLogIndex <= 0}
                        onClick={() => selectedLogIndex > 0 && setSelectedLog(filteredLogs[selectedLogIndex - 1])}
                        className="p-1.5 rounded-full text-gray-200 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        title={pickLang(lang, { ru: 'Предыдущая карточка', en: 'Previous card', by: 'Папярэдняя картка', de: 'Vorherige Karte', fr: 'Fiche précédente', zh: '上一张卡片' })}
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <span className="px-2 text-[11px] font-mono text-gray-300 tabular-nums">
                        {selectedLogIndex + 1} / {filteredLogs.length}
                      </span>
                      <button
                        disabled={selectedLogIndex >= filteredLogs.length - 1}
                        onClick={() =>
                          selectedLogIndex < filteredLogs.length - 1 &&
                          setSelectedLog(filteredLogs[selectedLogIndex + 1])
                        }
                        className="p-1.5 rounded-full text-gray-200 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        title={pickLang(lang, { ru: 'Следующая карточка', en: 'Next card', by: 'Наступная картка', de: 'Nächste Karte', fr: 'Fiche suivante', zh: '下一张卡片' })}
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => setSelectedLog(null)}
                    className="p-2 text-gray-300 hover:text-white rounded-full glass-island border border-white/20 hover:bg-[#ff4d4d] hover:border-[#ff4d4d] transition-colors cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Detail Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs font-mono">
                {/* Identity & Device */}
                <div className="glass-island border border-white/15 p-4 rounded-2xl space-y-1.5">
                  <span className="text-gray-400 uppercase tracking-widest text-[10px] block font-sans font-bold">
                    {pickLang(lang, { ru: 'Пользователь и Устройство', en: 'Identity & Device', by: 'Карыстальнік і Прылада', de: 'Identität & Gerät', fr: 'Identité & Appareil', zh: '用户与设备' })}
                  </span>
                  <div className="text-white font-bold text-sm">{selectedLog.displayName || 'Guest'}</div>
                  <div className="text-gray-300 break-all">{selectedLog.userEmail || 'anonymous'}</div>
                  <div className="text-[#ff6b6b] text-[11px] break-all">UID: {selectedLog.userId || 'anonymous'}</div>
                  {selectedLog.deviceId && (
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <div className="text-purple-300 text-[11px] break-all">
                        Device ID: {selectedLog.deviceId}
                      </div>
                      <button
                        onClick={() => copyToClipboard(selectedLog.deviceId!)}
                        className="p-1 rounded bg-white/5 hover:bg-white/15 text-gray-300 shrink-0 cursor-pointer"
                        title="Copy Device ID"
                      >
                        {copiedValue === selectedLog.deviceId ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      </button>
                    </div>
                  )}
                  {selectedLog.fingerprint && (
                    <div className="text-cyan-300 text-[11px]">Fingerprint: {selectedLog.fingerprint}</div>
                  )}
                  <div className={`text-[11px] font-bold ${selectedLog.adblockDetected ? 'text-amber-400' : 'text-emerald-400'}`}>
                    AdBlock: {selectedLog.adblockDetected
                      ? pickLang(lang, { ru: 'Активен', en: 'Detected', by: 'Актыўны', de: 'Aktiv', fr: 'Détecté', zh: '已检测到' })
                      : pickLang(lang, { ru: 'Нет', en: 'Clean', by: 'Няма', de: 'Nein', fr: 'Aucun', zh: '无' })}
                  </div>
                </div>

                {/* IP & GeoIP Block */}
                <div className="glass-island border border-cyan-500/30 p-4 rounded-2xl space-y-1.5">
                  <span className="text-cyan-400 uppercase tracking-widest text-[10px] block font-sans font-bold">
                    {pickLang(lang, { ru: 'IP-Адрес и Геолокация', en: 'IP Address & GeoIP', by: 'IP-Адрас і Геалакацыя', de: 'IP-Adresse & GeoIP', fr: 'Adresse IP & GeoIP', zh: 'IP 地址与地理定位' })}
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white font-black text-sm tabular-nums">{selectedLog.ipAddress || 'unknown'}</span>
                    {selectedLog.ipAddress && (
                      <button
                        onClick={() => copyToClipboard(selectedLog.ipAddress!)}
                        className="p-1 rounded bg-white/5 hover:bg-white/15 text-gray-300 shrink-0 cursor-pointer"
                        title="Copy IP"
                      >
                        {copiedValue === selectedLog.ipAddress ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      </button>
                    )}
                  </div>
                  <div className="text-gray-200">
                    {pickLang(lang, { ru: 'Регион', en: 'Region', by: 'Рэгіён', de: 'Region', fr: 'Région', zh: '地区' })}: <span className="text-[#ff6b6b] font-black">{selectedLog.regionCode || extractRegionFromDeviceId(selectedLog.deviceId)}</span> · {selectedLog.ipCountry || 'Unknown'}
                  </div>
                  <div className="text-gray-300">{pickLang(lang, { ru: 'Город', en: 'City', by: 'Горад', de: 'Stadt', fr: 'Ville', zh: '城市' })}: {selectedLog.ipCity || 'Unknown'}</div>
                  <div className="text-gray-400 text-[11px] truncate" title={selectedLog.ipIsp || ''}>
                    ISP: {selectedLog.ipIsp || 'Unknown'}
                  </div>
                  {selectedLog.ipForwarded && (
                    <div className="text-gray-400 text-[10px] break-all">
                      Chain: {selectedLog.ipForwarded}
                    </div>
                  )}
                </div>

                {/* Session */}
                <div className="glass-island border border-white/15 p-4 rounded-2xl space-y-1.5">
                  <span className="text-gray-400 uppercase tracking-widest text-[10px] block font-sans font-bold">
                    {pickLang(lang, { ru: 'Сессия и Контекст', en: 'Session & Context', by: 'Сесія і Кантэкст', de: 'Sitzung & Kontext', fr: 'Session & Contexte', zh: '会话与上下文' })}
                  </span>
                  <div className="text-cyan-300 font-bold">
                    {pickLang(lang, { ru: 'Раздел:', en: 'Section:', by: 'Раздзел:', de: 'Bereich:', fr: 'Section :', zh: '版块：' })} {getSectionLabel(selectedLog.currentSection || 'home', lang)} ({selectedLog.currentSection})
                  </div>
                  <div className="text-gray-200 tabular-nums">
                    {pickLang(lang, { ru: 'Время:', en: 'Time:', by: 'Час:', de: 'Zeit:', fr: 'Heure :', zh: '时间：' })} {selectedLog.localTime || selectedLog.timestampIso || '—'}
                  </div>
                  <div className="text-purple-300 text-[11px] break-all">Session: {selectedLog.sessionId || 'N/A'}</div>
                  <div className="text-gray-400 text-[11px] break-all">Referrer: {selectedLog.referrer || 'direct'}</div>
                </div>

                {/* Display & Locale */}
                <div className="glass-island border border-white/15 p-4 rounded-2xl space-y-1.5 tabular-nums">
                  <span className="text-gray-400 uppercase tracking-widest text-[10px] block font-sans font-bold">
                    {pickLang(lang, { ru: 'Экран и Локаль', en: 'Display & Locale', by: 'Экран і Лакаль', de: 'Anzeige & Gebietsschema', fr: 'Écran & Paramètres régionaux', zh: '屏幕与区域设置' })}
                  </span>
                  <div className="text-gray-200">{pickLang(lang, { ru: 'Экран:', en: 'Screen:', by: 'Экран:', de: 'Bildschirm:', fr: 'Écran :', zh: '屏幕：' })} {selectedLog.screen} ({selectedLog.colorDepth || '24-bit'})</div>
                  <div className="text-gray-300">Viewport: {selectedLog.viewport}</div>
                  <div className="text-gray-300">{pickLang(lang, { ru: 'Ориентация:', en: 'Orientation:', by: 'Арыентацыя:', de: 'Ausrichtung:', fr: 'Orientation :', zh: '方向：' })} {selectedLog.orientation || 'N/A'} | Touch: {selectedLog.touchPoints ?? 0}</div>
                  <div className="text-cyan-300 text-[11px]">Lang: {selectedLog.language} | TZ: {selectedLog.timezone} ({selectedLog.timezoneOffset ?? 0}m)</div>
                </div>

                {/* Event Payload (if present) */}
                {(selectedLog.eventName || selectedLog.eventDetails) && (
                  <div className="glass-island border border-purple-500/35 p-4 rounded-2xl col-span-1 sm:col-span-2 space-y-1.5">
                    <span className="text-purple-300 uppercase tracking-widest text-[10px] block font-sans font-bold">
                      {pickLang(lang, { ru: 'Зафиксированное событие', en: 'Recorded Event Payload', by: 'Зафіксаваная падзея', de: 'Erfasstes Ereignis', fr: 'Événement enregistré', zh: '已记录事件' })}
                    </span>
                    {selectedLog.eventName && (
                      <div className="text-white font-bold">Event: <span className="text-cyan-300">{selectedLog.eventName}</span></div>
                    )}
                    {selectedLog.eventDetails && (
                      <pre className="text-cyan-200 text-[11px] bg-black/40 p-3 rounded-xl border border-white/10 whitespace-pre-wrap overflow-x-auto max-h-40">
                        {selectedLog.eventDetails}
                      </pre>
                    )}
                  </div>
                )}

                {/* Hardware & GPU */}
                <div className="glass-island border border-white/15 p-4 rounded-2xl space-y-1.5">
                  <span className="text-gray-400 uppercase tracking-widest text-[10px] block font-sans font-bold">
                    {pickLang(lang, { ru: 'Железо и GPU', en: 'Hardware & GPU', by: 'Жалеза і GPU', de: 'Hardware & GPU', fr: 'Matériel & GPU', zh: '硬件与 GPU' })}
                  </span>
                  <div className="text-emerald-300 font-bold tabular-nums">
                    CPU: {selectedLog.cores} Cores | RAM: {selectedLog.memory} GB
                  </div>
                  <div className="text-cyan-300 text-[11px] break-all">Vendor: {selectedLog.gpuVendor || 'N/A'}</div>
                  <div className="text-cyan-300 text-[11px] break-all">GPU: {selectedLog.gpuRenderer || 'N/A'}</div>
                  <div className="text-purple-300 text-[11px]">Audio: {selectedLog.audioSampleRate || 'N/A'}</div>
                </div>

                {/* Network & Battery */}
                <div className="glass-island border border-white/15 p-4 rounded-2xl space-y-1.5 tabular-nums">
                  <span className="text-gray-400 uppercase tracking-widest text-[10px] block font-sans font-bold">
                    {pickLang(lang, { ru: 'Сеть и Питание', en: 'Network & Power', by: 'Сетка і Сілкаванне', de: 'Netzwerk & Energie', fr: 'Réseau & Batterie', zh: '网络与电源' })}
                  </span>
                  <div className="text-amber-300">
                    {selectedLog.connectionType || 'Unknown'} · {selectedLog.downlinkMbps || '?'} Mbps · RTT {selectedLog.rttMs || '?'} ms
                  </div>
                  <div className="text-emerald-300 text-[11px]">
                    Battery: {selectedLog.batteryLevel || 'N/A'} ({selectedLog.batteryCharging || 'N/A'})
                  </div>
                  <div className="text-gray-300 text-[11px]">
                    PWA: {selectedLog.pwaStandalone ? 'Yes' : 'No'} | DNT: {selectedLog.doNotTrack || 'Unspecified'} | Cookies: {selectedLog.cookieEnabled ? 'On' : 'Off'}
                  </div>
                </div>
              </div>

              <div className="glass-island border border-white/15 p-4 rounded-2xl">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-gray-400 uppercase tracking-widest text-[10px] font-sans font-bold">User Agent</span>
                  <button
                    onClick={() => copyToClipboard(selectedLog.userAgent)}
                    className="text-[10px] text-gray-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedValue === selectedLog.userAgent ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                    <span>Copy UA</span>
                  </button>
                </div>
                <p className="text-gray-300 font-mono text-[11px] break-all leading-relaxed">{selectedLog.userAgent}</p>
              </div>

              <div className="flex items-center justify-between pt-2">
                {(role === 'admin' || role === 'moderator') ? (
                  <button
                    onClick={() => handleDeleteLog(selectedLog.id)}
                    className="px-4 py-2 rounded-full bg-red-500/15 hover:bg-red-600 border border-red-500/35 text-red-300 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>{pickLang(lang, { ru: 'Удалить запись', en: 'Delete Record', by: 'Выдаліць запіс', de: 'Eintrag löschen', fr: 'Supprimer', zh: '删除记录' })}</span>
                  </button>
                ) : <div />}

                <button
                  onClick={() => setSelectedLog(null)}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-[#ff4d4d] hover:opacity-90 text-white font-black uppercase text-xs transition-all cursor-pointer shadow-lg active:scale-95"
                >
                  {pickLang(lang, { ru: 'Закрыть', en: 'Close', by: 'Закрыць', de: 'Schließen', fr: 'Fermer', zh: '关闭' })}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={!!logToDeleteId}
        onClose={() => setLogToDeleteId(null)}
        onConfirm={confirmDeleteLog}
        title={pickLang(lang, { ru: 'Удалить запись телеметрии?', en: 'Delete telemetry log?', by: 'Выдаліць запіс тэлеметрыі?', de: 'Telemetrie-Eintrag löschen?', fr: 'Supprimer l\'entrée ?', zh: '删除遥测记录？' })}
        message={pickLang(lang, {
          ru: 'Удалить выбранную запись из базы данных аналитики?',
          en: 'Remove this telemetry record from the analytics database?',
          by: 'Выдаліць абраны запіс з базы даных аналітыкі?',
          de: 'Diesen Eintrag aus der Analyse-Datenbank entfernen?',
          fr: 'Supprimer cette entrée de la base analytique ?',
          zh: '从分析数据库中删除此遥测记录？',
        })}
        confirmText={pickLang(lang, { ru: 'Удалить', en: 'Delete', by: 'Выдаліць', de: 'Löschen', fr: 'Supprimer', zh: '删除' })}
        cancelText={pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
        isDestructive={true}
      />

      <ConfirmModal
        isOpen={!!resetConfirmMode}
        onClose={() => setResetConfirmMode(null)}
        onConfirm={() => executeResetTrafficData(resetConfirmMode === 'purge')}
        title={
          resetConfirmMode === 'purge'
            ? pickLang(lang, { ru: 'Очистить базу аналитики и IP?', en: 'Purge analytics database & IPs?', by: 'Ачысціць базу аналітыкі і IP?', de: 'Datenbank & IPs leeren?', fr: 'Purger la BD et les IPs ?', zh: '清空分析数据库与 IP？' })
            : pickLang(lang, { ru: 'Сбросить текущий экран?', en: 'Reset local view?', by: 'Скінуць бягучы экран?', de: 'Lokale Ansicht zurücksetzen?', fr: 'Réinitialiser la vue ?', zh: '重置当前视图？' })
        }
        message={
          resetConfirmMode === 'purge'
            ? pickLang(lang, {
                ru: 'Удалить все записи телеметрии и реестр IP-адресов из SQLite базы?',
                en: 'Delete all telemetry records and saved IP registry from the SQLite DB?',
                by: 'Выдаліць усе запісы тэлеметрыі і рэестр IP-адрасоў з SQLite базы?',
                de: 'Alle Telemetriedaten und das IP-Register aus SQLite löschen?',
                fr: 'Supprimer toutes les entrées et le registre IP de SQLite ?',
                zh: '删除 SQLite 数据库中的所有遥测记录和 IP 注册表？',
              })
            : pickLang(lang, {
                ru: 'Очистить фильтры и текущий отображаемый список?',
                en: 'Clear filters and current view list?',
                by: 'Ачысціць фільтры і бягучы спіс?',
                de: 'Filter und aktuelle Liste zurücksetzen?',
                fr: 'Effacer les filtres et la liste actuelle ?',
                zh: '清除筛选器和当前列表？',
              })
        }
        confirmText={
          resetConfirmMode === 'purge'
            ? pickLang(lang, { ru: 'Очистить БД', en: 'Purge DB', by: 'Ачысціць БД', de: 'DB leeren', fr: 'Purger BD', zh: '清空数据库' })
            : pickLang(lang, { ru: 'Сбросить', en: 'Reset', by: 'Скінуць', de: 'Zurücksetzen', fr: 'Réinitialiser', zh: '重置' })
        }
        cancelText={pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
        isDestructive={resetConfirmMode === 'purge'}
      />
    </div>
  );
};
