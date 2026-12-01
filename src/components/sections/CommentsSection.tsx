import React, { useState, useEffect, useMemo, useRef } from 'react';
import { collection, query, where, orderBy, onSnapshot, addDoc, deleteDoc, doc, updateDoc, increment, arrayUnion, arrayRemove, limit, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../hooks/useAuth';
import { Language, translations } from '../../data/translations';
import { GoogleLoginButton } from '../ui/GoogleLoginButton';
import { handleFirestoreError, OperationType } from '../../utils/errorHandlers';
import { usePerfLogger } from '../../utils/logger';
import {
  Trash2, Send, Heart, Edit2, X, Check, MessageCircle,
  ChevronDown, ChevronUp, Sparkles, Bold, Italic, Code,
  CornerDownRight, Smile, ThumbsUp, Flame, Star, Award,
  MessageSquare, HelpCircle, ArrowUpDown, Clock, Mail, ShieldAlert
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ru, enUS, be, ja, de, fr, zhCN } from 'date-fns/locale';
import { ConfirmModal } from '../ui/ConfirmModal';
import { useLimits } from '../../hooks/useLimits';
import { vercelFallback } from '../../utils/vercelFallback';
import { generatePrefixedId } from '../../utils/idGenerator';
import { sanitizeComment, sanitizePlainText } from '../../utils/sanitizer';
import { motion, AnimatePresence } from 'motion/react';
import { ReactionsBar } from '../ui/ReactionsBar';
import { pickLang } from '../../utils/i18nHelpers';

interface Comment {
  id: string;
  targetId: string;
  parentId?: string | null;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  content: string;
  upvotes?: string[];
  downvotes?: string[];
  isEdited?: boolean;
  createdAt: string;
  reactions?: Record<string, string[]>;
}

interface CommentsSectionProps {
  targetId: string;
  lang: Language;
  lowPerfMode?: boolean;
  role?: 'admin' | 'moderator' | 'user' | 'beta-tester';
}

const locales = {
  ru,
  en: enUS,
  by: be,
  jp: ja,
  de,
  fr,
  zh: zhCN
};

export const CommentsSection: React.FC<CommentsSectionProps> = ({ targetId, lang, lowPerfMode, role }) => {
  const { trackRender } = usePerfLogger('CommentsSection');
  trackRender();

  const { user, loginWithGoogle, isVerified } = useAuth();
  const isModerator = role === 'admin' || role === 'moderator';
  const { checkLimit, incrementUsage } = useLimits();

  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');

  const [authorProfiles, setAuthorProfiles] = useState<Record<string, any>>({});
  const fetchedProfileUidsRef = useRef<Set<string>>(new Set());
  const [activeEmojiPicker, setActiveEmojiPicker] = useState<string | null>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);

  const t = translations[lang];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target as Node)) {
        setActiveEmojiPicker(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedComments(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const MAX_COMMENTS_PER_POST = 50;
  const userCommentCount = user ? comments.filter(c => c.authorUid === user.uid).length : 0;
  const hasReachedLimit = userCommentCount >= MAX_COMMENTS_PER_POST;

  useEffect(() => {
    if (!targetId) return;

    const q = query(
      collection(db, 'comments'),
      where('targetId', '==', targetId),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const commentsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Comment[];
      setComments(commentsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'comments');
    });

    let fallbackInterval: ReturnType<typeof setInterval>;
    const fetchFallback = async () => {
      if (vercelFallback.isAvailable()) {
        try {
          const fallbackData = await vercelFallback.lrange(`comments:${targetId}`, 0, 100);
          if (fallbackData && fallbackData.length > 0) {
            const parsed = fallbackData.map((str: any) => typeof str === 'string' ? JSON.parse(str) : str).reverse() as Comment[];
            setComments(prev => {
              const mapped = new Map([...prev, ...parsed].map(c => [c.id, c]));
              const sorted = Array.from(mapped.values()).sort((a, b) => {
                  const timeA = new Date(a.createdAt).getTime();
                  const timeB = new Date(b.createdAt).getTime();
                  return timeB - timeA;
              });
              return sorted;
            });
          }
        } catch (e) {}
      }
    };

    fetchFallback();
    fallbackInterval = setInterval(fetchFallback, 5000);

    return () => {
      unsubscribe();
      clearInterval(fallbackInterval);
    };
  }, [targetId]);

  // Dynamic profiles fetching via Firestore getDoc with local negative caching
  useEffect(() => {
    if (comments.length === 0) return;
    const uidsToFetch = Array.from(new Set(comments.map(c => c.authorUid))).filter(
      uid => uid && typeof uid === 'string' && uid.trim() !== '' && !authorProfiles[uid] && !fetchedProfileUidsRef.current.has(uid)
    );
    if (uidsToFetch.length === 0) return;

    uidsToFetch.forEach(uid => fetchedProfileUidsRef.current.add(uid));
    let active = true;

    const fallbackName = pickLang(lang, {
      ru: 'Пользователь',
      en: 'User',
      by: 'Карыстальнік',
      de: 'Benutzer',
      fr: 'Utilisateur',
      zh: '用户',
    });
    const fetchProfiles = async () => {
      const entries = await Promise.all(
        uidsToFetch.map(async (uid) => {
          try {
            const snap = await getDoc(doc(db, 'users', uid));
            return [uid, snap.exists() ? snap.data() : { displayName: fallbackName, photoURL: '' }] as const;
          } catch (e) {
            console.error('Error fetching author profile:', e);
            return [uid, { displayName: fallbackName, photoURL: '' }] as const;
          }
        })
      );
      if (active && entries.length > 0) {
        const newProfiles = Object.fromEntries(entries);
        setAuthorProfiles(prev => ({ ...prev, ...newProfiles }));
      } else if (!active) {
        uidsToFetch.forEach(uid => fetchedProfileUidsRef.current.delete(uid));
      }
    };
    fetchProfiles();

    return () => {
      active = false;
    };
  }, [comments, authorProfiles, lang]);

  const handleSubmit = async (e: React.FormEvent, parentId?: string) => {
    e.preventDefault();
    if (!checkLimit('comments_daily')) {
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: 'Вы исчерпали лимит в 50 комментариев за день. Приобретите Aha Premium.',
          en: 'You have reached the daily comment limit of 50. Get Aha Premium.',
          by: 'Вы вычарпалі ліміт у 50 каментарыяў за дзень. Набудзьце Aha Premium.',
          de: 'Tageslimit von 50 Kommentaren erreicht. Hol dir Aha Premium.',
          fr: 'Vous avez atteint la limite quotidienne de 50 commentaires. Passez à Aha Premium.',
          zh: '已达到每日 50 条评论上限。获取 Aha Premium。',
        })
      }));
      return;
    }
    const content = parentId ? replyContent : newComment;
    if (!user || !content.trim() || isSubmitting) return;

    setIsSubmitting(true);
    incrementUsage('comments_daily');
    try {
      const rawPayload = {
        targetId,
        parentId: parentId || null,
        authorUid: user.uid,
        authorName: user.displayName || 'Anonymous',
        authorPhoto: user.photoURL || '',
        content: content.trim(),
        upvotes: [],
        downvotes: [],
        isEdited: false,
        createdAt: new Date().toISOString()
      };

      const payload = sanitizeComment(rawPayload);

      if (vercelFallback.isAvailable()) {
        const commentId = generatePrefixedId('comment') + '_' + user.uid;
        const fullPayload = { ...payload, id: commentId };
        await vercelFallback.lpush(`comments:${targetId}`, JSON.stringify(fullPayload));
        setComments(prev => [fullPayload, ...prev]);
      } else {
        await addDoc(collection(db, 'comments'), payload);
        // Grant XP for posting a comment
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, {
          xp: increment(25) // 25 XP for a comment
        });
      }

      if (parentId) {
        setReplyingTo(null);
        setReplyContent('');
      } else {
        setNewComment('');
      }

      window.dispatchEvent(new CustomEvent('aha_comment_submitted', {
        detail: { targetId, isReply: !!parentId }
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'comments');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !commentToDelete) return;
    try {
      await deleteDoc(doc(db, 'comments', commentToDelete));
      setCommentToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `comments/${commentToDelete}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, parentId?: string) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as any, parentId);
    }
  };

  const handleEdit = (comment: Comment) => {
    setEditingCommentId(comment.id);
    setEditContent(comment.content);
  };

  const handleUpdate = async (commentId: string) => {
    if (!editContent.trim()) return;
    try {
      const cleaned = sanitizePlainText(editContent.trim(), 2000);
      await updateDoc(doc(db, 'comments', commentId), {
        content: cleaned,
        isEdited: true
      });
      setEditingCommentId(null);
      setEditContent('');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `comments/${commentId}`);
    }
  };

  const handleVote = async (comment: Comment, type: 'up' | 'down') => {
    if (!user) return;

    const commentRef = doc(db, 'comments', comment.id);
    const authorRef = doc(db, 'users', comment.authorUid);

    const upvotes = comment.upvotes || [];
    const downvotes = comment.downvotes || [];

    const hasUpvoted = upvotes.includes(user.uid);
    const hasDownvoted = downvotes.includes(user.uid);

    try {
      let repChange = 0;

      if (type === 'up') {
        if (hasUpvoted) {
          await updateDoc(commentRef, { upvotes: arrayRemove(user.uid) });
          repChange = -1;
        } else {
          const updates: any = { upvotes: arrayUnion(user.uid) };
          if (hasDownvoted) {
            updates.downvotes = arrayRemove(user.uid);
            repChange = 2;
          } else {
            repChange = 1;
          }
          await updateDoc(commentRef, updates);
        }
      } else {
        if (hasDownvoted) {
          await updateDoc(commentRef, { downvotes: arrayRemove(user.uid) });
          repChange = 1;
        } else {
          const updates: any = { downvotes: arrayUnion(user.uid) };
          if (hasUpvoted) {
            updates.upvotes = arrayRemove(user.uid);
            repChange = -2;
          } else {
            repChange = -1;
          }
          await updateDoc(commentRef, updates);
        }
      }

      if (repChange !== 0 && comment.authorUid !== user.uid) {
        await updateDoc(authorRef, {
          reputation: increment(repChange),
          xp: increment(repChange * 10)
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `comments/${comment.id}`);
    }
  };

  // Reactions engine
  const handleReaction = async (commentId: string, emoji: string) => {
    if (!user) return;

    const commentRef = doc(db, 'comments', commentId);
    const comment = comments.find(c => c.id === commentId);
    if (!comment) return;

    const reactions = comment.reactions || {};
    const currentUsers = reactions[emoji] || [];
    const hasReacted = currentUsers.includes(user.uid);

    let updatedUsers;
    if (hasReacted) {
      updatedUsers = currentUsers.filter(uid => uid !== user.uid);
    } else {
      updatedUsers = [...currentUsers, user.uid];
    }

    const updatedReactions = {
      ...reactions,
      [emoji]: updatedUsers
    };

    if (updatedUsers.length === 0) {
      delete updatedReactions[emoji];
    }

    try {
      await updateDoc(commentRef, {
        reactions: updatedReactions
      });
      setActiveEmojiPicker(null);
    } catch (error) {
      console.error("Error updating reaction:", error);
    }
  };

  // Helper text formatters
  const formatCommentText = (text: string) => {
    const regex = /(@\w+|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
    const match = text.match(regex);
    if (!match) return text;

    const formatted: React.ReactNode[] = [];
    text.split(regex).forEach((part, i) => {
      if (part.startsWith('@')) {
        formatted.push(
          <span key={i} className="text-[#ff4d4d] font-bold bg-[#ff4d4d]/10 px-1.5 py-0.5 rounded-md text-[11px] sm:text-xs tracking-wide border border-[#ff4d4d]/20">
            {part}
          </span>
        );
      } else if (part.startsWith('**') && part.endsWith('**')) {
        formatted.push(
          <strong key={i} className="text-white font-extrabold">
            {part.slice(2, -2)}
          </strong>
        );
      } else if (part.startsWith('*') && part.endsWith('*')) {
        formatted.push(
          <em key={i} className="text-white/80 italic">
            {part.slice(1, -1)}
          </em>
        );
      } else if (part.startsWith('`') && part.endsWith('`')) {
        formatted.push(
          <code key={i} className="glass-panel border border-white/15 px-1.5 py-0.5 rounded-md text-xs text-[#ff4d4d] font-mono">
            {part.slice(1, -1)}
          </code>
        );
      } else {
        formatted.push(part);
      }
    });

    return formatted;
  };

  const insertTextFormat = (type: 'bold' | 'italic' | 'code', isReply = false) => {
    const textToModify = isReply ? replyContent : newComment;
    const setFunc = isReply ? setReplyContent : setNewComment;

    let formattedText = '';
    if (type === 'bold') {
      formattedText = `**${pickLang(lang, { ru: 'жирный', en: 'bold', by: 'тлусты', de: 'fett', fr: 'gras', zh: '粗体' })}**`;
    } else if (type === 'italic') {
      formattedText = `*${pickLang(lang, { ru: 'курсив', en: 'italic', by: 'курсіў', de: 'kursiv', fr: 'italique', zh: '斜体' })}*`;
    } else if (type === 'code') {
      formattedText = `\`${pickLang(lang, { ru: 'код', en: 'code', by: 'код', de: 'Code', fr: 'code', zh: '代码' })}\``;
    }

    setFunc(textToModify + formattedText);
  };

  const insertEmoji = (emoji: string, isReply = false) => {
    const textToModify = isReply ? replyContent : newComment;
    const setFunc = isReply ? setReplyContent : setNewComment;
    setFunc(textToModify + emoji);
  };

  const handleProfileClick = (comment: Comment) => {
    const profile = authorProfiles[comment.authorUid];
    window.dispatchEvent(new CustomEvent('openProfile', {
      detail: {
        uid: comment.authorUid,
        displayName: profile?.displayName || comment.authorName,
        photoURL: profile?.photoURL || comment.authorPhoto,
        role: profile?.role || 'user'
      }
    }));
  };

  const repliesMap = useMemo(() => {
    const map: Record<string, Comment[]> = {};
    comments.forEach(c => {
      if (c.parentId) {
        if (!map[c.parentId]) map[c.parentId] = [];
        map[c.parentId].push(c);
      }
    });

    Object.keys(map).forEach(parentId => {
      map[parentId].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    });
    return map;
  }, [comments]);

  const topLevelComments = useMemo(() => {
    const raw = comments.filter(c => !c.parentId);
    if (sortBy === 'popular') {
      return [...raw].sort((a, b) => {
        const scoreA = (a.upvotes || []).length - (a.downvotes || []).length;
        const scoreB = (b.upvotes || []).length - (b.downvotes || []).length;
        return scoreB - scoreA;
      });
    }
    return raw;
  }, [comments, sortBy]);

  const renderCommentContent = (comment: Comment, isReply = false) => {
    const isExpanded = expandedComments[comment.id];
    const isLong = comment.content.length > 250;
    const upvotesCount = (comment.upvotes || []).length;
    const downvotesCount = (comment.downvotes || []).length;
    const score = upvotesCount - downvotesCount;
    const hasUpvoted = user && (comment.upvotes || []).includes(user.uid);
    const hasDownvoted = user && (comment.downvotes || []).includes(user.uid);

    const profile = authorProfiles[comment.authorUid];
    const userRole = profile?.role || 'user';
    const isPremiumUser = profile?.isPremium || false;
    const userLevel = profile?.xp ? Math.floor(profile.xp / 1000) + 1 : 1;
    const userRep = profile?.reputation || 0;

    const getRoleDisplay = () => {
      if (userRole === 'admin') {
        return (
          <span className="bg-red-500/20 text-red-400 text-[9px] font-black tracking-widest uppercase px-2 py-0.5 rounded-full border border-red-500/30 flex items-center gap-1 shadow-[0_0_10px_rgba(239,68,68,0.2)]">
            <Award size={10} className="shrink-0" />
            Admin
          </span>
        );
      }
      if (userRole === 'moderator') {
        return (
          <span className="bg-violet-500/20 text-violet-400 text-[9px] font-black tracking-widest uppercase px-2 py-0.5 rounded-full border border-violet-500/30 flex items-center gap-1">
            <Flame size={10} className="shrink-0" />
            Mod
          </span>
        );
      }
      if (userRole === 'beta-tester') {
        return (
          <span className="bg-blue-500/20 text-blue-400 text-[9px] font-black tracking-widest uppercase px-2 py-0.5 rounded-full border border-blue-500/30 flex items-center gap-1">
            <Star size={10} className="shrink-0" />
            Tester
          </span>
        );
      }
      return null;
    };

    return (
      <motion.div
        layout
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        key={comment.id}
        className="flex gap-3 sm:gap-4 group mt-6 glass-card border border-white/15 p-4 sm:p-5 rounded-3xl hover:border-[#ff4d4d]/35 transition-all shadow-md relative"
      >
        <button
          onClick={() => handleProfileClick(comment)}
          className="relative shrink-0 hover:scale-110 active:scale-95 transition-transform h-fit mt-1"
        >
          <img
            src={profile?.photoURL || comment.authorPhoto || `https://ui-avatars.com/api/?name=${encodeURIComponent(comment.authorName)}&background=18181b&color=fff&size=${lowPerfMode ? '32' : '64'}`}
            alt={comment.authorName}
            loading="lazy"
            className={`w-11 h-11 shrink-0 aspect-square rounded-2xl border-2 ${isPremiumUser ? 'border-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.3)]' : 'border-white/20'} object-cover shadow-lg group-hover:border-[#ff4d4d] transition-all`}
          />
          {profile?.lastSeen && (Date.now() - new Date(profile.lastSeen).getTime() < 3 * 60 * 1000) && (
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-zinc-950 rounded-full shadow-lg" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="py-2.5 transition-all relative overflow-hidden">
            {/* Background premium aura */}
            {isPremiumUser && (
              <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 blur-xl pointer-events-none rounded-full" />
            )}

            <div className="flex flex-col gap-1 mb-3 pr-16 relative">
              <div className="flex items-center flex-wrap gap-2">
                <button
                  onClick={() => handleProfileClick(comment)}
                  className="font-black text-white text-sm uppercase tracking-wider hover:text-[#ff4d4d] transition-colors text-left"
                >
                  {profile?.displayName || comment.authorName}
                </button>

                {/* Custom badges */}
                {getRoleDisplay()}
                {isPremiumUser && (
                  <span className="bg-amber-500/20 text-amber-400 text-[9px] font-black tracking-widest uppercase px-2 py-0.5 rounded-full border border-amber-500/30 flex items-center gap-1 shadow-[0_0_10px_rgba(251,191,36,0.2)]">
                    <Sparkles size={10} className="shrink-0" />
                    Premium
                  </span>
                )}

                {/* Level / Rep */}
                <span className="text-[10px] font-mono text-gray-500">
                  Lvl {userLevel}
                </span>
                <span className="text-[10px] font-mono text-green-500/80">
                  +{userRep} rep
                </span>
              </div>

              <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">
                {formatDistanceToNow(new Date(comment.createdAt), {
                  addSuffix: true,
                  locale: locales[lang] || locales.en
                })}
                {comment.isEdited && (
                  <span className="ml-1 italic text-amber-400 opacity-75">
                    ({t.edited || pickLang(lang, { ru: 'изменено', en: 'edited', by: 'зменена', de: 'bearbeitet', fr: 'modifié', zh: '已编辑' })})
                  </span>
                )}
              </span>

              {/* Edit/Delete menus */}
              <div className="absolute top-0 right-0 flex items-center gap-1 opacity-60 hover:opacity-100 transition-opacity">
                {user && (user.uid === comment.authorUid || isModerator) && (
                  <>
                    {user.uid === comment.authorUid && (
                      <button
                        onClick={() => handleEdit(comment)}
                        className="p-1.5 glass-pill text-white/60 hover:text-white hover:bg-[#ff4d4d] rounded-lg transition-all border border-white/15 cursor-pointer"
                        title={t.edit || pickLang(lang, { ru: 'Редактировать', en: 'Edit', by: 'Рэдагаваць', de: 'Bearbeiten', fr: 'Modifier', zh: '编辑' })}
                      >
                        <Edit2 size={11} />
                      </button>
                    )}
                    <button
                      onClick={() => setCommentToDelete(comment.id)}
                      className="p-1.5 glass-pill text-white/60 hover:text-white hover:bg-red-500 rounded-lg transition-all border border-white/15 cursor-pointer"
                      title={t.delete || pickLang(lang, { ru: 'Удалить', en: 'Delete', by: 'Выдаліць', de: 'Löschen', fr: 'Supprimer', zh: '删除' })}
                    >
                      <Trash2 size={11} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {editingCommentId === comment.id ? (
              <div className="mt-2">
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full glass-input border border-white/15 rounded-2xl p-4 text-sm text-white/90 focus:outline-none focus:border-[#ff4d4d]/50 resize-none min-h-[100px] font-medium"
                />
                <div className="flex justify-end gap-2 mt-3">
                  <button
                    onClick={() => setEditingCommentId(null)}
                    className="px-4 py-2 glass-pill text-white/60 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest border border-white/15 transition-all cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    onClick={() => handleUpdate(comment.id)}
                    className="px-4 py-2 bg-[#ff4d4d] text-white hover:bg-white hover:text-zinc-950 rounded-xl text-[10px] font-black uppercase tracking-widest border border-white/20 transition-all shadow-[0_0_15px_rgba(255,77,77,0.3)] cursor-pointer"
                  >
                    {t.saveBtn || "Save"}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className={`text-sm text-white/90 whitespace-pre-wrap break-words leading-relaxed font-medium ${!isExpanded && isLong ? 'line-clamp-4' : ''}`}>
                  {formatCommentText(comment.content)}
                </p>
                {isLong && (
                  <button
                    onClick={() => toggleExpand(comment.id)}
                    className="text-[#ff4d4d] text-[10px] mt-2 hover:text-white focus:outline-none font-black uppercase tracking-widest flex items-center gap-1 transition-colors"
                  >
                    {isExpanded ? (
                      <>
                        {t.showLess || pickLang(lang, { ru: 'Свернуть', en: 'Show less', by: 'Згарнуць', de: 'Weniger anzeigen', fr: 'Réduire', zh: '收起' })}
                        <ChevronUp size={12} />
                      </>
                    ) : (
                      <>
                        {t.showMore || pickLang(lang, { ru: 'Читать далее', en: 'Read more', by: 'Чытаць далей', de: 'Mehr lesen', fr: 'Lire la suite', zh: '展开' })}
                        <ChevronDown size={12} />
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Actions bottom footer */}
            <div className="mt-3 flex items-center justify-between flex-wrap gap-2.5 pt-2 border-t border-white/10">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1 glass-panel p-1 rounded-xl border border-white/15">
                  <button
                    onClick={() => handleVote(comment, 'up')}
                    disabled={!user}
                    className={`p-1.5 rounded-lg transition-all ${hasUpvoted ? 'text-emerald-400 bg-emerald-500/15' : 'text-white/40 hover:text-emerald-400 hover:bg-emerald-500/10'}`}
                  >
                    <ChevronUp size={16} />
                  </button>
                  <span className={`text-xs font-black px-1.5 min-w-[1.5rem] text-center font-mono ${score > 0 ? 'text-emerald-400' : score < 0 ? 'text-rose-400' : 'text-white/40'}`}>
                    {score > 0 ? `+${score}` : score}
                  </span>
                  <button
                    onClick={() => handleVote(comment, 'down')}
                    disabled={!user}
                    className={`p-1.5 rounded-lg transition-all ${hasDownvoted ? 'text-rose-400 bg-rose-500/15' : 'text-white/40 hover:text-rose-400 hover:bg-rose-500/10'}`}
                  >
                    <ChevronDown size={16} />
                  </button>
                </div>

                {/* Live reactions on comment */}
                <div className="scale-90 origin-left">
                  <ReactionsBar targetId={comment.id} lang={lang} collectionName="commentReactions" />
                </div>
              </div>

              {user && isVerified && (
                <button
                  onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                  className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-white/50 hover:text-[#e04343] transition-all px-3 py-1.5 rounded-xl hover:bg-[#e04343]/10 border border-transparent hover:border-[#e04343]/30"
                >
                  <CornerDownRight size={13} className="opacity-80" />
                  {t.reply || pickLang(lang, { ru: 'Ответить', en: 'Reply', by: 'Адказаць', de: 'Antworten', fr: 'Répondre', zh: '回复' })}
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  const renderCommentTree = (parentId: string | null = null, depth: number = 0) => {
    const commentsAtLevel = parentId ? (repliesMap[parentId] || []) : topLevelComments;

    if (commentsAtLevel.length === 0) return null;

    // Do not indent recursively. Only indent the first reply level (depth === 1).
    // Deeper levels (depth > 1) stack straight down with a thin indicator line but no extra margin.
    const indentClass = depth === 1
      ? 'ml-3 sm:ml-8 mt-3 border-l-2 border-white/15 pl-3 sm:pl-6'
      : depth > 1
        ? 'mt-3 border-l-2 border-white/10 pl-3 sm:pl-4'
        : '';

    return (
      <div className={`space-y-4 ${indentClass}`}>
        {commentsAtLevel.map(comment => (
          <div key={comment.id} className="space-y-3">
            {renderCommentContent(comment, depth > 0)}

            {/* Recursive Replies */}
            {renderCommentTree(comment.id, depth + 1)}

            {/* Reply Input Drawer */}
            {replyingTo === comment.id && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className={`mt-3 ${depth === 0 ? 'ml-3 sm:ml-8 pl-3 sm:pl-6 border-l-2 border-white/15' : ''}`}
              >
                <form onSubmit={(e) => handleSubmit(e, comment.id)} className="space-y-2.5">
                  <div className="relative group">
                    <textarea
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, comment.id)}
                      placeholder={pickLang(lang, {
                        ru: 'Написать ответ... (Enter для отправки)',
                        en: 'Write a reply... (Enter to send)',
                        by: 'Напісаць адказ... (Enter для адпраўкі)',
                        de: 'Antwort schreiben... (Enter zum Senden)',
                        fr: 'Écrire une réponse... (Entrée pour envoyer)',
                        zh: '写下回复...（按 Enter 发送）',
                      })}
                      className="w-full glass-input border border-white/15 rounded-2xl p-4 pr-14 text-white/90 focus:outline-none focus:border-[#e04343]/60 transition-all resize-none min-h-[100px] text-sm font-medium"
                      maxLength={1000}
                    />
                    <button
                      type="submit"
                      disabled={!replyContent.trim() || isSubmitting}
                      className="absolute bottom-4 right-4 p-2.5 bg-[#e04343] text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#ff5252] hover:scale-105 active:scale-95 transition-all shadow-[0_0_15px_rgba(224,67,67,0.3)] border border-white/10 cursor-pointer"
                    >
                      <Send size={14} />
                    </button>
                  </div>

                  {/* Toolbar inside reply form */}
                  <div className="flex justify-between items-center glass-panel px-3 py-2 rounded-xl border border-white/15">
                    <div className="flex gap-1 items-center">
                      <button
                        type="button"
                        onClick={() => insertTextFormat('bold', true)}
                        className="p-1.5 text-white/50 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
                        title={pickLang(lang, { ru: 'Жирный (**текст**)', en: 'Bold (**text**)', by: 'Тлусты (**тэкст**)', de: 'Fett (**Text**)', fr: 'Gras (**texte**)', zh: '粗体 (**文本**)' })}
                      >
                        <Bold size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertTextFormat('italic', true)}
                        className="p-1.5 text-white/50 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
                        title={pickLang(lang, { ru: 'Курсив (*текст*)', en: 'Italic (*text*)', by: 'Курсіў (*тэкст*)', de: 'Kursiv (*Text*)', fr: 'Italique (*texte*)', zh: '斜体 (*文本*)' })}
                      >
                        <Italic size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertTextFormat('code', true)}
                        className="p-1.5 text-white/50 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
                        title={pickLang(lang, { ru: 'Код (`код`)', en: 'Code block (`code`)', by: 'Код (`код`)', de: 'Codeblock (`code`)', fr: 'Bloc de code (`code`)', zh: '代码块 (`code`)' })}
                      >
                        <Code size={13} />
                      </button>
                    </div>
                  </div>
                </form>
              </motion.div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="mt-12 pt-12 border-t border-white/10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 flex-wrap">
        <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight uppercase flex items-center gap-3">
          <MessageSquare className="text-[#e04343] shrink-0" size={26} />
          <span>{t.comments || pickLang(lang, { ru: 'Комментарии', en: 'Comments', by: 'Каментарыі', de: 'Kommentare', fr: 'Commentaires', zh: '评论' })}</span>
          <span className="bg-[#e04343]/15 text-[#ff6b6b] text-sm px-3 py-0.5 rounded-xl border border-[#e04343]/30 font-mono font-bold tabular-nums">
            {comments.length}
          </span>
        </h3>

        {/* Sorting Tabs */}
        <div className="flex items-center gap-1.5 glass-panel border border-white/15 p-1 rounded-2xl w-fit flex-wrap">
          <button
            onClick={() => setSortBy('newest')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer ${
              sortBy === 'newest'
                ? 'bg-[#e04343] text-white shadow-md'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Clock size={11} />
            {pickLang(lang, { ru: 'Новые', en: 'Newest', by: 'Новыя', de: 'Neueste', fr: 'Récents', zh: '最新' })}
          </button>
          <button
            onClick={() => setSortBy('popular')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer ${
              sortBy === 'popular'
                ? 'bg-[#e04343] text-white shadow-md'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <ArrowUpDown size={11} />
            {pickLang(lang, { ru: 'Популярные', en: 'Top', by: 'Папулярныя', de: 'Beliebt', fr: 'Populaires', zh: '热门' })}
          </button>
        </div>
      </div>

      {user ? (
        <div className="mb-10 relative overflow-hidden rounded-3xl border border-white/15 glass-card">
          {!isVerified && (
            <div className="absolute inset-0 bg-zinc-950/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-6 text-center">
              <ShieldAlert size={34} className="text-[#e04343] mb-2" />
              <h5 className="text-white font-black uppercase tracking-wider text-xs mb-1">
                {pickLang(lang, {
                  ru: 'Требуется верификация аккаунта',
                  en: 'Account Verification Required',
                  by: 'Патрабуецца верыфікацыя акаўнта',
                  de: 'Kontoverifizierung erforderlich',
                  fr: 'Vérification du compte requise',
                  zh: '需要验证账号',
                })}
              </h5>
              <p className="text-white/60 text-[10px] font-bold uppercase tracking-wider max-w-sm mb-1 leading-relaxed">
                {pickLang(lang, {
                  ru: 'Для предотвращения спама и защиты сервиса, писать комментарии могут только подтвержденные пользователи.',
                  en: 'To prevent spam and keep the service safe, commenting is restricted to approved members.',
                  by: 'Для прадухілення спаму і абароны сэрвісу пісаць каментарыі могуць толькі пацверджаныя карыстальнікі.',
                  de: 'Zum Schutz vor Spam können nur verifizierte Mitglieder Kommentare schreiben.',
                  fr: 'Pour éviter le spam, seuls les membres vérifiés peuvent commenter.',
                  zh: '为防止垃圾信息并保障安全，仅已认证用户可发表评论。',
                })}
              </p>
              <p className="text-amber-400 text-[9px] font-bold uppercase tracking-wider">
                {pickLang(lang, {
                  ru: 'Обратитесь к администратору или модератору',
                  en: 'Please contact an administrator or moderator',
                  by: 'Звярніцеся да адміністратара або мадэратара',
                  de: 'Bitte wenden Sie sich an einen Administrator oder Moderator',
                  fr: 'Veuillez contacter un administrateur ou un modérateur',
                  zh: '请联系管理员或版主',
                })}
              </p>
            </div>
          )}
          <div className="p-4 sm:p-5 space-y-3">
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="relative group">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={hasReachedLimit ? (t.commentLimitReached || pickLang(lang, {
                    ru: 'Вы достигли лимита комментариев',
                    en: 'You have reached the comment limit',
                    by: 'Вы дасягнулі ліміту каментарыяў',
                    de: 'Kommentarlimit erreicht',
                    fr: 'Limite de commentaires atteinte',
                    zh: '您已达到评论上限',
                  })) : (t.writeComment || pickLang(lang, {
                    ru: 'Написать комментарий... (Enter для отправки)',
                    en: 'Write a comment... (Enter to send)',
                    by: 'Напісаць каментарый... (Enter для адпраўкі)',
                    de: 'Kommentar schreiben... (Enter zum Senden)',
                    fr: 'Écrire un commentaire... (Entrée pour envoyer)',
                    zh: '写下评论...（按 Enter 发送）',
                  }))}
                  className={`w-full glass-input border border-white/15 rounded-2xl p-4 sm:p-5 pr-16 text-white/90 focus:outline-none focus:border-[#e04343]/60 transition-all resize-none min-h-[120px] text-sm font-medium ${hasReachedLimit ? 'opacity-50 cursor-not-allowed' : ''}`}
                  maxLength={2000}
                  disabled={hasReachedLimit}
                />
                <button
                  type="submit"
                  disabled={!newComment.trim() || isSubmitting || hasReachedLimit}
                  className="absolute bottom-5 right-5 p-3 bg-[#e04343] text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#ff5252] hover:scale-105 active:scale-95 transition-all shadow-[0_0_15px_rgba(224,67,67,0.3)] border border-white/10 cursor-pointer"
                >
                  <Send size={16} />
                </button>
              </div>

            {/* Input helpers and toolbars */}
            {!hasReachedLimit && (
              <div className="flex items-center justify-between glass-panel border border-white/15 px-4 py-2.5 rounded-xl">
                <div className="flex gap-1.5 items-center flex-wrap">
                  <span className="text-[10px] font-black uppercase text-white/40 tracking-wider mr-1">
                    {pickLang(lang, { ru: 'Формат:', en: 'Format:', by: 'Фармат:', de: 'Format:', fr: 'Format :', zh: '格式：' })}
                  </span>
                  <button
                    type="button"
                    onClick={() => insertTextFormat('bold')}
                    className="p-1.5 text-white/60 hover:text-white rounded-lg glass-pill border border-white/15 hover:border-white/30 transition-all cursor-pointer"
                    title={pickLang(lang, { ru: 'Жирный (**текст**)', en: 'Bold (**text**)', by: 'Тлусты (**тэкст**)', de: 'Fett (**Text**)', fr: 'Gras (**texte**)', zh: '粗体 (**文本**)' })}
                  >
                    <Bold size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTextFormat('italic')}
                    className="p-1.5 text-white/60 hover:text-white rounded-lg glass-pill border border-white/15 hover:border-white/30 transition-all cursor-pointer"
                    title={pickLang(lang, { ru: 'Курсив (*текст*)', en: 'Italic (*text*)', by: 'Курсіў (*тэкст*)', de: 'Kursiv (*Text*)', fr: 'Italique (*texte*)', zh: '斜体 (*文本*)' })}
                  >
                    <Italic size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTextFormat('code')}
                    className="p-1.5 text-white/60 hover:text-white rounded-lg glass-pill border border-white/15 hover:border-white/30 transition-all cursor-pointer"
                    title={pickLang(lang, { ru: 'Код (`код`)', en: 'Inline Code (`code`)', by: 'Код (`код`)', de: 'Inline-Code (`code`)', fr: 'Code en ligne (`code`)', zh: '行内代码 (`code`)' })}
                  >
                    <Code size={13} />
                  </button>
                </div>
              </div>
            )}
          </form>

          {hasReachedLimit && (
            <p className="text-rose-400 text-[10px] mt-2 font-black uppercase tracking-widest">{t.commentLimitReached || "You have reached the comment limit (max 5) for this post."}</p>
          )}
          </div>
        </div>
      ) : (
        <div className="glass-island p-8 sm:p-10 text-center mb-10 shadow-2xl max-w-xl mx-auto border border-white/15 backdrop-blur-2xl">
          <div className="w-14 h-14 rounded-3xl glass-pill border border-white/20 flex items-center justify-center mx-auto mb-4 text-[#ff4d4d] shadow-lg">
            <MessageSquare size={26} />
          </div>
          <h4 className="text-xl font-black text-white uppercase tracking-wider mb-2">
            {pickLang(lang, {
              ru: 'Авторизация',
              en: 'Authorization',
              by: 'Аўтарызацыя',
              de: 'Autorisierung',
              fr: 'Connexion',
              zh: '登录授权',
            })}
          </h4>
          <p className="text-white/70 mb-6 font-bold uppercase tracking-wider text-xs max-w-sm mx-auto leading-relaxed">
            {t.loginToComment || pickLang(lang, {
              ru: 'Войдите, чтобы оставить комментарий',
              en: 'Log in to leave a comment',
              by: 'Увайдзіце, каб пакінуць каментарый',
              de: 'Melden Sie sich an, um zu kommentieren',
              fr: 'Connectez-vous pour laisser un commentaire',
              zh: '登录后发表评论',
            })}
          </p>
          <div className="flex flex-col sm:flex-row gap-3.5 items-center justify-center w-full max-w-md mx-auto">
            <GoogleLoginButton lang={lang} className="w-full sm:w-auto" size="md" />
            <button
              onClick={() => window.dispatchEvent(new Event('openEmailLogin'))}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 glass-pill border border-white/20 text-white rounded-2xl font-black uppercase tracking-wider text-xs hover:bg-white/15 hover:border-white/40 transition-all active:scale-95 shadow-xl cursor-pointer"
            >
              <Mail size={15} />
              {pickLang(lang, {
                ru: 'Зарегистрироваться через почту',
                en: 'Register via email',
                by: 'Зарэгістравацца праз пошту',
                de: 'Per E-Mail registrieren',
                fr: 'S’inscrire par e-mail',
                zh: '通过邮箱注册',
              })}
            </button>
          </div>
        </div>
      )}

      {/* Dynamic comments render lists */}
      <div className="space-y-6 pb-24">
        {comments.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-20 glass-card border border-white/15 rounded-3xl"
          >
            <MessageSquare size={48} className="mx-auto text-white/15 mb-4" />
            <h4 className="text-white font-black uppercase tracking-widest text-sm mb-2">
              {pickLang(lang, {
                ru: 'Здесь пока пусто',
                en: 'No comments yet',
                by: 'Тут пакуль пуста',
                de: 'Noch keine Kommentare',
                fr: 'Aucun commentaire',
                zh: '暂无评论',
              })}
            </h4>
            <p className="text-gray-400 text-xs max-w-sm mx-auto leading-relaxed px-4">
              {pickLang(lang, {
                ru: 'Будьте первым, кто оставит здесь своё мнение и запустит обсуждение!',
                en: 'Be the first to share your thoughts and start the conversation!',
                by: 'Будзьце першым, хто пакіне тут сваё меркаванне і пачне абмеркаванне!',
                de: 'Teile als Erster deine Gedanken und starte die Diskussion!',
                fr: 'Soyez le premier à donner votre avis et lancer la discussion !',
                zh: '成为第一个发表观点并开启讨论的人！',
              })}
            </p>
          </motion.div>
        ) : (
          <AnimatePresence mode="popLayout">
            {renderCommentTree(null, 0)}
          </AnimatePresence>
        )}
      </div>

      <ConfirmModal
        isOpen={!!commentToDelete}
        onClose={() => setCommentToDelete(null)}
        onConfirm={handleDelete}
        title={t.confirmDeleteTitle || "Delete Comment"}
        message={t.confirmDeleteMessage || "Are you sure you want to delete this comment? This action cannot be undone."}
        confirmText={t.delete || "Delete"}
        cancelText={t.cancelBtn || "Cancel"}
        isDestructive={true}
      />
    </div>
  );
};
