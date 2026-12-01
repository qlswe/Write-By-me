import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Star, Edit, Trash2, ArrowRight, Calendar, Share2, Check, Clock, Maximize2 } from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { TimeAgo } from '../ui/TimeAgo';
import { MediaViewer } from '../ui/MediaViewer';
import { calculateReadTime, calculateReadingStats } from '../../utils/time';
import { getLocalizedCategory } from '../../utils/categories';
import { sanitizeBeforeRender } from '../../utils/sanitizer';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';

interface BlogCardProps {
  post: any;
  index: number;
  lang: Language;
  isFavorite: boolean;
  onClick: () => void;
  onToggleFavorite: (e: React.MouseEvent) => void;
  onEdit?: (e: React.MouseEvent) => void;
  onDelete?: (e: React.MouseEvent) => void;
}

export const BlogCard: React.FC<BlogCardProps> = React.memo(({
  post,
  index,
  lang,
  isFavorite,
  onClick,
  onToggleFavorite,
  onEdit,
  onDelete
}) => {
  const t = translations[lang];
  const { user, isAdmin } = useAuth();
  const [copied, setCopied] = useState(false);
  const readingStats = calculateReadingStats(post.content, post.summary, lang);

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}${window.location.pathname}?post=${post.id}`;
    if (navigator.share) {
      navigator.share({
        title: post.title[lang] || post.title['en'],
        text: post.summary[lang] || post.summary['en'],
        url: url,
      }).catch((err) => {
        if (err.name !== 'AbortError') {
          copyToClipboard(url);
        }
      });
    } else {
      copyToClipboard(url);
    }
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      // Fallback if clipboard fails
    });
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
      whileHover={{ y: -4, scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      transition={{
        duration: 0.45,
        delay: Math.min(index * 0.05, 0.5),
        ease: [0.22, 1, 0.36, 1]
      }}
      onClick={onClick}
      className="group relative glass-card p-6 sm:p-8 border border-white/10 hover:border-[#e04343]/50 hover:shadow-[0_16px_45px_rgba(224,67,67,0.2)] transition-all cursor-pointer overflow-hidden"
    >
      {/* Decorative background glow */}
      <div className="absolute -top-10 -left-10 w-36 h-36 bg-[#e04343]/10 rounded-full blur-3xl group-hover:bg-[#e04343]/20 transition-all pointer-events-none" />

      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="px-3.5 py-1.5 rounded-full glass-pill text-[#e04343] text-[10px] font-black uppercase tracking-widest border border-[#e04343]/30 whitespace-nowrap shadow-sm">
            {getLocalizedCategory(post.category, lang)}
          </div>
          <div
            className="px-3 py-1.5 rounded-full glass-pill text-white/85 text-[10px] font-bold tracking-wider border border-white/10 flex items-center gap-1.5 shadow-sm whitespace-nowrap hover:border-white/25 transition-all"
            title={readingStats.tooltip}
          >
            <Clock size={11} className="text-[#e04343]" />
            <span>{readingStats.minutes} {t.minRead || pickLang(lang, { ru: 'мин чтения', en: 'min read', by: 'хв чытання', de: 'Min. Lesezeit', fr: 'min de lecture', zh: '分钟阅读' })}</span>
            <span className="text-white/25">•</span>
            <span className="text-white/60 font-medium">{readingStats.wordCount.toLocaleString(getIntlLocale(lang))} {readingStats.wordsLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 text-white/40 text-[10px] font-bold uppercase tracking-widest ml-1">
            <Calendar size={10} />
            <TimeAgo date={post.createdAt} lang={lang} />
          </div>
        </div>

        {/* Dedicated favorite Star button in header */}
        <button
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(e); }}
          className={`p-2.5 rounded-2xl shrink-0 transition-all border ${
            isFavorite
              ? 'text-yellow-400 bg-yellow-400/20 border-yellow-400/40 shadow-[0_0_15px_rgba(250,204,21,0.25)]'
              : 'text-white/40 hover:text-yellow-400 hover:border-yellow-400/30 hover:bg-yellow-400/10 border-white/10 glass-pill'
          }`}
          title={t.favoriteBtn}
        >
          <Star size={16} fill={isFavorite ? "currentColor" : "none"} />
        </button>
      </div>

      <h3 className="text-xl sm:text-2xl font-black text-white mb-3 leading-tight tracking-tight group-hover:text-[#e04343] transition-colors uppercase">
        {sanitizeBeforeRender(post.title?.[lang] || post.title?.['en'] || '')}
      </h3>

      {post.mediaUrl && (
        <div
          onClick={(e) => { e.stopPropagation(); onClick(); }}
          className="mb-4 overflow-hidden rounded-2xl relative group/media cursor-pointer border border-white/10"
        >
          <MediaViewer
            url={post.mediaUrl}
            maxHeight="max-h-[220px]"
            aspectRatio="16/9"
            priority={index < 2}
            title={sanitizeBeforeRender(post.title?.[lang] || 'Blog Media')}
            isCompact={true}
            showExpandOverlay={true}
            expandLabel={pickLang(lang, {
              ru: 'Нажмите, чтобы открыть полностью',
              en: 'Click to view full post',
              by: 'Націсніце, каб адкрыць цалкам',
              de: 'Zum vollständigen Beitrag klicken',
              fr: 'Cliquer pour voir l’article complet',
              zh: '点击查看全文'
            })}
            onOpenFull={() => onClick()}
          />
        </div>
      )}

      <div className="relative mb-6 text-gray-300 group-hover:text-white transition-colors">
        <p className="text-xs sm:text-sm line-clamp-3 font-normal leading-relaxed text-gray-300">
          {sanitizeBeforeRender(post.summary?.[lang] || post.summary?.['en'] || '')}
        </p>
      </div>

      {/* Card Footer with Read More + Action Icons */}
      <div className="flex items-center justify-between gap-3 mt-auto pt-4 border-t border-white/10">
        <button
          onClick={(e) => { e.stopPropagation(); onClick(); }}
          className="flex items-center gap-2 text-white bg-[#ff4d4d] hover:bg-white hover:text-[#15101e] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-md active:scale-95 cursor-pointer"
        >
          {t.readArticle || "Read More"} <ArrowRight size={14} />
        </button>

        <div className="flex items-center gap-1.5">
          {isAdmin && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); onEdit?.(e); }}
                className="p-2 rounded-xl glass-pill text-white/60 hover:text-blue-400 hover:bg-blue-400/15 transition-all border border-white/10 hover:border-blue-400/30 cursor-pointer"
                title={t.editBtn}
              >
                <Edit size={15} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete?.(e); }}
                className="p-2 rounded-xl glass-pill text-white/60 hover:text-red-400 hover:bg-red-400/15 transition-all border border-white/10 hover:border-red-400/30 cursor-pointer"
                title={t.deleteBtn}
              >
                <Trash2 size={15} />
              </button>
            </>
          )}
          <button
            onClick={handleShare}
            className={`p-2 rounded-xl glass-pill transition-all border border-white/10 cursor-pointer ${copied ? 'text-green-400 bg-green-400/20 border-green-400/30' : 'text-white/60 hover:text-[#ff4d4d] hover:border-[#ff4d4d]/30 hover:bg-[#ff4d4d]/15'}`}
            title={copied ? pickLang(lang, {
              ru: 'Ссылка скопирована',
              en: 'Link Copied',
              by: 'Спасылка скапіявана',
              de: 'Link kopiert',
              fr: 'Lien copié',
              zh: '链接已复制'
            }) : t.shareBtn}
          >
            {copied ? <Check size={15} className="text-emerald-400" /> : <Share2 size={15} />}
          </button>
        </div>
      </div>
    </motion.div>
  );
});
