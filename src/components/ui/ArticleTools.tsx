import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, Copy, Check, Quote, FileText, List, Eye, Clock, Hash, Share2, Sparkles, CheckCircle2, AlignLeft } from 'lucide-react';
import { Language } from '../../data/translations';
import { extractPlainText } from './MarkdownRenderer';
import { ModalPortal } from './ModalPortal';
import { calculateReadingStats } from '../../utils/time';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';

interface ArticleToolsProps {
  title: string;
  htmlContent: string;
  category?: string;
  createdAt?: string | number | Date;
  articleId: string;
  lang: Language;
  authorName?: string;
}

export const ArticleReadingMeta: React.FC<{ htmlContent: string; lang: Language; summary?: string }> = ({ htmlContent, lang, summary }) => {
  const stats = useMemo(() => {
    return calculateReadingStats(htmlContent, summary, lang);
  }, [htmlContent, summary, lang]);

  const charsLabel = pickLang(lang, {
    ru: 'символов',
    en: 'chars',
    by: 'сімвалаў',
    de: 'Zeichen',
    fr: 'caractères',
    zh: '字符',
  });

  const wpmLabel = pickLang(lang, {
    ru: `~${stats.wpm} слов/мин`,
    en: `~${stats.wpm} wpm`,
    by: `~${stats.wpm} сл./хв`,
    de: `~${stats.wpm} W/Min`,
    fr: `~${stats.wpm} mots/min`,
    zh: `~300 字/分`,
  });

  const intlLocale = getIntlLocale(lang);

  return (
    <div
      className="flex flex-wrap items-center gap-3 text-xs text-white/60 bg-[#1f172b]/80 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-[#3d2b4f]/60 print:hidden"
      title={stats.tooltip}
    >
      <div className="flex items-center gap-1.5 font-bold text-[#ff4d4d]">
        <Clock size={14} />
        <span>{stats.timeLabel}</span>
      </div>
      <span className="text-white/20">•</span>
      <div className="flex items-center gap-1.5 font-medium">
        <BookOpen size={14} className="text-purple-400" />
        <span>{stats.wordCount.toLocaleString(intlLocale)} {stats.wordsLabel}</span>
      </div>
      <span className="text-white/20">•</span>
      <div className="flex items-center gap-1.5 text-white/45">
        <Hash size={14} className="text-cyan-400" />
        <span>{stats.charCount.toLocaleString(intlLocale)} {charsLabel}</span>
      </div>
      <span className="text-white/20 hidden sm:inline">•</span>
      <div className="hidden sm:flex items-center gap-1 text-[11px] text-white/40 font-mono">
        <AlignLeft size={12} className="text-white/30" />
        <span>{wpmLabel}</span>
      </div>
    </div>
  );
};

