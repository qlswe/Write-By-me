import { Language } from '../data/translations';

export const SUPPORTED_LANGUAGES: readonly Language[] = ['ru', 'en', 'by', 'de', 'fr', 'zh'] as const;

export interface LocalizedText {
  ru: string;
  en: string;
  by: string;
  de: string;
  fr: string;
  zh: string;
}

export function normalizeLanguage(raw?: string | null): Language {
  if (!raw) return 'ru';
  const code = raw.toLowerCase().split('-')[0].trim();
  if (code === 'be' || code === 'by') return 'by';
  if (code === 'ru' || code === 'en' || code === 'de' || code === 'fr' || code === 'zh') {
    return code;
  }
  return 'ru';
}

export function pickLang(lang: Language | string, dict: LocalizedText): string {
  const safe = normalizeLanguage(lang);
  return dict[safe] || dict.ru || dict.en;
}

export function getIntlLocale(lang: Language | string): string {
  switch (normalizeLanguage(lang)) {
    case 'ru':
      return 'ru-RU';
    case 'by':
      return 'be-BY';
    case 'de':
      return 'de-DE';
    case 'fr':
      return 'fr-FR';
    case 'zh':
      return 'zh-CN';
    case 'en':
    default:
      return 'en-US';
  }
}

export const SECTION_LABELS: Record<string, LocalizedText> = {
  home: {
    ru: 'Главная',
    en: 'Home',
    by: 'Галоўная',
    de: 'Startseite',
    fr: 'Accueil',
    zh: '首页',
  },
  forum: {
    ru: 'Активности и Посты',
    en: 'Activity & Posts',
    by: 'Актыўнасці і Пасты',
    de: 'Aktivitäten & Beiträge',
    fr: 'Activités & Posts',
    zh: '动态与帖子',
  },
  canvas: {
    ru: 'Холст',
    en: 'Canvas',
    by: 'Палатно',
    de: 'Leinwand',
    fr: 'Toile',
    zh: '画布',
  },
  theories: {
    ru: 'Теории',
    en: 'Theories',
    by: 'Тэорыі',
    de: 'Theorien',
    fr: 'Théories',
    zh: '理论',
  },
  blog: {
    ru: 'Блог',
    en: 'Blog',
    by: 'Блог',
    de: 'Blog',
    fr: 'Blog',
    zh: '博客',
  },
  promo: {
    ru: 'Промокоды',
    en: 'Promo Codes',
    by: 'Промакоды',
    de: 'Gutscheine',
    fr: 'Codes Promo',
    zh: '兑换码',
  },
  users: {
    ru: 'Пользователи',
    en: 'Users',
    by: 'Карыстальнікі',
    de: 'Benutzer',
    fr: 'Utilisateurs',
    zh: '用户',
  },
  telemetry: {
    ru: 'Аналитика',
    en: 'Analytics',
    by: 'Аналітыка',
    de: 'Analytik',
    fr: 'Analytique',
    zh: '分析',
  },
  sdk: {
    ru: 'SDK',
    en: 'SDK',
    by: 'SDK',
    de: 'SDK',
    fr: 'SDK',
    zh: 'SDK',
  },
  chats: {
    ru: 'Чаты',
    en: 'Chats',
    by: 'Чаты',
    de: 'Chats',
    fr: 'Chats',
    zh: '聊天',
  },
  chat: {
    ru: 'Чат',
    en: 'Chat',
    by: 'Чат',
    de: 'Chat',
    fr: 'Chat',
    zh: '聊天',
  },
  ai: {
    ru: 'Ahi AI',
    en: 'Ahi AI',
    by: 'Ahi AI',
    de: 'Ahi AI',
    fr: 'Ahi AI',
    zh: 'Ahi AI',
  },
  streams: {
    ru: 'Стримы',
    en: 'Streams',
    by: 'Стрымы',
    de: 'Streams',
    fr: 'Streams',
    zh: '直播',
  },
  chronicle: {
    ru: 'Хроника',
    en: 'Chronicle',
    by: 'Хроніка',
    de: 'Chronik',
    fr: 'Chronique',
    zh: '编年史',
  },
};

export function getLocalizedSectionLabel(section: string, lang: Language | string): string {
  const key = (section || 'home').toLowerCase();
  const entry = SECTION_LABELS[key];
  if (entry) return pickLang(lang, entry);
  return (section || 'HOME').toUpperCase();
}
