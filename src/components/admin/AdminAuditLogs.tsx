import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldCheck,
  Search,
  ShieldAlert,
  UserX,
  UserCheck,
  Trash2,
  FileText,
  Video,
  MessageSquare,
  Database,
  Ban,
  Shield,
  Clock,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Printer,
  FileSpreadsheet,
  LayoutGrid,
  Table2,
  Eye,
  BadgeCheck,
  ShieldOff,
  Smartphone,
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../hooks/useAuth';
import { Language } from '../../data/translations';
import { AuditLogItem } from '../../utils/auditLogger';
import { printHtmlReport } from '../../utils/printReport';
import { CustomSelect } from '../ui/CustomSelect';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';

interface AdminAuditLogsProps {
  lang: Language;
}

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

const getLogTimeMs = (ts: any): number | null => {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (ts.seconds) return ts.seconds * 1000;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = new Date(ts).getTime();
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
};

export const AdminAuditLogs: React.FC<AdminAuditLogsProps> = ({ lang }) => {
  const { user, role, loading: authLoading } = useAuth();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'user_management' | 'content_management' | 'system'>('all');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | 'all'>('all');
  const [viewMode, setViewMode] = useState<'preview' | 'table'>('preview');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const logsPerPage = 15;
  const tableScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = tableScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [viewMode]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || (role !== 'admin' && role !== 'moderator')) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'admin_audit_logs'),
      orderBy('timestamp', 'desc'),
      limit(500)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loaded: AuditLogItem[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          loaded.push({
            id: docSnap.id,
            ...data,
          } as AuditLogItem);
        });
        setLogs(loaded);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, role, authLoading]);

  const timeFilteredLogs = useMemo(() => {
    if (timeRange === 'all') return logs;
    const now = Date.now();
    let limitMs = 7 * 24 * 60 * 60 * 1000;
    if (timeRange === '24h') limitMs = 24 * 60 * 60 * 1000;
    if (timeRange === '30d') limitMs = 30 * 24 * 60 * 60 * 1000;

    return logs.filter((log) => {
      const timeMs = getLogTimeMs(log.timestamp);
      if (!timeMs) return true;
      return now - timeMs <= limitMs;
    });
  }, [logs, timeRange]);

  const filteredLogs = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return timeFilteredLogs.filter((log) => {
      const matchesSearch =
        !term ||
        (log.adminName || '').toLowerCase().includes(term) ||
        (log.adminEmail || '').toLowerCase().includes(term) ||
        (log.action || '').toLowerCase().includes(term) ||
        (log.targetName || '').toLowerCase().includes(term) ||
        (log.targetId || '').toLowerCase().includes(term) ||
        (log.details || '').toLowerCase().includes(term);

      const matchesCategory = categoryFilter === 'all' || log.actionType === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [timeFilteredLogs, searchQuery, categoryFilter]);

  const stats = useMemo(() => {
    const total = logs.length;
    const userActions = logs.filter((l) => l.actionType === 'user_management').length;
    const contentActions = logs.filter((l) => l.actionType === 'content_management').length;
    const systemActions = logs.filter((l) => l.actionType === 'system').length;
    const uniqueAdmins = new Set(logs.map((l) => l.adminEmail).filter(Boolean)).size;

    return { total, userActions, contentActions, systemActions, uniqueAdmins };
  }, [logs]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / logsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedLogs = useMemo(() => {
    const start = (safeCurrentPage - 1) * logsPerPage;
    return filteredLogs.slice(start, start + logsPerPage);
  }, [filteredLogs, safeCurrentPage, logsPerPage]);

  const selectedLogIndex = useMemo(() => {
    if (!selectedLog) return -1;
    return filteredLogs.findIndex((item) => item.id === selectedLog.id);
  }, [selectedLog, filteredLogs]);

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

  const intlLocale = getIntlLocale(lang);

  const exportToCSV = () => {
    if (filteredLogs.length === 0) return;
    const headers = [
      pickLang(lang, { ru: 'ID записи', en: 'Record ID', by: 'ID запісу', de: 'Eintrags-ID', fr: 'ID entrée', zh: '记录ID' }),
      pickLang(lang, { ru: 'Дата и время UTC', en: 'Timestamp UTC', by: 'Дата і час UTC', de: 'Zeitstempel UTC', fr: 'Horodatage UTC', zh: 'UTC 时间' }),
      pickLang(lang, { ru: 'Имя администратора', en: 'Admin Name', by: 'Імя адміністратара', de: 'Admin-Name', fr: 'Nom admin', zh: '管理员名称' }),
      pickLang(lang, { ru: 'Email администратора', en: 'Admin Email', by: 'Email адміністратара', de: 'Admin-E-Mail', fr: 'E-mail admin', zh: '管理员邮箱' }),
      pickLang(lang, { ru: 'Код действия', en: 'Action Code', by: 'Код дзеяння', de: 'Aktionscode', fr: "Code d'action", zh: '操作代码' }),
      pickLang(lang, { ru: 'Категория', en: 'Category', by: 'Катэгорыя', de: 'Kategorie', fr: 'Catégorie', zh: '类别' }),
      pickLang(lang, { ru: 'Целевой объект', en: 'Target Name', by: 'Мэтавы аб’ект', de: 'Zielobjekt', fr: 'Objet cible', zh: '目标对象' }),
      pickLang(lang, { ru: 'ID объекта', en: 'Target ID', by: 'ID аб’екта', de: 'Ziel-ID', fr: 'ID cible', zh: '目标ID' }),
      pickLang(lang, { ru: 'Подробности', en: 'Details', by: 'Падрабязнасці', de: 'Details', fr: 'Détails', zh: '详情' }),
    ];

    const escapeCsv = (val: any) => {
      if (val === null || val === undefined) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    };

    const rows = [headers.map(escapeCsv).join(';')];

    filteredLogs.forEach((log) => {
      const ms = getLogTimeMs(log.timestamp);
      const formattedTime = ms ? new Date(ms).toISOString() : '';

      const row = [
        log.id,
        formattedTime,
        log.adminName || '',
        log.adminEmail || '',
        log.action || '',
        log.actionType || '',
        log.targetName || '',
        log.targetId || '',
        log.details || '',
      ].map(escapeCsv);

      rows.push(row.join(';'));
    });

    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `admin_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const escapeReportHtml = (val: unknown): string =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const triggerPrintAuditLogs = () => {
    if (filteredLogs.length === 0) return;

    const dateStr = escapeReportHtml(new Date().toLocaleString(intlLocale));

    const rowsHtml = filteredLogs
      .map((log, idx) => {
        const ms = getLogTimeMs(log.timestamp);
        const formattedTime = ms ? new Date(ms).toLocaleString(intlLocale) : '—';

        return `<tr>
          <td style="color: #6b7280;">${idx + 1}</td>
          <td style="font-weight: bold; white-space: nowrap;">${escapeReportHtml(formattedTime)}</td>
          <td><strong>${escapeReportHtml(log.adminName || 'Admin')}</strong><br/><span style="color: #6b7280; font-size: 9px;">${escapeReportHtml(log.adminEmail || '')}</span></td>
          <td style="font-weight: bold; color: #7c3aed;">${escapeReportHtml(log.action || '-')}</td>
          <td><span class="badge">${escapeReportHtml(log.actionType || '-')}</span></td>
          <td>${escapeReportHtml(log.targetName || log.targetId || '-')}</td>
          <td>${escapeReportHtml(log.details || '-')}</td>
        </tr>`;
      })
      .join('');

    const html = `
      <div class="header-box">
        <div>
          <div style="font-size: 10px; font-weight: 800; color: #7c3aed; text-transform: uppercase; letter-spacing: 1px;">AHA RADIO STATION — ADMIN SECURITY AUDIT</div>
          <h1>${escapeReportHtml(pickLang(lang, {
            ru: 'Журнал аудита действий администрации',
            en: 'Administrative Audit Log Report',
            by: 'Часопіс аўдыту дзеянняў адміністрацыі',
            de: 'Administrativer Prüfprotokollbericht',
            fr: "Rapport du journal d'audit administratif",
            zh: '管理员审计日志报告',
          }))}</h1>
          <div style="font-size: 10px; color: #4b5563; margin-top: 2px;">
            ${escapeReportHtml(pickLang(lang, { ru: 'Сформировано:', en: 'Generated:', by: 'Сфармавана:', de: 'Erstellt:', fr: 'Généré :', zh: '生成时间：' }))} ${dateStr}
            | ${escapeReportHtml(pickLang(lang, { ru: 'Всего записей:', en: 'Total entries:', by: 'Усяго запісаў:', de: 'Einträge gesamt:', fr: 'Total entrées :', zh: '总记录：' }))} ${filteredLogs.length}
            | ${escapeReportHtml(pickLang(lang, { ru: 'Оператор:', en: 'Operator:', by: 'Аператар:', de: 'Bediener:', fr: 'Opérateur :', zh: '操作员：' }))} ${escapeReportHtml(user?.email || 'Admin')}
          </div>
        </div>
        <div style="text-align: right; font-size: 10px; font-family: monospace;">
          <div>${escapeReportHtml(pickLang(lang, { ru: 'Категория:', en: 'Category:', by: 'Катэгорыя:', de: 'Kategorie:', fr: 'Catégorie :', zh: '类别：' }))} <strong>${escapeReportHtml(categoryFilter.toUpperCase())}</strong></div>
          <div>${escapeReportHtml(pickLang(lang, { ru: 'Период:', en: 'Period:', by: 'Перыяд:', de: 'Zeitraum:', fr: 'Période :', zh: '时段：' }))} <strong>${escapeReportHtml(timeRange.toUpperCase())}</strong></div>
        </div>
      </div>

      <h2>${escapeReportHtml(pickLang(lang, {
        ru: 'Реестр вызовов и действий',
        en: 'Action Registry',
        by: 'Рэестр выклікаў і дзеянняў',
        de: 'Aktionsregister',
        fr: 'Registre des actions',
        zh: '操作登记表',
      }))}</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>${escapeReportHtml(pickLang(lang, { ru: 'Дата / Время', en: 'Timestamp', by: 'Дата / Час', de: 'Zeitstempel', fr: 'Horodatage', zh: '时间' }))}</th>
            <th>${escapeReportHtml(pickLang(lang, { ru: 'Администратор', en: 'Admin', by: 'Адміністратар', de: 'Admin', fr: 'Admin', zh: '管理员' }))}</th>
            <th>${escapeReportHtml(pickLang(lang, { ru: 'Действие', en: 'Action', by: 'Дзеянне', de: 'Aktion', fr: 'Action', zh: '操作' }))}</th>
            <th>${escapeReportHtml(pickLang(lang, { ru: 'Категория', en: 'Category', by: 'Катэгорыя', de: 'Kategorie', fr: 'Catégorie', zh: '类别' }))}</th>
            <th>${escapeReportHtml(pickLang(lang, { ru: 'Объект', en: 'Target', by: 'Аб’ект', de: 'Ziel', fr: 'Cible', zh: '目标' }))}</th>
            <th>${escapeReportHtml(pickLang(lang, { ru: 'Подробности', en: 'Details', by: 'Падрабязнасці', de: 'Details', fr: 'Détails', zh: '详情' }))}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div class="footer">
        <div>Aha Radio Station Security Audit &copy; 2026</div>
        <div>CONFIDENTIAL — FOR INTERNAL ADMINISTRATIVE USE ONLY</div>
      </div>
    `;

    printHtmlReport(html, `Aha_Audit_Logs_${new Date().toISOString().slice(0, 10)}`);
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'DELETE_USER':
        return {
          label: pickLang(lang, { ru: 'Удаление юзера', en: 'Delete User', by: 'Выдаленне карыстальніка', de: 'Benutzer löschen', fr: 'Suppr. utilisateur', zh: '删除用户' }),
          bg: 'bg-red-500/20 text-red-300 border-red-500/35',
          icon: UserX,
        };
      case 'BAN_USER':
        return {
          label: pickLang(lang, { ru: 'Бан юзера', en: 'Ban User', by: 'Бан карыстальніка', de: 'Benutzer sperren', fr: 'Bannir utilisateur', zh: '封禁用户' }),
          bg: 'bg-red-600/20 text-red-300 border-red-600/35',
          icon: Ban,
        };
      case 'UNBAN_USER':
        return {
          label: pickLang(lang, { ru: 'Разбан юзера', en: 'Unban User', by: 'Разбан карыстальніка', de: 'Sperre aufheben', fr: 'Débannir', zh: '解封用户' }),
          bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
          icon: UserCheck,
        };
      case 'VERIFY_USER':
        return {
          label: pickLang(lang, { ru: 'Верификация', en: 'Verify User', by: 'Верыфікацыя', de: 'Verifizieren', fr: 'Vérifier', zh: '认证用户' }),
          bg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/35',
          icon: BadgeCheck,
        };
      case 'UNVERIFY_USER':
        return {
          label: pickLang(lang, { ru: 'Снятие галочки', en: 'Unverify User', by: 'Зняцце галачкі', de: 'Verif. aufheben', fr: 'Retirer vérif.', zh: '取消认证' }),
          bg: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
          icon: ShieldOff,
        };
      case 'CHANGE_ROLE':
        return {
          label: pickLang(lang, { ru: 'Смена роли', en: 'Role Change', by: 'Змена ролі', de: 'Rollenwechsel', fr: 'Changement rôle', zh: '变更角色' }),
          bg: 'bg-purple-500/20 text-purple-300 border-purple-500/35',
          icon: Shield,
        };
      case 'DELETE_AVATAR':
        return {
          label: pickLang(lang, { ru: 'Сброс аватара', en: 'Reset Avatar', by: 'Скід аватара', de: 'Avatar zurücksetzen', fr: 'Réinit. avatar', zh: '重置头像' }),
          bg: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
          icon: Trash2,
        };
      case 'BLOCK_EMAIL':
        return {
          label: pickLang(lang, { ru: 'ЧС Email', en: 'Blacklist Email', by: 'ЧС Email', de: 'E-Mail sperren', fr: 'Bloquer e-mail', zh: '拉黑邮箱' }),
          bg: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
          icon: ShieldAlert,
        };
      case 'UNBLOCK_EMAIL':
        return {
          label: pickLang(lang, { ru: 'Снят ЧС Email', en: 'Unblock Email', by: 'Зняты ЧС Email', de: 'E-Mail freigeben', fr: 'Débloquer e-mail', zh: '解封邮箱' }),
          bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
          icon: UserCheck,
        };
      case 'BLOCK_DEVICE':
        return {
          label: pickLang(lang, { ru: 'Блок устройства', en: 'Block Device', by: 'Блок прылады', de: 'Gerät sperren', fr: 'Bloquer appareil', zh: '封禁设备' }),
          bg: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
          icon: Smartphone,
        };
      case 'UNBLOCK_DEVICE':
        return {
          label: pickLang(lang, { ru: 'Разблок устройства', en: 'Unblock Device', by: 'Разблок прылады', de: 'Gerät freigeben', fr: 'Débloquer appareil', zh: '解封设备' }),
          bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
          icon: Smartphone,
        };
      case 'DELETE_STREAM':
        return {
          label: pickLang(lang, { ru: 'Удаление стрима', en: 'Delete Stream', by: 'Выдаленне стрыму', de: 'Stream löschen', fr: 'Suppr. stream', zh: '删除直播' }),
          bg: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/35',
          icon: Video,
        };
      case 'DELETE_FORUM_THREAD':
        return {
          label: pickLang(lang, { ru: 'Удаление поста', en: 'Delete Post', by: 'Выдаленне паста', de: 'Beitrag löschen', fr: 'Suppr. post', zh: '删除帖子' }),
          bg: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
          icon: FileText,
        };
      case 'DELETE_FORUM_COMMENT':
        return {
          label: pickLang(lang, { ru: 'Удаление коммента', en: 'Delete Comment', by: 'Выдаленне камента', de: 'Kommentar löschen', fr: 'Suppr. comm.', zh: '删除评论' }),
          bg: 'bg-orange-500/20 text-orange-300 border-orange-500/35',
          icon: MessageSquare,
        };
      case 'DELETE_TELEMETRY_LOG':
        return {
          label: pickLang(lang, { ru: 'Удаление лога', en: 'Delete Telemetry', by: 'Выдаленне лога', de: 'Telemetrie löschen', fr: 'Suppr. log', zh: '删除遥测记录' }),
          bg: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/35',
          icon: Database,
        };
      case 'CLEAR_TELEMETRY':
        return {
          label: pickLang(lang, { ru: 'Очистка телеметрии', en: 'Clear Telemetry', by: 'Ачыстка тэлеметрыі', de: 'Telemetrie leeren', fr: 'Vider télémétrie', zh: '清空遥测库' }),
          bg: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/35',
          icon: Database,
        };
      default:
        return {
          label: action,
          bg: 'bg-blue-500/20 text-blue-300 border-blue-500/35',
          icon: ShieldCheck,
        };
    }
  };

  const formatTimestamp = (ts: any) => {
    const ms = getLogTimeMs(ts);
    if (!ms) {
      return pickLang(lang, {
        ru: 'Только что',
        en: 'Just now',
        by: 'Толькі што',
        de: 'Gerade eben',
        fr: "À l'instant",
        zh: '刚刚',
      });
    }
    return new Date(ms).toLocaleString(intlLocale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <RefreshCw className="animate-spin text-[#a855f7]" size={36} />
        <p className="text-gray-400 text-sm font-medium">
          {pickLang(lang, {
            ru: 'Загрузка журнала действий администраторов...',
            en: 'Loading administrator audit logs...',
            by: 'Загрузка часопіса дзеянняў адміністратараў...',
            de: 'Administrator-Prüfprotokolle werden geladen...',
            fr: "Chargement du journal d'audit administrateur...",
            zh: '正在加载管理员审计日志...',
          })}
        </p>
      </div>
    );
  }

  const pageNumbers = buildPaginationRange(safeCurrentPage, totalPages);

  return (
    <div className="space-y-5">
      {/* Top Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-island border border-white/15 rounded-3xl p-4 sm:p-5 flex flex-col gap-1 shadow-xl hover:border-[#a855f7]/50 transition-all">
          <div className="flex items-center justify-between text-gray-300 text-xs font-bold uppercase tracking-wider gap-2">
            <span className="truncate">
              {pickLang(lang, { ru: 'Всего записей', en: 'Total Audit Logs', by: 'Усяго запісаў', de: 'Protokolle gesamt', fr: 'Total entrées', zh: '总审计记录' })}
            </span>
            <ShieldCheck size={17} className="text-[#a855f7] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white mt-1 tabular-nums">{stats.total}</div>
          <div className="text-[11px] text-gray-400">
            {pickLang(lang, { ru: 'Зафиксировано действий', en: 'Recorded admin actions', by: 'Зафіксавана дзеянняў', de: 'Erfasste Admin-Aktionen', fr: 'Actions enregistrées', zh: '已记录管理操作' })}
          </div>
        </div>

        <div className="glass-island border border-white/15 rounded-3xl p-4 sm:p-5 flex flex-col gap-1 shadow-xl hover:border-red-500/50 transition-all">
          <div className="flex items-center justify-between text-gray-300 text-xs font-bold uppercase tracking-wider gap-2">
            <span className="truncate">
              {pickLang(lang, { ru: 'Пользователи', en: 'User Mgmt', by: 'Карыстальнікі', de: 'Benutzerverw.', fr: 'Utilisateurs', zh: '用户管理' })}
            </span>
            <UserX size={17} className="text-red-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-red-400 mt-1 tabular-nums">{stats.userActions}</div>
          <div className="text-[11px] text-gray-400">
            {pickLang(lang, { ru: 'Роли, баны, верификация', en: 'Roles, bans, verification', by: 'Ролі, баны, верыфікацыя', de: 'Rollen, Sperren, Verif.', fr: 'Rôles, bans, vérif.', zh: '角色、封禁与认证' })}
          </div>
        </div>

        <div className="glass-island border border-white/15 rounded-3xl p-4 sm:p-5 flex flex-col gap-1 shadow-xl hover:border-amber-500/50 transition-all">
          <div className="flex items-center justify-between text-gray-300 text-xs font-bold uppercase tracking-wider gap-2">
            <span className="truncate">
              {pickLang(lang, { ru: 'Контент', en: 'Content Mgmt', by: 'Кантэнт', de: 'Inhaltsverw.', fr: 'Contenu', zh: '内容管理' })}
            </span>
            <FileText size={17} className="text-amber-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-1 tabular-nums">{stats.contentActions}</div>
          <div className="text-[11px] text-gray-400">
            {pickLang(lang, { ru: 'Посты, теории, стримы', en: 'Posts, theories, streams', by: 'Пасты, тэорыі, стрымы', de: 'Beiträge, Theorien, Streams', fr: 'Posts, théories, streams', zh: '帖子、理论与直播' })}
          </div>
        </div>

        <div className="glass-island border border-white/15 rounded-3xl p-4 sm:p-5 flex flex-col gap-1 shadow-xl hover:border-[#00f0ff]/50 transition-all">
          <div className="flex items-center justify-between text-gray-300 text-xs font-bold uppercase tracking-wider gap-2">
            <span className="truncate">
              {pickLang(lang, { ru: 'Администраторы', en: 'Active Admins', by: 'Адміністратары', de: 'Aktive Admins', fr: 'Admins actifs', zh: '活跃管理员' })}
            </span>
            <Shield size={17} className="text-[#00f0ff] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#00f0ff] mt-1 tabular-nums">{stats.uniqueAdmins}</div>
          <div className="text-[11px] text-gray-400">
            {pickLang(lang, { ru: 'Уникальных операторов', en: 'Unique logging admins', by: 'Унікальных аператараў', de: 'Eindeutige Admins', fr: 'Opérateurs uniques', zh: '独立操作员数' })}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar (rounded-3xl fixes warped pill shape) */}
      <div className="glass-island border border-white/15 rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-xl">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex-1 relative min-w-0">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={pickLang(lang, {
                ru: 'Поиск по админу, действию, цели или деталям...',
                en: 'Search by admin, action, target or details...',
                by: 'Пошук па адміну, дзеянні, мэце ці дэталях...',
                de: 'Nach Admin, Aktion, Ziel oder Details suchen...',
                fr: 'Rechercher par admin, action, cible ou détails...',
                zh: '按管理员、操作、目标或详情搜索...',
              })}
              className="w-full pl-10 pr-8 py-2.5 glass-input border border-white/15 rounded-2xl text-xs text-white placeholder-gray-400 focus:outline-none focus:border-[#a855f7] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Right Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle: Preview Cards vs Table */}
            <div className="flex items-center glass-panel border border-white/15 rounded-full p-1">
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  viewMode === 'preview' ? 'bg-[#a855f7] text-white' : 'text-gray-300 hover:text-white'
                }`}
              >
                <LayoutGrid size={13} />
                <span>{pickLang(lang, { ru: 'Превью', en: 'Preview', by: 'Прэв’ю', de: 'Karten', fr: 'Aperçu', zh: '卡片' })}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  viewMode === 'table' ? 'bg-[#a855f7] text-white' : 'text-gray-300 hover:text-white'
                }`}
              >
                <Table2 size={13} />
                <span>{pickLang(lang, { ru: 'Таблица', en: 'Table', by: 'Табліца', de: 'Tabelle', fr: 'Tableau', zh: '表格' })}</span>
              </button>
            </div>

            <div className="w-36 sm:w-40">
              <CustomSelect
                value={timeRange}
                onChange={(val: any) => {
                  setTimeRange(val);
                  setCurrentPage(1);
                }}
                className="!glass-island !border-white/20 !rounded-full !px-3.5 !py-2 !text-xs !font-bold !text-gray-200"
                options={[
                  { value: 'all', label: pickLang(lang, { ru: 'За все время', en: 'All time', by: 'За ўвесь час', de: 'Gesamte Zeit', fr: 'Tout le temps', zh: '全部时间' }) },
                  { value: '24h', label: pickLang(lang, { ru: 'За 24 часа', en: 'Last 24h', by: 'За 24 гадз.', de: 'Letzte 24h', fr: 'Dernières 24h', zh: '最近24小时' }) },
                  { value: '7d', label: pickLang(lang, { ru: 'За 7 дней', en: 'Last 7 days', by: 'За 7 дзён', de: 'Letzte 7 Tage', fr: '7 derniers jours', zh: '最近7天' }) },
                  { value: '30d', label: pickLang(lang, { ru: 'За 30 дней', en: 'Last 30 days', by: 'За 30 дзён', de: 'Letzte 30 Tage', fr: '30 derniers jours', zh: '最近30天' }) },
                ]}
              />
            </div>

            <button
              type="button"
              onClick={exportToCSV}
              disabled={filteredLogs.length === 0}
              className="flex items-center gap-1.5 rounded-full glass-island hover:bg-white/10 disabled:opacity-40 text-white text-xs font-bold px-3.5 py-2 border border-white/20 transition-all cursor-pointer"
              title="CSV"
            >
              <FileSpreadsheet size={14} className="text-[#00f0ff]" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={triggerPrintAuditLogs}
              disabled={filteredLogs.length === 0}
              className="flex items-center gap-1.5 rounded-full glass-island hover:bg-[#a855f7] disabled:opacity-40 text-white text-xs font-bold px-3.5 py-2 border border-white/20 transition-all cursor-pointer"
              title={pickLang(lang, { ru: 'Печать', en: 'Print', by: 'Друк', de: 'Drucken', fr: 'Imprimer', zh: '打印' })}
            >
              <Printer size={14} className="text-[#a855f7]" />
              <span className="hidden sm:inline">{pickLang(lang, { ru: 'Печать', en: 'Print', by: 'Друк', de: 'Drucken', fr: 'Imprimer', zh: '打印' })}</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills (scrollable horizontally cleanly on narrow screens) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {[
            { id: 'all' as const, label: pickLang(lang, { ru: 'Все', en: 'All', by: 'Усе', de: 'Alle', fr: 'Tout', zh: '全部' }), activeCls: 'bg-gradient-to-r from-purple-600 to-pink-500 text-white' },
            { id: 'user_management' as const, label: pickLang(lang, { ru: 'Пользователи', en: 'Users', by: 'Карыстальнікі', de: 'Benutzer', fr: 'Utilisateurs', zh: '用户' }), activeCls: 'bg-red-500 text-white' },
            { id: 'content_management' as const, label: pickLang(lang, { ru: 'Контент', en: 'Content', by: 'Кантэнт', de: 'Inhalt', fr: 'Contenu', zh: '内容' }), activeCls: 'bg-amber-500 text-white' },
            { id: 'system' as const, label: pickLang(lang, { ru: 'Система', en: 'System', by: 'Сістэма', de: 'System', fr: 'Système', zh: '系统' }), activeCls: 'bg-fuchsia-500 text-white' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategoryFilter(cat.id);
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                categoryFilter === cat.id
                  ? `${cat.activeCls} shadow-md`
                  : 'glass-panel border border-white/10 text-gray-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Audit History Container */}
      <div className="glass-island border border-white/15 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-4 sm:px-5 border-b border-white/10 bg-white/[0.03] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert size={18} className="text-[#a855f7] shrink-0" />
            <h3 className="text-white font-black text-xs sm:text-sm uppercase tracking-wider truncate">
              {pickLang(lang, {
                ru: 'История критических действий',
                en: 'Critical Action Audit History',
                by: 'Гісторыя крытычных дзеянняў',
                de: 'Verlauf kritischer Aktionen',
                fr: "Journal d'audit des actions critiques",
                zh: '关键操作审计历史',
              })}
            </h3>
            <span className="glass-pill border border-white/15 text-gray-200 text-xs px-2.5 py-0.5 rounded-full font-bold tabular-nums shrink-0">
              {filteredLogs.length}
            </span>
          </div>

          {viewMode === 'table' && filteredLogs.length > 0 && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => tableScrollRef.current?.scrollBy({ left: -240, behavior: 'smooth' })}
                className="p-1.5 rounded-full glass-pill border border-white/20 text-gray-200 hover:text-white cursor-pointer"
                aria-label="Scroll table left"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => tableScrollRef.current?.scrollBy({ left: 240, behavior: 'smooth' })}
                className="p-1.5 rounded-full glass-pill border border-white/20 text-gray-200 hover:text-white cursor-pointer"
                aria-label="Scroll table right"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        {paginatedLogs.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center text-center px-4">
            <ShieldCheck size={48} className="text-gray-500 mb-3" />
            <p className="text-white font-bold text-base">
              {pickLang(lang, {
                ru: 'Записи действий не найдены',
                en: 'No admin audit logs found',
                by: 'Запісы дзеянняў не знойдзены',
                de: 'Keine Prüfprotokolle gefunden',
                fr: "Aucune entrée d'audit trouvée",
                zh: '未找到审计日志记录',
              })}
            </p>
            <p className="text-gray-400 text-xs mt-1 max-w-sm">
              {searchQuery || categoryFilter !== 'all'
                ? pickLang(lang, {
                    ru: 'Попробуйте изменить параметры поиска или фильтры.',
                    en: 'Try adjusting your search criteria or category filters.',
                    by: 'Паспрабуйце змяніць параметры пошуку або фільтры.',
                    de: 'Passen Sie Ihre Suchkriterien oder Kategorienfilter an.',
                    fr: 'Essayez de modifier vos critères de recherche ou filtres.',
                    zh: '请尝试调整搜索条件或类别筛选。',
                  })
                : pickLang(lang, {
                    ru: 'Все действия администраторов будут отображаться здесь в реальном времени.',
                    en: 'All administrator actions will be logged here in real-time.',
                    by: 'Усе дзеянні адміністратараў будуць адлюстроўвацца тут у рэальным часе.',
                    de: 'Alle Administratoraktionen werden hier in Echtzeit protokolliert.',
                    fr: 'Toutes les actions des administrateurs seront enregistrées ici en temps réel.',
                    zh: '所有管理员操作都将在此实时记录。',
                  })}
            </p>
          </div>
        ) : viewMode === 'preview' ? (
          /* PREVIEW CARDS MODE — ZERO HORIZONTAL CLIPPING ON MOBILE / 125% ZOOM */
          <div className="p-3 sm:p-4 space-y-2.5">
            {paginatedLogs.map((log) => {
              const badge = getActionBadge(log.action);
              const BadgeIcon = badge.icon;

              return (
                <div
                  key={log.id}
                  onClick={() => setSelectedLog(log)}
                  className="rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/12 hover:border-[#a855f7]/45 p-3.5 sm:p-4 transition-all cursor-pointer group space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${badge.bg}`}>
                      <BadgeIcon size={12} />
                      <span>{badge.label}</span>
                    </span>

                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-gray-300 tabular-nums">
                      <Clock size={12} className="text-[#a855f7] shrink-0" />
                      <span>{formatTimestamp(log.timestamp)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full glass-panel border border-white/15 flex items-center justify-center text-[11px] font-black text-white shrink-0 uppercase">
                        {log.adminName ? log.adminName.charAt(0) : 'A'}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate group-hover:text-[#c084fc] transition-colors">
                          {log.adminName || 'Admin'}
                        </div>
                        <div className="text-[11px] text-gray-400 font-mono truncate">
                          {log.adminEmail || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="min-w-0 sm:text-right">
                      <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
                        {pickLang(lang, { ru: 'Цель / Объект', en: 'Target', by: 'Мэта / Аб’ект', de: 'Ziel', fr: 'Cible', zh: '目标' })}
                      </div>
                      <div className="text-xs font-semibold text-gray-100 truncate">
                        {log.targetName || log.targetId || '—'}
                      </div>
                      {log.targetId && log.targetName && (
                        <div className="text-[10px] text-gray-400 font-mono truncate">ID: {log.targetId}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                    <p className="text-xs text-gray-300 line-clamp-2 min-w-0 flex-1">
                      {log.details || '—'}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLog(log);
                      }}
                      className="px-3 py-1.5 rounded-full glass-pill border border-white/20 hover:border-[#a855f7] text-purple-300 hover:text-white text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                    >
                      <Eye size={13} />
                      <span>{pickLang(lang, { ru: 'Карточка', en: 'Inspect', by: 'Картка', de: 'Details', fr: 'Détails', zh: '详情' })}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* TABLE MODE WITH HORIZONTAL WHEEL SCROLL + STICKY ACTIONS */
          <div ref={tableScrollRef} className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs text-gray-300 border-collapse">
              <thead className="bg-white/5 text-[10px] uppercase tracking-wider font-black text-gray-300 border-b border-white/10">
                <tr>
                  <th className="py-3.5 px-4">{pickLang(lang, { ru: 'Время', en: 'Timestamp', by: 'Час', de: 'Zeitstempel', fr: 'Horodatage', zh: '时间' })}</th>
                  <th className="py-3.5 px-4">{pickLang(lang, { ru: 'Администратор', en: 'Admin', by: 'Адміністратар', de: 'Admin', fr: 'Admin', zh: '管理员' })}</th>
                  <th className="py-3.5 px-4">{pickLang(lang, { ru: 'Действие', en: 'Action', by: 'Дзеянне', de: 'Aktion', fr: 'Action', zh: '操作' })}</th>
                  <th className="py-3.5 px-4">{pickLang(lang, { ru: 'Цель / Объект', en: 'Target', by: 'Мэта / Аб’ект', de: 'Ziel', fr: 'Cible', zh: '目标' })}</th>
                  <th className="py-3.5 px-4">{pickLang(lang, { ru: 'Подробности', en: 'Details', by: 'Падрабязнасці', de: 'Details', fr: 'Détails', zh: '详情' })}</th>
                  <th className="py-3.5 px-4 text-right sticky right-0 bg-[#14141f]/95 backdrop-blur-md">
                    {pickLang(lang, { ru: 'Карточка', en: 'View', by: 'Агляд', de: 'Ansicht', fr: 'Voir', zh: '查看' })}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-medium">
                {paginatedLogs.map((log) => {
                  const badge = getActionBadge(log.action);
                  const BadgeIcon = badge.icon;

                  return (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className="hover:bg-white/10 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-300 font-mono text-[11px] tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <Clock size={13} className="text-[#a855f7] shrink-0" />
                          <span>{formatTimestamp(log.timestamp)}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full glass-panel border border-white/20 flex items-center justify-center text-[10px] font-black text-white shrink-0 uppercase">
                            {log.adminName ? log.adminName.charAt(0) : 'A'}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-white font-bold text-xs group-hover:text-[#00f0ff] transition-colors">
                              {log.adminName || 'Admin'}
                            </span>
                            <span className="text-[10px] text-gray-400 font-mono">
                              {log.adminEmail || '—'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${badge.bg}`}>
                          <BadgeIcon size={12} />
                          {badge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {log.targetName || log.targetId ? (
                          <div className="flex flex-col max-w-[180px] truncate">
                            <span className="text-gray-200 font-semibold truncate" title={log.targetName || log.targetId}>
                              {log.targetName || log.targetId}
                            </span>
                            {log.targetId && log.targetName && (
                              <span className="text-[9px] text-gray-400 font-mono truncate">
                                ID: {log.targetId}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-500 font-mono text-[11px]">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs truncate text-gray-300">
                        <span title={log.details}>{log.details || '—'}</span>
                      </td>

                      <td
                        className="py-3.5 px-4 text-right sticky right-0 bg-[#14141f]/95 backdrop-blur-md"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="p-1.5 rounded-full glass-pill border border-white/20 text-purple-300 hover:text-white cursor-pointer"
                          title={pickLang(lang, { ru: 'Открыть карточку', en: 'Inspect', by: 'Адкрыць картку', de: 'Öffnen', fr: 'Ouvrir', zh: '查看详情' })}
                        >
                          <Eye size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Enhanced Numbered Pagination Footer */}
        {filteredLogs.length > 0 && (
          <div className="p-4 border-t border-white/10 bg-white/[0.03] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-300">
            <div className="font-mono tabular-nums text-gray-400">
              {pickLang(lang, {
                ru: `Страница ${safeCurrentPage} из ${totalPages} (${filteredLogs.length})`,
                en: `Page ${safeCurrentPage} of ${totalPages} (${filteredLogs.length})`,
                by: `Старонка ${safeCurrentPage} з ${totalPages} (${filteredLogs.length})`,
                de: `Seite ${safeCurrentPage} von ${totalPages} (${filteredLogs.length})`,
                fr: `Page ${safeCurrentPage} sur ${totalPages} (${filteredLogs.length})`,
                zh: `第 ${safeCurrentPage} / ${totalPages} 页（共 ${filteredLogs.length} 条）`,
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1 flex-wrap justify-center">
                <button
                  type="button"
                  disabled={safeCurrentPage === 1}
                  onClick={() => setCurrentPage(1)}
                  className="p-2 rounded-full glass-pill border border-white/20 text-white disabled:opacity-30 cursor-pointer"
                  aria-label="First page"
                >
                  <ChevronsLeft size={14} />
                </button>
                <button
                  type="button"
                  disabled={safeCurrentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-2 rounded-full glass-pill border border-white/20 text-white disabled:opacity-30 cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={14} />
                </button>

                {pageNumbers.map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span key={`el-${idx}`} className="px-1.5 text-xs text-gray-500">…</span>
                  ) : (
                    <button
                      type="button"
                      key={item}
                      onClick={() => setCurrentPage(item)}
                      className={`min-w-[30px] h-8 px-2 rounded-full text-xs font-mono font-bold transition-all cursor-pointer tabular-nums ${
                        item === safeCurrentPage
                          ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-md'
                          : 'glass-pill border border-white/15 text-gray-300 hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={safeCurrentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-2 rounded-full glass-pill border border-white/20 text-white disabled:opacity-30 cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  disabled={safeCurrentPage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="p-2 rounded-full glass-pill border border-white/20 text-white disabled:opacity-30 cursor-pointer"
                  aria-label="Last page"
                >
                  <ChevronsRight size={14} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected Log Detail Modal with Prev/Next Flipping */}
      <AnimatePresence>
        {selectedLog && (
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md"
            onClick={() => setSelectedLog(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="glass-modal rounded-3xl p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl relative space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl glass-panel border border-[#a855f7]/40 text-[#a855f7] flex items-center justify-center shrink-0">
                    <ShieldCheck size={22} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-white font-black text-sm sm:text-base uppercase tracking-wider truncate">
                      {pickLang(lang, {
                        ru: 'Детали записи лога',
                        en: 'Audit Log Entry Details',
                        by: 'Дэталі запісу лога',
                        de: 'Prüfprotokolleintrag',
                        fr: "Détails de l'entrée",
                        zh: '审计记录详情',
                      })}
                    </h3>
                    <p className="text-[11px] text-gray-400 font-mono truncate">ID: {selectedLog.id}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedLogIndex >= 0 && (
                    <div className="flex items-center gap-1 bg-white/5 border border-white/15 rounded-full p-1">
                      <button
                        type="button"
                        disabled={selectedLogIndex <= 0}
                        onClick={() => selectedLogIndex > 0 && setSelectedLog(filteredLogs[selectedLogIndex - 1])}
                        className="p-1.5 rounded-full text-gray-200 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        title={pickLang(lang, { ru: 'Предыдущая запись', en: 'Previous', by: 'Папярэдні запіс', de: 'Zurück', fr: 'Précédent', zh: '上一条' })}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span className="px-2 text-[11px] font-mono text-gray-300 tabular-nums">
                        {selectedLogIndex + 1} / {filteredLogs.length}
                      </span>
                      <button
                        type="button"
                        disabled={selectedLogIndex >= filteredLogs.length - 1}
                        onClick={() =>
                          selectedLogIndex < filteredLogs.length - 1 &&
                          setSelectedLog(filteredLogs[selectedLogIndex + 1])
                        }
                        className="p-1.5 rounded-full text-gray-200 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        title={pickLang(lang, { ru: 'Следующая запись', en: 'Next', by: 'Наступны запіс', de: 'Weiter', fr: 'Suivant', zh: '下一条' })}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedLog(null)}
                    className="text-gray-400 hover:text-white p-2 rounded-full glass-pill border border-white/20 hover:bg-[#ff4d4d] hover:border-[#ff4d4d] transition-colors cursor-pointer"
                    aria-label="Close"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="glass-panel p-3.5 rounded-2xl border border-white/15 flex justify-between items-center gap-3">
                  <span className="text-gray-400 font-bold uppercase shrink-0">
                    {pickLang(lang, { ru: 'Время:', en: 'Time:', by: 'Час:', de: 'Zeit:', fr: 'Heure :', zh: '时间：' })}
                  </span>
                  <span className="text-white font-mono font-bold tabular-nums text-right">{formatTimestamp(selectedLog.timestamp)}</span>
                </div>

                <div className="glass-panel p-3.5 rounded-2xl border border-white/15 flex justify-between items-center gap-3">
                  <span className="text-gray-400 font-bold uppercase shrink-0">
                    {pickLang(lang, { ru: 'Администратор:', en: 'Admin:', by: 'Адміністратар:', de: 'Admin:', fr: 'Admin :', zh: '管理员：' })}
                  </span>
                  <div className="text-right min-w-0">
                    <span className="text-white font-bold block truncate">{selectedLog.adminName || 'Admin'}</span>
                    <span className="text-gray-400 font-mono text-[10px] break-all">{selectedLog.adminEmail || '—'}</span>
                  </div>
                </div>

                <div className="glass-panel p-3.5 rounded-2xl border border-white/15 flex justify-between items-center gap-3">
                  <span className="text-gray-400 font-bold uppercase shrink-0">
                    {pickLang(lang, { ru: 'Действие:', en: 'Action:', by: 'Дзеянне:', de: 'Aktion:', fr: 'Action :', zh: '操作：' })}
                  </span>
                  <span className="text-[#c084fc] font-black uppercase tracking-wider text-right break-all">{selectedLog.action}</span>
                </div>

                {(selectedLog.targetName || selectedLog.targetId) && (
                  <div className="glass-panel p-3.5 rounded-2xl border border-white/15 flex justify-between items-center gap-3">
                    <span className="text-gray-400 font-bold uppercase shrink-0">
                      {pickLang(lang, { ru: 'Цель:', en: 'Target:', by: 'Мэта:', de: 'Ziel:', fr: 'Cible :', zh: '目标：' })}
                    </span>
                    <div className="text-right min-w-0">
                      {selectedLog.targetName && <span className="text-white font-semibold block break-all">{selectedLog.targetName}</span>}
                      {selectedLog.targetId && <span className="text-[10px] text-gray-400 font-mono block break-all">ID: {selectedLog.targetId}</span>}
                    </div>
                  </div>
                )}

                {selectedLog.details && (
                  <div className="glass-panel p-3.5 rounded-2xl border border-white/15 space-y-1">
                    <span className="text-gray-400 font-bold uppercase block">
                      {pickLang(lang, { ru: 'Подробное описание:', en: 'Details:', by: 'Падрабязнае апісанне:', de: 'Details:', fr: 'Détails :', zh: '详细信息：' })}
                    </span>
                    <p className="text-gray-200 leading-relaxed break-words">{selectedLog.details}</p>
                  </div>
                )}
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="w-full py-3 rounded-full bg-gradient-to-r from-purple-600 to-pink-500 hover:opacity-90 text-white font-black text-xs uppercase tracking-widest transition-all cursor-pointer shadow-lg active:scale-95"
                >
                  {pickLang(lang, { ru: 'Закрыть', en: 'Close', by: 'Закрыць', de: 'Schließen', fr: 'Fermer', zh: '关闭' })}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
