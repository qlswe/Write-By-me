import { GameEvent } from '../data/content';
import { getIntlLocale } from './i18nHelpers';

// Reference date for alternating weeks: March 2, 2026 was a Monday.
const REFERENCE_DATE = new Date(2026, 2, 2, 0, 0, 0);

export function getNextEventDate(event: GameEvent, now: Date = new Date()): Date | null {
  
  // Parse custom reset time or default to 03:00 UTC
  let resetHour = 3;
  let resetMinute = 0;
  if (event.resetTime) {
    const [h, m] = event.resetTime.split(':').map(Number);
    if (!isNaN(h)) resetHour = h;
    if (!isNaN(m)) resetMinute = m;
  }

  if (event.type === 'daily') {
    const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), resetHour, resetMinute, 0));
    
    if (target <= now) {
      target.setUTCDate(target.getUTCDate() + 1);
    }
    return target;
  }
  
  if (event.type === 'weekly' && event.dayOfWeek !== undefined) {
    const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), resetHour, resetMinute, 0));
    
    let daysUntilTarget = event.dayOfWeek - target.getUTCDay();
    if (daysUntilTarget < 0 || (daysUntilTarget === 0 && target <= now)) {
      daysUntilTarget += 7;
    }
    
    target.setUTCDate(target.getUTCDate() + daysUntilTarget);
    
    if (event.weekOffset !== undefined) {
      // Calculate weeks since reference date
      const targetMonday = new Date(target);
      const targetDay = targetMonday.getUTCDay();
      const diffToMonday = targetDay === 0 ? -6 : 1 - targetDay;
      targetMonday.setUTCDate(targetMonday.getUTCDate() + diffToMonday);
      targetMonday.setUTCHours(0, 0, 0, 0);
      
      const diffTime = targetMonday.getTime() - REFERENCE_DATE.getTime();
      const diffWeeks = Math.round(diffTime / (1000 * 60 * 60 * 24 * 7));
      
      const normalizedDiff = ((diffWeeks % 2) + 2) % 2;
      
      // If the week doesn't match the offset, add 7 days
      if (normalizedDiff !== event.weekOffset) {
        target.setUTCDate(target.getUTCDate() + 7);
      }
    }
    
    return target;
  }
  
  if (event.type === 'one-time' && event.endDate) {
    const target = new Date(event.endDate);
    if (target > now) return target;
    return null; // Ended
  }
  
  return null;
}

export function getEventProgress(event: GameEvent, now: Date = new Date()): { nextDate: Date | null, progress: number } {
  const nextDate = getNextEventDate(event, now);
  if (!nextDate) return { nextDate: null, progress: 0 };
  let totalDuration = 0;

  if (event.type === 'daily') {
    totalDuration = 24 * 60 * 60 * 1000;
  } else if (event.type === 'weekly') {
    totalDuration = 7 * 24 * 60 * 60 * 1000;
    if (event.weekOffset !== undefined) {
      totalDuration = 14 * 24 * 60 * 60 * 1000; // 2 weeks for alternating
    }
  }

  if (totalDuration === 0) return { nextDate, progress: 0 };

  const timeRemaining = nextDate.getTime() - now.getTime();
  const timeElapsed = totalDuration - timeRemaining;
  const progress = Math.max(0, Math.min(100, (timeElapsed / totalDuration) * 100));

  return { nextDate, progress };
}

export function pluralize(count: number, forms: string | string[], lang: string): string {
  if (typeof forms === 'string') return forms;
  
  if (lang === 'ru' || lang === 'by') {
    const n = Math.abs(count) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  }
  
  if (lang === 'en' || lang === 'de' || lang === 'fr') {
    return count === 1 ? forms[0] : forms[1];
  }
  
  return forms[0];
}

