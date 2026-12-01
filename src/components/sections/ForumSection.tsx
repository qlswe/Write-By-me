import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Search,
  ShieldCheck,
  Cpu,
  ShieldAlert,
  Sparkles,
  Flame,
  Lightbulb,
  Laugh,
  Ticket,
  Shield,
  Check,
  X,
  Camera,
  Link as LinkIcon,
  Smile,
} from 'lucide-react';
import { Language } from '../../data/translations';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';
import { useAuth } from '../../hooks/useAuth';
import { db } from '../../firebase';
import {
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  doc,
  serverTimestamp,
  updateDoc,
  deleteDoc,
  deleteField,
  limit
} from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../../utils/errorHandlers';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ModalPortal } from '../ui/ModalPortal';
import { StoriesBar } from '../feed/StoriesBar';
import { FacebookPostCreator } from '../feed/FacebookPostCreator';
import { notifyPostReaction } from '../../utils/notificationService';
import { FacebookPostCard, PostData } from '../feed/FacebookPostCard';
import { PostDetailModal } from '../feed/PostDetailModal';
import { PromoSection } from './PromoSection';
import { safeStorage } from '../../utils/securityStorage';
import { MarkdownEditorToolbar } from '../ui/MarkdownEditorToolbar';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';
import { MediaViewer } from '../ui/MediaViewer';
import { uploadMediaFile, compressImageBase64 } from '../../utils/mediaUploader';
import { sanitizePlainText, sanitizeMarkdownText } from '../../utils/sanitizer';

interface ForumSectionProps {
  lang: Language;
  role?: 'admin' | 'moderator' | 'user' | 'beta-tester';
  lowPerfMode?: boolean;
  events?: any[];
  promoCodes?: any[];
  handleCopy?: (text: string) => void;
  onEditEvent?: any;
  onCreateEvent?: any;
  onEditPromo?: (promo: any) => void;
  onCreatePromo?: () => void;
}

const POST_CATEGORIES = [
  { id: 'general', labels: { ru: '💬 Всеобщий', en: '💬 General', by: '💬 Агульны', de: '💬 Allgemein', fr: '💬 Général', zh: '💬 综合' } },
  { id: 'theories', labels: { ru: '💡 Теории', en: '💡 Theories', by: '💡 Тэорыі', de: '💡 Theorien', fr: '💡 Théories', zh: '💡 理论' } },
  { id: 'memes', labels: { ru: '🎭 Мемы и Аха', en: '🎭 Memes & Aha', by: '🎭 Мемы і Аха', de: '🎭 Memes & Aha', fr: '🎭 Mèmes & Aha', zh: '🎭 梗图与阿哈' } },
  { id: 'events', labels: { ru: '🎉 Ивенты', en: '🎉 Events', by: '🎉 Падзеі', de: '🎉 Events', fr: '🎉 Événements', zh: '🎉 活动' } },
  { id: 'art', labels: { ru: '🎨 Творчество', en: '🎨 Fan Art', by: '🎨 Творчасць', de: '🎨 Fankunst', fr: '🎨 Créations', zh: '🎨 创作' } },
  { id: 'guides', labels: { ru: '📖 Гайды', en: '📖 Guides', by: '📖 Гайды', de: '📖 Guides', fr: '📖 Guides', zh: '📖 攻略' } },
];

const FEELING_OPTIONS = [
  { emoji: '🎭', labels: { ru: 'веселится с Ахой', en: 'feeling joyful with Aha', by: 'весяліцца з Ахай', de: 'hat Spaß mit Aha', fr: "s'amuse avec Aha", zh: '正与阿哈同乐' } },
  { emoji: '💡', labels: { ru: 'размышляет над лором', en: 'pondering deep lore', by: 'разважае над лорам', de: 'grübelt über Lore', fr: 'réfléchit au lore', zh: '思考设定细节' } },
  { emoji: '🔥', labels: { ru: 'горит азартом круток', en: 'hyped for warps', by: 'гарыць азартам крутак', de: 'im Pull-Fieber', fr: 'en feu pour les tirages', zh: '沉迷跃迁抽卡' } },
  { emoji: '☕', labels: { ru: 'отдыхает на Экспрессе', en: 'chilling on Express', by: 'адпачывае на Экспрэсе', de: 'chillt im Express', fr: "se détend sur l'Express", zh: '在列车休息' } },
  { emoji: '🎉', labels: { ru: 'празднует победу', en: 'celebrating victory', by: 'святкуе перамогу', de: 'feiert den Sieg', fr: 'fête la victoire', zh: '庆祝胜利' } },
  { emoji: '🚀', labels: { ru: 'бороздит космос', en: 'exploring cosmos', by: 'барозніць космас', de: 'erkundet den Kosmos', fr: 'explore le cosmos', zh: '漫游星海' } },
  { emoji: '🎮', labels: { ru: 'проходит Виртуальную Вселенную', en: 'clearing Simulated Universe', by: 'праходзіць Віртуальны Сусвет', de: 'spielt die Simulierte Welt', fr: 'explore l’Univers Simulé', zh: '挑战模拟宇宙' } },
  { emoji: '✨', labels: { ru: 'творит шедевр', en: 'creating art', by: 'стварае шэдэўр', de: 'erschafft ein Meisterwerk', fr: 'crée un chef-d’œuvre', zh: '创作佳作' } },
];

