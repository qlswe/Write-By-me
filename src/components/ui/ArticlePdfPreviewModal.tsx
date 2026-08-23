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

  // Close on Escape key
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

  // Extract localized strings
  const getLocalized = (val: string | { [key: string]: string } | undefined): string => {
    if (!val) return '';
    if (typeof val === 'string') return val;
    return val[lang] || val['en'] || val['ru'] || Object.values(val)[0] || '';
  };

  const title = getLocalized(docData.title) || (lang === 'ru' ? 'Документ AHA' : 'AHA Document');
  const content = getLocalized(docData.content);
  const summary = getLocalized(docData.summary);
  const category = getLocalizedCategory(docData.category || 'General', lang);
  const author = docData.author || (lang === 'ru' ? 'Исследовательский отдел AHA' : 'AHA Research Unit');
  const sectionName = docData.sectionName || (lang === 'ru' ? 'Теория / Архив' : 'Theory / Archive');
  const docId = docData.id || `DOC-${Math.floor(1000 + Math.random() * 9000)}`;

  const formattedDate = new Date(docData.createdAt || Date.now()).toLocaleDateString(
    lang === 'ru' ? 'ru-RU' : 'en-US',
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
    setProgressStage(lang === 'ru' ? 'Подготовка документа...' : 'Preparing document...');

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
        lang === 'ru' ? 'PDF успешно сформирован' : 'PDF Generated Successfully',
        lang === 'ru' ? `Документ "${filename}" сохранен на ваше устройство.` : `Document "${filename}" saved to your device.`,
        'success'
      );
    } catch (error: any) {
      console.error('PDF Export Error:', error);
      sdk.notify(
        lang === 'ru' ? 'Ошибка экспорта PDF' : 'PDF Export Failed',
        error?.message || (lang === 'ru' ? 'Не удалось сгенерировать PDF' : 'Failed to compile PDF document'),
        'error'
      );
    } finally {
      setIsGenerating(false);
      setProgressPercent(0);
      setProgressStage('');
    }
  };

  const handleCopyRawText = () => {
    const fullText = `${title}\n${category} | ${formattedDate}\n\n${summary ? `Аннотация:\n${summary}\n\n` : ''}${content}`;
    navigator.clipboard.writeText(fullText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[99999] flex flex-col bg-black/85 backdrop-blur-lg overflow-hidden animate-fadeIn select-none">
        
        {/* Top App Bar with Controls */}
        <header className="bg-[#1a1326] border-b border-[#3d2b4f] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#ff4d4d]/10 border border-[#ff4d4d]/30 flex items-center justify-center text-[#ff4d4d] shrink-0 shadow-[0_0_15px_rgba(255,77,77,0.2)]">
              <FileText size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-white truncate max-w-xs sm:max-w-md">
                  {lang === 'ru' ? 'Предпросмотр и Генерация PDF' : 'PDF Document Preview & Generator'}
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
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Quick Copy Text */}
            <button
              type="button"
              onClick={handleCopyRawText}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#251c35] hover:bg-[#3d2b4f] text-gray-300 hover:text-white text-xs font-bold border border-[#3d2b4f] transition-all cursor-pointer"
              title={lang === 'ru' ? 'Скопировать текст документа' : 'Copy raw text'}
            >
              {copiedText ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copiedText ? (lang === 'ru' ? 'Скопировано' : 'Copied') : (lang === 'ru' ? 'Копия' : 'Copy')}</span>
            </button>

            {/* Direct Print */}
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden md:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#251c35] hover:bg-[#3d2b4f] text-gray-300 hover:text-white text-xs font-bold border border-[#3d2b4f] transition-all cursor-pointer"
              title={lang === 'ru' ? 'Быстрая печать через браузер' : 'Print via browser'}
            >
              <Printer size={14} />
              <span>{lang === 'ru' ? 'Печать' : 'Print'}</span>
            </button>

            {/* Primary Download Button */}
            <button
              id="generate-pdf-download-button"
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGenerating}
              className="px-4 sm:px-5 py-2 bg-[#ff4d4d] hover:bg-[#ff4d4d]/90 text-[#15101e] text-xs font-black uppercase tracking-wider rounded-xl shadow-[0_0_20px_rgba(255,77,77,0.35)] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95 shrink-0"
            >
              {isGenerating ? (
                <RefreshCw size={15} className="animate-spin" />
              ) : (
                <FileDown size={15} />
              )}
              <span>
                {isGenerating
                  ? (lang === 'ru' ? 'Генерация PDF...' : 'Compiling PDF...')
                  : (lang === 'ru' ? 'Скачать PDF' : 'Download PDF')}
              </span>
            </button>

            {/* Close Modal Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
              title={lang === 'ru' ? 'Закрыть (Esc)' : 'Close (Esc)'}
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
              <span>{lang === 'ru' ? 'Стиль бумаги:' : 'Paper Style:'}</span>
            </span>

            <div className="flex items-center gap-1 bg-[#1a1326] p-1 rounded-xl border border-[#3d2b4f]">
              {[
                { id: 'academic', labelRu: 'Академический', labelEn: 'Academic White', bgDot: '#ffffff' },
                { id: 'cyber', labelRu: 'AHA Cyber', labelEn: 'Cyber Dark', bgDot: '#15101e' },
                { id: 'parchment', labelRu: 'Архивный', labelEn: 'Parchment', bgDot: '#fdfaf2' },
                { id: 'monochrome', labelRu: 'Ч/Б', labelEn: 'Monochrome', bgDot: '#000000' }
              ].map(tOption => (
                <button
                  key={tOption.id}
                  type="button"
                  onClick={() => setTheme(tOption.id as PdfTheme)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    theme === tOption.id
                      ? 'bg-[#ff4d4d] text-[#15101e] shadow-sm font-black'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/30 shrink-0"
                    style={{ backgroundColor: tOption.bgDot }}
                  />
                  <span>{lang === 'ru' ? tOption.labelRu : tOption.labelEn}</span>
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
                  {size === 'compact' ? (lang === 'ru' ? 'Мелкий' : 'S') : size === 'normal' ? (lang === 'ru' ? 'Стандарт' : 'M') : (lang === 'ru' ? 'Крупный' : 'L')}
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
              <span>{lang === 'ru' ? 'Шапка / Гриф' : 'Header / Seal'}</span>
            </label>

            {summary && (
              <label className="flex items-center gap-1.5 text-gray-300 hover:text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSummary}
                  onChange={(e) => setIncludeSummary(e.target.checked)}
                  className="rounded border-[#3d2b4f] text-[#ff4d4d] focus:ring-0 focus:outline-none accent-[#ff4d4d]"
                />
                <span>{lang === 'ru' ? 'Аннотация' : 'Abstract'}</span>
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
                <span>{lang === 'ru' ? 'Медиа' : 'Images'}</span>
              </label>
            )}

            <label className="flex items-center gap-1.5 text-gray-300 hover:text-white cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeWatermark}
                onChange={(e) => setIncludeWatermark(e.target.checked)}
                className="rounded border-[#3d2b4f] text-[#ff4d4d] focus:ring-0 focus:outline-none accent-[#ff4d4d]"
              />
              <span>{lang === 'ru' ? 'Водяной знак' : 'Stamp'}</span>
            </label>

            {/* Zoom Slider */}
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.max(60, prev - 15))}
                className="p-1 rounded-lg bg-[#1a1326] hover:bg-[#251c35] text-gray-300 border border-[#3d2b4f] cursor-pointer"
                title={lang === 'ru' ? 'Уменьшить' : 'Zoom Out'}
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
                title={lang === 'ru' ? 'Увеличить' : 'Zoom In'}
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
                        🏛️ {lang === 'ru' ? 'МИНИСТЕРСТВО АХАХИ • ОФИЦИАЛЬНЫЙ АРХИВ' : 'MINISTRY OF AHA • RESEARCH ARCHIVE'}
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
                        <span style={{ color: themeStyles.subtext }} className="font-semibold">{lang === 'ru' ? 'Автор / Ведомство:' : 'Author / Unit:'} </span>
                        <strong style={{ color: themeStyles.text }}>{author}</strong>
                      </div>
                      <div>
                        <span style={{ color: themeStyles.subtext }} className="font-semibold">{lang === 'ru' ? 'Категория:' : 'Category:'} </span>
                        <strong style={{ color: themeStyles.text }}>{category}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5" style={{ color: themeStyles.accent }}>
                      <ShieldCheck size={14} />
                      <span className="font-bold text-[11px] uppercase tracking-wider">
                        {lang === 'ru' ? 'Верифицировано AHA' : 'AHA Verified'}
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
                    <span>{lang === 'ru' ? 'Аннотация / Краткое содержание' : 'Abstract / Executive Summary'}</span>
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
                    {lang === 'ru' ? 'Иллюстративный материал к документу' : 'Figure: Archival illustration'}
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
                    <span>{lang === 'ru' ? 'Сгенерировано через jsPDF + html2canvas' : 'Exported via jsPDF + html2canvas'}</span>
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
