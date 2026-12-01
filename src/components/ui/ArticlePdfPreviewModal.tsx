import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileDown,
  Printer,
  X,
  Sparkles,
  Sliders,
  ZoomIn,
  ZoomOut,
  Check,
  RefreshCw,
  ShieldCheck,
  FileText,
  Eye,
  Layers,
  Image as ImageIcon,
  Quote,
  Palette,
  Maximize2,
  Copy,
  ExternalLink
} from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { ModalPortal } from './ModalPortal';
import { MarkdownRenderer } from './MarkdownRenderer';
import { generatePdfFromElement } from '../../utils/pdfGenerator';
import { getLocalizedCategory } from '../../utils/categories';
import { sdk } from '../../sdk';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';

export interface ArticlePdfPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  document: {
    id: string;
    title: string | { [key: string]: string };
    content: string | { [key: string]: string };
    summary?: string | { [key: string]: string };
    category?: string;
    createdAt?: string | number | Date;
    author?: string;
    mediaUrl?: string;
    sectionName?: string;
    version?: string;
  };
}

type PdfTheme = 'academic' | 'cyber' | 'parchment' | 'monochrome';
type FontSizePreset = 'compact' | 'normal' | 'large';

export const ArticlePdfPreviewModal: React.FC<ArticlePdfPreviewModalProps> = ({
  isOpen,
  onClose,
  lang,
  document: docData
}) => {
  const t = translations[lang];
  const [theme, setTheme] = useState<PdfTheme>('academic');
  const [fontSize, setFontSize] = useState<FontSizePreset>('normal');
  const [includeCover, setIncludeCover] = useState<boolean>(true);
  const [includeSummary, setIncludeSummary] = useState<boolean>(true);
  const [includeMedia, setIncludeMedia] = useState<boolean>(true);
  const [includeWatermark, setIncludeWatermark] = useState<boolean>(true);
  const [includeFooter, setIncludeFooter] = useState<boolean>(true);

  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressStage, setProgressStage] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [copiedText, setCopiedText] = useState<boolean>(false);

  const documentContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getLocalized = (val: string | { [key: string]: string } | undefined): string => {
    if (!val) return '';
    if (typeof val === 'string') return val;
    return val[lang] || val['en'] || val['ru'] || Object.values(val)[0] || '';
  };

  const title = getLocalized(docData.title) || pickLang(lang, {
    ru: 'Документ AHA',
    en: 'AHA Document',
    by: 'Дакумент AHA',
    de: 'AHA-Dokument',
    fr: 'Document AHA',
    zh: 'AHA 文档',
  });
  const content = getLocalized(docData.content);
  const summary = getLocalized(docData.summary);
  const category = getLocalizedCategory(docData.category || 'General', lang);
  const author = docData.author || pickLang(lang, {
    ru: 'Исследовательский отдел AHA',
    en: 'AHA Research Unit',
    by: 'Даследчы аддзел AHA',
    de: 'AHA-Forschungseinheit',
    fr: 'Unité de recherche AHA',
    zh: 'AHA 研究部门',
  });
  const sectionName = docData.sectionName || pickLang(lang, {
    ru: 'Теория / Архив',
    en: 'Theory / Archive',
    by: 'Тэорыя / Архіў',
    de: 'Theorie / Archiv',
    fr: 'Théorie / Archive',
    zh: '理论 / 档案',
  });
  const docId = docData.id || `DOC-${Math.floor(1000 + Math.random() * 9000)}`;

  const formattedDate = new Date(docData.createdAt || Date.now()).toLocaleDateString(
    getIntlLocale(lang),
    { year: 'numeric', month: 'long', day: 'numeric' }
  );

  // Theme styling configurations for the generated document
  const themeStyles = {
    academic: {
      bg: '#ffffff',
      text: '#0f172a',
      subtext: '#64748b',
      border: '#e2e8f0',
      accent: '#ff4d4d',
      accentBg: '#fff5f5',
      boxBg: '#f8fafc',
      codeBg: '#f1f5f9',
      paperShadow: 'shadow-[0_20px_50px_rgba(0,0,0,0.35)]',
    },
    cyber: {
      bg: '#15101e',
      text: '#f8fafc',
      subtext: '#94a3b8',
      border: '#3d2b4f',
      accent: '#ff4d4d',
      accentBg: '#251c35',
      boxBg: '#1e152d',
      codeBg: '#251c35',
      paperShadow: 'shadow-[0_20px_60px_rgba(255,77,77,0.18)]',
    },
    parchment: {
      bg: '#fdfaf2',
      text: '#2c221e',
      subtext: '#786c62',
      border: '#e7dec8',
      accent: '#c85a17',
      accentBg: '#f5ecdc',
      boxBg: '#f7f0e1',
      codeBg: '#ede3cf',
      paperShadow: 'shadow-[0_20px_50px_rgba(60,40,20,0.25)]',
    },
    monochrome: {
      bg: '#ffffff',
      text: '#000000',
      subtext: '#555555',
      border: '#cccccc',
      accent: '#000000',
      accentBg: '#f0f0f0',
      boxBg: '#f5f5f5',
      codeBg: '#eeeeee',
      paperShadow: 'shadow-[0_20px_50px_rgba(0,0,0,0.3)]',
    },
  }[theme];

  const fontSizeClass = {
    compact: 'text-xs leading-relaxed',
    normal: 'text-sm leading-relaxed',
    large: 'text-base leading-loose',
  }[fontSize];

  // Handle PDF Generation with jsPDF & html2canvas
  const handleDownloadPdf = async () => {
    if (!documentContentRef.current || isGenerating) return;

    setIsGenerating(true);
    setProgressPercent(5);
    setProgressStage(pickLang(lang, {
      ru: 'Подготовка документа...',
      en: 'Preparing document...',
      by: 'Падрыхтоўка дакумента...',
      de: 'Dokument wird vorbereitet...',
      fr: 'Préparation du document...',
      zh: '正在准备文档...',
    }));

    try {
      const cleanTitle = title.replace(/[^\w\s\u0400-\u04FF-]/gi, '').trim().substring(0, 40) || 'AHA_Document';
      const filename = `AHA_${cleanTitle.replace(/\s+/g, '_')}_${docId}.pdf`;

      const { pdf } = await generatePdfFromElement({
        element: documentContentRef.current,
        filename,
        orientation: 'portrait',
        format: 'a4',
        scale: 2, // 2x high retina DPI
        backgroundColor: themeStyles.bg,
        onProgress: (percent, stage) => {
          setProgressPercent(percent);
          setProgressStage(stage);
        },
        metadata: {
          title,
          author,
          subject: `${sectionName} - ${category}`,
          keywords: `AHA, ${category}, ${title}`
        }
      });

      pdf.save(filename);

      sdk.notify(
        pickLang(lang, {
          ru: 'PDF успешно сформирован',
          en: 'PDF Generated Successfully',
          by: 'PDF паспяхова сфармаваны',
          de: 'PDF erfolgreich erstellt',
          fr: 'PDF généré avec succès',
          zh: 'PDF 生成成功',
        }),
        pickLang(lang, {
          ru: `Документ "${filename}" сохранен на ваше устройство.`,
          en: `Document "${filename}" saved to your device.`,
          by: `Дакумент "${filename}" захаваны на вашу прыладу.`,
          de: `Dokument „${filename}“ wurde auf Ihrem Gerät gespeichert.`,
          fr: `Le document « ${filename} » a été enregistré sur votre appareil.`,
          zh: `文档“${filename}”已保存到您的设备。`,
        }),
        'success'
      );
    } catch (error: any) {
      console.error('PDF Export Error:', error);
      sdk.notify(
        pickLang(lang, {
          ru: 'Ошибка экспорта PDF',
          en: 'PDF Export Failed',
          by: 'Памылка экспарту PDF',
          de: 'PDF-Export fehlgeschlagen',
          fr: 'Échec de l’export PDF',
          zh: 'PDF 导出失败',
        }),
        error?.message || pickLang(lang, {
          ru: 'Не удалось сгенерировать PDF',
          en: 'Failed to compile PDF document',
          by: 'Не ўдалося згенераваць PDF',
          de: 'PDF-Dokument konnte nicht erstellt werden',
          fr: 'Impossible de générer le document PDF',
          zh: '无法生成 PDF 文档',
        }),
        'error'
      );
    } finally {
      setIsGenerating(false);
      setProgressPercent(0);
      setProgressStage('');
    }
  };

  const handleCopyRawText = () => {
    const abstractHeading = pickLang(lang, {
      ru: 'Аннотация',
      en: 'Abstract',
      by: 'Анатацыя',
      de: 'Zusammenfassung',
      fr: 'Résumé',
      zh: '摘要',
    });
    const fullText = `${title}\n${category} | ${formattedDate}\n\n${summary ? `${abstractHeading}:\n${summary}\n\n` : ''}${content}`;
    navigator.clipboard.writeText(fullText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[99999] flex flex-col bg-black/85 backdrop-blur-lg overflow-hidden animate-fadeIn select-none">

        {/* Top App Bar with Controls */}
        <header className="bg-[#1a1326] border-b border-[#3d2b4f] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-[#ff4d4d]/10 border border-[#ff4d4d]/30 flex items-center justify-center text-[#ff4d4d] shrink-0 shadow-[0_0_15px_rgba(255,77,77,0.2)]">
              <FileText size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-white truncate max-w-xs sm:max-w-md">
                  {pickLang(lang, {
                    ru: 'Предпросмотр и Генерация PDF',
                    en: 'PDF Document Preview & Generator',
                    by: 'Перадпрагляд і генерацыя PDF',
                    de: 'PDF-Vorschau & Generator',
                    fr: 'Aperçu et générateur PDF',
                    zh: 'PDF 文档预览与生成',
                  })}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#ff4d4d]/15 text-[#ff4d4d] border border-[#ff4d4d]/30">
                  jsPDF + html2canvas
                </span>
              </div>
              <p className="text-xs text-gray-400 truncate max-w-xs sm:max-w-lg">
                {title}
              </p>
            </div>
          </div>

          {/* Top Actions */}
          <div className="flex items-center flex-wrap gap-2 shrink-0">
            {/* Quick Copy Text */}
            <button
              type="button"
              onClick={handleCopyRawText}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#251c35] hover:bg-[#3d2b4f] text-gray-300 hover:text-white text-xs font-bold border border-[#3d2b4f] transition-all cursor-pointer"
              title={pickLang(lang, {
                ru: 'Скопировать текст документа',
                en: 'Copy raw text',
                by: 'Скапіяваць тэкст дакумента',
                de: 'Rohtext kopieren',
                fr: 'Copier le texte brut',
                zh: '复制纯文本',
              })}
            >
              {copiedText ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copiedText ? pickLang(lang, { ru: 'Скопировано', en: 'Copied', by: 'Скапіявана', de: 'Kopiert', fr: 'Copié', zh: '已复制' }) : pickLang(lang, { ru: 'Копия', en: 'Copy', by: 'Копія', de: 'Kopieren', fr: 'Copier', zh: '复制' })}</span>
            </button>

            {/* Direct Print */}
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden md:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#251c35] hover:bg-[#3d2b4f] text-gray-300 hover:text-white text-xs font-bold border border-[#3d2b4f] transition-all cursor-pointer"
              title={pickLang(lang, {
                ru: 'Быстрая печать через браузер',
                en: 'Print via browser',
                by: 'Хуткі друк праз браўзер',
                de: 'Über Browser drucken',
                fr: 'Imprimer via le navigateur',
                zh: '通过浏览器打印',
              })}
            >
              <Printer size={14} />
              <span>{pickLang(lang, { ru: 'Печать', en: 'Print', by: 'Друк', de: 'Drucken', fr: 'Imprimer', zh: '打印' })}</span>
            </button>

            {/* Primary Download Button */}
            <button
              id="generate-pdf-download-button"
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGenerating}
              className="px-4 sm:px-5 py-2 bg-[#ff4d4d] hover:bg-[#ff4d4d]/90 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-[0_0_20px_rgba(255,77,77,0.35)] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95 shrink-0"
            >
              {isGenerating ? (
                <RefreshCw size={15} className="animate-spin" />
              ) : (
                <FileDown size={15} />
              )}
              <span>
                {isGenerating
                  ? pickLang(lang, {
                      ru: 'Генерация PDF...',
                      en: 'Compiling PDF...',
                      by: 'Генерацыя PDF...',
                      de: 'PDF wird erstellt...',
                      fr: 'Génération PDF...',
                      zh: '正在生成 PDF...',
                    })
                  : pickLang(lang, {
                      ru: 'Скачать PDF',
                      en: 'Download PDF',
                      by: 'Спампаваць PDF',
                      de: 'PDF herunterladen',
                      fr: 'Télécharger PDF',
                      zh: '下载 PDF',
                    })}
              </span>
            </button>

            {/* Close Modal Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
              title={pickLang(lang, {
                ru: 'Закрыть (Esc)',
                en: 'Close (Esc)',
                by: 'Закрыць (Esc)',
                de: 'Schließen (Esc)',
                fr: 'Fermer (Échap)',
                zh: '关闭 (Esc)',
              })}
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {/* Secondary Configuration Sub-bar */}
        <div className="bg-[#15101e] border-b border-[#3d2b4f] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 z-10">
          {/* Theme Palette Switcher */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-gray-400 font-bold flex items-center gap-1.5">
              <Palette size={14} className="text-[#ff4d4d]" />
              <span>{pickLang(lang, {
                ru: 'Стиль бумаги:',
                en: 'Paper Style:',
                by: 'Стыль паперы:',
                de: 'Papierstil:',
                fr: 'Style papier :',
                zh: '纸张样式：',
              })}</span>
            </span>

            <div className="flex flex-wrap items-center gap-1 bg-[#1a1326] p-1 rounded-xl border border-[#3d2b4f]">
              {[
                { id: 'academic', label: { ru: 'Академический', en: 'Academic White', by: 'Акадэмічны', de: 'Akademisch Weiß', fr: 'Académique', zh: '学术白' }, bgDot: '#ffffff' },
                { id: 'cyber', label: { ru: 'AHA Cyber', en: 'Cyber Dark', by: 'AHA Cyber', de: 'Cyber Dunkel', fr: 'Cyber Sombre', zh: '赛博暗色' }, bgDot: '#15101e' },
                { id: 'parchment', label: { ru: 'Архивный', en: 'Parchment', by: 'Архіўны', de: 'Pergament', fr: 'Parchemin', zh: '羊皮纸' }, bgDot: '#fdfaf2' },
                { id: 'monochrome', label: { ru: 'Ч/Б', en: 'Monochrome', by: 'Ч/Б', de: 'Monochrom', fr: 'Monochrome', zh: '黑白' }, bgDot: '#000000' }
              ].map(tOption => (
                <button
                  key={tOption.id}
                  type="button"
                  onClick={() => setTheme(tOption.id as PdfTheme)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    theme === tOption.id
                      ? 'bg-[#ff4d4d] text-white shadow-sm font-black'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/30 shrink-0"
                    style={{ backgroundColor: tOption.bgDot }}
                  />
                  <span>{pickLang(lang, tOption.label)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Document Section Toggles & Font Scale */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Font Scale */}
            <div className="flex items-center gap-1 bg-[#1a1326] px-2 py-1 rounded-xl border border-[#3d2b4f]">
              <span className="text-[11px] text-gray-400 font-bold mr-1">A</span>
              {(['compact', 'normal', 'large'] as FontSizePreset[]).map(size => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setFontSize(size)}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                    fontSize === size
                      ? 'bg-[#ff4d4d]/20 text-[#ff4d4d] border border-[#ff4d4d]/40'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {size === 'compact'
                    ? pickLang(lang, { ru: 'Мелкий', en: 'S', by: 'Дробны', de: 'S', fr: 'S', zh: '小' })
                    : size === 'normal'
                    ? pickLang(lang, { ru: 'Стандарт', en: 'M', by: 'Стандарт', de: 'M', fr: 'M', zh: '中' })
                    : pickLang(lang, { ru: 'Крупный', en: 'L', by: 'Буйны', de: 'L', fr: 'L', zh: '大' })}
                </button>
              ))}
            </div>

            {/* Quick Option Checkboxes */}
            <label className="flex items-center gap-1.5 text-gray-300 hover:text-white cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeCover}
                onChange={(e) => setIncludeCover(e.target.checked)}
                className="rounded border-[#3d2b4f] text-[#ff4d4d] focus:ring-0 focus:outline-none accent-[#ff4d4d]"
              />
              <span>{pickLang(lang, { ru: 'Шапка / Гриф', en: 'Header / Seal', by: 'Шапка / Грыф', de: 'Kopf / Siegel', fr: 'En-tête / Sceau', zh: '页眉 / 印章' })}</span>
            </label>

            {summary && (
              <label className="flex items-center gap-1.5 text-gray-300 hover:text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSummary}
                  onChange={(e) => setIncludeSummary(e.target.checked)}
                  className="rounded border-[#3d2b4f] text-[#ff4d4d] focus:ring-0 focus:outline-none accent-[#ff4d4d]"
                />
                <span>{pickLang(lang, { ru: 'Аннотация', en: 'Abstract', by: 'Анатацыя', de: 'Zusammenfassung', fr: 'Résumé', zh: '摘要' })}</span>
              </label>
            )}

            {docData.mediaUrl && (
              <label className="flex items-center gap-1.5 text-gray-300 hover:text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeMedia}
                  onChange={(e) => setIncludeMedia(e.target.checked)}
                  className="rounded border-[#3d2b4f] text-[#ff4d4d] focus:ring-0 focus:outline-none accent-[#ff4d4d]"
                />
                <span>{pickLang(lang, { ru: 'Медиа', en: 'Images', by: 'Медыя', de: 'Bilder', fr: 'Images', zh: '图片' })}</span>
              </label>
            )}

            <label className="flex items-center gap-1.5 text-gray-300 hover:text-white cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeWatermark}
                onChange={(e) => setIncludeWatermark(e.target.checked)}
                className="rounded border-[#3d2b4f] text-[#ff4d4d] focus:ring-0 focus:outline-none accent-[#ff4d4d]"
              />
              <span>{pickLang(lang, { ru: 'Водяной знак', en: 'Stamp', by: 'Вадзяны знак', de: 'Wasserzeichen', fr: 'Filigrane', zh: '水印' })}</span>
            </label>

            {/* Zoom Slider */}
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.max(60, prev - 15))}
                className="p-1 rounded-lg bg-[#1a1326] hover:bg-[#251c35] text-gray-300 border border-[#3d2b4f] cursor-pointer"
                title={pickLang(lang, { ru: 'Уменьшить', en: 'Zoom Out', by: 'Паменшыць', de: 'Verkleinern', fr: 'Zoom arrière', zh: '缩小' })}
              >
                <ZoomOut size={13} />
              </button>
              <span className="text-[11px] font-mono text-gray-400 w-9 text-center">
                {zoomLevel}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.min(150, prev + 15))}
                className="p-1 rounded-lg bg-[#1a1326] hover:bg-[#251c35] text-gray-300 border border-[#3d2b4f] cursor-pointer"
                title={pickLang(lang, { ru: 'Увеличить', en: 'Zoom In', by: 'Павялічыць', de: 'Vergrößern', fr: 'Zoom avant', zh: '放大' })}
              >
                <ZoomIn size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Progress Overlay when Generating PDF */}
        <AnimatePresence>
          {isGenerating && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-[#251c35] border-b border-[#ff4d4d]/40 px-6 py-2.5 flex items-center justify-between gap-4 z-30 shadow-2xl"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <RefreshCw size={18} className="animate-spin text-[#ff4d4d] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs font-bold text-white mb-1">
                    <span className="truncate">{progressStage}</span>
                    <span className="font-mono text-[#ff4d4d] ml-2">{progressPercent}%</span>
                  </div>
                  <div className="w-full bg-[#15101e] h-1.5 rounded-full overflow-hidden border border-[#3d2b4f]">
                    <div
                      className="h-full bg-gradient-to-r from-[#ff4d4d] to-purple-500 transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Document Preview Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center bg-[#0d0914]/90 custom-scrollbar">
          <div
            style={{
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: 'top center',
              transition: 'transform 0.2s ease-out',
            }}
            className="w-full max-w-[820px] transition-all"
          >
            {/* The A4 Sheet Simulation Canvas Element to be captured by html2canvas */}
            <div
              ref={documentContentRef}
              id="aha-pdf-document-sheet"
              style={{
                backgroundColor: themeStyles.bg,
                color: themeStyles.text,
                borderColor: themeStyles.border,
                fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
              }}
              className={`p-8 sm:p-12 rounded-xl border ${themeStyles.paperShadow} relative min-h-[1100px] select-text transition-colors`}
            >
              {/* Optional Archival Security Watermark Stamp */}
              {includeWatermark && (
                <div className="absolute top-10 right-10 pointer-events-none select-none opacity-25 rotate-[-12deg] z-0">
                  <div
                    style={{ borderColor: themeStyles.accent, color: themeStyles.accent }}
                    className="border-2 border-dashed rounded-xl px-4 py-2 text-center"
                  >
                    <div className="text-[10px] font-black tracking-widest uppercase">
                      ★ AHA OFFICIAL ARCHIVE ★
                    </div>
                    <div className="text-[8px] font-mono font-bold tracking-wider">
                      UNCLASSIFIED • PUBLIC RELEASE
                    </div>
                    <div className="text-[7px] font-mono opacity-80">
                      ID: {docId} • {formattedDate}
                    </div>
                  </div>
                </div>
              )}

              {/* DOCUMENT COVER HEADER */}
              {includeCover && (
                <div
                  style={{ borderColor: themeStyles.border }}
                  className="border-b-2 pb-6 mb-8 relative z-10 space-y-4"
                >
                  {/* Top Branding Bar */}
                  <div className="flex items-start justify-between flex-wrap gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: themeStyles.accent, color: theme === 'academic' || theme === 'monochrome' ? '#ffffff' : '#15101e' }}
                          className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm"
                        >
                          {sectionName.toUpperCase()}
                        </span>
                        <span
                          style={{ borderColor: themeStyles.border, color: themeStyles.subtext }}
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border tracking-wider uppercase"
                        >
                          {category}
                        </span>
                        {docData.version && (
                          <span
                            style={{ borderColor: themeStyles.border, color: themeStyles.subtext }}
                            className="px-2 py-0.5 rounded text-[9px] font-mono font-bold border"
                          >
                            v{docData.version}
                          </span>
                        )}
                      </div>
                      <div
                        style={{ color: themeStyles.subtext }}
                        className="text-[11px] font-bold tracking-widest uppercase mt-2"
                      >
                        🏛️ {pickLang(lang, {
                          ru: 'МИНИСТЕРСТВО АХАХИ • ОФИЦИАЛЬНЫЙ АРХИВ',
                          en: 'MINISTRY OF AHA • RESEARCH ARCHIVE',
                          by: 'МІНІСТЭРСТВА АХАХІ • АФІЦЫЙНЫ АРХІЎ',
                          de: 'MINISTERIUM VON AHA • FORSCHUNGSARCHIV',
                          fr: 'MINISTÈRE D’AHA • ARCHIVE OFFICIELLE',
                          zh: 'AHA 部委 • 官方研究档案馆',
                        })}
                      </div>
                    </div>

                    <div style={{ color: themeStyles.subtext }} className="text-right text-[11px] font-mono space-y-0.5">
                      <div><strong style={{ color: themeStyles.text }}>DOC ID:</strong> {docId}</div>
                      <div><strong style={{ color: themeStyles.text }}>DATE:</strong> {formattedDate}</div>
                      <div><strong style={{ color: themeStyles.text }}>AUTH:</strong> {author}</div>
                    </div>
                  </div>

                  {/* Main Title Heading */}
                  <div className="pt-2">
                    <h1
                      style={{ color: themeStyles.text }}
                      className="text-2xl sm:text-3xl font-black tracking-tight leading-tight"
                    >
                      {title}
                    </h1>
                  </div>

                  {/* Quick Meta Infobar */}
                  <div
                    style={{ backgroundColor: themeStyles.boxBg, borderColor: themeStyles.border }}
                    className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-4 flex-wrap">
                      <div>
                        <span style={{ color: themeStyles.subtext }} className="font-semibold">{pickLang(lang, {
                          ru: 'Автор / Ведомство:',
                          en: 'Author / Unit:',
                          by: 'Аўтар / Ведамства:',
                          de: 'Autor / Einheit:',
                          fr: 'Auteur / Unité :',
                          zh: '作者 / 部门：',
                        })} </span>
                        <strong style={{ color: themeStyles.text }}>{author}</strong>
                      </div>
                      <div>
                        <span style={{ color: themeStyles.subtext }} className="font-semibold">{pickLang(lang, {
                          ru: 'Категория:',
                          en: 'Category:',
                          by: 'Катэгорыя:',
                          de: 'Kategorie:',
                          fr: 'Catégorie :',
                          zh: '分类：',
                        })} </span>
                        <strong style={{ color: themeStyles.text }}>{category}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5" style={{ color: themeStyles.accent }}>
                      <ShieldCheck size={14} />
                      <span className="font-bold text-[11px] uppercase tracking-wider">
                        {pickLang(lang, {
                          ru: 'Верифицировано AHA',
                          en: 'AHA Verified',
                          by: 'Верыфікавана AHA',
                          de: 'AHA Verifiziert',
                          fr: 'Vérifié par AHA',
                          zh: 'AHA 已验证',
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* OPTIONAL ABSTRACT / SUMMARY CALLOUT */}
              {includeSummary && summary && (
                <div
                  style={{
                    backgroundColor: themeStyles.accentBg,
                    borderLeftColor: themeStyles.accent,
                    color: themeStyles.text,
                  }}
                  className="border-l-4 p-4 sm:p-5 rounded-r-xl mb-8 relative z-10 text-xs sm:text-sm italic leading-relaxed"
                >
                  <div className="flex items-center gap-2 not-italic font-black text-xs uppercase tracking-wider mb-1.5" style={{ color: themeStyles.accent }}>
                    <Quote size={14} />
                    <span>{pickLang(lang, {
                      ru: 'Аннотация / Краткое содержание',
                      en: 'Abstract / Executive Summary',
                      by: 'Анатацыя / Кароткі змест',
                      de: 'Zusammenfassung / Kurzüberblick',
                      fr: 'Résumé / Synthèse',
                      zh: '摘要 / 内容概要',
                    })}</span>
                  </div>
                  <p>{summary}</p>
                </div>
              )}

              {/* OPTIONAL HERO MEDIA IMAGE */}
              {includeMedia && docData.mediaUrl && !docData.mediaUrl.endsWith('.mp4') && !docData.mediaUrl.endsWith('.webm') && (
                <div className="mb-8 text-center relative z-10">
                  <img
                    src={docData.mediaUrl}
                    alt={title}
                    crossOrigin="anonymous"
                    className="max-h-[380px] w-auto mx-auto rounded-xl border object-cover shadow-sm"
                    style={{ borderColor: themeStyles.border }}
                  />
                  <div
                    style={{ color: themeStyles.subtext }}
                    className="text-[10px] italic mt-1.5"
                  >
                    {pickLang(lang, {
                      ru: 'Иллюстративный материал к документу',
                      en: 'Figure: Archival illustration',
                      by: 'Ілюстрацыйны матэрыял да дакумента',
                      de: 'Abbildung: Archivillustration',
                      fr: 'Illustration d’archive',
                      zh: '附图：档案插图',
                    })}
                  </div>
                </div>
              )}

              {/* MAIN BODY CONTENT */}
              <div
                className={`relative z-10 ${fontSizeClass} space-y-4`}
                style={{
                  color: themeStyles.text,
                }}
              >
                <MarkdownRenderer content={content} allowHtml={true} />
              </div>

              {/* OFFICIAL DOCUMENT FOOTER */}
              {includeFooter && (
                <div
                  style={{ borderColor: themeStyles.border, color: themeStyles.subtext }}
                  className="mt-12 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] font-mono relative z-10"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold" style={{ color: themeStyles.text }}>AHA PLATFORM ARCHIVES</span>
                    <span>•</span>
                    <span>{formattedDate}</span>
                    <span>•</span>
                    <span>ID: {docId}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span>{pickLang(lang, {
                      ru: 'Сгенерировано через jsPDF + html2canvas',
                      en: 'Exported via jsPDF + html2canvas',
                      by: 'Згенеравана праз jsPDF + html2canvas',
                      de: 'Exportiert mit jsPDF + html2canvas',
                      fr: 'Exporté via jsPDF + html2canvas',
                      zh: '通过 jsPDF + html2canvas 导出',
                    })}</span>
                    <span className="px-2 py-0.5 rounded font-bold" style={{ backgroundColor: themeStyles.boxBg, color: themeStyles.text }}>
                      PAGE 1 / 1
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    </ModalPortal>
  );
};
