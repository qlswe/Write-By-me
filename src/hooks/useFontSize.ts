import { useState, useEffect } from 'react';

import { Language } from '../data/translations';
import { pickLang } from '../utils/i18nHelpers';

export type FontSizeLevel = 'small' | 'normal' | 'large' | 'xlarge';

export interface FontSizePreset {
  id: FontSizeLevel;
  percentage: number;
  labelRu: string;
  labelEn: string;
  labels: Record<Language, string>;
}

export const FONT_SIZE_PRESETS: FontSizePreset[] = [
  {
    id: 'small',
    percentage: 90,
    labelRu: 'Мелкий (90%)',
    labelEn: 'Small (90%)',
    labels: {
      ru: 'Мелкий (90%)',
      en: 'Small (90%)',
      by: 'Дробны (90%)',
      de: 'Klein (90%)',
      fr: 'Petit (90%)',
      zh: '小号 (90%)',
    },
  },
  {
    id: 'normal',
    percentage: 100,
    labelRu: 'Обычный (100%)',
    labelEn: 'Normal (100%)',
    labels: {
      ru: 'Обычный (100%)',
      en: 'Normal (100%)',
      by: 'Звычайны (100%)',
      de: 'Normal (100%)',
      fr: 'Normal (100%)',
      zh: '标准 (100%)',
    },
  },
  {
    id: 'large',
    percentage: 112,
    labelRu: 'Крупный (112%)',
    labelEn: 'Large (112%)',
    labels: {
      ru: 'Крупный (112%)',
      en: 'Large (112%)',
      by: 'Буйны (112%)',
      de: 'Groß (112%)',
      fr: 'Grand (112%)',
      zh: '大号 (112%)',
    },
  },
  {
    id: 'xlarge',
    percentage: 125,
    labelRu: 'Очень крупный (125%)',
    labelEn: 'Extra Large (125%)',
    labels: {
      ru: 'Очень крупный (125%)',
      en: 'Extra Large (125%)',
      by: 'Вельмі буйны (125%)',
      de: 'Sehr groß (125%)',
      fr: 'Très grand (125%)',
      zh: '超大 (125%)',
    },
  },
];

export function getFontSizePresetLabel(preset: FontSizePreset, lang: Language): string {
  return pickLang(lang, preset.labels);
}

const STORAGE_KEY = 'aha_reading_font_size';

export function applyFontSizeToDocument(percentage: number) {
  if (typeof document !== 'undefined') {
    const safeRootPercent =
      percentage > 100
        ? Math.min(112, Math.round(100 + (percentage - 100) * 0.44))
        : Math.max(92, Math.round(100 + (percentage - 100) * 0.6));
    document.documentElement.style.fontSize = `${safeRootPercent}%`;
    document.documentElement.style.setProperty('--aha-font-scale', (percentage / 100).toFixed(2));
    document.documentElement.setAttribute('data-font-size-scale', `${percentage}`);
    window.dispatchEvent(new CustomEvent('aha_font_size_changed', { detail: percentage }));
  }
}

export function useFontSize() {
  const [fontSizePercent, setFontSizePercent] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 80 && parsed <= 150) {
          return parsed;
        }
      }
    }
    return 100;
  });

  useEffect(() => {
    applyFontSizeToDocument(fontSizePercent);
  }, [fontSizePercent]);

  useEffect(() => {
    const handleEvent = (e: Event) => {
      const customEvent = e as CustomEvent<number>;
      if (typeof customEvent.detail === 'number') {
        setFontSizePercent(customEvent.detail);
      }
    };
    window.addEventListener('aha_font_size_changed', handleEvent);
    return () => {
      window.removeEventListener('aha_font_size_changed', handleEvent);
    };
  }, []);

  const setFontSize = (newPercent: number) => {
    const clamped = Math.min(150, Math.max(80, newPercent));
    setFontSizePercent(clamped);
    localStorage.setItem(STORAGE_KEY, clamped.toString());
    applyFontSizeToDocument(clamped);
  };

  const increaseFontSize = () => {
    setFontSize(Math.min(150, fontSizePercent + 10));
  };

  const decreaseFontSize = () => {
    setFontSize(Math.max(80, fontSizePercent - 10));
  };

  const resetFontSize = () => {
    setFontSize(100);
  };

  return {
    fontSizePercent,
    setFontSize,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    presets: FONT_SIZE_PRESETS,
  };
}
