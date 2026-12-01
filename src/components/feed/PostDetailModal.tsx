import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ThumbsUp,
  Share2,
  Bookmark,
  Clock,
  Globe,
  FileDown,
  ShieldCheck,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Download,
  Pin,
  ShieldAlert,
  Layers,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Language } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { TimeAgo } from '../ui/TimeAgo';
import { resolveMediaUrl, isVideoMedia, getEmbedVideoUrl } from '../ui/MediaViewer';
import { KuruVideoPlayer } from '../ui/KuruVideoPlayer';
import { exportContentToPDF } from '../../utils/pdfExport';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';
import { safeStorage } from '../../utils/securityStorage';
import { getLocalizedCategory } from '../../utils/categories';
import { ModalPortal } from '../ui/ModalPortal';
import { PostData } from './FacebookPostCard';
import { pickLang } from '../../utils/i18nHelpers';

interface PostDetailModalProps {
  post: PostData;
  lang: Language;
  role?: 'admin' | 'moderator' | 'user' | 'beta-tester';
  isAntiIPCCensorEnabled?: boolean;
  protectedViewFeatureEnabled?: boolean;
  onClose: () => void;
  onPrevPost?: () => void;
  onNextPost?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  onReact: (postId: string, reactionEmoji: string) => Promise<void>;
  onEditPost?: (post: PostData) => void;
  onDeletePost?: (postId: string) => void;
  onOpenProfile?: (uid: string, name: string) => void;
}

