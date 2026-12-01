import { jsPDF } from 'jspdf';
import { printHtmlReport } from './printReport';
import { extractPlainText } from '../components/ui/MarkdownRenderer';
import { isSafeUrl, sanitizeRichText } from './sanitizer';
import { pickLang, getIntlLocale } from './i18nHelpers';

export interface PDFExportOptions {
  title: string;
  category?: string;
  author?: string;
  createdAt?: string;
  summary?: string;
  contentHtml: string;
  mediaUrl?: string;
  sectionName?: string;
  lang?: string;
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Strips HTML tags and markdown tokens for clean plain-text fallback
 */
function stripHtml(html: string): string {
  return extractPlainText(html);
}

/**
 * Basic Markdown to HTML converter for clean PDF print reports (sanitized)
 */
function formatContentForPrint(content: string): string {
  if (!content) return '';
  if (/<(p|div|h[1-6]|table|ul|ol|blockquote)\b/i.test(content)) {
    return sanitizeRichText(content);
  }

  const escaped = escapeHtml(content);
  const formatted = escaped
    .replace(/^### (.*$)/gim, '<h3 style="font-size: 16px; font-weight: bold; margin-top: 16px; margin-bottom: 8px; color: #0f172a;">$1</h3>')
    .replace(/^## (.*$)/gim, '<h2 style="font-size: 18px; font-weight: bold; margin-top: 20px; margin-bottom: 10px; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">$1</h2>')
    .replace(/^# (.*$)/gim, '<h1 style="font-size: 22px; font-weight: bold; margin-top: 24px; margin-bottom: 12px; color: #0f172a;">$1</h1>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^&gt; (.*$)/gim, '<blockquote style="border-left: 3px solid #ff4d4d; padding: 8px 12px; margin: 12px 0; background: #f8fafc; color: #475569; font-style: italic;">$1</blockquote>')
    .replace(/```([\s\S]*?)```/g, '<pre style="background: #f1f5f9; padding: 10px; border-radius: 6px; font-family: monospace; font-size: 12px; overflow-x: auto; margin: 12px 0;"><code>$1</code></pre>')
    .replace(/`([^`]+)`/g, '<code style="background: #f1f5f9; padding: 2px 4px; border-radius: 4px; font-family: monospace; font-size: 12px; color: #d946ef;">$1</code>')
    .replace(/^\- (.*$)/gim, '<li style="margin-bottom: 4px;">$1</li>')
    .replace(/\n\n/g, '<br/><br/>');

  return sanitizeRichText(formatted);
}

/**
 * Formats date for PDF header
 */
function formatDate(dateStr?: string, lang: string = 'ru'): string {
  const intlLocale = getIntlLocale(lang);
  if (!dateStr) {
    return new Date().toLocaleDateString(intlLocale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString(intlLocale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return dateStr;
  }
}

export function exportContentToPDF(options: PDFExportOptions): void {
  const {
    title,
    category = 'General',
    author = 'AHA Platform',
    createdAt,
    summary,
    contentHtml,
    mediaUrl,
    sectionName,
    lang = 'ru'
  } = options;

  const resolvedSection = sectionName || pickLang(lang, {
    ru: 'Аналитика и Посты',
    en: 'Analytics & Posts',
    by: 'Аналітыка і Пасты',
    de: 'Analytik & Beiträge',
    fr: 'Analytique & Posts',
    zh: '分析与帖子',
  });

  const dateFormatted = escapeHtml(formatDate(createdAt, lang));
  const safeTitle = escapeHtml(title);
  const safeCategory = escapeHtml(category.toUpperCase());
  const safeAuthor = escapeHtml(author);
  const safeSection = escapeHtml(resolvedSection.toUpperCase());
  const safeSummary = summary ? escapeHtml(summary) : '';
  const safeMediaUrl =
    mediaUrl &&
    (isSafeUrl(mediaUrl) || mediaUrl.startsWith('data:image/')) &&
    !mediaUrl.endsWith('.mp4') &&
    !mediaUrl.endsWith('.webm')
      ? escapeHtml(mediaUrl)
      : '';

  const pdfHtml = `
    <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 800px; margin: 0 auto; line-height: 1.6;">
      
      <!-- Top Brand Header -->
      <div style="border-bottom: 3px solid #ff4d4d; padding-bottom: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <span style="background-color: #ff4d4d; color: #ffffff; font-size: 10px; font-weight: 900; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 1px;">
            ${safeSection}
          </span>
          <span style="color: #64748b; font-size: 11px; margin-left: 10px; font-weight: 600;">
            ${safeCategory}
          </span>
        </div>
        <div style="text-align: right; color: #64748b; font-size: 11px;">
          <strong style="color: #0f172a;">AHA Platform Document</strong> | ${dateFormatted}
        </div>
      </div>

      <!-- Main Title -->
      <h1 style="font-size: 26px; font-weight: 900; color: #0f172a; margin: 0 0 16px 0; line-height: 1.25; letter-spacing: -0.5px;">
        ${safeTitle}
      </h1>

      <!-- Metadata Bar -->
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 16px; margin-bottom: 24px; display: flex; flex-wrap: wrap; gap: 20px; font-size: 12px; color: #475569;">
        <div><strong>${escapeHtml(pickLang(lang, { ru: 'Автор:', en: 'Author:', by: 'Аўтар:', de: 'Autor:', fr: 'Auteur :', zh: '作者：' }))}</strong> ${safeAuthor}</div>
        <div><strong>${escapeHtml(pickLang(lang, { ru: 'Дата:', en: 'Date:', by: 'Дата:', de: 'Datum:', fr: 'Date :', zh: '日期：' }))}</strong> ${dateFormatted}</div>
        <div><strong>${escapeHtml(pickLang(lang, { ru: 'Категория:', en: 'Category:', by: 'Катэгорыя:', de: 'Kategorie:', fr: 'Catégorie :', zh: '分类：' }))}</strong> ${safeCategory}</div>
      </div>

      <!-- Optional Summary Callout -->
      ${safeSummary ? `
        <div style="background-color: #f1f5f9; border-left: 4px solid #ff4d4d; padding: 14px 18px; margin-bottom: 24px; border-radius: 0 12px 12px 0; font-style: italic; color: #334155; font-size: 14px;">
          <strong>${escapeHtml(pickLang(lang, { ru: 'Краткое содержание:', en: 'Summary:', by: 'Кароткі змест:', de: 'Zusammenfassung:', fr: 'Résumé :', zh: '摘要：' }))}</strong> ${safeSummary}
        </div>
      ` : ''}

      <!-- Optional Hero Media Image -->
      ${safeMediaUrl ? `
        <div style="margin-bottom: 24px; text-align: center;">
          <img src="${safeMediaUrl}" alt="${safeTitle}" style="max-width: 100%; max-height: 400px; border-radius: 12px; object-fit: cover; border: 1px solid #e2e8f0;" />
        </div>
      ` : ''}

      <!-- Main Body Content -->
      <div style="font-size: 14px; color: #1e293b; text-align: justify; line-height: 1.7;" class="pdf-content-body">
        ${formatContentForPrint(contentHtml)}
      </div>

      <!-- Footer Document Stamp -->
      <div style="margin-top: 40px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #94a3b8; display: flex; justify-content: space-between;">
        <span>${escapeHtml(pickLang(lang, {
          ru: 'Сформировано платформой AHA | Экспорт в PDF',
          en: 'Generated by AHA Platform | PDF Export',
          by: 'Сфармавана платформай AHA | Экспарт у PDF',
          de: 'Erstellt von AHA Platform | PDF-Export',
          fr: 'Généré par AHA Platform | Export PDF',
          zh: '由 AHA 平台生成 | PDF 导出',
        }))}</span>
        <span>${escapeHtml(pickLang(lang, {
          ru: 'Страница сохранена из приложения AHA App',
          en: 'Saved from AHA App',
          by: 'Старонка захавана з праграмы AHA App',
          de: 'Aus der AHA App gespeichert',
          fr: 'Enregistré depuis AHA App',
          zh: '保存自 AHA App',
        }))}</span>
      </div>

    </div>
  `;

  printHtmlReport(pdfHtml, `${title} - AHA Export`);
}

/**
 * Backup Direct Download with jsPDF (Clean ASCII/Standard text generator)
 */
export { generatePdfFromElement, downloadPdfFromElement } from './pdfGenerator';
export type { GeneratePdfOptions } from './pdfGenerator';
