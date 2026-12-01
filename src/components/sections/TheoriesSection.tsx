import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Star, Search, ArrowLeft, Share2, Check, Plus, Edit, BookOpen, Sparkles, User, Clock, FileDown, Printer, Quote } from 'lucide-react';
import { ArticleAudioPlayer } from '../ui/ArticleAudioPlayer';
import { ArticleReadingMeta, ArticleCitationModal, ArticleTableOfContents } from '../ui/ArticleTools';
import { ArticlePdfPreviewModal } from '../ui/ArticlePdfPreviewModal';
import { theoriesData } from '../../data/content';
import { exportContentToPDF } from '../../utils/pdfExport';
import { Language, translations } from '../../data/translations';
import { usePerfLogger } from '../../utils/logger';
import { useDebounce } from '../../utils/performanceOptimizer';
import { CommentsSection } from './CommentsSection';
import { TheoryCard } from './TheoryCard';
import { ReactionsBar } from '../ui/ReactionsBar';

import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import { handleFirestoreError, OperationType } from '../../utils/errorHandlers';
import { useAuth } from '../../hooks/useAuth';
import { TimeAgo } from '../ui/TimeAgo';

import { ConfirmModal } from '../ui/ConfirmModal';
import { SafeHtml } from '../security/AhaSecurity';
import { MediaViewer } from '../ui/MediaViewer';
import { TheorySkeletonGrid } from '../ui/SkeletonLoaders';
import { getLocalizedCategory } from '../../utils/categories';
import { PullToRefresh } from '../ui/PullToRefresh';
import { useContent } from '../../hooks/useContent';
import { DailyMissionsBanner } from '../gamification/DailyMissionsBanner';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';

interface TheoriesSectionProps {
  lang: Language;
  theoryCategory: string;
  setTheoryCategory: (cat: string) => void;
  theorySearch: string;
  setTheorySearch: (search: string) => void;
  favorites: string[];
  toggleFavorite: (id: string, e: React.MouseEvent) => void;
  lowPerfMode?: boolean;
  loading?: boolean;
  theories?: any[];
  onEdit?: (theory: any) => void;
  onCreate?: () => void;
  onRefresh?: () => Promise<any> | void;
  role?: 'admin' | 'moderator' | 'user' | 'beta-tester';
  onOpenDailyMissions?: () => void;
}

