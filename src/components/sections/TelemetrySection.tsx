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

const getSectionLabel = (sec: string, lang: Language) => {
  const s = (sec || 'home').toLowerCase();
  if (SECTION_CONFIG[s]) {
    return lang === 'ru' ? SECTION_CONFIG[s].labelRu : SECTION_CONFIG[s].labelEn;
  }
  return (sec || 'HOME').toUpperCase();
};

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
  if (ms && !isNaN(ms)) {
    const d = new Date(ms);
    return {
      time: d.toLocaleTimeString(lang === 'ru' ? 'ru-RU' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      date: d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', { day: '2-digit', month: '2-digit', year: '2-digit' })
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
        message: lang === 'ru' ? 'Не удалось удалить запись телеметрии.' : 'Failed to delete telemetry record.',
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
      message: lang === 'ru'
        ? (purgeDatabase ? 'База телеметрии и реестр IP очищены.' : 'Локальный экран телеметрии и счётчики сброшены.')
        : (purgeDatabase ? 'Analytics database and IP registry purged.' : 'Local telemetry screen and timers reset.'),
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
          details: `Очищено ${result?.deleted ?? 0} записей из ${dbEngine}`
        });
      } catch (err: any) {
        setResetNotice({
          message: lang === 'ru' ? 'Ошибка очистки БД: ' + (err?.message || 'error') : 'Database purge error',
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

    const dateStr = new Date().toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US');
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
          <h1>${lang === 'ru' ? 'Официальный Статистический Отчет' : 'Official Analytics & Telemetry Report'}</h1>
          <div style="font-size: 10px; color: #4b5563; margin-top: 2px;">
            ${lang === 'ru' ? 'Дата формирования:' : 'Generated:'} ${dateStr} | ${lang === 'ru' ? 'Оператор:' : 'Operator:'} ${user?.email || 'Admin'}
          </div>
        </div>
        <div style="text-align: right; font-size: 10px; font-family: monospace;">
          <div>${lang === 'ru' ? 'Период:' : 'Period:'} <strong>${timeRange.toUpperCase()}</strong></div>
          <div>${lang === 'ru' ? 'Записей:' : 'Records:'} <strong>${filteredLogs.length}</strong> | IP: <strong>${ipRegistry.length}</strong></div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-title">${lang === 'ru' ? 'Всего визитов' : 'Total Visits'}</div>
          <div class="kpi-val">${totalVisits}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">${lang === 'ru' ? 'Уникальные юзеры' : 'Unique Users'}</div>
          <div class="kpi-val">${activeUsersCount}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">${lang === 'ru' ? 'Сохранено IP' : 'Saved IPs'}</div>
          <div class="kpi-val">${ipRegistry.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-title">${lang === 'ru' ? 'Доля AdBlock' : 'AdBlock Share'}</div>
          <div class="kpi-val">${adBlockPct}%</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h2>${lang === 'ru' ? 'Распределение по ОС' : 'OS Distribution'}</h2>
          <table>
            <thead>
              <tr>
                <th>${lang === 'ru' ? 'ОС' : 'OS'}</th>
                <th style="text-align: right;">${lang === 'ru' ? 'Визиты' : 'Visits'}</th>
                <th style="text-align: right;">${lang === 'ru' ? 'Доля' : 'Share'}</th>
              </tr>
            </thead>
            <tbody>${osRows}</tbody>
          </table>
        </div>
        <div class="card">
          <h2>${lang === 'ru' ? 'Параметры базы и фильтра' : 'Database & Filter Info'}</h2>
          <div style="font-size: 10px; line-height: 1.8; color: #374151; font-family: monospace;">
            <div>• <strong>Хранилище:</strong> ${dbEngine}</div>
            <div>• <strong>Записей в выборке:</strong> ${filteredLogs.length} / ${logs.length}</div>
            <div>• <strong>Уникальных IP:</strong> ${ipRegistry.length}</div>
            <div>• <strong>Топ раздел:</strong> ${topSection}</div>
          </div>
        </div>
      </div>

      <h2>${lang === 'ru' ? 'Детализированный Реестр Телеметрии' : 'Detailed Telemetry Registry'}</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>${lang === 'ru' ? 'Дата / Время' : 'Date / Time'}</th>
            <th>${lang === 'ru' ? 'Пользователь' : 'User'}</th>
            <th>IP (Регион)</th>
            <th>${lang === 'ru' ? 'Раздел' : 'Section'}</th>
            <th>${lang === 'ru' ? 'ОС' : 'OS'}</th>
            <th>${lang === 'ru' ? 'Экран' : 'Screen'}</th>
            <th>${lang === 'ru' ? 'Статус' : 'Status'}</th>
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
          {lang === 'ru' ? 'Авторизация' : 'Authorization'}
        </h4>
        <p className="text-gray-300/80 mb-6 font-bold uppercase tracking-wider text-xs max-w-sm mx-auto leading-relaxed">
          {lang === 'ru' ? 'Войдите в систему, чтобы получить доступ к разделу телеметрии.' : 'Please log in to get access to telemetry section.'}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-center w-full max-w-md mx-auto">
          <GoogleLoginButton lang={lang} className="w-full sm:w-auto" size="md" />
          <button
            onClick={() => window.dispatchEvent(new Event('openEmailLogin'))}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full glass-pill border border-white/20 text-white font-black uppercase tracking-wider text-xs hover:bg-[#ff4d4d] hover:text-white hover:border-[#ff4d4d] transition-all active:scale-95 shadow-xl cursor-pointer"
          >
            <Mail size={16} />
            {lang === 'ru' ? 'Зарегистрироваться через почту' : 'Register via email'}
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
            Telemetry &amp; Analytics
          </h2>
          <div className="flex items-center gap-2.5 flex-wrap mt-1">
            <p className="text-xs sm:text-sm text-gray-300/85">
              {lang === 'ru' ? 'Мониторинг визитов, устройств, регионов и IP-адресов.' : 'User visits, device IDs, regions and IP registry.'}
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
              title={lang === 'ru' ? 'Обновить сейчас' : 'Refresh now'}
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
              title={lang === 'ru' ? 'Авто-обновление (15с)' : 'Auto-sync (15s)'}
            >
              {isLiveSyncActive ? (lang === 'ru' ? 'Авто 15с' : 'Auto 15s') : 'OFF'}
            </button>
          </div>

          <div className="relative flex-1 min-w-[190px] sm:w-60">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input
              type="text"
              placeholder={lang === 'ru' ? 'Поиск: IP, юзер, регион, dev...' : 'Search IP, user, region...'}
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
            title={lang === 'ru' ? 'Очистить локальный вид и фильтры' : 'Reset local view'}
          >
            <RotateCcw size={13} />
            <span className="hidden sm:inline">{lang === 'ru' ? 'Сброс' : 'Reset'}</span>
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
            title={lang === 'ru' ? 'Печать / PDF' : 'Print / PDF'}
          >
            <Printer size={13} />
            <span className="hidden sm:inline">{lang === 'ru' ? 'Печать' : 'Print'}</span>
          </button>

          {role === 'admin' && (
            <button
              onClick={() => handleResetTrafficData(true)}
              disabled={isDeletingAll}
              className="px-3 py-2 rounded-full glass-island hover:bg-red-600 text-red-400 hover:text-white border border-red-500/40 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 cursor-pointer"
              title={lang === 'ru' ? 'Полная очистка SQLite базы и IP' : 'Purge SQLite database & IPs'}
            >
              <Trash2 size={13} />
              <span className="hidden sm:inline">{isDeletingAll ? '...' : (lang === 'ru' ? 'Очистить БД' : 'Purge DB')}</span>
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
          <span>{lang === 'ru' ? 'Телеметрия и Визиты' : 'Telemetry & Visits'}</span>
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
          <span>{lang === 'ru' ? 'Реестр IP-адресов' : 'IP Registry'}</span>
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
          <span>{lang === 'ru' ? 'Журнал Админов' : 'Admin Audit'}</span>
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
                {lang === 'ru' ? 'Сохранённые IP-адреса и Гео-профили' : 'Persisted IP Addresses & Geo Profiles'}
                <span className="text-xs font-mono text-gray-400 tabular-nums">({filteredIps.length})</span>
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                {lang === 'ru'
                  ? 'Каждый зафиксированный IP сохраняется в выделенной БД с привязкой к региону, аккаунтам и Device ID.'
                  : 'Every observed IP is persisted in the dedicated analytics DB with region, accounts and Device IDs.'}
              </p>
            </div>
          </div>

          {filteredIps.length === 0 ? (
            <div className="py-14 text-center text-gray-400 text-sm">
              <Globe className="w-10 h-10 mx-auto mb-2 text-gray-500" />
              {lang === 'ru' ? 'Сохранённые IP-адреса пока не найдены.' : 'No saved IP records found yet.'}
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
                            {ipItem.hitCount} {lang === 'ru' ? 'хит.' : 'hits'}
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
                            <span>{lang === 'ru' ? 'Аккаунтов:' : 'Users:'} {ipItem.userIds.length}</span>
                            <span>{lang === 'ru' ? 'Устройств:' : 'Devices:'} {ipItem.deviceIds.length}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[10px] font-mono text-gray-400 tabular-nums">
                        <div>
                          <div>{lang === 'ru' ? 'Первый:' : 'First:'} {firstSeenDt.date} {firstSeenDt.time}</div>
                          <div>{lang === 'ru' ? 'Посл.:' : 'Last:'} {lastSeenDt.date} {lastSeenDt.time}</div>
                        </div>
                        <button
                          onClick={() => {
                            setSearchQuery(ipItem.ipAddress);
                            setCurrentPage(1);
                            setActiveTab('telemetry');
                          }}
                          className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#ff4d4d] text-white font-sans font-bold text-[11px] transition-colors cursor-pointer shrink-0"
                        >
                          {lang === 'ru' ? 'Логи IP' : 'Filter Logs'}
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
                    {lang === 'ru' ? `Стр. ${safeIpPage} из ${totalIpPages}` : `Page ${safeIpPage} of ${totalIpPages}`}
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
                {lang === 'ru' ? 'Период:' : 'Period:'}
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
                  <span>{lang === 'ru' ? 'Превью' : 'Preview'}</span>
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    viewMode === 'table' ? 'bg-[#ff4d4d] text-white font-black' : 'text-gray-300 hover:text-white'
                  }`}
                >
                  <Table2 size={13} />
                  <span>{lang === 'ru' ? 'Таблица' : 'Table'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                  {lang === 'ru' ? 'Раздел:' : 'Section:'}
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
                      { value: 'ALL', label: lang === 'ru' ? 'Все разделы' : 'All Sections' },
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
                    ? (lang === 'ru' ? 'Превью событий' : 'Telemetry Preview')
                    : (lang === 'ru' ? 'Таблица событий' : 'Telemetry Table')}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-mono text-gray-200 tabular-nums">
                  {filteredLogs.length}
                </span>
              </div>

              <div className="flex items-center gap-3 flex-wrap justify-between sm:justify-end">
                <div className="flex items-center gap-1.5 text-xs text-gray-300">
                  <span className="text-gray-400">{lang === 'ru' ? 'На стр.:' : 'Per page:'}</span>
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
                      title={lang === 'ru' ? 'Листать таблицу влево' : 'Scroll left'}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      onClick={() => tableContainerRef.current?.scrollBy({ left: 260, behavior: 'smooth' })}
                      className="p-1.5 rounded-full glass-island border border-white/20 text-gray-200 hover:text-white cursor-pointer"
                      title={lang === 'ru' ? 'Листать таблицу вправо' : 'Scroll right'}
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
                  {lang === 'ru' ? 'Загрузка аналитики...' : 'Loading analytics...'}
                </span>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center text-gray-400">
                <Database className="w-11 h-11 text-gray-500 mb-2" />
                <p className="text-sm">{lang === 'ru' ? 'Записи не найдены или список пуст.' : 'No telemetry logs found.'}</p>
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
                              <span>{lang === 'ru' ? 'Карточка' : 'Card'}</span>
                            </button>
                            {(role === 'admin' || role === 'moderator') && (
                              <button
                                onClick={() => handleDeleteLog(log.id)}
                                className="p-2 rounded-full glass-island border border-white/20 hover:border-red-500/60 text-gray-400 hover:text-red-400 transition-colors cursor-pointer"
                                title={lang === 'ru' ? 'Удалить' : 'Delete'}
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
                      <th className="py-3 px-3.5 font-bold">{lang === 'ru' ? 'Юзер & Устройство' : 'User & Device'}</th>
                      <th className="py-3 px-3.5 font-bold">IP &amp; Geo</th>
                      <th className="py-3 px-3.5 font-bold">{lang === 'ru' ? 'Раздел' : 'Section'}</th>
                      <th className="py-3 px-3.5 font-bold">{lang === 'ru' ? 'Платформа' : 'Platform'}</th>
                      <th className="py-3 px-3.5 font-bold">{lang === 'ru' ? 'Экран' : 'Screen'}</th>
                      <th className="py-3 px-3.5 font-bold">{lang === 'ru' ? 'Железо' : 'Hardware'}</th>
                      <th className="py-3 px-3.5 font-bold text-right sticky right-0 bg-[#14141f]/95 backdrop-blur-md">
                        {lang === 'ru' ? 'Время & Действия' : 'Time & Actions'}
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
                                title={lang === 'ru' ? 'Открыть карточку' : 'Inspect'}
                              >
                                <Eye size={13} />
                              </button>
                              {(role === 'admin' || role === 'moderator') && (
                                <button
                                  onClick={() => handleDeleteLog(log.id)}
                                  className="p-1.5 rounded-full glass-island border border-white/20 text-gray-400 hover:text-red-400 cursor-pointer"
                                  title={lang === 'ru' ? 'Удалить' : 'Delete'}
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
                  {lang === 'ru'
                    ? `Показано ${(safeCurrentPage - 1) * logsPerPage + 1}–${Math.min(safeCurrentPage * logsPerPage, filteredLogs.length)} из ${filteredLogs.length}`
                    : `Showing ${(safeCurrentPage - 1) * logsPerPage + 1}–${Math.min(safeCurrentPage * logsPerPage, filteredLogs.length)} of ${filteredLogs.length}`}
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
                        title={lang === 'ru' ? 'Предыдущая карточка' : 'Previous card'}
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
                        title={lang === 'ru' ? 'Следующая карточка' : 'Next card'}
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
                    {lang === 'ru' ? 'Пользователь и Устройство' : 'Identity & Device'}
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
                    AdBlock: {selectedLog.adblockDetected ? (lang === 'ru' ? 'Активен' : 'Detected') : (lang === 'ru' ? 'Нет' : 'Clean')}
                  </div>
                </div>

                {/* IP & GeoIP Block */}
                <div className="glass-island border border-cyan-500/30 p-4 rounded-2xl space-y-1.5">
                  <span className="text-cyan-400 uppercase tracking-widest text-[10px] block font-sans font-bold">
                    {lang === 'ru' ? 'IP-Адрес и Геолокация' : 'IP Address & GeoIP'}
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
                    {lang === 'ru' ? 'Регион' : 'Region'}: <span className="text-[#ff6b6b] font-black">{selectedLog.regionCode || extractRegionFromDeviceId(selectedLog.deviceId)}</span> · {selectedLog.ipCountry || 'Unknown'}
                  </div>
                  <div className="text-gray-300">{lang === 'ru' ? 'Город' : 'City'}: {selectedLog.ipCity || 'Unknown'}</div>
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
                    {lang === 'ru' ? 'Сессия и Контекст' : 'Session & Context'}
                  </span>
                  <div className="text-cyan-300 font-bold">
                    {lang === 'ru' ? 'Раздел:' : 'Section:'} {getSectionLabel(selectedLog.currentSection || 'home', lang)} ({selectedLog.currentSection})
                  </div>
                  <div className="text-gray-200 tabular-nums">
                    {lang === 'ru' ? 'Время:' : 'Time:'} {selectedLog.localTime || selectedLog.timestampIso || '—'}
                  </div>
                  <div className="text-purple-300 text-[11px] break-all">Session: {selectedLog.sessionId || 'N/A'}</div>
                  <div className="text-gray-400 text-[11px] break-all">Referrer: {selectedLog.referrer || 'direct'}</div>
                </div>

                {/* Display & Locale */}
                <div className="glass-island border border-white/15 p-4 rounded-2xl space-y-1.5 tabular-nums">
                  <span className="text-gray-400 uppercase tracking-widest text-[10px] block font-sans font-bold">
                    {lang === 'ru' ? 'Экран и Локаль' : 'Display & Locale'}
                  </span>
                  <div className="text-gray-200">Screen: {selectedLog.screen} ({selectedLog.colorDepth || '24-bit'})</div>
                  <div className="text-gray-300">Viewport: {selectedLog.viewport}</div>
                  <div className="text-gray-300">Orientation: {selectedLog.orientation || 'N/A'} | Touch: {selectedLog.touchPoints ?? 0}</div>
                  <div className="text-cyan-300 text-[11px]">Lang: {selectedLog.language} | TZ: {selectedLog.timezone} ({selectedLog.timezoneOffset ?? 0}m)</div>
                </div>

                {/* Event Payload (if present) */}
                {(selectedLog.eventName || selectedLog.eventDetails) && (
                  <div className="glass-island border border-purple-500/35 p-4 rounded-2xl col-span-1 sm:col-span-2 space-y-1.5">
                    <span className="text-purple-300 uppercase tracking-widest text-[10px] block font-sans font-bold">
                      {lang === 'ru' ? 'Зафиксированное событие' : 'Recorded Event Payload'}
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
                    {lang === 'ru' ? 'Железо и GPU' : 'Hardware & GPU'}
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
                    {lang === 'ru' ? 'Сеть и Питание' : 'Network & Power'}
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
                    <span>{lang === 'ru' ? 'Удалить запись' : 'Delete Record'}</span>
                  </button>
                ) : <div />}

                <button
                  onClick={() => setSelectedLog(null)}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-[#ff4d4d] hover:opacity-90 text-white font-black uppercase text-xs transition-all cursor-pointer shadow-lg active:scale-95"
                >
                  {lang === 'ru' ? 'Закрыть' : 'Close'}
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
        title={lang === 'ru' ? 'Удалить запись телеметрии?' : 'Delete telemetry log?'}
        message={lang === 'ru' ? 'Удалить выбранную запись из базы данных аналитики?' : 'Remove this telemetry record from the analytics database?'}
        confirmText={lang === 'ru' ? 'Удалить' : 'Delete'}
        cancelText={lang === 'ru' ? 'Отмена' : 'Cancel'}
        isDestructive={true}
      />

      <ConfirmModal
        isOpen={!!resetConfirmMode}
        onClose={() => setResetConfirmMode(null)}
        onConfirm={() => executeResetTrafficData(resetConfirmMode === 'purge')}
        title={
          resetConfirmMode === 'purge'
            ? (lang === 'ru' ? 'Очистить базу аналитики и IP?' : 'Purge analytics database & IPs?')
            : (lang === 'ru' ? 'Сбросить текущий экран?' : 'Reset local view?')
        }
        message={
          resetConfirmMode === 'purge'
            ? (lang === 'ru'
                ? 'Удалить все записи телеметрии и реестр IP-адресов из SQLite базы?'
                : 'Delete all telemetry records and saved IP registry from the SQLite DB?')
            : (lang === 'ru'
                ? 'Очистить фильтры и текущий отображаемый список?'
                : 'Clear filters and current view list?')
        }
        confirmText={resetConfirmMode === 'purge' ? (lang === 'ru' ? 'Очистить БД' : 'Purge DB') : (lang === 'ru' ? 'Сбросить' : 'Reset')}
        cancelText={lang === 'ru' ? 'Отмена' : 'Cancel'}
        isDestructive={resetConfirmMode === 'purge'}
      />
    </div>
  );
};
