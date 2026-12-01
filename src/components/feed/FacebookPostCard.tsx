import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ThumbsUp,
  Share2,
  Bookmark,
  MoreHorizontal,
  Clock,
  Globe,
  FileDown,
  Pencil,
  Trash2,
  ShieldCheck,
  Pin,
  Maximize2,
} from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { TimeAgo } from '../ui/TimeAgo';
import { MediaViewer } from '../ui/MediaViewer';
import { exportContentToPDF } from '../../utils/pdfExport';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';
import { safeStorage } from '../../utils/securityStorage';
import { getLocalizedCategory } from '../../utils/categories';

export interface PostReactionMap {
  [emoji: string]: string[];
}

export interface PostData {
  id: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  createdAt: any;
  commentCount?: number;
  imageUrl?: string;
  feeling?: string;
  category?: string;
  upvotes?: string[];
  downvotes?: string[];
  reactions?: PostReactionMap;
  isProtected?: boolean;
  isEdited?: boolean;
  pinned?: boolean;
  shares?: number;
}

interface FacebookPostCardProps {
  post: PostData;
  lang: Language;
  role?: 'admin' | 'moderator' | 'user' | 'beta-tester';
  isAntiIPCCensorEnabled?: boolean;
  protectedViewFeatureEnabled?: boolean;
  onReact: (postId: string, reactionEmoji: string) => Promise<void>;
  onEditPost?: (post: PostData) => void;
  onDeletePost?: (postId: string) => void;
  onOpenProfile?: (uid: string, name: string) => void;
  onOpenFullPost?: (post: PostData) => void;
}

