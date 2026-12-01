import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldCheck, ShieldAlert, Clock, Laptop,
  Globe, Copy, Check, Search, Download, Trash2, RefreshCw,
  CheckCircle2, AlertTriangle, ChevronDown, ChevronUp, Sparkles,
  Layers, HardDrive, Key, ExternalLink
} from 'lucide-react';
import { Language } from '../../data/translations';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';
import {
  SecurityCheckpointAttempt,
  fetchSecurityCheckpointLogs,
  clearSecurityCheckpointLogs,
  logSecurityCheckpointAttempt,
  formatSecurityRelativeTime
} from '../../utils/securityActivityLogger';
import { openAccountSecurityCheckpoint } from '../../utils/accountSecurity';

interface SecurityActivityLogSectionProps {
  userId: string;
  lang: Language;
  onToast?: (message: string) => void;
}

type FilterStatus = 'all' | 'success' | 'failed' | 'totp' | 'device';

export const SecurityActivityLogSection: React.FC<SecurityActivityLogSectionProps> = ({
  userId,
  lang,
  onToast
}) => {
  const [logs, setLogs] = useState<SecurityCheckpointAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadLogs = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const data = await fetchSecurityCheckpointLogs(userId);
      setLogs(data);
    } catch (e) {
      console.warn('Failed to load security activity logs:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [userId]);

  useEffect(() => {
    const handleLogRecorded = () => {
      loadLogs();
    };
    window.addEventListener('aha_security_log_recorded', handleLogRecorded);
    return () => window.removeEventListener('aha_security_log_recorded', handleLogRecorded);
  }, [userId]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadLogs();
    setTimeout(() => setIsRefreshing(false), 400);
    if (onToast) {
      onToast(pickLang(lang, {
        ru: 'Журнал обновлен',
        en: 'Activity log refreshed',
        by: 'Журнал абноўлены',
        de: 'Aktivitätsprotokoll aktualisiert',
        fr: 'Journal actualisé',
        zh: '活动日志已刷新'
      }));
    }
  };

  const handleCopyDeviceId = (devId: string, eventId: string) => {
    navigator.clipboard.writeText(devId);
    setCopiedId(eventId);
    if (onToast) {
      onToast(pickLang(lang, {
        ru: 'Device ID скопирован в буфер',
        en: 'Device ID copied to clipboard',
        by: 'Device ID скапіраваны ў буфер',
        de: 'Geräte-ID kopiert',
        fr: 'ID de l’appareil copié',
        zh: '设备 ID 已复制到剪贴板'
      }));
    }
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleClearHistory = async () => {
    const confirm = window.confirm(pickLang(lang, {
      ru: 'Вы действительно хотите очистить всю историю проверок безопасности аккаунта?',
      en: 'Are you sure you want to clear all account security checkpoint logs?',
      by: 'Вы сапраўды хочаце ачысціць усю гісторыю праверак бяспекі?',
      de: 'Möchten Sie wirklich das gesamte Sicherheitsprotokoll löschen?',
      fr: 'Voulez-vous vraiment effacer tout l’historique de sécurité ?',
      zh: '确定要清空所有账户安全检查记录吗？'
    }));
    if (!confirm) return;

    setIsClearing(true);
    await clearSecurityCheckpointLogs(userId);
    setLogs([]);
    setIsClearing(false);
    if (onToast) {
      onToast(pickLang(lang, {
        ru: 'История активности очищена',
        en: 'Security logs cleared',
        by: 'Гісторыя актыўнасці ачышчана',
        de: 'Sicherheitsprotokoll gelöscht',
        fr: 'Historique de sécurité effacé',
        zh: '安全日志已清空'
      }));
    }
  };

  const handleSimulateTestCheckpoint = async (status: 'success' | 'failed') => {
    if (!userId) return;
    if (status === 'success') {
      await logSecurityCheckpointAttempt(userId, {
        status: 'success',
        actionType: 'checkpoint_accessed',
        actionName: 'Manual Security Verification',
        details: 'User initiated diagnostic test. Device signature and biometric markers verified successfully.',
        detailsRu: 'Пользователь запустил диагностический тест. Подпись устройства и маркеры успешно проверены.',
        score: 95,
        isTrusted: true
      });
      if (onToast) {
        onToast(pickLang(lang, {
          ru: 'Записана успешная проверка',
          en: 'Logged successful test checkpoint',
          by: 'Запісана паспяховая праверка',
          de: 'Erfolgreiche Prüfung protokolliert',
          fr: 'Test réussi enregistré',
          zh: '已记录成功的测试检查'
        }));
      }
    } else {
      await logSecurityCheckpointAttempt(userId, {
        status: 'failed',
        actionType: 'totp_failed',
        actionName: 'Simulated Security Challenge',
        details: 'Simulated security trigger: Invalid authentication token provided during audit check.',
        detailsRu: 'Имитация проверки: Передан недействительный токен аутентификации при аудите.',
        score: 45,
        isTrusted: false
      });
      if (onToast) {
        onToast(pickLang(lang, {
          ru: 'Записана неудачная проверка',
          en: 'Logged failed test attempt',
          by: 'Запісана няўдалая праверка',
          de: 'Fehlgeschlagener Test protokolliert',
          fr: 'Échec de test enregistré',
          zh: '已记录失败的测试尝试'
        }));
      }
    }
    await loadLogs();
  };

  const handleExportLogs = (format: 'json' | 'txt') => {
    if (logs.length === 0) return;

    let content = '';
    let filename = `security_activity_logs_${new Date().toISOString().split('T')[0]}`;
    const intlLocale = getIntlLocale(lang);

    if (format === 'json') {
      content = JSON.stringify(logs, null, 2);
      filename += '.json';
    } else {
      content = `==========================================================\n` +
        `AHA THEORY VAULT - SECURITY CHECKPOINT AUDIT LOG\n` +
        `User ID: ${userId}\n` +
        `Exported: ${new Date().toLocaleString(intlLocale)}\n` +
        `Total Attempts: ${logs.length}\n` +
        `==========================================================\n\n` +
        logs.map((log, idx) => {
          return `[#${idx + 1}] ${log.status.toUpperCase()} | ${log.actionName} (${log.actionType})\n` +
            `Timestamp: ${new Date(log.timestamp).toLocaleString(intlLocale)} (${log.isoDate})\n` +
            `Details (EN): ${log.details}\n` +
            `Details (RU): ${log.detailsRu}\n` +
            `Score: ${log.score !== undefined ? log.score + '/100' : 'N/A'}\n` +
            `Device ID: ${log.deviceInfo.deviceId}\n` +
            `OS / Browser: ${log.deviceInfo.os} / ${log.deviceInfo.browser}\n` +
            `Trusted Device: ${log.deviceInfo.isTrustedDevice ? 'YES' : 'NO'}\n` +
            `Screen: ${log.deviceInfo.screenResolution}\n` +
            `----------------------------------------------------------\n`;
        }).join('\n');
      filename += '.txt';
    }

    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    if (onToast) {
      onToast(pickLang(lang, {
        ru: 'Журнал экспортирован',
        en: 'Audit logs exported',
        by: 'Журнал экспартаваны',
        de: 'Protokoll exportiert',
        fr: 'Journal exporté',
        zh: '审计日志已导出'
      }));
    }
  };

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      if (filter === 'success' && log.status !== 'success') return false;
      if (filter === 'failed' && (log.status !== 'failed' && log.status !== 'blocked')) return false;
      if (filter === 'totp' && !['totp_verified', 'totp_failed', 'backup_code_used', 'totp_activated', 'totp_disabled'].includes(log.actionType)) return false;
      if (filter === 'device' && !['device_trusted', 'biometric_verified'].includes(log.actionType)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (log.actionName || '').toLowerCase().includes(q);
        const matchDetailsEn = (log.details || '').toLowerCase().includes(q);
        const matchDetailsRu = (log.detailsRu || '').toLowerCase().includes(q);
        const matchDevId = (log.deviceInfo?.deviceId || '').toLowerCase().includes(q);
        const matchBrowser = (log.deviceInfo?.browser || '').toLowerCase().includes(q);
        const matchOs = (log.deviceInfo?.os || '').toLowerCase().includes(q);
        return matchName || matchDetailsEn || matchDetailsRu || matchDevId || matchBrowser || matchOs;
      }

      return true;
    });
  }, [logs, filter, searchQuery]);

  const stats = useMemo(() => {
    const total = logs.length;
    const successes = logs.filter(l => l.status === 'success').length;
    const failures = logs.filter(l => l.status === 'failed' || l.status === 'blocked').length;
    const lastAttempt = logs[0] || null;
    return { total, successes, failures, lastAttempt };
  }, [logs]);

  if (loading) {
    return (
      <div className="p-8 rounded-2xl bg-[#1c152a]/60 border border-[#3d2b4f]/40 flex flex-col items-center justify-center gap-3">
        <div className="w-7 h-7 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-bold text-white/50 uppercase tracking-wider">
          {pickLang(lang, {
            ru: 'Загрузка журнала безопасности...',
            en: 'Loading security activity logs...',
            by: 'Загрузка часопіса бяспекі...',
            de: 'Sicherheitsprotokoll wird geladen...',
            fr: 'Chargement du journal de sécurité...',
            zh: '正在加载安全活动日志...'
          })}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overview Statistics Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="p-3 sm:p-4 rounded-2xl bg-[#1c152a] border border-[#3d2b4f] flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[9px] sm:text-[10px] font-black text-white/50 uppercase tracking-wider block mb-0.5 truncate">
              {pickLang(lang, { ru: 'Всего проверок', en: 'Total Checks', by: 'Усяго праверак', de: 'Prüfungen gesamt', fr: 'Total contrôles', zh: '总检查数' })}
            </span>
            <span className="text-xl sm:text-2xl font-black text-white font-mono">
              {stats.total}
            </span>
          </div>
          <div className="p-2 sm:p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 shrink-0">
            <Layers size={18} className="sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-[9px] sm:text-[10px] font-black text-emerald-400/90 uppercase tracking-wider block mb-0.5 truncate">
              {pickLang(lang, { ru: 'Успешно', en: 'Passed', by: 'Паспяхова', de: 'Bestanden', fr: 'Réussis', zh: '已通过' })}
            </span>
            <span className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">
              {stats.successes}
            </span>
          </div>
          <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
            <ShieldCheck size={18} className="sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className={`p-3 sm:p-4 rounded-2xl border flex items-center justify-between gap-2 min-w-0 ${
          stats.failures > 0
            ? 'bg-red-500/10 border-red-500/30'
            : 'bg-[#1c152a] border-[#3d2b4f]'
        }`}>
          <div className="min-w-0 flex-1">
            <span className={`text-[9px] sm:text-[10px] font-black uppercase tracking-wider block mb-0.5 truncate ${
              stats.failures > 0 ? 'text-red-400/90' : 'text-white/50'
            }`}>
              {pickLang(lang, { ru: 'Ошибки', en: 'Failed', by: 'Памылкі', de: 'Fehler', fr: 'Échecs', zh: '失败次数' })}
            </span>
            <span className={`text-xl sm:text-2xl font-black font-mono ${
              stats.failures > 0 ? 'text-red-400' : 'text-white/60'
            }`}>
              {stats.failures}
            </span>
          </div>
          <div className={`p-2 sm:p-2.5 rounded-xl border shrink-0 ${
            stats.failures > 0
              ? 'bg-red-500/20 text-red-400 border-red-500/30'
              : 'bg-white/5 text-white/40 border-white/10'
          }`}>
            <ShieldAlert size={18} className="sm:w-5 sm:h-5" />
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="p-4 sm:p-6 rounded-3xl bg-[#15101e] border border-[#3d2b4f] space-y-5 shadow-xl">
        {/* Header and Action Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#3d2b4f] pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-purple-400 shrink-0" />
              <h4 className="text-sm font-black text-white uppercase tracking-wider">
                {pickLang(lang, {
                  ru: 'Журнал Контрольных Точек Безопасности',
                  en: 'Security Checkpoint Activity & Audit Log',
                  by: 'Журнал Кантрольных Кропак Бяспекі',
                  de: 'Sicherheits-Aktivitäts- & Auditprotokoll',
                  fr: 'Journal d’Activité et d’Audit de Sécurité',
                  zh: '安全检查点活动与审计日志'
                })}
              </h4>
            </div>
            <p className="text-xs text-white/50 mt-1">
              {pickLang(lang, {
                ru: 'История успешных и отклоненных попыток авторизации, 2FA подтверждений и доверенных устройств',
                en: 'Timeline of successful and blocked access attempts, 2FA verifications, and device telemetry',
                by: 'Гісторыя паспяховых і адхіленых спроб аўтарызацыі, 2FA і давераных прылад',
                de: 'Verlauf erfolgreicher und blockierter Zugriffe, 2FA-Prüfungen und Gerätetelemetrie',
                fr: 'Historique des accès réussis ou bloqués, vérifications 2FA et télémétrie appareil',
                zh: '记录成功与拦截的访问尝试、2FA 验证及设备遥测数据'
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="px-3 py-2 bg-white/5 hover:bg-white/10 text-white/80 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border border-white/10"
              title={pickLang(lang, { ru: 'Обновить список', en: 'Refresh list', by: 'Абнавіць спіс', de: 'Liste aktualisieren', fr: 'Actualiser', zh: '刷新列表' })}
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">{pickLang(lang, { ru: 'Обновить', en: 'Refresh', by: 'Абнавіць', de: 'Aktualisieren', fr: 'Actualiser', zh: '刷新' })}</span>
            </button>

            <button
              onClick={() => handleExportLogs('json')}
              className="px-3 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Download size={13} />
              <span>JSON</span>
            </button>

            <button
              onClick={() => handleExportLogs('txt')}
              className="px-3 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Download size={13} />
              <span>TXT</span>
            </button>

            <button
              onClick={handleClearHistory}
              disabled={isClearing || logs.length === 0}
              className="px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 disabled:opacity-40 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              title={pickLang(lang, { ru: 'Очистить историю', en: 'Clear log', by: 'Ачысціць гісторыю', de: 'Verlauf löschen', fr: 'Effacer', zh: '清空记录' })}
            >
              <Trash2 size={13} />
              <span className="hidden sm:inline">{pickLang(lang, { ru: 'Очистить', en: 'Clear', by: 'Ачысціць', de: 'Löschen', fr: 'Effacer', zh: '清空' })}</span>
            </button>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                filter === 'all'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'bg-white/5 text-white/50 hover:text-white/80 hover:bg-white/10'
              }`}
            >
              {pickLang(lang, { ru: 'Все', en: 'All', by: 'Усе', de: 'Alle', fr: 'Tous', zh: '全部' })} ({logs.length})
            </button>

            <button
              onClick={() => setFilter('success')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 ${
                filter === 'success'
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20 font-black'
                  : 'bg-white/5 text-emerald-400/70 hover:text-emerald-300 hover:bg-emerald-500/10'
              }`}
            >
              <Check size={12} />
              <span>{pickLang(lang, { ru: 'Успешные', en: 'Passed', by: 'Паспяховыя', de: 'Bestanden', fr: 'Réussis', zh: '成功' })}</span>
            </button>

            <button
              onClick={() => setFilter('failed')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 ${
                filter === 'failed'
                  ? 'bg-red-500 text-white shadow-md shadow-red-500/20 font-black'
                  : 'bg-white/5 text-red-400/70 hover:text-red-300 hover:bg-red-500/10'
              }`}
            >
              <AlertTriangle size={12} />
              <span>{pickLang(lang, { ru: 'Ошибки', en: 'Failed', by: 'Памылкі', de: 'Fehler', fr: 'Échecs', zh: '失败' })}</span>
            </button>

            <button
              onClick={() => setFilter('totp')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                filter === 'totp'
                  ? 'bg-purple-500/30 text-purple-200 border border-purple-500/50'
                  : 'bg-white/5 text-white/50 hover:text-white/80 hover:bg-white/10'
              }`}
            >
              <Key size={12} />
              <span>2FA</span>
            </button>

            <button
              onClick={() => setFilter('device')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                filter === 'device'
                  ? 'bg-purple-500/30 text-purple-200 border border-purple-500/50'
                  : 'bg-white/5 text-white/50 hover:text-white/80 hover:bg-white/10'
              }`}
            >
              <Laptop size={12} />
              <span>{pickLang(lang, { ru: 'Устройства', en: 'Devices', by: 'Прылады', de: 'Geräte', fr: 'Appareils', zh: '设备' })}</span>
            </button>
          </div>

          {/* Search Box (responsive width for 125% scaling) */}
          <div className="relative w-full sm:w-auto sm:min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickLang(lang, {
                ru: 'Поиск по устройству, ОС или действию...',
                en: 'Search logs or device ID...',
                by: 'Пошук па прыладзе, АС або дзеянні...',
                de: 'Protokolle oder Geräte-ID suchen...',
                fr: 'Rechercher journaux ou ID...',
                zh: '搜索日志或设备 ID...'
              })}
              className="w-full pl-8 pr-3 py-1.5 bg-[#0e0a16] border border-[#3d2b4f] rounded-xl text-xs text-white placeholder-white/30 focus:border-purple-500 outline-none transition-colors"
            />
          </div>
        </div>

        {/* Live Test Trigger Bar */}
        <div className="p-3 bg-[#1a1228] border border-purple-500/20 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-white/70">
            <Sparkles size={14} className="text-amber-400 shrink-0" />
            <span>
              {pickLang(lang, {
                ru: 'Проверить работу логирования в реальном времени:',
                en: 'Trigger real-time diagnostic checkpoint simulation:',
                by: 'Праверыць працу лагавання ў рэальным часе:',
                de: 'Echtzeit-Diagnoseprüfung testen:',
                fr: 'Simuler une vérification de sécurité en temps réel :',
                zh: '实时测试安全日志记录：'
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleSimulateTestCheckpoint('success')}
              className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 rounded-lg font-bold text-[11px] transition-colors cursor-pointer flex items-center gap-1"
            >
              <CheckCircle2 size={12} />
              <span>{pickLang(lang, { ru: '+ Успешный тест', en: '+ Log Success', by: '+ Паспяховы тэст', de: '+ Erfolg testen', fr: '+ Test réussi', zh: '+ 记录成功' })}</span>
            </button>

            <button
              onClick={() => handleSimulateTestCheckpoint('failed')}
              className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 rounded-lg font-bold text-[11px] transition-colors cursor-pointer flex items-center gap-1"
            >
              <AlertTriangle size={12} />
              <span>{pickLang(lang, { ru: '+ Ошибка', en: '+ Log Failure', by: '+ Памылка', de: '+ Fehler testen', fr: '+ Test échec', zh: '+ 记录失败' })}</span>
            </button>

            <button
              onClick={() => openAccountSecurityCheckpoint(pickLang(lang, {
                ru: 'Диагностика из профиля',
                en: 'Profile Security Audit',
                by: 'Дыягностыка з профілю',
                de: 'Profil-Sicherheitsprüfung',
                fr: 'Audit de sécurité du profil',
                zh: '个人资料安全审计'
              }))}
              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white font-black text-[11px] uppercase tracking-wider rounded-lg transition-colors cursor-pointer flex items-center gap-1"
            >
              <ExternalLink size={12} />
              <span>{pickLang(lang, { ru: 'Запустить Gate', en: 'Open Gate', by: 'Запусціць Gate', de: 'Portal öffnen', fr: 'Ouvrir Portail', zh: '打开安全门' })}</span>
            </button>
          </div>
        </div>

        {/* Log Entries List */}
        <div className="space-y-3">
          {filteredLogs.length === 0 ? (
            <div className="py-12 px-4 rounded-2xl bg-[#0e0a16] border border-dashed border-[#3d2b4f] text-center space-y-2">
              <ShieldCheck size={32} className="mx-auto text-white/20" />
              <p className="text-xs font-bold text-white/50 uppercase tracking-wider">
                {pickLang(lang, {
                  ru: 'Записей активности не найдено',
                  en: 'No checkpoint activity recorded',
                  by: 'Запісаў актыўнасці не знойдзена',
                  de: 'Keine Aktivitätseinträge gefunden',
                  fr: 'Aucune activité enregistrée',
                  zh: '未找到安全检查记录'
                })}
              </p>
              <p className="text-[11px] text-white/30 max-w-sm mx-auto">
                {searchQuery
                  ? pickLang(lang, {
                      ru: 'Попробуйте изменить поисковый запрос или фильтр.',
                      en: 'Try changing your search keywords or filter tab.',
                      by: 'Паспрабуйце змяніць запыт пошуку або фільтр.',
                      de: 'Passen Sie Ihren Suchbegriff oder Filter an.',
                      fr: 'Essayez de modifier votre recherche ou le filtre.',
                      zh: '请尝试修改搜索关键词或筛选条件。'
                    })
                  : pickLang(lang, {
                      ru: 'Здесь будут появляться все попытки прохождения контрольной точки безопасности.',
                      en: 'All security checkpoint interactions and 2FA verifications will appear here.',
                      by: 'Тут будуць з’яўляцца ўсе спробы праходжання кантрольнай кропкі бяспекі.',
                      de: 'Alle Sicherheitsprüfungen und 2FA-Vorgänge erscheinen hier.',
                      fr: 'Toutes les interactions de sécurité et 2FA apparaîtront ici.',
                      zh: '所有安全验证和 2FA 操作记录将显示在此处。'
                    })}
              </p>
            </div>
          ) : (
            filteredLogs.map((log) => {
              const isSuccess = log.status === 'success';
              const isExpanded = expandedLogId === log.id;
              const relativeTime = formatSecurityRelativeTime(log.timestamp, lang);
              const formattedDate = new Date(log.timestamp).toLocaleString(getIntlLocale(lang), {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
              });

              return (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-4 rounded-2xl border transition-all ${
                    isSuccess
                      ? 'bg-[#181324] border-[#3d2b4f] hover:border-emerald-500/40'
                      : 'bg-red-950/20 border-red-500/30 hover:border-red-500/50'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`p-2.5 rounded-xl shrink-0 ${
                        isSuccess
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-red-500/20 text-red-400 border border-red-500/40 shadow-lg shadow-red-500/10'
                      }`}>
                        {isSuccess ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black text-white uppercase tracking-wider">
                            {log.actionName || 'Account Security Gate'}
                          </span>

                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border tracking-widest ${
                            isSuccess
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-red-500/20 text-red-300 border-red-500/40'
                          }`}>
                            {isSuccess
                              ? pickLang(lang, { ru: 'УСПЕШНО', en: 'PASSED', by: 'ПАСПЯХОВА', de: 'BESTANDEN', fr: 'RÉUSSI', zh: '已通过' })
                              : pickLang(lang, { ru: 'ОТКЛОНЕНО', en: 'BLOCKED', by: 'АДХІЛЕНА', de: 'BLOCKIERT', fr: 'BLOQUÉ', zh: '已拦截' })}
                          </span>

                          {log.score !== undefined && (
                            <span className="text-[10px] font-mono text-purple-300 font-bold bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20">
                              {pickLang(lang, { ru: 'Индекс:', en: 'Score:', by: 'Індэкс:', de: 'Score:', fr: 'Score :', zh: '评分:' })} {log.score}/100
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-white/80 leading-relaxed">
                          {(lang === 'ru' || lang === 'by') ? (log.detailsRu || log.details) : log.details}
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 text-right">
                      <span className="text-[11px] font-bold text-white/70">{relativeTime}</span>
                      <span className="text-[10px] font-mono text-white/40">{formattedDate}</span>
                    </div>
                  </div>

                  {/* Device Telemetry Strip */}
                  <div className="mt-3 pt-3 border-t border-[#3d2b4f]/60 flex flex-wrap items-center gap-2 text-[11px]">
                    <div className="px-2.5 py-1 bg-[#0e0a16] border border-[#3d2b4f] rounded-lg text-white/70 flex items-center gap-1.5 font-mono">
                      <Laptop size={12} className="text-purple-400" />
                      <span>{log.deviceInfo.os || 'Unknown OS'}</span>
                    </div>

                    <div className="px-2.5 py-1 bg-[#0e0a16] border border-[#3d2b4f] rounded-lg text-white/70 flex items-center gap-1.5 font-mono">
                      <Globe size={12} className="text-blue-400" />
                      <span>{log.deviceInfo.browser || 'Browser'}</span>
                    </div>

                    <div className="px-2.5 py-1 bg-[#0e0a16] border border-[#3d2b4f] rounded-lg text-white/60 flex items-center gap-1.5 font-mono">
                      <HardDrive size={12} className="text-amber-400" />
                      <span className="truncate max-w-[120px]">{log.deviceInfo.deviceId}</span>
                      <button
                        onClick={() => handleCopyDeviceId(log.deviceInfo.deviceId, log.id)}
                        className="text-purple-400 hover:text-purple-300 ml-1 cursor-pointer transition-colors"
                        title={pickLang(lang, { ru: 'Копировать Device ID', en: 'Copy Device ID', by: 'Скапіраваць Device ID', de: 'Geräte-ID kopieren', fr: 'Copier ID', zh: '复制设备 ID' })}
                      >
                        {copiedId === log.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      </button>
                    </div>

                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                      log.deviceInfo.isTrustedDevice
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-white/5 text-white/40 border border-white/10'
                    }`}>
                      {log.deviceInfo.isTrustedDevice
                        ? pickLang(lang, { ru: 'Доверенное', en: 'Trusted', by: 'Давераная', de: 'Vertraut', fr: 'Approuvé', zh: '已信任' })
                        : pickLang(lang, { ru: 'Временное', en: 'Transient', by: 'Часовая', de: 'Temporär', fr: 'Temporaire', zh: '临时' })}
                    </span>

                    <button
                      onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                      className="ml-auto text-[11px] text-purple-400 hover:text-purple-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>
                        {isExpanded
                          ? pickLang(lang, { ru: 'Свернуть', en: 'Less', by: 'Згарнуць', de: 'Weniger', fr: 'Réduire', zh: '收起' })
                          : pickLang(lang, { ru: 'Подробнее', en: 'Details', by: 'Падрабязней', de: 'Details', fr: 'Détails', zh: '详情' })}
                      </span>
                      {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                  </div>

                  {/* Expanded Technical Details Panel */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-3 pt-3 border-t border-[#3d2b4f]/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono bg-[#0e0a16] p-3 rounded-xl border border-purple-500/20"
                      >
                        <div>
                          <span className="text-white/40">{pickLang(lang, { ru: 'Тип действия:', en: 'Action Type:', by: 'Тып дзеяння:', de: 'Aktionstyp:', fr: 'Type d’action :', zh: '操作类型：' })}</span>{' '}
                          <span className="text-purple-300">{log.actionType}</span>
                        </div>
                        <div>
                          <span className="text-white/40">{pickLang(lang, { ru: 'ID события:', en: 'Event ID:', by: 'ID падзеі:', de: 'Ereignis-ID:', fr: 'ID événement :', zh: '事件 ID：' })}</span>{' '}
                          <span className="text-white/70 select-all">{log.id}</span>
                        </div>
                        <div>
                          <span className="text-white/40">{pickLang(lang, { ru: 'Экран и масштаб:', en: 'Screen & Scale:', by: 'Экран і маштаб:', de: 'Bildschirm:', fr: 'Écran :', zh: '屏幕与缩放：' })}</span>{' '}
                          <span className="text-white/70">{log.deviceInfo.screenResolution}</span>
                        </div>
                        <div>
                          <span className="text-white/40">{pickLang(lang, { ru: 'Часовой пояс / Язык:', en: 'Time Zone / Lang:', by: 'Часавы пояс / Мова:', de: 'Zeitzone / Sprache:', fr: 'Fuseau / Langue :', zh: '时区 / 语言：' })}</span>{' '}
                          <span className="text-white/70">{log.deviceInfo.timeZone} ({log.deviceInfo.language})</span>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="text-white/40">{pickLang(lang, { ru: 'Полный отпечаток устройства:', en: 'Full Device Fingerprint:', by: 'Поўны адбітак прылады:', de: 'Geräte-Fingerabdruck:', fr: 'Empreinte complète :', zh: '完整设备指纹：' })}</span>{' '}
                          <span className="text-amber-300 break-all select-all">{log.deviceInfo.deviceId}</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