export const ForumSection: React.FC<ForumSectionProps> = ({
  lang,
  role,
  events = [],
  promoCodes = [],
  handleCopy,
  onEditPromo,
  onCreatePromo
}) => {
  const { user } = useAuth();
  const intlLocale = getIntlLocale(lang);

  const [threads, setThreads] = useState<PostData[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'popular' | 'memes' | 'theories' | 'promo' | 'security'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [visibleCount, setVisibleCount] = useState(10);

  // Full-featured Edit Post Modal state
  const [editingPost, setEditingPost] = useState<PostData | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState('general');
  const [editFeeling, setEditFeeling] = useState<string | null>(null);
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const [editViewMode, setEditViewMode] = useState<'edit' | 'split' | 'preview'>('edit');
  const [editHistoryPast, setEditHistoryPast] = useState<string[]>([]);
  const [editHistoryFuture, setEditHistoryFuture] = useState<string[]>([]);
  const [isUploadingEditMedia, setIsUploadingEditMedia] = useState(false);
  const [showEditLinkInput, setShowEditLinkInput] = useState(false);
  const [editLinkUrlInput, setEditLinkUrlInput] = useState('');
  const [showEditFeelingPicker, setShowEditFeelingPicker] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const [activeDetailPostId, setActiveDetailPostId] = useState<string | null>(null);

  const filterTabsRef = useRef<HTMLDivElement>(null);
  const threadsRef = useRef(threads);
  threadsRef.current = threads;

  // Allow mouse wheel horizontal scrolling on category filter bar on PC
  useEffect(() => {
    const el = filterTabsRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;
      e.preventDefault();
      el.scrollLeft += delta;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash;
      if (hash && hash.startsWith('#post-')) {
        const id = hash.replace('#post-', '');
        if (id) setActiveDetailPostId(id);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);

    const handleOpenPostEvent = (e: any) => {
      if (e.detail?.postId) {
        setActiveDetailPostId(e.detail.postId);
      }
    };
    window.addEventListener('aha_open_post', handleOpenPostEvent);

    return () => {
      window.removeEventListener('hashchange', handleHash);
      window.removeEventListener('aha_open_post', handleOpenPostEvent);
    };
  }, []);

  const [isAntiIPCCensorEnabled, setIsAntiIPCCensorEnabled] = useState(() => safeStorage.getItem('aha_anti_ipc_enabled') === 'true');
  const [protectedViewFeatureEnabled] = useState(() => safeStorage.getItem('aha_protected_view') === 'true');
  const [securityLogs, setSecurityLogs] = useState<{ id: string; time: string; type: string; msg: string }[]>(() => {
    const saved = safeStorage.getItem('aha_security_logs_feed');
    return saved ? JSON.parse(saved) : [
      { id: '1', time: new Date().toLocaleTimeString(intlLocale), type: 'SUCCESS', msg: 'AHA-SHIELD v6.0 core operational' },
      { id: '2', time: new Date().toLocaleTimeString(intlLocale), type: 'INFO', msg: 'SSRF & Content Sanitizer armed' }
    ];
  });

  const addSecurityLog = useCallback((type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT', msg: string) => {
    const newLog = { id: Math.random().toString(), time: new Date().toLocaleTimeString(intlLocale), type, msg };
    setSecurityLogs(prev => {
      const updated = [newLog, ...prev].slice(0, 30);
      safeStorage.setItem('aha_security_logs_feed', JSON.stringify(updated));
      return updated;
    });
  }, [intlLocale]);

  useEffect(() => {
    const q = query(collection(db, 'forum_threads'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const threadsData = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      })) as PostData[];

      const sorted = [...threadsData].sort((a, b) => {
        const getTime = (p: PostData) => {
          if (!p.createdAt) return Date.now();
          if (typeof p.createdAt === 'string') return new Date(p.createdAt).getTime();
          if (typeof (p.createdAt as any).toMillis === 'function') return (p.createdAt as any).toMillis();
          if ((p.createdAt as any).seconds) return (p.createdAt as any).seconds * 1000;
          return Date.now();
        };
        return getTime(b) - getTime(a);
      });

      setThreads(sorted);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'forum_threads');
    });

    return () => unsubscribe();
  }, []);

  const handleCreatePost = useCallback(async (postData: {
    title: string;
    content: string;
    imageUrl?: string;
    feeling?: string;
    category?: string;
    isProtected?: boolean;
  }) => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('openEmailLogin'));
      return;
    }

    setIsSubmitting(true);
    const optimisticId = `optimistic_${Date.now()}`;
    const optimisticPost: PostData = {
      id: optimisticId,
      title: postData.title,
      content: postData.content,
      authorId: user.uid,
      authorName: user.displayName || 'Путник Радости',
      authorPhoto: user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=18181b&color=fff`,
      createdAt: new Date().toISOString(),
      commentCount: 0,
      reactions: {},
      category: postData.category || 'general',
      isProtected: postData.isProtected || false,
      ...(postData.imageUrl ? { imageUrl: postData.imageUrl } : {}),
      ...(postData.feeling ? { feeling: postData.feeling } : {}),
    };
    setThreads(prev => [optimisticPost, ...prev]);

    try {
      const payload: any = {
        title: postData.title,
        content: postData.content,
        authorId: user.uid,
        authorName: user.displayName || 'Путник Радости',
        authorPhoto: user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=18181b&color=fff`,
        createdAt: serverTimestamp(),
        commentCount: 0,
        reactions: {},
        category: postData.category || 'general',
        isProtected: postData.isProtected || false
      };

      if (postData.imageUrl) payload.imageUrl = postData.imageUrl;
      if (postData.feeling) payload.feeling = postData.feeling;

      const docRef = await addDoc(collection(db, 'forum_threads'), payload);
      setThreads(prev => prev.filter(p => p.id !== optimisticId || prev.some(x => x.id === docRef.id) ? p.id !== optimisticId : true).map(p => p.id === optimisticId ? { ...p, id: docRef.id } : p));

      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: '🎉 Публикация успешно размещена в ленте!',
          en: '🎉 Post published to feed!',
          by: '🎉 Публікацыя паспяхова размешчана ў стужцы!',
          de: '🎉 Beitrag im Feed veröffentlicht!',
          fr: '🎉 Publication ajoutée au fil !',
          zh: '🎉 帖子已发布到动态！',
        })
      }));

      addSecurityLog('SUCCESS', `New post published by ${user.displayName || user.uid}`);
    } catch (err) {
      setThreads(prev => prev.filter(p => p.id !== optimisticId));
      console.error('Error creating post:', err);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: 'Ошибка при публикации поста',
          en: 'Error publishing post',
          by: 'Памылка пры публікацыі паста',
          de: 'Fehler beim Veröffentlichen des Beitrags',
          fr: 'Erreur lors de la publication',
          zh: '发布帖子时出错',
        })
      }));
    } finally {
      setIsSubmitting(false);
    }
  }, [user, lang, addSecurityLog]);

  // Standard Default Like toggle
  const handleReact = useCallback(async (postId: string) => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('openEmailLogin'));
      return;
    }

    try {
      const targetPost = threadsRef.current.find(t => t.id === postId);
      if (!targetPost) return;

      const existingLikes = new Set<string>(
        Array.isArray(targetPost.reactions?.['👍']) ? targetPost.reactions!['👍'] : []
      );
      const legacyUpvotes = Array.isArray(targetPost.upvotes) ? targetPost.upvotes : [];
      const alreadyLiked = existingLikes.has(user.uid) || legacyUpvotes.includes(user.uid);

      if (alreadyLiked) {
        existingLikes.delete(user.uid);
      } else {
        existingLikes.add(user.uid);
      }

      const nextUpvotes = legacyUpvotes.filter((uid) => uid !== user.uid);
      const updatedReactions: Record<string, string[]> = {};
      if (existingLikes.size > 0) {
        updatedReactions['👍'] = Array.from(existingLikes);
      }

      if (!alreadyLiked) {
        notifyPostReaction({
          postAuthorId: targetPost.authorId,
          postId: targetPost.id,
          postTitle: targetPost.title || targetPost.content,
          reactionEmoji: '👍',
          actor: {
            uid: user.uid,
            displayName: user.displayName,
            photoURL: user.photoURL
          }
        }).catch(() => {});
      }

      setThreads(prev => prev.map(t => t.id === postId ? { ...t, reactions: updatedReactions, upvotes: nextUpvotes } : t));

      const docRef = doc(db, 'forum_threads', postId);
      await updateDoc(docRef, {
        reactions: updatedReactions,
        upvotes: nextUpvotes,
      });
    } catch (err) {
      console.error('Error updating like:', err);
    }
  }, [user]);

  const handleDeletePostCb = useCallback((id: string) => setPostToDelete(id), []);

  const handleEditPostCb = useCallback((p: PostData) => {
    setEditingPost(p);
    setEditTitle(p.title || '');
    setEditContent(p.content || '');
    setEditCategory(p.category || 'general');
    setEditFeeling(p.feeling || null);
    setEditImageUrl(p.imageUrl || null);
    setEditViewMode('edit');
    setEditHistoryPast([]);
    setEditHistoryFuture([]);
    setShowEditLinkInput(false);
    setEditLinkUrlInput('');
    setShowEditFeelingPicker(false);
  }, []);

  const handleEditContentChange = useCallback((nextText: string) => {
    setEditContent((prev) => {
      if (prev === nextText) return prev;
      setEditHistoryPast((past) => [...past, prev].slice(-40));
      setEditHistoryFuture([]);
      return nextText;
    });
  }, []);

  const handleEditUndo = useCallback(() => {
    setEditHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setEditContent((current) => {
        setEditHistoryFuture((future) => [current, ...future]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleEditRedo = useCallback(() => {
    setEditHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setEditContent((current) => {
        setEditHistoryPast((past) => [...past, current].slice(-40));
        return next;
      });
      return future.slice(1);
    });
  }, []);

  const handleEditFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingEditMedia(true);
    try {
      if (file.type.startsWith('video/')) {
        const uploadedUrl = await uploadMediaFile(file);
        setEditImageUrl(uploadedUrl);
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          const rawBase64 = reader.result as string;
          const compressed = await compressImageBase64(rawBase64, 1200, 1200, 0.8);
          const uploadedUrl = await uploadMediaFile(compressed, file.name);
          setEditImageUrl(uploadedUrl);
        };
        reader.readAsDataURL(file);
      }
    } catch (err) {
      console.error(err);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: 'Ошибка загрузки медиафайла',
          en: 'Failed to upload media file',
          by: 'Памылка загрузкі медыяфайла',
          de: 'Fehler beim Hochladen der Mediendatei',
          fr: 'Échec du téléversement du média',
          zh: '上传媒体文件失败',
        })
      }));
    } finally {
      setIsUploadingEditMedia(false);
    }
  };

  const handleSavePostEdit = async () => {
    if (!editingPost) return;
    const rawTitle = editTitle.trim();
    const rawContent = editContent.trim();
    if (!rawTitle && !rawContent && !editImageUrl) return;

    setIsSavingEdit(true);
    try {
      const safeTitle = sanitizePlainText(rawTitle || rawContent.slice(0, 60), 120);
      const safeContent = sanitizeMarkdownText(rawContent, 8000);

      const firestorePayload: any = {
        title: safeTitle,
        content: safeContent,
        category: editCategory,
        isEdited: true,
        imageUrl: editImageUrl ? editImageUrl : deleteField(),
        feeling: editFeeling ? editFeeling : deleteField(),
      };

      await updateDoc(doc(db, 'forum_threads', editingPost.id), firestorePayload);

      setThreads((prev) =>
        prev.map((t) =>
          t.id === editingPost.id
            ? {
                ...t,
                title: safeTitle,
                content: safeContent,
                category: editCategory,
                isEdited: true,
                imageUrl: editImageUrl || undefined,
                feeling: editFeeling || undefined,
              }
            : t
        )
      );

      setEditingPost(null);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: 'Публикация обновлена!',
          en: 'Post updated!',
          by: 'Публікацыя абноўлена!',
          de: 'Beitrag aktualisiert!',
          fr: 'Publication mise à jour !',
          zh: '帖子已更新！',
        })
      }));
    } catch (err) {
      console.error('Error updating post:', err);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: 'Не удалось обновить публикацию',
          en: 'Failed to update post',
          by: 'Не ўдалося абнавіць публікацыю',
          de: 'Beitrag konnte nicht aktualisiert werden',
          fr: 'Échec de la mise à jour',
          zh: '更新帖子失败',
        })
      }));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleOpenProfileCb = useCallback((uid: string, name: string) => {
    window.dispatchEvent(new CustomEvent('openProfile', { detail: { uid, displayName: name } }));
  }, []);
  const handleOpenFullPostCb = useCallback((p: PostData) => setActiveDetailPostId(p.id), []);

  const confirmDeletePost = async () => {
    if (!postToDelete) return;
    try {
      await deleteDoc(doc(db, 'forum_threads', postToDelete));
      setThreads(prev => prev.filter(t => t.id !== postToDelete));
      if (activeDetailPostId === postToDelete) {
        setActiveDetailPostId(null);
      }
      setPostToDelete(null);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: 'Пост удален',
          en: 'Post deleted',
          by: 'Пост выдалены',
          de: 'Beitrag gelöscht',
          fr: 'Publication supprimée',
          zh: '帖子已删除',
        })
      }));
    } catch (err) {
      console.error('Error deleting post:', err);
    }
  };

  const filteredPosts = React.useMemo(() => {
    const qLower = searchQuery.toLowerCase();
    return threads.filter(post => {
      const matchesSearch =
        !qLower ||
        post.title?.toLowerCase().includes(qLower) ||
        post.content?.toLowerCase().includes(qLower) ||
        post.authorName?.toLowerCase().includes(qLower);

      if (!matchesSearch) return false;

      if (activeTab === 'memes') {
        return post.category === 'memes' || post.feeling?.includes('🎭') || post.content.toLowerCase().includes('мем');
      }
      if (activeTab === 'theories') {
        return post.category === 'theories' || post.feeling?.includes('💡') || post.title.toLowerCase().includes('теория');
      }
      if (activeTab === 'popular') {
        const likeSet = new Set<string>([
          ...(Array.isArray(post.reactions?.['👍']) ? post.reactions!['👍'] : []),
          ...(Array.isArray(post.upvotes) ? post.upvotes : []),
        ]);
        return likeSet.size >= 2 || (post.shares || 0) >= 1;
      }

      return true;
    });
  }, [threads, searchQuery, activeTab]);

  const visiblePosts = React.useMemo(
    () => filteredPosts.slice(0, visibleCount),
    [filteredPosts, visibleCount]
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="glass-island p-5 sm:p-6 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ff4d4d]/25 to-purple-500/20 border border-white/20 flex items-center justify-center text-[#ff4d4d] shadow-lg shrink-0">
              <Sparkles size={24} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {pickLang(lang, {
                  ru: 'Активности и Посты',
                  en: 'Activities & Posts',
                  by: 'Актыўнасці і Пасты',
                  de: 'Aktivitäten & Beiträge',
                  fr: 'Activités & Publications',
                  zh: '动态与帖子',
                })}
              </h2>
              <p className="text-xs text-white/60">
                {pickLang(lang, {
                  ru: 'Социальная лента Радости: делитесь историями, идеями, теориями и мемами',
                  en: 'Social Elation Feed: share stories, ideas, lore theories, and community posts',
                  by: 'Сацыяльная стужка Радасці: дзяліцеся гісторыямі, ідэямі, тэорыямі і мемамі',
                  de: 'Sozialer Hochgenuss-Feed: Teile Geschichten, Ideen, Lore-Theorien und Memes',
                  fr: 'Fil social d’Allégresse : partagez histoires, idées, théories et mèmes',
                  zh: '欢愉社交动态：分享故事、想法、考据理论和梗图',
                })}
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-auto sm:min-w-[220px]">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickLang(lang, {
                ru: 'Поиск по ленте...',
                en: 'Search feed...',
                by: 'Пошук па стужцы...',
                de: 'Feed durchsuchen...',
                fr: 'Rechercher dans le fil...',
                zh: '搜索动态...',
              })}
              className="w-full glass-input pl-10 pr-4 py-2 text-xs text-white placeholder-white/40 focus:outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div
          ref={filterTabsRef}
          className="flex items-center gap-2 overflow-x-auto pt-4 border-t border-white/10 mt-4 no-scrollbar"
        >
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all shrink-0 whitespace-nowrap cursor-pointer border ${
              activeTab === 'all'
                ? 'bg-[#ff4d4d] text-white border-white/40 shadow-lg shadow-[#ff4d4d]/30'
                : 'glass-pill text-white/90 hover:text-white hover:border-white/40 shadow-sm'
            }`}
          >
            <Sparkles size={14} className={activeTab === 'all' ? 'text-white' : 'text-[#ff4d4d]'} />
            <span>{pickLang(lang, { ru: 'Все посты', en: 'Feed', by: 'Усе пасты', de: 'Alle', fr: 'Tout', zh: '全部动态' })}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('popular')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all shrink-0 whitespace-nowrap cursor-pointer border ${
              activeTab === 'popular'
                ? 'bg-[#ff4d4d] text-white border-white/40 shadow-lg shadow-[#ff4d4d]/30'
                : 'glass-pill text-white/90 hover:text-white hover:border-white/40 shadow-sm'
            }`}
          >
            <Flame size={14} className={activeTab === 'popular' ? 'text-white' : 'text-amber-400'} />
            <span>{pickLang(lang, { ru: 'Популярное', en: 'Trending', by: 'Папулярнае', de: 'Beliebt', fr: 'Tendances', zh: '热门' })}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('memes')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all shrink-0 whitespace-nowrap cursor-pointer border ${
              activeTab === 'memes'
                ? 'bg-[#ff4d4d] text-white border-white/40 shadow-lg shadow-[#ff4d4d]/30'
                : 'glass-pill text-white/90 hover:text-white hover:border-white/40 shadow-sm'
            }`}
          >
            <Laugh size={14} className={activeTab === 'memes' ? 'text-white' : 'text-yellow-400'} />
            <span>{pickLang(lang, { ru: 'Мемы & Аха', en: 'Memes', by: 'Мемы & Аха', de: 'Memes', fr: 'Mèmes', zh: '梗图' })}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('theories')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all shrink-0 whitespace-nowrap cursor-pointer border ${
              activeTab === 'theories'
                ? 'bg-[#ff4d4d] text-white border-white/40 shadow-lg shadow-[#ff4d4d]/30'
                : 'glass-pill text-white/90 hover:text-white hover:border-white/40 shadow-sm'
            }`}
          >
            <Lightbulb size={14} className={activeTab === 'theories' ? 'text-white' : 'text-blue-400'} />
            <span>{pickLang(lang, { ru: 'Теории', en: 'Theories', by: 'Тэорыі', de: 'Theorien', fr: 'Théories', zh: '理论' })}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('promo')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all shrink-0 whitespace-nowrap cursor-pointer border ${
              activeTab === 'promo'
                ? 'bg-[#ff4d4d] text-white border-white/40 shadow-lg shadow-[#ff4d4d]/30'
                : 'glass-pill text-white/90 hover:text-white hover:border-white/40 shadow-sm'
            }`}
          >
            <Ticket size={14} className={activeTab === 'promo' ? 'text-white' : 'text-pink-400'} />
            <span>{pickLang(lang, { ru: 'Промокоды', en: 'Promo Codes', by: 'Промакоды', de: 'Promocodes', fr: 'Codes promo', zh: '兑换码' })}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all shrink-0 ml-auto whitespace-nowrap cursor-pointer border ${
              activeTab === 'security'
                ? 'bg-purple-600 text-white border-white/40 shadow-lg shadow-purple-600/30'
                : 'glass-pill text-white/90 hover:text-white hover:border-white/40 shadow-sm'
            }`}
          >
            <ShieldCheck size={14} className="text-emerald-400" />
            <span>{pickLang(lang, { ru: 'Безопасность', en: 'Security', by: 'Бяспека', de: 'Sicherheit', fr: 'Sécurité', zh: '安全' })}</span>
          </button>
        </div>
      </div>

      {activeTab !== 'security' && activeTab !== 'promo' && (
        <StoriesBar
          lang={lang}
          events={events}
          promoCodes={promoCodes}
          handleCopy={handleCopy}
          onSelectEvent={() => setActiveTab('promo')}
        />
      )}

      {activeTab !== 'security' && activeTab !== 'promo' && (
        <>
          <FacebookPostCreator
            lang={lang}
            onSubmit={handleCreatePost}
            isSubmitting={isSubmitting}
          />

          <div className="space-y-4">
            {filteredPosts.length === 0 ? (
              <div className="glass-card border border-white/15 rounded-3xl p-10 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-[#ff4d4d]/10 text-[#ff4d4d] flex items-center justify-center mx-auto">
                  <Activity size={28} />
                </div>
                <h3 className="text-base font-black text-white">
                  {pickLang(lang, {
                    ru: 'В этой категории пока нет постов',
                    en: 'No posts in this category yet',
                    by: 'У гэтай катэгорыі пакуль няма пастоў',
                    de: 'Noch keine Beiträge in dieser Kategorie',
                    fr: 'Aucune publication dans cette catégorie',
                    zh: '该分类暂无帖子',
                  })}
                </h3>
                <p className="text-xs text-white/50 max-w-sm mx-auto">
                  {pickLang(lang, {
                    ru: 'Будьте первым, кто опубликует запись в ленте Радости!',
                    en: 'Be the first to share an update on the feed!',
                    by: 'Будзьце першым, хто апублікуе запіс у стужцы Радасці!',
                    de: 'Sei der Erste, der einen Beitrag im Feed teilt!',
                    fr: 'Soyez le premier à publier dans le fil !',
                    zh: '成为第一个在此分享动态的人！',
                  })}
                </p>
              </div>
            ) : (
              <>
                {visiblePosts.map((post) => (
                  <FacebookPostCard
                    key={post.id}
                    post={post}
                    lang={lang}
                    role={role}
                    isAntiIPCCensorEnabled={isAntiIPCCensorEnabled}
                    protectedViewFeatureEnabled={protectedViewFeatureEnabled}
                    onReact={handleReact}
                    onDeletePost={handleDeletePostCb}
                    onEditPost={handleEditPostCb}
                    onOpenProfile={handleOpenProfileCb}
                    onOpenFullPost={handleOpenFullPostCb}
                  />
                ))}

                {filteredPosts.length > visibleCount && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleCount(c => c + 10)}
                      className="px-6 py-2.5 rounded-2xl glass-pill border border-white/15 hover:border-white/30 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer active:scale-95"
                    >
                      {pickLang(lang, {
                        ru: `Показать ещё (${filteredPosts.length - visibleCount})`,
                        en: `Load more (${filteredPosts.length - visibleCount})`,
                        by: `Паказаць яшчэ (${filteredPosts.length - visibleCount})`,
                        de: `Mehr laden (${filteredPosts.length - visibleCount})`,
                        fr: `Voir plus (${filteredPosts.length - visibleCount})`,
                        zh: `加载更多 (${filteredPosts.length - visibleCount})`,
                      })}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {activeTab === 'promo' && (
        <div className="space-y-6">
          <div className="glass-card border border-white/15 rounded-3xl p-6 shadow-xl">
            <h3 className="text-lg font-black text-white uppercase tracking-wider mb-4 flex items-center gap-2">
              <Ticket className="text-amber-400" size={20} />
              {pickLang(lang, {
                ru: 'Активные Промокоды',
                en: 'Active Promo Codes',
                by: 'Актыўныя Промакоды',
                de: 'Aktive Promocodes',
                fr: 'Codes promo actifs',
                zh: '有效兑换码',
              })}
            </h3>
            <PromoSection
              lang={lang}
              handleCopy={handleCopy || (() => {})}
              promoCodes={promoCodes}
              role={role}
              onOpenEditor={onCreatePromo}
              onEdit={onEditPromo}
            />
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-6">
              <div className="glass-card border border-white/15 rounded-3xl p-6 relative overflow-hidden shadow-xl">
                <div className="absolute top-0 right-0 p-6 opacity-10 text-[#ff4d4d] pointer-events-none">
                  <Shield size={100} />
                </div>
                <h3 className="text-lg font-black text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                  <ShieldCheck className="text-emerald-400" size={20} />
                  {pickLang(lang, {
                    ru: 'Допуск Безопасности',
                    en: 'Security Clearance',
                    by: 'Допуск Бяспекі',
                    de: 'Sicherheitsfreigabe',
                    fr: 'Accréditation de sécurité',
                    zh: '安全权限',
                  })}
                </h3>
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-white/60">
                      {pickLang(lang, {
                        ru: 'Уровень допуска:',
                        en: 'Clearance Level:',
                        by: 'Узровень допуску:',
                        de: 'Freigabestufe:',
                        fr: 'Niveau d’accès :',
                        zh: '权限等级：',
                      })}
                    </span>
                    <span className="bg-[#ff4d4d]/15 text-[#ff6b6b] border border-[#ff4d4d]/30 px-2.5 py-0.5 rounded-lg font-black uppercase">
                      {role === 'admin' ? 'LEVEL 5 (ADMIN)' : role === 'moderator' ? 'LEVEL 4 (MOD)' : 'LEVEL 2 (FOOL)'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-white/60">
                      {pickLang(lang, {
                        ru: 'Анти-XSS Санитайзер:',
                        en: 'Anti-XSS Sanitizer:',
                        by: 'Анты-XSS Санітайзер:',
                        de: 'Anti-XSS-Sanitizer:',
                        fr: 'Filtre Anti-XSS :',
                        zh: '防 XSS 净化器：',
                      })}
                    </span>
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <Check size={13} /> {pickLang(lang, { ru: 'Активен', en: 'Active', by: 'Актыўны', de: 'Aktiv', fr: 'Actif', zh: '已启用' })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-white/60">
                      {pickLang(lang, {
                        ru: 'SSRF & Хост фильтр:',
                        en: 'SSRF & Host Shield:',
                        by: 'SSRF & Хост фільтр:',
                        de: 'SSRF- & Host-Schutz:',
                        fr: 'Bouclier SSRF & Hôtes :',
                        zh: 'SSRF 与主机防护：',
                      })}
                    </span>
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <Check size={13} /> {pickLang(lang, { ru: 'Защищен', en: 'Protected', by: 'Абаронены', de: 'Geschützt', fr: 'Protégé', zh: '已保护' })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="glass-card border border-white/15 rounded-3xl p-6 space-y-4 shadow-xl">
                <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
                  <Cpu size={16} className="text-[#ff4d4d]" />
                  {pickLang(lang, {
                    ru: 'Протоколы Безопасности',
                    en: 'Security Protocols',
                    by: 'Пратаколы Бяспекі',
                    de: 'Sicherheitsprotokolle',
                    fr: 'Protocoles de sécurité',
                    zh: '安全协议',
                  })}
                </h3>

                <div className="p-3.5 glass-panel rounded-2xl border border-white/15 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ShieldAlert size={13} className="text-[#ff4d4d]" />
                      {pickLang(lang, {
                        ru: 'Цензор КММ / IPC',
                        en: 'Anti-IPC Censor',
                        by: 'Цэнзар КММ / IPC',
                        de: 'Anti-IPC-Zensor',
                        fr: 'Censeur Anti-IPC',
                        zh: '反星际和平公司过滤',
                      })}
                    </div>
                    <p className="text-[11px] text-white/50">
                      {pickLang(lang, {
                        ru: 'Заменяет КММ на клоунов',
                        en: 'Replaces IPC with clown emojis',
                        by: 'Замяняе КММ на клоўнаў',
                        de: 'Ersetzt IPC durch Clown-Emojis',
                        fr: 'Remplace la CPI par des émojis de clown',
                        zh: '将星际和平公司替换为小丑表情',
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isAntiIPCCensorEnabled;
                      setIsAntiIPCCensorEnabled(next);
                      safeStorage.setItem('aha_anti_ipc_enabled', next ? 'true' : 'false');
                      addSecurityLog('SUCCESS', `Anti-IPC filter ${next ? 'activated' : 'deactivated'}`);
                    }}
                    className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${isAntiIPCCensorEnabled ? 'bg-emerald-500' : 'bg-white/10 border border-white/20'}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white transition-transform ${isAntiIPCCensorEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="glass-panel border border-white/15 rounded-3xl p-5 font-mono h-[380px] flex flex-col shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-[#ff4d4d]" />
                    <span className="text-xs text-white/80 font-black tracking-widest uppercase">
                      {pickLang(lang, {
                        ru: 'ЛОГИ БЕЗОПАСНОСТИ',
                        en: 'SECURITY CORE AUDIT',
                        by: 'ЛОГІ БЯСПЕКІ',
                        de: 'SICHERHEITSPROTOKOLL',
                        fr: 'JOURNAUX DE SÉCURITÉ',
                        zh: '安全核心审计日志',
                      })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSecurityLogs([]);
                      safeStorage.removeItem('aha_security_logs_feed');
                    }}
                    className="text-[10px] text-white/50 hover:text-white uppercase font-bold cursor-pointer"
                  >
                    {pickLang(lang, { ru: 'Очистить', en: 'Clear', by: 'Ачысціць', de: 'Leeren', fr: 'Effacer', zh: '清空' })}
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2 text-xs pr-1 no-scrollbar">
                  {securityLogs.map(log => (
                    <div key={log.id} className="leading-relaxed">
                      <span className="text-white/35 mr-2 tabular-nums">[{log.time}]</span>
                      <span className={`font-black mr-2 ${
                        log.type === 'ALERT' ? 'text-red-400' :
                        log.type === 'WARNING' ? 'text-yellow-400' :
                        log.type === 'SUCCESS' ? 'text-emerald-400' : 'text-blue-400'
                      }`}>
                        {log.type}
                      </span>
                      <span className="text-white/85">{log.msg}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Featured Liquid Glass Edit Post Modal */}
      {editingPost && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditingPost(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="w-full max-w-3xl max-h-[90vh] glass-modal border border-white/20 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-white/10 glass-panel flex items-center justify-between gap-3 shrink-0">
                <h3 className="text-sm sm:text-base font-black text-white uppercase tracking-wider">
                  {pickLang(lang, {
                    ru: 'Редактировать публикацию',
                    en: 'Edit Post',
                    by: 'Рэдагаваць публікацыю',
                    de: 'Beitrag bearbeiten',
                    fr: 'Modifier la publication',
                    zh: '编辑帖子',
                  })}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="p-2 rounded-xl glass-pill border border-white/15 text-white/65 hover:text-white transition-all cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Scrollable Editor Body */}
              <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                {/* Category & Feeling Pills */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {POST_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEditCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors border cursor-pointer ${
                          editCategory === cat.id
                            ? 'bg-[#ff4d4d] text-white border-[#ff4d4d]'
                            : 'glass-pill text-white/75 border-white/15 hover:text-white hover:border-white/30'
                        }`}
                      >
                        {pickLang(lang, cat.labels)}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {editFeeling && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill border border-[#ff4d4d]/35 text-xs font-bold text-[#ff7a7a]">
                        <span>{editFeeling}</span>
                        <button
                          type="button"
                          onClick={() => setEditFeeling(null)}
                          className="hover:text-white cursor-pointer"
                          title={pickLang(lang, { ru: 'Убрать статус', en: 'Remove feeling', by: 'Прыбраць статус', de: 'Stimmung entfernen', fr: 'Supprimer l’humeur', zh: '移除心情' })}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowEditFeelingPicker((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill border border-white/15 text-xs font-bold text-white/80 hover:text-white cursor-pointer"
                    >
                      <Smile size={14} className="text-amber-400" />
                      <span>
                        {editFeeling
                          ? pickLang(lang, { ru: 'Сменить статус', en: 'Change feeling', by: 'Змяніць статус', de: 'Stimmung ändern', fr: 'Changer d’humeur', zh: '更换心情' })
                          : pickLang(lang, { ru: 'Добавить статус', en: 'Add feeling', by: 'Дадаць статус', de: 'Stimmung hinzufügen', fr: 'Ajouter une humeur', zh: '添加心情' })}
                      </span>
                    </button>
                  </div>

                  {showEditFeelingPicker && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2.5 glass-panel border border-white/15 rounded-2xl">
                      {FEELING_OPTIONS.map((f) => {
                        const label = pickLang(lang, f.labels);
                        return (
                          <button
                            key={f.emoji + f.labels.en}
                            type="button"
                            onClick={() => {
                              setEditFeeling(`${f.emoji} ${label}`);
                              setShowEditFeelingPicker(false);
                            }}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl glass-pill border border-white/10 hover:border-[#ff4d4d]/40 text-left text-xs font-semibold text-white cursor-pointer"
                          >
                            <span>{f.emoji}</span>
                            <span className="truncate">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Title Input */}
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder={pickLang(lang, { ru: 'Заголовок публикации...', en: 'Post title...', by: 'Загаловак публікацыі...', de: 'Beitragstitel...', fr: 'Titre de la publication...', zh: '帖子标题...' })}
                  className="w-full glass-input border border-white/15 rounded-2xl px-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-[#ff4d4d]"
                />

                {/* Rich Markdown Toolbar & Editor / Split / Preview */}
                <div>
                  <MarkdownEditorToolbar
                    textareaRef={editTextareaRef}
                    content={editContent}
                    onChange={handleEditContentChange}
                    viewMode={editViewMode}
                    setViewMode={setEditViewMode}
                    lang={lang}
                    onUndo={handleEditUndo}
                    onRedo={handleEditRedo}
                    canUndo={editHistoryPast.length > 0}
                    canRedo={editHistoryFuture.length > 0}
                  />

                  <div className={editViewMode === 'split' ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : ''}>
                    {(editViewMode === 'edit' || editViewMode === 'split') && (
                      <textarea
                        ref={editTextareaRef}
                        value={editContent}
                        onChange={(e) => handleEditContentChange(e.target.value)}
                        placeholder={pickLang(lang, { ru: 'Текст публикации (поддерживается Markdown)...', en: 'Post content (Markdown supported)...', by: 'Тэкст публікацыі (падтрымліваецца Markdown)...', de: 'Beitragsinhalt (Markdown unterstützt)...', fr: 'Contenu (Markdown pris en charge)...', zh: '帖子内容（支持 Markdown）...' })}
                        className="w-full glass-input border border-white/15 rounded-2xl p-3.5 text-sm text-white focus:outline-none focus:border-[#ff4d4d] min-h-[180px] resize-y leading-relaxed"
                      />
                    )}

                    {(editViewMode === 'preview' || editViewMode === 'split') && (
                      <div className="glass-panel border border-white/15 rounded-2xl p-3.5 min-h-[180px] max-h-[340px] overflow-y-auto custom-scrollbar">
                        {editContent.trim() ? (
                          <MarkdownRenderer content={editContent} />
                        ) : (
                          <p className="text-xs text-white/40 italic">
                            {pickLang(lang, { ru: 'Предпросмотр форматирования...', en: 'Formatted preview...', by: 'Папярэдні прагляд фарматавання...', de: 'Formatierte Vorschau...', fr: 'Aperçu formaté...', zh: '格式化预览...' })}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Media Edit Controls */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      id="edit-post-media-upload"
                      className="hidden"
                      accept="image/*,video/*"
                      onChange={handleEditFileUpload}
                      disabled={isUploadingEditMedia}
                    />
                    <label
                      htmlFor="edit-post-media-upload"
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-white/80 hover:text-white glass-pill border border-white/15 cursor-pointer transition-colors ${isUploadingEditMedia ? 'opacity-50' : ''}`}
                    >
                      <Camera size={15} className="text-emerald-400" />
                      <span>
                        {isUploadingEditMedia
                          ? pickLang(lang, { ru: 'Загрузка...', en: 'Uploading...', by: 'Загрузка...', de: 'Wird hochgeladen...', fr: 'Téléversement...', zh: '上传中...' })
                          : pickLang(lang, { ru: 'Заменить / добавить фото', en: 'Replace / add media', by: 'Замяніць / дадаць фота', de: 'Medien ersetzen / hinzufügen', fr: 'Remplacer / ajouter un média', zh: '替换/添加媒体' })}
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setShowEditLinkInput((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-white/80 hover:text-white glass-pill border border-white/15 cursor-pointer transition-colors"
                    >
                      <LinkIcon size={15} className="text-sky-400" />
                      <span>{pickLang(lang, { ru: 'Ссылка на медиа', en: 'Media URL', by: 'Спасылка на медыя', de: 'Medien-URL', fr: 'URL du média', zh: '媒体链接' })}</span>
                    </button>
                  </div>

                  {showEditLinkInput && (
                    <div className="glass-panel border border-white/15 rounded-2xl p-2.5 flex items-center gap-2">
                      <input
                        type="url"
                        value={editLinkUrlInput}
                        onChange={(e) => setEditLinkUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && editLinkUrlInput.trim()) {
                            e.preventDefault();
                            setEditImageUrl(editLinkUrlInput.trim());
                            setEditLinkUrlInput('');
                            setShowEditLinkInput(false);
                          }
                        }}
                        placeholder={pickLang(lang, { ru: 'Вставьте URL картинки или видео...', en: 'Paste image or video URL...', by: 'Устаўце URL карцінкі ці відэа...', de: 'Bild- oder Video-URL einfügen...', fr: 'Coller l’URL de l’image ou vidéo...', zh: '粘贴图片或视频链接...' })}
                        className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder-white/40 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editLinkUrlInput.trim()) {
                            setEditImageUrl(editLinkUrlInput.trim());
                            setEditLinkUrlInput('');
                            setShowEditLinkInput(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#ff4d4d] text-white text-xs font-bold cursor-pointer"
                      >
                        {pickLang(lang, { ru: 'Применить', en: 'Apply', by: 'Прымяніць', de: 'Anwenden', fr: 'Appliquer', zh: '应用' })}
                      </button>
                    </div>
                  )}

                  {editImageUrl && (
                    <div className="relative max-w-sm glass-panel border border-white/15 rounded-2xl p-2">
                      <MediaViewer url={editImageUrl} maxHeight="max-h-[180px]" />
                      <button
                        type="button"
                        onClick={() => setEditImageUrl(null)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-lg hover:bg-red-600 transition-colors z-10 cursor-pointer"
                        title={pickLang(lang, { ru: 'Удалить медиа', en: 'Remove media', by: 'Выдаліць медыя', de: 'Medien entfernen', fr: 'Supprimer le média', zh: '移除媒体' })}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-5 py-3.5 border-t border-white/10 glass-panel flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
                </button>
                <button
                  type="button"
                  disabled={isSavingEdit || isUploadingEditMedia || (!editTitle.trim() && !editContent.trim() && !editImageUrl)}
                  onClick={handleSavePostEdit}
                  className="px-5 py-2 bg-[#ff4d4d] text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-white hover:text-zinc-950 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isSavingEdit ? '...' : pickLang(lang, { ru: 'Сохранить', en: 'Save', by: 'Захаваць', de: 'Speichern', fr: 'Enregistrer', zh: '保存' })}
                </button>
              </div>
            </motion.div>
          </div>
        </ModalPortal>
      )}

      <ConfirmModal
        isOpen={!!postToDelete}
        onClose={() => setPostToDelete(null)}
        onConfirm={confirmDeletePost}
        title={pickLang(lang, { ru: 'Удалить публикацию?', en: 'Delete Post?', by: 'Выдаліць публікацыю?', de: 'Beitrag löschen?', fr: 'Supprimer la publication ?', zh: '删除帖子？' })}
        message={pickLang(lang, {
          ru: 'Вы уверены, что хотите безвозвратно удалить этот пост?',
          en: 'Are you sure you want to permanently delete this post?',
          by: 'Вы ўпэўнены, што хочаце незваротна выдаліць гэты пост?',
          de: 'Möchten Sie diesen Beitrag wirklich dauerhaft löschen?',
          fr: 'Voulez-vous vraiment supprimer définitivement cette publication ?',
          zh: '确定要永久删除这篇帖子吗？',
        })}
        confirmText={pickLang(lang, { ru: 'Удалить', en: 'Delete', by: 'Выдаліць', de: 'Löschen', fr: 'Supprimer', zh: '删除' })}
        cancelText={pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
        isDestructive={true}
      />

      {activeDetailPostId && (() => {
        const activePost = threads.find(t => t.id === activeDetailPostId);
        if (!activePost) return null;

        const currentIndex = filteredPosts.findIndex(p => p.id === activePost.id);
        const hasPrev = currentIndex > 0;
        const hasNext = currentIndex >= 0 && currentIndex < filteredPosts.length - 1;

        return (
          <PostDetailModal
            post={activePost}
            lang={lang}
            role={role}
            isAntiIPCCensorEnabled={isAntiIPCCensorEnabled}
            protectedViewFeatureEnabled={protectedViewFeatureEnabled}
            onClose={() => {
              setActiveDetailPostId(null);
              if (window.location.hash.startsWith('#post-')) {
                history.pushState(null, '', window.location.pathname + window.location.search);
              }
            }}
            onPrevPost={hasPrev ? () => setActiveDetailPostId(filteredPosts[currentIndex - 1].id) : undefined}
            onNextPost={hasNext ? () => setActiveDetailPostId(filteredPosts[currentIndex + 1].id) : undefined}
            hasPrev={hasPrev}
            hasNext={hasNext}
            onReact={handleReact}
            onEditPost={(p) => {
              setActiveDetailPostId(null);
              handleEditPostCb(p);
            }}
            onDeletePost={handleDeletePostCb}
            onOpenProfile={(uid, name) => window.dispatchEvent(new CustomEvent('openProfile', { detail: { uid, displayName: name } }))}
          />
        );
      })()}
    </div>
  );
};