export const TheoriesSection: React.FC<TheoriesSectionProps> = ({
  lang,
  theoryCategory,
  setTheoryCategory,
  theorySearch,
  setTheorySearch,
  favorites,
  toggleFavorite,
  lowPerfMode,
  loading = false,
  theories = theoriesData,
  onEdit,
  onCreate,
  onRefresh,
  role,
  onOpenDailyMissions
}) => {
  const t = translations[lang];
  const { trackRender } = usePerfLogger('TheoriesSection');
  const debouncedTheorySearch = useDebounce(theorySearch, 150);
  const [selectedTheoryId, setSelectedTheoryId] = useState<string | null>(null);
  const [showCiteModal, setShowCiteModal] = useState(false);
  const [showPdfPreviewModal, setShowPdfPreviewModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [theoryToDelete, setTheoryToDelete] = useState<string | null>(null);
  const { user } = useAuth();
  const { refreshContent } = useContent();
  const isAdmin = role === 'admin';
  const isModerator = role === 'admin' || role === 'moderator';
  trackRender();

  const handleManualRefresh = async () => {
    if (onRefresh) {
      await onRefresh();
    } else {
      await refreshContent(true);
    }
  };

  const handleDelete = async () => {
    if (!theoryToDelete) return;
    try {
      await deleteDoc(doc(db, 'theories', theoryToDelete));
      setTheoryToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `theories/${theoryToDelete}`);
    }
  };

  const handleShare = useCallback((id: string, title: string, summary: string) => {
    const url = `${window.location.origin}${window.location.pathname}?theory=${id}`;
    window.dispatchEvent(new CustomEvent('aha_content_shared', { detail: { id, title, section: 'theories' } }));
    if (navigator.share) {
      navigator.share({
        title: title,
        text: summary,
        url: url,
      }).catch((err) => {
        if (err.name !== 'AbortError') {
          copyToClipboard(url);
        }
      });
    } else {
      copyToClipboard(url);
    }
  }, []);

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  useEffect(() => {
    if (debouncedTheorySearch && debouncedTheorySearch.trim().length >= 3) {
      window.dispatchEvent(new CustomEvent('aha_search_performed', {
        detail: { query: debouncedTheorySearch, section: 'theories' }
      }));
    }
  }, [debouncedTheorySearch]);

  const filteredTheories = useMemo(() => {
    return theories.filter(theory => {
      const matchesCat = theoryCategory === 'all' ||
                         (theoryCategory === 'favorites' ? favorites.includes(theory.id) : theory.category === theoryCategory);
      const search = debouncedTheorySearch.toLowerCase();
      const matchesSearch = (theory.title[lang] || theory.title['en']).toLowerCase().includes(search) ||
                             (theory.summary[lang] || theory.summary['en']).toLowerCase().includes(search);
      return matchesCat && matchesSearch;
    });
  }, [theoryCategory, debouncedTheorySearch, lang, favorites, theories]);

  const selectedTheory = useMemo(() => {
    return selectedTheoryId ? theories.find(t => t.id === selectedTheoryId) : null;
  }, [selectedTheoryId, theories]);

  const handleTheoryClick = useCallback((id: string) => {
    setSelectedTheoryId(id);
    window.dispatchEvent(new CustomEvent('aha_theory_read', { detail: { theoryId: id } }));
  }, []);

  useEffect(() => {
    if (selectedTheoryId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectedTheoryId]);

  const handleToggleFavorite = useCallback((id: string, e: React.MouseEvent) => {
    toggleFavorite(id, e);
    window.dispatchEvent(new CustomEvent('aha_favorite_added', { detail: { id, section: 'theories' } }));
  }, [toggleFavorite]);

  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (contentRef.current) {
      const images = contentRef.current.querySelectorAll('img');
      images.forEach(img => {
        if (!img.hasAttribute('loading')) {
          img.setAttribute('loading', 'lazy');
        }
      });
    }
  }, [selectedTheoryId, lang]);

  return (
    <div className="relative min-h-[600px]">
      <AnimatePresence mode="wait">
        {selectedTheory ? (
          <motion.div
            key="theory-detail"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="bg-[#251c35] rounded-3xl p-6 sm:p-10 shadow-2xl border border-[#3d2b4f] relative overflow-hidden printable-theory-article"
          >
            {/* Print-Only Cover Page with Metadata */}
            <div className="hidden print-cover-page">
              <div className="print-cover-header">
                <div className="print-cover-logo">
                  🏛️ AHA PLATFORM | {pickLang(lang, { ru: 'МИНИСТЕРСТВО АХАХИ', en: 'MINISTRY OF AHA', by: 'МІНІСТЭРСТВА АХАХІ', de: 'MINISTERIUM FÜR AHA', fr: 'MINISTÈRE D’AHA', zh: '啊哈部' })}
                </div>
                <div className="print-cover-doc-type">
                  {pickLang(lang, { ru: 'ОФИЦИАЛЬНАЯ ТЕОРИЯ / АРХИВ', en: 'OFFICIAL THEORY / ARCHIVE', by: 'АФІЦЫЙНАЯ ТЭОРЫЯ / АРХІЎ', de: 'OFFIZIELLE THEORIE / ARCHIV', fr: 'THÉORIE OFFICIELLE / ARCHIVE', zh: '官方理论 / 档案' })}
                </div>
              </div>

              <div className="print-cover-body">
                <div className="print-cover-badge">
                  {getLocalizedCategory(selectedTheory.category, lang).toUpperCase()}
                </div>
                <h1 className="print-cover-title">
                  {selectedTheory.title[lang] || selectedTheory.title['en']}
                </h1>
                {(selectedTheory.summary?.[lang] || selectedTheory.summary?.['en']) && (
                  <div className="print-cover-summary">
                    <strong>{pickLang(lang, { ru: 'Аннотация:', en: 'Abstract:', by: 'Анатацыя:', de: 'Zusammenfassung:', fr: 'Résumé :', zh: '摘要：' })}</strong>{' '}
                    {selectedTheory.summary[lang] || selectedTheory.summary['en']}
                  </div>
                )}
              </div>

              <div className="print-cover-footer">
                <div className="print-cover-meta-grid">
                  <div><strong>{pickLang(lang, { ru: 'Автор / Источник:', en: 'Author / Source:', by: 'Аўтар / Крыніца:', de: 'Autor / Quelle:', fr: 'Auteur / Source :', zh: '作者 / 来源：' })}</strong> AHA Research Department</div>
                  <div><strong>{pickLang(lang, { ru: 'Дата публикации:', en: 'Published:', by: 'Дата публікацыі:', de: 'Veröffentlicht:', fr: 'Publié :', zh: '发布日期：' })}</strong> {new Date(selectedTheory.createdAt || Date.now()).toLocaleDateString(getIntlLocale(lang))}</div>
                  <div><strong>{pickLang(lang, { ru: 'Идентификатор:', en: 'ID:', by: 'Ідэнтыфікатар:', de: 'Kennung:', fr: 'Identifiant :', zh: '编号：' })}</strong> {selectedTheory.id}</div>
                  <div><strong>{pickLang(lang, { ru: 'Гриф:', en: 'Classification:', by: 'Грыф:', de: 'Freigabe:', fr: 'Classification :', zh: '密级：' })}</strong> UNCLASSIFIED / PUBLIC</div>
                </div>
                <div className="print-cover-stamp">
                  AHA VERIFIED
                </div>
              </div>
            </div>

            {/* Background Decorative Element */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#ff4d4d]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl pointer-events-none print:hidden" />

            <button
              onClick={() => setSelectedTheoryId(null)}
              className="group flex items-center gap-3 text-[#ff4d4d] hover:text-white transition-all mb-8 font-black uppercase tracking-tighter print:hidden cursor-pointer"
            >
              <div className="p-2 rounded-full bg-[#3d2b4f]/30 group-hover:bg-[#ff4d4d] group-hover:text-white transition-all">
                <ArrowLeft size={16} />
              </div>
              {t.navTheories}
            </button>

            <div className="flex flex-col sm:flex-row justify-between items-start gap-6 mb-8">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <span className="px-3 py-1 rounded-full bg-[#ff4d4d]/20 text-[#ff4d4d] text-xs font-black uppercase tracking-widest border border-[#ff4d4d]/30 category-badge-print">
                    {getLocalizedCategory(selectedTheory.category, lang)}
                  </span>
                  {selectedTheory.version && (
                    <span className="px-2.5 py-0.5 rounded-md bg-purple-500/10 text-purple-300 text-[10px] font-black tracking-wider border border-purple-500/20 print:hidden">
                      v{selectedTheory.version}
                    </span>
                  )}
                  <div className="flex items-center gap-2 text-white/40 text-xs font-medium print:hidden">
                    <Clock size={12} />
                    <TimeAgo date={selectedTheory.createdAt} lang={lang} />
                  </div>
                </div>
                <h2 className="text-3xl sm:text-5xl font-black text-white leading-tight tracking-tighter mb-4">
                  {selectedTheory.title[lang] || selectedTheory.title['en']}
                </h2>

                {/* Article Statistics & Reading Meta */}
                <ArticleReadingMeta
                  htmlContent={selectedTheory.content[lang] || selectedTheory.content['en']}
                  summary={selectedTheory.summary?.[lang] || selectedTheory.summary?.['en']}
                  lang={lang}
                />
              </div>

              <div className="flex flex-wrap gap-3 shrink-0 justify-end print:hidden">
                {isModerator && (
                  <button
                    onClick={() => onEdit?.(selectedTheory)}
                    className="p-4 rounded-2xl bg-[#3d2b4f]/30 text-white/40 hover:text-blue-400 hover:bg-blue-400/10 transition-all border border-transparent hover:border-blue-400/30 cursor-pointer"
                    title={t.editBtn}
                  >
                    <Edit size={18} />
                  </button>
                )}
                <button
                  onClick={() => setShowCiteModal(true)}
                  className="p-4 rounded-2xl bg-[#3d2b4f]/30 text-white/40 hover:text-purple-400 hover:bg-purple-400/10 hover:border-purple-400/30 transition-all border border-transparent cursor-pointer flex items-center justify-center"
                  title={pickLang(lang, {
                    ru: 'Академическое цитирование (ГОСТ / APA / BibTeX)',
                    en: 'Cite Article (GOST / APA / BibTeX)',
                    by: 'Акадэмічнае цытаванне (ГОСТ / APA / BibTeX)',
                    de: 'Artikel zitieren (GOST / APA / BibTeX)',
                    fr: 'Citer l’article (GOST / APA / BibTeX)',
                    zh: '学术引用 (GOST / APA / BibTeX)'
                  })}
                >
                  <Quote size={18} />
                </button>
                <button
                  onClick={() => {
                    setShowPdfPreviewModal(true);
                    window.dispatchEvent(new CustomEvent('aha_pdf_exported', { detail: { id: selectedTheory.id, section: 'theories' } }));
                  }}
                  className="p-4 rounded-2xl bg-[#3d2b4f]/30 text-white/40 hover:text-emerald-400 hover:bg-emerald-400/10 hover:border-emerald-400/30 transition-all border border-transparent cursor-pointer flex items-center justify-center"
                  title={pickLang(lang, {
                    ru: 'Предпросмотр и экспорт в PDF',
                    en: 'PDF Preview & Export',
                    by: 'Папярэдні прагляд і экспарт у PDF',
                    de: 'PDF-Vorschau & Export',
                    fr: 'Aperçu et export PDF',
                    zh: 'PDF 预览与导出'
                  })}
                >
                  <FileDown size={18} />
                </button>
                <button
                  onClick={() => window.print()}
                  className="p-4 rounded-2xl bg-[#3d2b4f]/30 text-white/40 hover:text-cyan-400 hover:bg-cyan-400/10 hover:border-cyan-400/30 transition-all border border-transparent cursor-pointer flex items-center justify-center"
                  title={pickLang(lang, {
                    ru: 'Печать статьи',
                    en: 'Print Article',
                    by: 'Друк артыкула',
                    de: 'Artikel drucken',
                    fr: 'Imprimer l’article',
                    zh: '打印文章'
                  })}
                >
                  <Printer size={18} />
                </button>
                <button
                  onClick={() => handleShare(
                    selectedTheory.id,
                    selectedTheory.title[lang] || selectedTheory.title['en'],
                    selectedTheory.summary[lang] || selectedTheory.summary['en']
                  )}
                  className={`p-4 rounded-2xl bg-[#3d2b4f]/30 transition-all border border-transparent cursor-pointer ${copied ? 'text-green-400 border-green-400/30 bg-green-400/10' : 'text-white/40 hover:text-[#ff4d4d] hover:border-[#ff4d4d]/30 hover:bg-[#ff4d4d]/10'}`}
                  title={t.shareBtn}
                >
                  {copied ? <Check size={18} /> : <Share2 size={18} />}
                </button>
                <button
                  onClick={(e) => toggleFavorite(selectedTheory.id, e)}
                  className={`p-4 rounded-2xl bg-[#3d2b4f]/30 transition-all border border-transparent cursor-pointer ${favorites.includes(selectedTheory.id) ? 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10' : 'text-white/40 hover:text-yellow-400 hover:border-yellow-400/30 hover:bg-yellow-400/10'}`}
                >
                  <Star size={18} fill={favorites.includes(selectedTheory.id) ? "currentColor" : "none"} />
                </button>
              </div>
            </div>

            {selectedTheory.mediaUrl && (
              <div className="mb-8">
                <MediaViewer
                  url={selectedTheory.mediaUrl}
                  maxHeight="max-h-[550px]"
                  priority={true}
                  aspectRatio="16/9"
                  title={selectedTheory.title[lang] || 'Theory Media'}
                  isCompact={false}
                />
              </div>
            )}

            {(selectedTheory.summary?.[lang] || selectedTheory.summary?.['en']) && (
              <div className="mb-6 p-4 rounded-2xl glass-panel border border-white/10 text-white/85 font-medium italic">
                {selectedTheory.summary[lang] || selectedTheory.summary['en']}
              </div>
            )}

            {/* Interactive Table of Contents */}
            <ArticleTableOfContents
              htmlContent={selectedTheory.content[lang] || selectedTheory.content['en']}
              lang={lang}
            />

            <div
              ref={contentRef}
              className="prose prose-invert prose-p:text-white/80 prose-headings:text-white prose-a:text-[#ff4d4d] max-w-none mb-8 text-base sm:text-lg leading-relaxed"
            >
              <SafeHtml html={selectedTheory.content[lang] || selectedTheory.content['en']} />
            </div>

            {/* Print-Only Footer Watermark */}
            <div className="hidden print-footer-watermark">
              <span>AHA Platform Theory Archives — Printed Document</span>
              <span>ID: {selectedTheory.id}</span>
            </div>

            <div className="pt-6 border-t border-white/10 print:hidden">
              <ReactionsBar targetId={`theory_${selectedTheory.id}`} lang={lang} collectionName="postReactions" />
            </div>

            <div className="pt-8 border-t border-[#3d2b4f] print:hidden">
              <CommentsSection targetId={selectedTheory.id} lang={lang} lowPerfMode={lowPerfMode} role={role} />
            </div>

            {/* Academic Citation Modal */}
            <ArticleCitationModal
              isOpen={showCiteModal}
              onClose={() => setShowCiteModal(false)}
              title={selectedTheory.title[lang] || selectedTheory.title['en']}
              htmlContent={selectedTheory.content[lang] || selectedTheory.content['en']}
              category={getLocalizedCategory(selectedTheory.category, lang)}
              createdAt={selectedTheory.createdAt}
              articleId={selectedTheory.id}
              lang={lang}
            />

            {/* Document PDF Preview & Export Modal */}
            <ArticlePdfPreviewModal
              isOpen={showPdfPreviewModal}
              onClose={() => setShowPdfPreviewModal(false)}
              lang={lang}
              document={{
                id: selectedTheory.id,
                title: selectedTheory.title,
                content: selectedTheory.content,
                summary: selectedTheory.summary,
                category: selectedTheory.category,
                createdAt: selectedTheory.createdAt,
                mediaUrl: selectedTheory.mediaUrl,
                sectionName: pickLang(lang, {
                  ru: 'Теория / Архив',
                  en: 'Theory / Archive',
                  by: 'Тэорыя / Архіў',
                  de: 'Theorie / Archiv',
                  fr: 'Théorie / Archive',
                  zh: '理论 / 档案'
                }),
                version: selectedTheory.version,
              }}
            />
          </motion.div>
        ) : (
          <PullToRefresh
            onRefresh={handleManualRefresh}
            lang={lang}
            id="theories-pull-to-refresh"
          >
            <motion.div
              key="theory-list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="glass-card rounded-3xl p-6 sm:p-10 shadow-2xl border border-white/10"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-10">
                <div>
                  <h2 className="text-4xl md:text-5xl lg:text-5xl font-black text-white tracking-tighter uppercase flex items-center gap-4 mb-2">
                    <BookOpen className="text-[#ff4d4d]" size={32} />
                    {t.navTheories}
                  </h2>
                  <p className="text-gray-300 font-medium tracking-wide text-xs">
                    {t.theoriesSubTitle}
                  </p>
                </div>
                {isModerator && (
                  <button
                    onClick={onCreate}
                    className="flex items-center gap-3 bg-[#ff4d4d] text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-white hover:text-[#15101e] hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[#ff4d4d]/20 cursor-pointer"
                  >
                    <Plus size={20} />
                    {t.createTheory}
                  </button>
                )}
              </div>

              <div className="flex flex-col lg:flex-row gap-6 mb-10">
                <div className="flex flex-wrap gap-2 p-2 glass-island rounded-3xl border border-white/20 shadow-inner">
                  {['all', 'lore', 'characters', 'gameplay', 'infrastructure', 'favorites'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setTheoryCategory(cat)}
                      className={`px-6 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer border ${
                        theoryCategory === cat
                          ? 'bg-[#ff4d4d] text-white border-white/40 shadow-lg shadow-[#ff4d4d]/30'
                          : 'glass-pill text-white/90 hover:text-white hover:border-white/40 shadow-sm'
                      }`}
                    >
                      {cat === 'all' ? t.filterAll :
                       cat === 'lore' ? t.filterLore :
                       cat === 'characters' ? t.filterCharacters :
                       cat === 'gameplay' ? t.filterGameplay :
                       cat === 'infrastructure' ? pickLang(lang, {
                         ru: 'Инфраструктура',
                         en: 'Infrastructure',
                         by: 'Інфраструктура',
                         de: 'Infrastruktur',
                         fr: 'Infrastructure',
                         zh: '基础设施'
                       }) : t.filterFavorites}
                    </button>
                  ))}
                </div>
                <div className="relative flex-1">
                  <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-[#ff4d4d]/50" size={22} />
                  <input
                    type="text"
                    placeholder={t.searchPlaceholder}
                    value={theorySearch}
                    onChange={(e) => setTheorySearch(e.target.value)}
                    className="w-full bg-[#15101e]/50 border border-[#3d2b4f] rounded-2xl pl-14 pr-6 py-4 text-white placeholder:text-white/40 focus:outline-none focus:border-[#ff4d4d] focus:ring-4 focus:ring-[#ff4d4d]/10 transition-all"
                  />
                </div>
              </div>

              {loading ? (
                <TheorySkeletonGrid count={6} />
              ) : filteredTheories.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-24 text-white/40 bg-[#15101e]/30 rounded-3xl border-2 border-dashed border-[#3d2b4f]/50 flex flex-col items-center gap-4"
                >
                  <Sparkles size={48} className="text-[#3d2b4f]" />
                  <p className="text-xl font-bold uppercase tracking-widest">{t.noResults}</p>
                </motion.div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {filteredTheories.map((theory, index) => (
                    <TheoryCard
                      key={theory.id}
                      theory={theory}
                      index={index}
                      lang={lang}
                      isFavorite={favorites.includes(theory.id)}
                      onClick={() => handleTheoryClick(theory.id)}
                      onToggleFavorite={(e) => handleToggleFavorite(theory.id, e)}
                      onEdit={(e) => { e.stopPropagation(); onEdit?.(theory); }}
                      onDelete={(e) => { e.stopPropagation(); setTheoryToDelete(theory.id); }}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          </PullToRefresh>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={!!theoryToDelete}
        onClose={() => setTheoryToDelete(null)}
        onConfirm={handleDelete}
        title={t.confirmDeletePostTitle || "Delete Theory"}
        message={t.confirmDeletePostMessage || "Are you sure you want to delete this theory? This action cannot be undone."}
        confirmText={t.delete || "Delete"}
        cancelText={t.cancelBtn || "Cancel"}
        isDestructive={true}
      />
    </div>
  );
};