export const ArticleCitationModal: React.FC<ArticleToolsProps & { isOpen: boolean; onClose: () => void }> = ({
  title,
  htmlContent,
  category = 'General',
  createdAt,
  articleId,
  lang,
  authorName,
  isOpen,
  onClose,
}) => {
  const [copiedFormat, setCopiedFormat] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'gost' | 'apa' | 'bibtex' | 'mla'>('gost');

  if (!isOpen) return null;

  const intlLocale = getIntlLocale(lang);
  const currentYear = new Date(createdAt || Date.now()).getFullYear();
  const pubDate = new Date(createdAt || Date.now()).toLocaleDateString(intlLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const accessDate = new Date().toLocaleDateString(intlLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://aha-platform.app';
  const author = authorName || pickLang(lang, {
    ru: 'Исследовательский отдел AHA',
    en: 'AHA Research Department',
    by: 'Даследчы аддзел AHA',
    de: 'AHA Forschungsabteilung',
    fr: 'Département de recherche AHA',
    zh: 'AHA 研究部',
  });

  const citations = {
    gost: `${author}. ${title} [${pickLang(lang, {
      ru: 'Электронный ресурс',
      en: 'Electronic resource',
      by: 'Электронны рэсурс',
      de: 'Elektronische Ressource',
      fr: 'Ressource électronique',
      zh: '电子资源',
    })}] // Ministry of AHA Platform. — ${currentYear}. — ${pickLang(lang, {
      ru: 'Режим доступа',
      en: 'Available at',
      by: 'Рэжым доступу',
      de: 'Verfügbar unter',
      fr: 'Disponible sur',
      zh: '访问地址',
    })}: ${currentUrl}`,
    apa: `${author}. (${currentYear}). ${title}. Ministry of AHA Platform. ${currentUrl}`,
    bibtex: `@article{aha_${articleId.replace(/[^a-zA-Z0-9]/g, '_')}_${currentYear},\n  author = {${author}},\n  title = {${title}},\n  journal = {Ministry of AHA Platform Archives},\n  year = {${currentYear}},\n  url = {${currentUrl}},\n  note = {Accessed: ${new Date().toISOString().slice(0, 10)}}\n}`,
    mla: `"${title}." AHA Platform, ${pubDate}, ${currentUrl}. ${pickLang(lang, {
      ru: 'Дата обращения',
      en: 'Accessed',
      by: 'Дата звароту',
      de: 'Abgerufen am',
      fr: 'Consulté le',
      zh: '访问日期',
    })} ${accessDate}.`,
  };

  const copyCitation = (formatKey: keyof typeof citations) => {
    const textToCopy = citations[formatKey];
    navigator.clipboard.writeText(textToCopy);
    setCopiedFormat(formatKey);
    setTimeout(() => setCopiedFormat(null), 2500);
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn print:hidden">
        <div className="bg-[#1f172b] border border-[#3d2b4f] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl relative overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-[#3d2b4f] pb-4 mb-6">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-2xl bg-[#ff4d4d]/20 text-[#ff4d4d] shrink-0">
                <Quote size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xl font-black text-white truncate">
                  {pickLang(lang, {
                    ru: 'Академическое цитирование',
                    en: 'Academic Citation Generator',
                    by: 'Акадэмічнае цытаванне',
                    de: 'Akademischer Zitiergenerator',
                    fr: 'Générateur de citations',
                    zh: '学术引用生成器',
                  })}
                </h3>
                <p className="text-xs text-white/50">
                  {pickLang(lang, {
                    ru: 'Выберите формат для научных работ и публикаций',
                    en: 'Select standard reference format for research',
                    by: 'Абярыце фармат для навуковых прац і публікацый',
                    de: 'Standard-Zitierformat für Forschung wählen',
                    fr: 'Sélectionnez le format de référence',
                    zh: '选择用于研究和出版的标准引用格式',
                  })}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/10 transition-all cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>

          {/* Format Selector Tabs */}
          <div className="flex gap-2 p-1 bg-[#15101e] rounded-2xl border border-[#3d2b4f] mb-6 overflow-x-auto">
            {[
              { id: 'gost', name: pickLang(lang, { ru: 'ГОСТ Р 7.0.5', en: 'GOST R 7.0.5', by: 'ДАСТ Р 7.0.5', de: 'GOST R 7.0.5', fr: 'GOST R 7.0.5', zh: 'GOST R 7.0.5' }) },
              { id: 'apa', name: 'APA 7th' },
              { id: 'bibtex', name: 'BibTeX' },
              { id: 'mla', name: 'MLA 9th' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-2 px-4 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#ff4d4d] text-white shadow-lg shadow-[#ff4d4d]/20'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.name}
              </button>
            ))}
          </div>

          {/* Citation Display Card */}
          <div className="bg-[#15101e] border border-[#3d2b4f] rounded-2xl p-4 sm:p-5 mb-6 relative group">
            <pre className="text-xs sm:text-sm text-cyan-200 font-mono whitespace-pre-wrap break-all leading-relaxed">
              {citations[activeTab]}
            </pre>

            <button
              onClick={() => copyCitation(activeTab)}
              className="mt-4 w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#ff4d4d]/10 hover:bg-[#ff4d4d] text-[#ff4d4d] hover:text-white border border-[#ff4d4d]/30 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
            >
              {copiedFormat === activeTab ? (
                <>
                  <CheckCircle2 size={16} className="text-green-400 group-hover:text-white" />
                  <span>{pickLang(lang, {
                    ru: 'Скопировано в буфер обмена!',
                    en: 'Copied to Clipboard!',
                    by: 'Скапіявана ў буфер абмену!',
                    de: 'In die Zwischenablage kopiert!',
                    fr: 'Copié dans le presse-papiers !',
                    zh: '已复制到剪贴板！',
                  })}</span>
                </>
              ) : (
                <>
                  <Copy size={16} />
                  <span>{pickLang(lang, {
                    ru: 'Скопировать цитату',
                    en: 'Copy Reference Citation',
                    by: 'Скапіяваць цытату',
                    de: 'Zitat kopieren',
                    fr: 'Copier la citation',
                    zh: '复制引用',
                  })}</span>
                </>
              )}
            </button>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 font-bold text-xs cursor-pointer transition-all"
            >
              {pickLang(lang, {
                ru: 'Закрыть',
                en: 'Close',
                by: 'Закрыць',
                de: 'Schließen',
                fr: 'Fermer',
                zh: '关闭',
              })}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};

export const ArticleTableOfContents: React.FC<{ htmlContent: string; lang: Language }> = ({ htmlContent, lang }) => {
  const headings = useMemo(() => {
    if (!htmlContent) return [];

    const items: { level: number; text: string; id: string }[] = [];

    // 1. Extract HTML headers <h1-3>
    const htmlRegex = /<h([1-3])\b[^>]*>(.*?)<\/h\1>/gi;
    let match;
    while ((match = htmlRegex.exec(htmlContent)) !== null) {
      const level = parseInt(match[1], 10);
      const rawText = match[2].replace(/<[^>]*>/g, '').trim();
      if (rawText) {
        const id = 'heading-' + rawText.toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '-').replace(/^-|-$/g, '');
        items.push({ level, text: rawText, id });
      }
    }

    // 2. If no HTML headers found, extract Markdown headers (#, ##, ###)
    if (items.length === 0) {
      const mdRegex = /^(#{1,3})\s+(.+)$/gm;
      let mdMatch;
      while ((mdMatch = mdRegex.exec(htmlContent)) !== null) {
        const level = mdMatch[1].length;
        const rawText = mdMatch[2].replace(/[*_~`]/g, '').trim();
        if (rawText) {
          const id = 'heading-' + rawText.toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '-').replace(/^-|-$/g, '');
          items.push({ level, text: rawText, id });
        }
      }
    }

    return items;
  }, [htmlContent]);

  if (headings.length < 2) return null;

  return (
    <div className="bg-[#15101e]/90 border border-[#3d2b4f] rounded-2xl p-4 sm:p-5 my-6 print:hidden">
      <div className="flex items-center gap-2 mb-3 text-xs font-black uppercase tracking-widest text-[#ff4d4d]">
        <List size={16} />
        <span>{pickLang(lang, {
          ru: 'Содержание статьи',
          en: 'Table of Contents',
          by: 'Змест артыкула',
          de: 'Inhaltsverzeichnis',
          fr: 'Table des matières',
          zh: '文章目录',
        })}</span>
      </div>
      <nav className="space-y-1.5">
        {headings.map((h, i) => (
          <a
            key={i}
            href={`#${h.id}`}
            onClick={(e) => {
              e.preventDefault();
              // Scroll to heading by ID or matching text
              const elById = document.getElementById(h.id);
              if (elById) {
                elById.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
              }
              const el = Array.from(document.querySelectorAll('h1, h2, h3')).find(
                node => node.textContent?.trim() === h.text
              );
              if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }}
            className={`block text-xs transition-colors hover:text-[#ff4d4d] text-white/70 ${
              h.level === 1 ? 'font-bold text-white' : h.level === 2 ? 'pl-3' : 'pl-6 text-white/50'
            }`}
          >
            {h.level === 1 ? '• ' : h.level === 2 ? '› ' : '» '} {h.text}
          </a>
        ))}
      </nav>
    </div>
  );
};
