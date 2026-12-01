import { UserData } from '../hooks/useUsers';
import { Language } from '../data/translations';
import { pickLang, getIntlLocale } from './i18nHelpers';

export function checkIsUserOnline(u?: { lastSeen?: string; isBot?: boolean } | null): boolean {
  if (!u) return false;
  if (u.isBot) return true;
  if (!u.lastSeen) return false;

  try {
    const lastSeenMs = new Date(u.lastSeen).getTime();
    if (isNaN(lastSeenMs)) return false;
    const diffMs = Date.now() - lastSeenMs;
    return diffMs >= 0 && diffMs < 2 * 60 * 1000;
  } catch {
    return false;
  }
}

export function checkIsUserAway(u?: { lastSeen?: string; isBot?: boolean } | null): boolean {
  if (!u || u.isBot || !u.lastSeen) return false;

  try {
    const lastSeenMs = new Date(u.lastSeen).getTime();
    if (isNaN(lastSeenMs)) return false;
    const diffMs = Date.now() - lastSeenMs;
    return diffMs >= 2 * 60 * 1000 && diffMs < 5 * 60 * 1000;
  } catch {
    return false;
  }
}

export function formatLastSeenStatus(
  u?: { lastSeen?: string; isBot?: boolean; displayName?: string } | null,
  lang: Language = 'ru'
): { statusText: string; isOnline: boolean; isAway?: boolean } {
  const offlineText = pickLang(lang, {
    ru: '⚪ Не в сети',
    en: '⚪ Offline',
    by: '⚪ Не ў сетцы',
    de: '⚪ Offline',
    fr: '⚪ Hors ligne',
    zh: '⚪ 离线',
  });

  if (!u) {
    return { statusText: offlineText, isOnline: false };
  }

  if (u.isBot) {
    return {
      statusText: pickLang(lang, {
        ru: '🤖 ИИ-Ассистент (В сети)',
        en: '🤖 AI Assistant (Online)',
        by: '🤖 ШІ-Асістэнт (У сетцы)',
        de: '🤖 KI-Assistent (Online)',
        fr: '🤖 Assistant IA (En ligne)',
        zh: '🤖 AI 助手（在线）',
      }),
      isOnline: true,
    };
  }

  if (checkIsUserOnline(u)) {
    return {
      statusText: pickLang(lang, {
        ru: '🟢 В сети',
        en: '🟢 Online',
        by: '🟢 У сетцы',
        de: '🟢 Online',
        fr: '🟢 En ligne',
        zh: '🟢 在线',
      }),
      isOnline: true,
    };
  }

  if (checkIsUserAway(u)) {
    return {
      statusText: pickLang(lang, {
        ru: '🟡 Отошел / Неактивен',
        en: '🟡 Away / Inactive',
        by: '🟡 Адышоў / Неактыўны',
        de: '🟡 Abwesend / Inaktiv',
        fr: '🟡 Absent / Inactif',
        zh: '🟡 离开 / 不活跃',
      }),
      isOnline: false,
      isAway: true,
    };
  }

  if (!u.lastSeen) {
    return { statusText: offlineText, isOnline: false };
  }

  try {
    const date = new Date(u.lastSeen);
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) {
      return {
        statusText: pickLang(lang, {
          ru: '⚪ Был(а) только что',
          en: '⚪ Last seen just now',
          by: '⚪ Быў(ла) толькі што',
          de: '⚪ Zuletzt gerade eben',
          fr: '⚪ Vu à l\'instant',
          zh: '⚪ 刚刚在线',
        }),
        isOnline: false,
      };
    }

    if (diffMins < 60) {
      return {
        statusText: pickLang(lang, {
          ru: `⚪ Был(а) ${diffMins} мин. назад`,
          en: `⚪ Last seen ${diffMins}m ago`,
          by: `⚪ Быў(ла) ${diffMins} хв. таму`,
          de: `⚪ Zuletzt vor ${diffMins} Min.`,
          fr: `⚪ Vu il y a ${diffMins} min`,
          zh: `⚪ ${diffMins} 分钟前在线`,
        }),
        isOnline: false,
      };
    }

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) {
      return {
        statusText: pickLang(lang, {
          ru: `⚪ Был(а) ${diffHours} ч. назад`,
          en: `⚪ Last seen ${diffHours}h ago`,
          by: `⚪ Быў(ла) ${diffHours} г. таму`,
          de: `⚪ Zuletzt vor ${diffHours} Std.`,
          fr: `⚪ Vu il y a ${diffHours} h`,
          zh: `⚪ ${diffHours} 小时前在线`,
        }),
        isOnline: false,
      };
    }

    const formattedDate = date.toLocaleDateString(getIntlLocale(lang), {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    return {
      statusText: pickLang(lang, {
        ru: `⚪ Был(а) ${formattedDate}`,
        en: `⚪ Last seen ${formattedDate}`,
        by: `⚪ Быў(ла) ${formattedDate}`,
        de: `⚪ Zuletzt ${formattedDate}`,
        fr: `⚪ Vu le ${formattedDate}`,
        zh: `⚪ 上次在线 ${formattedDate}`,
      }),
      isOnline: false,
    };
  } catch {
    return { statusText: offlineText, isOnline: false };
  }
}