export const PostDetailModal: React.FC<PostDetailModalProps> = ({
  post,
  lang,
  role,
  isAntiIPCCensorEnabled = false,
  protectedViewFeatureEnabled = false,
  onClose,
  onPrevPost,
  onNextPost,
  hasPrev = false,
  hasNext = false,
  onReact,
  onEditPost,
  onDeletePost,
  onOpenProfile
}) => {
  const { user } = useAuth();

  const [zoomLevel, setZoomLevel] = useState(1);
  const [pixelated, setPixelated] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);

  const [isSaved, setIsSaved] = useState(() => {
    const saved = safeStorage.getItem('saved_posts');
    return saved ? JSON.parse(saved).includes(post.id) : false;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && hasPrev && onPrevPost) {
        onPrevPost();
      } else if (e.key === 'ArrowRight' && hasNext && onNextPost) {
        onNextPost();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onPrevPost, onNextPost, hasPrev, hasNext]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const handleShare = () => {
    const url = `${window.location.origin}/#post-${post.id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2500);
    }
  };

  const handleToggleSave = () => {
    const saved = safeStorage.getItem('saved_posts');
    let list: string[] = saved ? JSON.parse(saved) : [];
    if (list.includes(post.id)) {
      list = list.filter(id => id !== post.id);
      setIsSaved(false);
    } else {
      list.push(post.id);
      setIsSaved(true);
    }
    safeStorage.setItem('saved_posts', JSON.stringify(list));
  };

  const { likeCount, hasLiked } = React.useMemo(() => {
    const likeSet = new Set<string>();
    if (Array.isArray(post.reactions?.['👍'])) {
      for (const uid of post.reactions!['👍']) {
        if (uid) likeSet.add(uid);
      }
    }
    if (Array.isArray(post.upvotes)) {
      for (const uid of post.upvotes) {
        if (uid) likeSet.add(uid);
      }
    }
    return {
      likeCount: likeSet.size,
      hasLiked: Boolean(user && likeSet.has(user.uid)),
    };
  }, [post.reactions, post.upvotes, user]);

  const isAuthor = user?.uid === post.authorId;
  const canModerate = role === 'admin' || role === 'moderator';

  let displayTitle = post.title || '';
  let displayContent = post.content || '';
  if (isAntiIPCCensorEnabled) {
    displayTitle = displayTitle.replace(/кмм/gi, '🤡 КММ').replace(/ipc/gi, '🤡 IPC').replace(/стелларон/gi, '🔮 Стелларон');
    displayContent = displayContent.replace(/кмм/gi, '🤡 КММ').replace(/ipc/gi, '🤡 IPC').replace(/стелларон/gi, '🔮 Стелларон');
  }

  const resolvedMedia = post.imageUrl ? resolveMediaUrl(post.imageUrl) : '';
  const isVideo = post.imageUrl ? isVideoMedia(post.imageUrl) : false;
  const embedVideo = post.imageUrl ? getEmbedVideoUrl(resolvedMedia) : null;

  return (
    <ModalPortal>
      <div
        id="post-detail-backdrop"
        className="fixed inset-0 z-[99999] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/85 backdrop-blur-xl animate-in fade-in duration-200"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
      {copiedToast && (
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.9 }}
          className="fixed top-6 left-1/2 -translate-x-1/2 z-[70] glass-modal border border-white/20 text-white px-4 py-2.5 rounded-2xl shadow-[0_12px_35px_rgba(0,0,0,0.6)] text-xs font-bold flex items-center gap-2.5 backdrop-blur-2xl"
        >
          <Sparkles size={16} className="text-[#ff4d4d]" />
          <span>{pickLang(lang, { ru: 'Ссылка на пост скопирована!', en: 'Post link copied!', by: 'Спасылка на пост скапіявана!', de: 'Beitragslink kopiert!', fr: 'Lien du post copié !', zh: '帖子链接已复制！' })}</span>
        </motion.div>
      )}

      {hasPrev && onPrevPost && (
        <motion.button
          type="button"
          whileHover={{ scale: 1.08, x: -2 }}
          whileTap={{ scale: 0.92 }}
          onClick={onPrevPost}
          className="hidden md:flex fixed left-4 top-1/2 -translate-y-1/2 z-[60] w-12 h-12 rounded-2xl glass-island border border-white/20 text-white hover:text-[#ff4d4d] hover:border-[#ff4d4d]/50 items-center justify-center shadow-2xl transition-colors cursor-pointer group backdrop-blur-2xl"
          title={pickLang(lang, { ru: 'Предыдущий пост (Стрелка влево)', en: 'Previous post (Left arrow)', by: 'Папярэдні пост', de: 'Vorheriger Beitrag', fr: 'Post précédent', zh: '上一篇' })}
        >
          <ChevronLeft size={24} className="group-hover:-translate-x-0.5 transition-transform" />
        </motion.button>
      )}

      {hasNext && onNextPost && (
        <motion.button
          type="button"
          whileHover={{ scale: 1.08, x: 2 }}
          whileTap={{ scale: 0.92 }}
          onClick={onNextPost}
          className="hidden md:flex fixed right-4 top-1/2 -translate-y-1/2 z-[60] w-12 h-12 rounded-2xl glass-island border border-white/20 text-white hover:text-[#ff4d4d] hover:border-[#ff4d4d]/50 items-center justify-center shadow-2xl transition-colors cursor-pointer group backdrop-blur-2xl"
          title={pickLang(lang, { ru: 'Следующий пост (Стрелка вправо)', en: 'Next post (Right arrow)', by: 'Наступны пост', de: 'Nächster Beitrag', fr: 'Post suivant', zh: '下一篇' })}
        >
          <ChevronRight size={24} className="group-hover:translate-x-0.5 transition-transform" />
        </motion.button>
      )}

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ duration: 0.18 }}
        className="relative w-full max-w-2xl max-h-[88vh] glass-modal border border-white/20 rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 glass-panel border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
            <img
              src={post.authorPhoto || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(post.authorName || 'User')}`}
              alt={post.authorName}
              onClick={() => onOpenProfile?.(post.authorId, post.authorName)}
              className="w-10 h-10 rounded-full border-2 border-white/20 hover:border-[#ff4d4d] cursor-pointer object-cover shrink-0"
            />
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="flex items-center gap-2">
                <span
                  onClick={() => onOpenProfile?.(post.authorId, post.authorName)}
                  className="font-black text-white text-sm sm:text-base hover:text-[#ff4d4d] cursor-pointer truncate"
                >
                  {post.authorName}
                </span>
                <ShieldCheck size={15} className="text-[#ff4d4d] shrink-0" />
                {post.feeling && (
                  <span className="text-xs text-white/60 truncate hidden sm:inline">
                    — {post.feeling}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-white/45 mt-0.5 flex-wrap overflow-hidden">
                <div className="flex items-center gap-1 shrink-0">
                  <Clock size={11} />
                  <TimeAgo date={post.createdAt} lang={lang} />
                </div>
                <span>•</span>
                <div className="flex items-center gap-1 shrink-0">
                  <Globe size={11} />
                  <span>{pickLang(lang, { ru: 'Публично', en: 'Public', by: 'Публічна', de: 'Öffentlich', fr: 'Public', zh: '公开' })}</span>
                </div>
                {post.category && (
                  <>
                    <span>•</span>
                    <span className="px-2.5 py-0.5 rounded-full glass-pill text-white/85 text-[10px] font-black uppercase tracking-wider border border-white/15 shrink-0">
                      {getLocalizedCategory(post.category, lang)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(isAuthor || canModerate) && onEditPost && (
              <button
                type="button"
                onClick={() => onEditPost(post)}
                title={pickLang(lang, { ru: 'Редактировать', en: 'Edit Post', by: 'Рэдагаваць', de: 'Bearbeiten', fr: 'Modifier', zh: '编辑' })}
                className="p-2 text-white/75 hover:text-sky-300 rounded-xl glass-pill border border-white/10 hover:bg-white/15 transition-all cursor-pointer"
              >
                <Pencil size={16} />
              </button>
            )}

            {(isAuthor || canModerate) && onDeletePost && (
              <button
                type="button"
                onClick={() => onDeletePost(post.id)}
                title={pickLang(lang, { ru: 'Удалить пост', en: 'Delete Post', by: 'Выдаліць пост', de: 'Löschen', fr: 'Supprimer', zh: '删除帖子' })}
                className="p-2 text-white/75 hover:text-red-400 rounded-xl glass-pill border border-white/10 hover:bg-red-500/15 transition-all cursor-pointer"
              >
                <Trash2 size={16} />
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              title={pickLang(lang, { ru: 'Поделиться', en: 'Share', by: 'Падзяліцца', de: 'Teilen', fr: 'Partager', zh: '分享' })}
              className="hidden sm:flex p-2 text-white/70 hover:text-white rounded-xl glass-pill border border-white/10 hover:bg-white/15 transition-all cursor-pointer"
            >
              <Share2 size={16} />
            </button>

            <button
              type="button"
              onClick={handleToggleSave}
              title={isSaved
                ? pickLang(lang, { ru: 'В закладках', en: 'Saved', by: 'У закладках', de: 'Gespeichert', fr: 'Enregistré', zh: '已收藏' })
                : pickLang(lang, { ru: 'Сохранить', en: 'Save', by: 'Захаваць', de: 'Speichern', fr: 'Enregistrer', zh: '收藏' })}
              className={`p-2 rounded-xl text-xs transition-all glass-pill border cursor-pointer ${
                isSaved ? 'text-amber-400 bg-amber-400/20 border-amber-400/35' : 'text-white/70 hover:text-white border-white/10 hover:bg-white/15'
              }`}
            >
              <Bookmark size={16} className={isSaved ? 'fill-amber-400' : ''} />
            </button>

            <button
              type="button"
              onClick={() => {
                exportContentToPDF({
                  title: post.title || 'Aha Post',
                  author: post.authorName,
                  createdAt: post.createdAt,
                  contentHtml: `<p style="white-space: pre-wrap;">${post.content}</p>`,
                  mediaUrl: post.imageUrl,
                  sectionName: pickLang(lang, { ru: 'Публикация', en: 'Post', by: 'Публікацыя', de: 'Beitrag', fr: 'Publication', zh: '帖子' }),
                  lang
                });
              }}
              title={pickLang(lang, { ru: 'Экспорт в PDF', en: 'Export to PDF', by: 'Экспарт у PDF', de: 'PDF-Export', fr: 'Exporter en PDF', zh: '导出 PDF' })}
              className="hidden sm:flex p-2 text-white/70 hover:text-white rounded-xl glass-pill border border-white/10 hover:bg-white/15 transition-all cursor-pointer"
            >
              <FileDown size={16} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-white/75 hover:text-white hover:bg-[#ff4d4d] rounded-xl glass-pill border border-white/10 transition-all ml-0.5 cursor-pointer"
              title={pickLang(lang, { ru: 'Закрыть (ESC)', en: 'Close (ESC)', by: 'Закрыць (ESC)', de: 'Schließen (ESC)', fr: 'Fermer (ESC)', zh: '关闭 (ESC)' })}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
          {post.pinned && (
            <div className="flex items-center gap-1.5 text-xs font-black text-amber-400 uppercase tracking-widest bg-amber-400/10 border border-amber-400/20 px-3 py-1 rounded-full w-fit">
              <Pin size={12} className="rotate-45" />
              <span>{pickLang(lang, { ru: 'Закрепленный пост', en: 'Pinned Post', by: 'Замацаваны пост', de: 'Angeheftet', fr: 'Épinglé', zh: '置顶帖子' })}</span>
            </div>
          )}

          {displayTitle && (
            <h1 className="text-lg sm:text-xl font-black text-white tracking-tight leading-snug">
              {displayTitle}
            </h1>
          )}

          {displayContent && (
            <div className="text-white/90 text-sm sm:text-base leading-relaxed break-words">
              <MarkdownRenderer content={displayContent} />
            </div>
          )}

          {post.imageUrl && (
            <div className="rounded-2xl overflow-hidden glass-panel border border-white/15 relative group/media select-none my-3">
              {!isVideo && !embedVideo && (
                <div className="absolute top-3 right-3 z-20 flex items-center gap-1 glass-modal border border-white/20 rounded-2xl p-1.5 shadow-lg opacity-85 group-hover/media:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => setZoomLevel(prev => Math.min(3, prev + 0.25))}
                    title={pickLang(lang, { ru: 'Приблизить', en: 'Zoom In', by: 'Павялічыць', de: 'Vergrößern', fr: 'Zoom +', zh: '放大' })}
                    className="p-1.5 text-white/75 hover:text-white hover:bg-white/15 rounded-xl transition-all cursor-pointer"
                  >
                    <ZoomIn size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setZoomLevel(prev => Math.max(0.5, prev - 0.25))}
                    title={pickLang(lang, { ru: 'Отдалить', en: 'Zoom Out', by: 'Паменшыць', de: 'Verkleinern', fr: 'Zoom -', zh: '缩小' })}
                    className="p-1.5 text-white/75 hover:text-white hover:bg-white/15 rounded-xl transition-all cursor-pointer"
                  >
                    <ZoomOut size={15} />
                  </button>

                  {zoomLevel !== 1 && (
                    <button
                      type="button"
                      onClick={() => setZoomLevel(1)}
                      title={pickLang(lang, { ru: 'Сбросить масштаб', en: 'Reset Zoom', by: 'Скінуць маштаб', de: 'Zoom zurücksetzen', fr: 'Réinitialiser zoom', zh: '重置缩放' })}
                      className="p-1.5 text-white/75 hover:text-white hover:bg-white/15 rounded-xl text-[11px] font-mono font-bold tabular-nums cursor-pointer"
                    >
                      {Math.round(zoomLevel * 100)}%
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPixelated(!pixelated)}
                    title={pixelated
                      ? pickLang(lang, { ru: 'Пиксельный режим', en: 'Pixel Mode', by: 'Піксельны рэжым', de: 'Pixelmodus', fr: 'Mode pixel', zh: '像素模式' })
                      : pickLang(lang, { ru: 'Сглаживание', en: 'Smooth Mode', by: 'Згладжванне', de: 'Glättung', fr: 'Mode lissé', zh: '平滑模式' })}
                    className={`p-1.5 rounded-xl transition-all flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                      pixelated ? 'bg-[#ff4d4d]/20 text-[#ff4d4d]' : 'text-white/65 hover:text-white hover:bg-white/15'
                    }`}
                  >
                    <Layers size={13} />
                  </button>

                  {!protectedViewFeatureEnabled && (
                    <a
                      href={resolvedMedia}
                      download={`aha_post_${post.id}.png`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={pickLang(lang, { ru: 'Скачать оригинал', en: 'Download Original', by: 'Спампаваць арыгінал', de: 'Original laden', fr: 'Télécharger', zh: '下载原图' })}
                      className="p-1.5 text-white/75 hover:text-white hover:bg-white/15 rounded-xl transition-all"
                    >
                      <Download size={15} />
                    </a>
                  )}
                </div>
              )}

              <div className="w-full flex items-center justify-center p-1 bg-black/40">
                {embedVideo ? (
                  <div className="w-full aspect-video rounded-xl overflow-hidden border border-white/15">
                    <iframe
                      src={embedVideo.url}
                      title={post.title || 'Video'}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : isVideo ? (
                  <KuruVideoPlayer
                    src={resolvedMedia}
                    title={post.title}
                    maxHeight="max-h-[60vh]"
                  />
                ) : (
                  <div className="w-full flex items-center justify-center overflow-auto p-1">
                    <img
                      src={resolvedMedia}
                      alt={post.title || 'Attachment'}
                      style={{
                        transform: `scale(${zoomLevel})`,
                        imageRendering: pixelated ? 'pixelated' : 'auto',
                      }}
                      className="max-w-full max-h-[65vh] w-auto h-auto object-contain rounded-xl shadow-xl transition-all duration-150"
                    />
                  </div>
                )}
              </div>

              {protectedViewFeatureEnabled && post.isProtected !== false && (
                <div className="absolute bottom-3 right-3 z-20 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-xl border border-[#ff4d4d]/40 text-[10px] font-black uppercase text-[#ff4d4d] flex items-center gap-1.5 select-none">
                  <ShieldAlert size={13} />
                  <span>{pickLang(lang, { ru: 'Защищенный просмотр', en: 'Protected View', by: 'Абаронены прагляд', de: 'Geschützt', fr: 'Vue protégée', zh: '受保护视图' })}</span>
                </div>
              )}
            </div>
          )}

          {/* Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/55 border-t border-b border-white/10 py-3">
            <div className="inline-flex items-center gap-1.5 text-white/65">
              <ThumbsUp size={15} className={likeCount > 0 ? 'text-blue-400' : 'text-white/45'} />
              <span className="font-bold tabular-nums">
                {likeCount > 0
                  ? pickLang(lang, {
                      ru: `Нравится: ${likeCount}`,
                      en: `${likeCount} likes`,
                      by: `Падабаецца: ${likeCount}`,
                      de: `Gefällt ${likeCount}`,
                      fr: `${likeCount} j'aime`,
                      zh: `${likeCount} 次点赞`,
                    })
                  : pickLang(lang, {
                      ru: 'Будьте первым!',
                      en: 'Be the first!',
                      by: 'Будзьце першым!',
                      de: 'Sei der Erste!',
                      fr: 'Soyez le premier !',
                      zh: '成为第一个点赞的人！',
                    })}
              </span>
            </div>

            <div className="flex items-center gap-2 tabular-nums text-white/50">
              <span>{post.shares || 0} {pickLang(lang, { ru: 'репост.', en: 'shares', by: 'рэпост.', de: 'Geteilt', fr: 'partages', zh: '分享' })}</span>
            </div>
          </div>

          {/* Action Bar: Default Like & Share */}
          <div className="flex items-center justify-between gap-2 pt-1 pb-2">
            <button
              type="button"
              onClick={() => onReact(post.id, '👍')}
              className={`flex-1 min-w-0 min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl text-xs sm:text-sm font-black transition-all cursor-pointer active:scale-95 border whitespace-nowrap ${
                hasLiked
                  ? 'bg-blue-500/20 text-blue-300 border-blue-400/45 shadow-sm'
                  : 'text-white/80 hover:text-white glass-pill border-white/15 hover:bg-white/15'
              }`}
            >
              <ThumbsUp size={16} className={`shrink-0 ${hasLiked ? 'fill-blue-400/30 text-blue-400' : 'text-white/75'}`} />
              <span className="truncate">{pickLang(lang, { ru: 'Нравится', en: 'Like', by: 'Падабаецца', de: 'Gefällt mir', fr: 'J\'aime', zh: '赞' })}</span>
              {likeCount > 0 && (
                <span className="font-mono text-xs tabular-nums opacity-90">{likeCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="flex-1 min-w-0 min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs sm:text-sm font-black text-white/80 hover:text-white glass-pill border border-white/15 hover:bg-white/15 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <Share2 size={16} className="shrink-0 text-blue-400" />
              <span className="truncate">{pickLang(lang, { ru: 'Поделиться', en: 'Share', by: 'Падзяліцца', de: 'Teilen', fr: 'Partager', zh: '分享' })}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
    </ModalPortal>
  );
};