export function formatCountdown(targetDate: Date | null, t: any, lang: string, now: Date = new Date()): string {
  if (!targetDate) return t.ended;
  
  const diff = targetDate.getTime() - now.getTime();
  
  if (diff <= 0) return t.ended;
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  
  const parts = [];
  if (days > 0) parts.push(`${days} ${pluralize(days, t.days, lang)}`);
  if (hours > 0 || days > 0) parts.push(`${hours} ${pluralize(hours, t.hours, lang)}`);
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${minutes} ${pluralize(minutes, t.minutes, lang)}`);
  parts.push(`${seconds} ${pluralize(seconds, t.seconds, lang)}`);
  
  return `${parts.join(' ')} ${t.remaining}`;
}

/**
 * Extracts and cleans plain text from Markdown and HTML strings or localized objects
 */
export function extractCleanText(
  field: string | Record<string, string> | undefined | null,
  lang: string = 'ru'
): string {
  if (!field) return '';
  let str = '';
  if (typeof field === 'string') {
    str = field;
  } else if (typeof field === 'object') {
    str = field[lang] || field['en'] || field['ru'] || Object.values(field).find(v => typeof v === 'string') || '';
  }

  if (!str) return '';

  return str
    // Remove fenced code blocks
    .replace(/```[\s\S]*?```/g, ' ')
    // Remove inline code
    .replace(/`([^`]+)`/g, '$1')
    // Remove HTML comments
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // Remove script / style tags
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    // Remove HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Remove markdown images
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Remove markdown links but keep text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    // Remove header markers
    .replace(/^#{1,6}\s+/gm, ' ')
    // Remove blockquotes
    .replace(/^\s*>\s+/gm, ' ')
    // Remove markdown formatting
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    // Remove HTML entities
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#[0-9]+;/g, ' ')
    // Normalize spaces
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Accurately counts words and characters across Latin, Cyrillic, and CJK (Chinese, Japanese, Korean) text
 */
export function countWords(cleanText: string): {
  wordCount: number;
  charCount: number;
  cjkCount: number;
  nonCjkWords: number;
} {
  if (!cleanText || !cleanText.trim()) {
    return { wordCount: 0, charCount: 0, cjkCount: 0, nonCjkWords: 0 };
  }

  const charCount = cleanText.length;

  // CJK characters detection (Chinese, Japanese Kanji/Kana, Korean Hangul)
  const cjkMatches = cleanText.match(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;

  // Remove CJK characters to count segmented non-CJK words
  const nonCjkText = cleanText.replace(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g, ' ');
  const nonCjkWordsList = nonCjkText.trim().split(/\s+/).filter(Boolean);
  const nonCjkWords = nonCjkWordsList.length;

  // In CJK, each character carries semantic weight roughly comparable to a word
  const wordCount = nonCjkWords + cjkCount;

  return { wordCount, charCount, cjkCount, nonCjkWords };
}

export interface ReadingStats {
  minutes: number;
  seconds: number;
  wordCount: number;
  charCount: number;
  wpm: number;
  wordsLabel: string;
  timeLabel: string;
  badgeLabel: string;
  tooltip: string;
}

/**
 * Calculates detailed reading statistics based on word count
 * Uses ~200 WPM for Latin/Cyrillic and ~300 CPM for CJK
 */
export function calculateReadingStats(
  content: string | Record<string, string> | undefined | null,
  summary?: string | Record<string, string> | undefined | null,
  lang: string = 'ru',
  customWpm?: number
): ReadingStats {
  const contentText = extractCleanText(content, lang);
  const summaryText = extractCleanText(summary, lang);
  const combined = `${contentText} ${summaryText}`.trim();

  const { wordCount, charCount, cjkCount, nonCjkWords } = countWords(combined);

  // Determine reading rate
  const baseWpm = customWpm || (lang === 'ru' || lang === 'by' ? 190 : 200);
  const cjkCpm = 300;

  // Fractional reading minutes
  const readingMinutesDec = (nonCjkWords / baseWpm) + (cjkCount / cjkCpm);
  const totalSeconds = Math.round(readingMinutesDec * 60);

  // If there are words, minimum reading time is 1 minute
  const minutes = wordCount > 0 ? Math.max(1, Math.ceil(readingMinutesDec)) : 0;

  // Pluralized word label
  let wordsLabel = 'words';
  let minReadLabel = 'min read';
  let speedLabel = '~200 wpm';

  if (lang === 'ru') {
    wordsLabel = pluralize(wordCount, ['слово', 'слова', 'слов'], 'ru');
    minReadLabel = 'мин чтения';
    speedLabel = '~190 слов/мин';
  } else if (lang === 'by') {
    wordsLabel = pluralize(wordCount, ['слова', 'словы', 'слоў'], 'by');
    minReadLabel = 'хв чытання';
    speedLabel = '~190 слоў/хв';
  } else if (lang === 'de') {
    wordsLabel = pluralize(wordCount, ['Wort', 'Wörter'], 'de');
    minReadLabel = 'Min. Lesezeit';
    speedLabel = '~200 WpM';
  } else if (lang === 'fr') {
    wordsLabel = pluralize(wordCount, ['mot', 'mots'], 'fr');
    minReadLabel = 'min de lecture';
    speedLabel = '~200 mots/min';
  } else if (lang === 'zh') {
    wordsLabel = '字';
    minReadLabel = '分钟阅读';
    speedLabel = '~300字/分';
  } else {
    wordsLabel = pluralize(wordCount, ['word', 'words'], 'en');
    minReadLabel = 'min read';
    speedLabel = '~200 wpm';
  }

  const formattedWords = wordCount.toLocaleString(getIntlLocale(lang));
  const timeLabel = minutes > 0 ? `~${minutes} ${minReadLabel}` : `< 1 ${minReadLabel}`;
  const badgeLabel = `${minutes > 0 ? `~${minutes}` : '< 1'} ${minReadLabel} • ${formattedWords} ${wordsLabel}`;

  let tooltip = `Estimated reading time: ~${minutes} min read based on ${formattedWords} ${wordsLabel} (${speedLabel})`;
  if (lang === 'ru') {
    tooltip = `Примерное время: ~${minutes} мин чтения на основе ${formattedWords} ${wordsLabel} (${speedLabel})`;
  } else if (lang === 'by') {
    tooltip = `Разліковы час: ~${minutes} хв чытання на аснове ${formattedWords} ${wordsLabel} (${speedLabel})`;
  } else if (lang === 'de') {
    tooltip = `Geschätzte Lesezeit: ~${minutes} Min. basierend auf ${formattedWords} ${wordsLabel} (${speedLabel})`;
  } else if (lang === 'fr') {
    tooltip = `Temps de lecture estimé: ~${minutes} min basé sur ${formattedWords} ${wordsLabel} (${speedLabel})`;
  } else if (lang === 'zh') {
    tooltip = `预计阅读时间：约 ${minutes} 分钟，基于 ${formattedWords} ${wordsLabel}（${speedLabel}）`;
  }

  return {
    minutes,
    seconds: totalSeconds,
    wordCount,
    charCount,
    wpm: baseWpm,
    wordsLabel,
    timeLabel,
    badgeLabel,
    tooltip
  };
}

/**
 * Calculates estimated read time in minutes based on word count (~200 words per minute)
 */
export function calculateReadTime(
  content: string | Record<string, string> | undefined | null,
  summary: string | Record<string, string> | undefined | null,
  lang: string = 'ru'
): number {
  return calculateReadingStats(content, summary, lang).minutes;
}