export const FacebookPostCard: React.FC<FacebookPostCardProps> = React.memo(({
  post,
  lang,
  role,
  isAntiIPCCensorEnabled = false,
  protectedViewFeatureEnabled = false,
  onReact,
  onEditPost,
  onDeletePost,
  onOpenProfile,
  onOpenFullPost
}) => {
  const { user } = useAuth();
  const t = translations[lang];

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isSaved, setIsSaved] = useState(() => {
    try {
      const saved = safeStorage.getItem('saved_posts');
      return saved ? JSON.parse(saved).includes(post.id) : false;
    } catch {
      return false;
    }
  });
  const [isExpandedText, setIsExpandedText] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const [isHighlighted, setIsHighlighted] = useState(false);

  useEffect(() => {
    const handleHighlight = (e: any) => {
      if (e.detail?.postId === post.id) {
        setIsHighlighted(true);
        setTimeout(() => setIsHighlighted(false), 3500);
      }
    };
    window.addEventListener('aha_highlight_post', handleHighlight);
    return () => window.removeEventListener('aha_highlight_post', handleHighlight);
  }, [post.id]);

  const isAuthor = user?.uid === post.authorId;
  const canModerate = role === 'admin' || role === 'moderator';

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

  const handleLikeClick = async () => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('openEmailLogin'));
      return;
    }
    await onReact(post.id, '👍');
  };

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/#post-${post.id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: lang === 'ru' ? 'Ссылка на публикацию скопирована в буфер!' : 'Post link copied to clipboard!'
      }));
    }
  };

  const handleToggleSave = () => {
    const saved = JSON.parse(safeStorage.getItem('saved_posts') || '[]');
    let updated: string[];
    if (saved.includes(post.id)) {
      updated = saved.filter((id: string) => id !== post.id);
      setIsSaved(false);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: lang === 'ru' ? 'Удалено из сохраненных закладок' : 'Removed from saved bookmarks'
      }));
    } else {
      updated = [...saved, post.id];
      setIsSaved(true);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: lang === 'ru' ? 'Сохранено в закладки!' : 'Saved to your bookmarks!'
      }));
    }
    safeStorage.setItem('saved_posts', JSON.stringify(updated));
  };

  let displayTitle = post.title || '';
  let displayContent = post.content || '';
  if (isAntiIPCCensorEnabled) {
    displayTitle = displayTitle.replace(/кмм/gi, '🤡 КММ').replace(/ipc/gi, '🤡 IPC').replace(/стелларон/gi, '🔮 Стелларон');
    displayContent = displayContent.replace(/кмм/gi, '🤡 КММ').replace(/ipc/gi, '🤡 IPC').replace(/стелларон/gi, '🔮 Стелларон');
  }

  const isContentLong = displayContent.length > 480;
  const renderedContent = isContentLong && !isExpandedText
    ? displayContent.slice(0, 480) + '...'
    : displayContent;

  return (
    <div
      id={`post-${post.id}`}
      className={`feed-post-card glass-card rounded-3xl border transition-colors duration-300 p-5 sm:p-6 mb-5 relative group ${
        isHighlighted
          ? 'border-[#e04343] ring-4 ring-[#e04343]/30 shadow-[0_0_35px_rgba(224,67,67,0.35)]'
          : 'border-white/15 hover:border-[#e04343]/40'
      }`}
    >
      {/* Pinned Post Badge */}
      {post.pinned && (
        <div className="flex items-center gap-1.5 text-xs font-black text-amber-400 uppercase tracking-widest mb-3 bg-amber-400/10 border border-amber-400/20 px-3 py-1 rounded-full w-fit">
          <Pin size={12} className="rotate-45" />
          <span>{lang === 'ru' ? 'Закрепленный пост' : 'Pinned Post'}</span>
        </div>
      )}

      {/* Post Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <img
              src={post.authorPhoto || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(post.authorName || 'User')}`}
              alt={post.authorName}
              onClick={() => onOpenProfile?.(post.authorId, post.authorName)}
              className="w-11 sm:w-12 h-11 sm:h-12 shrink-0 aspect-square rounded-full border-2 border-white/15 hover:border-[#e04343] cursor-pointer object-cover transition-colors"
            />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                onClick={() => onOpenProfile?.(post.authorId, post.authorName)}
                className="font-black text-white text-sm sm:text-base hover:text-[#e04343] cursor-pointer transition-colors truncate max-w-[200px] sm:max-w-none"
              >
                {post.authorName}
              </span>

              <ShieldCheck size={15} className="text-[#e04343] shrink-0" />

              {post.feeling && (
                <span className="text-xs text-white/60 font-medium">
                  — {post.feeling}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-white/45 mt-0.5">
              <span className="flex items-center gap-1">
                <Clock size={11} />
                <TimeAgo date={post.createdAt} lang={lang} />
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Globe size={11} />
                {lang === 'ru' ? 'Публично' : 'Public'}
              </span>
              {post.category && (
                <>
                  <span>•</span>
                  <span className="px-2.5 py-0.5 rounded-full glass-pill text-white/85 text-[10px] font-black uppercase tracking-wider border border-white/10">
                    {getLocalizedCategory(post.category, lang)}
                  </span>
                </>
              )}
              {post.isEdited && (
                <span className="text-[10px] italic text-white/35">
                  ({t.edited || 'изменено'})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(isAuthor || canModerate) && onEditPost && (
            <button
              type="button"
              onClick={() => onEditPost(post)}
              className="p-2.5 text-white/70 hover:text-sky-300 glass-pill rounded-xl transition-transform active:scale-95 cursor-pointer border border-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center"
              title={lang === 'ru' ? 'Редактировать' : 'Edit Post'}
            >
              <Pencil size={15} />
            </button>
          )}

          {onOpenFullPost && (
            <button
              type="button"
              onClick={() => onOpenFullPost(post)}
              className="p-2.5 text-white/70 hover:text-white glass-pill rounded-xl transition-transform active:scale-95 cursor-pointer border border-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center"
              title={lang === 'ru' ? 'Открыть пост полностью' : 'Open full post'}
            >
              <Maximize2 size={16} />
            </button>
          )}

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className={`p-2.5 rounded-xl glass-pill transition-transform active:scale-95 cursor-pointer border border-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center ${
                menuOpen ? 'text-white bg-white/20 border-white/30' : 'text-white/70 hover:text-white'
              }`}
            >
              <MoreHorizontal size={18} />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-11 w-56 glass-dropdown border border-white/20 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.75)] p-1.5 z-40 space-y-1"
                >
                  {onOpenFullPost && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenFullPost(post);
                        setMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-bold text-white/90 hover:text-white hover:bg-white/12 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Maximize2 size={14} className="text-[#ff4d4d]" />
                      {lang === 'ru' ? 'Открыть полностью' : 'Open full post'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      handleShare();
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-bold text-white/90 hover:text-white hover:bg-white/12 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Share2 size={14} className="text-blue-400" />
                    {lang === 'ru' ? 'Скопировать ссылку' : 'Copy post link'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleToggleSave();
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-bold text-white/90 hover:text-white hover:bg-white/12 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Bookmark size={14} className={isSaved ? 'text-amber-400 fill-amber-400' : 'text-amber-400'} />
                    {isSaved
                      ? (lang === 'ru' ? 'Удалить из закладок' : 'Remove from saved')
                      : (lang === 'ru' ? 'Сохранить в закладки' : 'Save to bookmarks')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportContentToPDF({
                        title: post.title || 'Пост Ахи',
                        author: post.authorName,
                        createdAt: post.createdAt,
                        contentHtml: `<p style="white-space: pre-wrap;">${post.content}</p>`,
                        mediaUrl: post.imageUrl,
                        sectionName: lang === 'ru' ? 'Публикация' : 'Post',
                        lang
                      });
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-bold text-white/90 hover:text-white hover:bg-white/12 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <FileDown size={14} className="text-emerald-400" />
                    {lang === 'ru' ? 'Экспорт в PDF' : 'Export to PDF'}
                  </button>

                  {(isAuthor || canModerate) && onEditPost && (
                    <button
                      type="button"
                      onClick={() => {
                        onEditPost(post);
                        setMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-bold text-white/90 hover:text-white hover:bg-white/12 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Pencil size={14} className="text-sky-400" />
                      {lang === 'ru' ? 'Редактировать' : 'Edit Post'}
                    </button>
                  )}

                  {(isAuthor || canModerate) && onDeletePost && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePost(post.id);
                        setMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-bold text-red-400 hover:text-red-300 hover:bg-red-500/20 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                      {lang === 'ru' ? 'Удалить пост' : 'Delete Post'}
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Post Title */}
      {displayTitle && displayTitle !== displayContent && (
        <h3
          onClick={() => onOpenFullPost?.(post)}
          className={`text-lg sm:text-xl font-black text-white tracking-tight mb-2 ${onOpenFullPost ? 'cursor-pointer hover:text-[#ff4d4d] transition-colors' : ''}`}
        >
          {displayTitle}
        </h3>
      )}

      {/* Post Body */}
      {renderedContent && (
        <div className="text-white/90 text-sm sm:text-base leading-relaxed mb-4 break-words">
          <MarkdownRenderer content={renderedContent} />
          {isContentLong && (
            <button
              type="button"
              onClick={() => onOpenFullPost ? onOpenFullPost(post) : setIsExpandedText(!isExpandedText)}
              className="text-[#ff4d4d] font-bold text-xs hover:underline mt-2 inline-block cursor-pointer"
            >
              {isExpandedText ? (lang === 'ru' ? 'Свернуть' : 'Show less') : (lang === 'ru' ? 'Показать полностью...' : 'See more...')}
            </button>
          )}
        </div>
      )}

      {/* Post Media Attachments */}
      {post.imageUrl && (
        <div
          onClick={() => onOpenFullPost?.(post)}
          className={`mb-4 rounded-2xl overflow-hidden glass-panel border border-white/15 relative group/media ${onOpenFullPost ? 'cursor-pointer' : ''}`}
        >
          <MediaViewer
            url={post.imageUrl}
            isProtected={protectedViewFeatureEnabled && post.isProtected !== false}
            title={post.title}
            maxHeight="max-h-[500px]"
            showExpandOverlay={!!onOpenFullPost}
            expandLabel={lang === 'ru' ? 'Нажмите, чтобы открыть полностью' : 'Click to view full post'}
            onOpenFull={() => onOpenFullPost?.(post)}
          />
        </div>
      )}

      {/* Stats Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/55 border-b border-white/10 pb-3 mb-2 px-1">
        <div className="inline-flex items-center gap-1.5 text-white/65">
          <ThumbsUp size={14} className={likeCount > 0 ? 'text-blue-400' : 'text-white/45'} />
          <span className="font-medium tabular-nums">
            {likeCount > 0
              ? (lang === 'ru' ? `Нравится: ${likeCount}` : `${likeCount} likes`)
              : (lang === 'ru' ? 'Будьте первым!' : 'Be the first!')}
          </span>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="hover:text-white hover:underline flex items-center gap-1 cursor-pointer tabular-nums text-white/55 transition-colors"
        >
          <span>{post.shares || 0}</span>
          <span>{lang === 'ru' ? 'репост.' : 'shares'}</span>
        </button>
      </div>

      {/* Main Action Buttons (Default Like + Share + Bookmark) */}
      <div className="flex items-center justify-between gap-2 pt-2 pb-0.5">
        <button
          type="button"
          onClick={handleLikeClick}
          className={`flex-1 min-w-0 min-h-[42px] flex items-center justify-center gap-2 py-2 px-3 rounded-2xl text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer border whitespace-nowrap ${
            hasLiked
              ? 'bg-blue-500/20 text-blue-300 border-blue-400/45 shadow-sm'
              : 'text-white/80 hover:text-white glass-pill hover:bg-white/15 border-white/15'
          }`}
        >
          <ThumbsUp size={15} className={`shrink-0 ${hasLiked ? 'fill-blue-400/30 text-blue-400' : 'text-white/75'}`} />
          <span className="truncate">{lang === 'ru' ? 'Нравится' : 'Like'}</span>
          {likeCount > 0 && (
            <span className="font-mono text-xs tabular-nums opacity-90">{likeCount}</span>
          )}
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="flex-1 min-w-0 min-h-[42px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-2xl text-xs sm:text-sm font-black text-white/80 hover:text-white glass-pill hover:bg-white/15 transition-all active:scale-95 cursor-pointer border border-white/15 whitespace-nowrap"
        >
          <Share2 size={15} className="shrink-0 text-blue-400" />
          <span className="truncate">{lang === 'ru' ? 'Поделиться' : 'Share'}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleSave}
          title={isSaved ? (lang === 'ru' ? 'В закладках' : 'Saved') : (lang === 'ru' ? 'Сохранить' : 'Save')}
          className={`min-h-[42px] min-w-[42px] p-2.5 rounded-2xl text-xs shrink-0 transition-all active:scale-95 cursor-pointer border flex items-center justify-center ${
            isSaved ? 'text-amber-400 bg-amber-400/20 border-amber-400/35' : 'text-white/70 hover:text-white glass-pill hover:bg-white/15 border-white/15'
          }`}
        >
          <Bookmark size={16} className={isSaved ? 'fill-amber-400' : ''} />
        </button>
      </div>
    </div>
  );
});
