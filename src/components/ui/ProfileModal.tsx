import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Mail,
  Calendar,
  Hash,
  Edit2,
  Check,
  Copy,
  Award,
  Star,
  Zap,
  Shield,
  LogOut,
  Camera,
  Upload,
  Download,
  Sparkles,
  Trash2,
  Smartphone,
  KeyRound,
  QrCode,
  Clock,
  ArrowRight,
  ExternalLink,
  Lock
} from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';
import { useAuth } from '../../hooks/useAuth';
import { updateProfile as updateAuthProfile } from 'firebase/auth';
import { UserData } from '../../hooks/useUsers';
import { useUserPosts } from '../../hooks/useUserPosts';
import { useUserData } from '../../hooks/useUserData';
import {
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  limit,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../../firebase';
import CryptoJS from 'crypto-js';
import { vercelFallback } from '../../utils/vercelFallback';
import { MediaViewer } from './MediaViewer';
import { ModalPortal } from './ModalPortal';
import { TotpSetupModal } from '../security/TotpSetupModal';
import { TotpProfileSection } from '../security/TotpProfileSection';
import { SecurityActivityLogSection } from '../security/SecurityActivityLogSection';
import { fetchUserTotpConfig, TotpConfig } from '../../utils/totp';
import { MarkdownEditorToolbar } from './MarkdownEditorToolbar';
import { MarkdownRenderer } from './MarkdownRenderer';
import { sanitizePlainText, sanitizeMarkdownText } from '../../utils/sanitizer';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  viewUser?: UserData | null;
}

interface UnifiedActivityItem {
  id: string;
  source: 'thread' | 'user_post' | 'legacy_story';
  title?: string;
  text: string;
  mediaUrl?: string;
  createdAtMs: number;
  createdAtRaw: any;
  reactionsCount?: number;
}

function toTimestampMs(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = new Date(val).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (val?.seconds) return val.seconds * 1000;
  return 0;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose, lang, viewUser }) => {
  const t = translations[lang];
  const {
    user: currentUser,
    logout,
    isAdmin,
    updateGlobalPhoto,
    isVerified: isOwnVerified,
    sendVerificationEmail,
    reloadUser
  } = useAuth();
  const {
    xp: currentXp,
    reputation: currentRep,
    role: currentRole,
    photoURL: currentPhoto,
    updateProfile: updateUserData
  } = useUserData(lang);

  const isOwnProfile = !viewUser || viewUser.uid === currentUser?.uid;
  const user = viewUser || currentUser;
  const isVerified = isOwnProfile ? isOwnVerified : (viewUser?.isVerified || false);

  useEffect(() => {
    if (!isOpen || !isOwnProfile || isOwnVerified) return;

    const interval = setInterval(async () => {
      if (reloadUser) {
        await reloadUser();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isOpen, isOwnProfile, isOwnVerified, reloadUser]);

  const xp = isOwnProfile ? currentXp : (viewUser as any)?.xp || 0;
  const reputation = isOwnProfile ? currentRep : (viewUser as any)?.reputation || 0;
  const userRole = isOwnProfile ? currentRole : (viewUser?.role || 'user');
  const photoURL = isOwnProfile ? (currentPhoto || user?.photoURL) : (viewUser?.photoURL || user?.photoURL);

  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState(user?.displayName || '');
  const [isEditingPhoto, setIsEditingPhoto] = useState(false);
  const [newPhotoURL, setNewPhotoURL] = useState(photoURL || '');
  const [isUpdating, setIsUpdating] = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState<'info' | 'activities' | 'security' | 'activity_logs'>('info');
  const [securitySubTab, setSecuritySubTab] = useState<'2fa' | 'activity_logs'>('2fa');
  const [toast, setToast] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [isTotpModalOpen, setIsTotpModalOpen] = useState(false);
  const [totpConfig, setTotpConfig] = useState<TotpConfig | null>(null);

  // Unified Activities & Posts state
  const { posts: legacyPosts, updatePost: updateLegacyPost, deletePost: deleteLegacyPost, loading: legacyPostsLoading } = useUserPosts(user?.uid);
  const [userThreads, setUserThreads] = useState<any[]>([]);
  const [legacyStories, setLegacyStories] = useState<any[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(false);

  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostText, setNewPostText] = useState('');
  const [createViewMode, setCreateViewMode] = useState<'edit' | 'split' | 'preview'>('edit');
  const [createHistoryPast, setCreateHistoryPast] = useState<string[]>([]);
  const [createHistoryFuture, setCreateHistoryFuture] = useState<string[]>([]);
  const createPostTextareaRef = React.useRef<HTMLTextAreaElement>(null);

  const [isPublishingPost, setIsPublishingPost] = useState(false);
  const [editingActivityKey, setEditingActivityKey] = useState<string | null>(null);
  const [editingActivityTitle, setEditingActivityTitle] = useState('');
  const [editingActivityText, setEditingActivityText] = useState('');
  const [editActivityViewMode, setEditActivityViewMode] = useState<'edit' | 'split' | 'preview'>('edit');
  const editActivityTextareaRef = React.useRef<HTMLTextAreaElement>(null);
  const profileTabsRef = React.useRef<HTMLDivElement>(null);

  // Backup passphrase & inline restore confirmation
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [pendingRestoreFile, setPendingRestoreFile] = useState<File | null>(null);
  const [isDownloadingData, setIsDownloadingData] = useState(false);
  const [isUploadingBackup, setIsUploadingBackup] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');
  const backupFileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNewName(user?.displayName || '');
    setNewPhotoURL(photoURL || '');
  }, [user?.uid, user?.displayName, photoURL]);

  useEffect(() => {
    if (!isOpen || !user?.uid) return;
    let mounted = true;
    fetchUserTotpConfig(user.uid).then(cfg => {
      if (mounted) setTotpConfig(cfg);
    });
    return () => { mounted = false; };
  }, [isOpen, user?.uid]);

  useEffect(() => {
    const el = profileTabsRef.current;
    if (!el || !isOpen) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;
      e.preventDefault();
      el.scrollLeft += delta;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isOpen]);

  // Subscribe to user's forum_threads and legacy user_stories while ProfileModal is open
  useEffect(() => {
    if (!isOpen || !user?.uid) {
      setUserThreads([]);
      setLegacyStories([]);
      return;
    }

    setThreadsLoading(true);
    const safetyTimer = setTimeout(() => setThreadsLoading(false), 1000);

    const threadsQuery = query(
      collection(db, 'forum_threads'),
      where('authorId', '==', user.uid),
      limit(30)
    );
    const unsubThreads = onSnapshot(
      threadsQuery,
      (snap) => {
        clearTimeout(safetyTimer);
        setUserThreads(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        setThreadsLoading(false);
      },
      () => {
        clearTimeout(safetyTimer);
        setThreadsLoading(false);
      }
    );

    const storiesQuery = query(
      collection(db, 'user_stories'),
      where('authorId', '==', user.uid),
      limit(20)
    );
    const unsubStories = onSnapshot(
      storiesQuery,
      (snap) => {
        setLegacyStories(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      },
      () => {}
    );

    return () => {
      clearTimeout(safetyTimer);
      unsubThreads();
      unsubStories();
    };
  }, [isOpen, user?.uid]);

  const unifiedActivities = useMemo<UnifiedActivityItem[]>(() => {
    const list: UnifiedActivityItem[] = [];

    for (const th of userThreads) {
      const reactionsCount = th.reactions
        ? Object.values(th.reactions).reduce((acc: number, arr: any) => acc + (Array.isArray(arr) ? arr.length : 0), 0)
        : (th.upvotes?.length || 0);
      list.push({
        id: th.id,
        source: 'thread',
        title: th.title || '',
        text: th.content || th.title || '',
        mediaUrl: th.imageUrl,
        createdAtMs: toTimestampMs(th.createdAt) || Date.now(),
        createdAtRaw: th.createdAt,
        reactionsCount
      });
    }

    for (const p of legacyPosts) {
      list.push({
        id: p.id,
        source: 'user_post',
        text: (p.text || '').replace('[CANVAS_SNAPSHOT]', ''),
        mediaUrl: p.pixelsSnapshot,
        createdAtMs: toTimestampMs(p.createdAt),
        createdAtRaw: p.createdAt
      });
    }

    for (const st of legacyStories) {
      list.push({
        id: st.id,
        source: 'legacy_story',
        text: st.text || pickLang(lang, {
          ru: 'Архивная публикация',
          en: 'Archived activity',
          by: 'Архіўная публікацыя',
          de: 'Archivierter Beitrag',
          fr: 'Activité archivée',
          zh: '归档动态',
        }),
        mediaUrl: st.mediaUrl,
        createdAtMs: toTimestampMs(st.createdAt),
        createdAtRaw: st.createdAt,
        reactionsCount: st.likes?.length || 0
      });
    }

    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  }, [userThreads, legacyPosts, legacyStories, lang]);

  const showToast = (msg: string, duration = 3500) => {
    setToast(msg);
    setTimeout(() => setToast(null), duration);
  };

  const navigateToActivitiesSection = (postId?: string) => {
    onClose();
    window.dispatchEvent(new CustomEvent('aha_navigate_section', { detail: { section: 'forum' } }));
    if (postId) {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('aha_open_post', { detail: { postId } }));
      }, 150);
    }
  };

  const performRestoreBackup = async (file: File) => {
    if (!file || !user) return;

    setIsUploadingBackup(true);
    setBackupStatus(pickLang(lang, {
      ru: 'Чтение резервной копии...',
      en: 'Reading backup file...',
      by: 'Чытанне рэзервовай копіі...',
      de: 'Backup-Datei wird gelesen...',
      fr: 'Lecture de la sauvegarde...',
      zh: '正在读取备份文件...',
    }));

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const fileContent = event.target?.result as string;
        const backupData = JSON.parse(fileContent);

        if (backupData.type !== 'AHA_SECURE_BACKUP' || !backupData.payload) {
          throw new Error(pickLang(lang, {
            ru: 'Неверный формат резервной копии или файл поврежден.',
            en: 'Invalid backup format or file is corrupted.',
            by: 'Няправільны фармат рэзервовай копіі або файл пашкоджаны.',
            de: 'Ungültiges Backup-Format oder beschädigte Datei.',
            fr: 'Format de sauvegarde invalide ou fichier corrompu.',
            zh: '备份格式无效或文件已损坏。',
          }));
        }

        setBackupStatus(pickLang(lang, {
          ru: 'Расшифровка резервной копии...',
          en: 'Decrypting backup archive...',
          by: 'Расшыфроўка рэзервовай копіі...',
          de: 'Backup-Archiv wird entschlüsselt...',
          fr: 'Déchiffrement de la sauvegarde...',
          zh: '正在解密备份归档...',
        }));

        let decryptedJson = '';
        if (backupData.version === '3.0' && backupData.salt) {
          if (!backupPassphrase.trim()) {
            throw new Error(pickLang(lang, {
              ru: 'Введите кодовую фразу, использованную при создании копии.',
              en: 'Enter the backup passphrase used when creating this archive.',
              by: 'Увядзіце кодавую фразу, выкарыстаную пры стварэнні копіі.',
              de: 'Geben Sie die Passphrase dieses Backups ein.',
              fr: 'Saisissez la phrase secrète utilisée pour créer cette archive.',
              zh: '请输入创建此备份时使用的口令。',
            }));
          }
          const derivedKey = CryptoJS.PBKDF2(backupPassphrase.trim(), CryptoJS.enc.Hex.parse(backupData.salt), {
            keySize: 256 / 32,
            iterations: 10000
          }).toString();
          const bytes = CryptoJS.AES.decrypt(backupData.payload, derivedKey);
          decryptedJson = bytes.toString(CryptoJS.enc.Utf8);
        } else {
          // Legacy v2 backup read-only compatibility
          const legacyKey = backupPassphrase.trim() || 'AHA_SECURE_BACKUP_KEY_2026_V2';
          try {
            const bytes = CryptoJS.AES.decrypt(backupData.payload, legacyKey);
            decryptedJson = bytes.toString(CryptoJS.enc.Utf8);
          } catch {
            decryptedJson = '';
          }
          if (!decryptedJson && backupPassphrase.trim()) {
            const bytesFallback = CryptoJS.AES.decrypt(backupData.payload, 'AHA_SECURE_BACKUP_KEY_2026_V2');
            decryptedJson = bytesFallback.toString(CryptoJS.enc.Utf8);
          }
        }

        if (!decryptedJson) {
          throw new Error(pickLang(lang, {
            ru: 'Ошибка расшифровки. Проверьте кодовую фразу или файл.',
            en: 'Decryption failed. Check passphrase or backup file.',
            by: 'Памылка расшыфроўкі. Праверце кодавую фразу або файл.',
            de: 'Entschlüsselung fehlgeschlagen. Passphrase oder Datei prüfen.',
            fr: 'Échec du déchiffrement. Vérifiez la phrase secrète ou le fichier.',
            zh: '解密失败，请检查口令或备份文件。',
          }));
        }

        const data = JSON.parse(decryptedJson);

        const cleanUndefined = (obj: any): any => {
          if (obj === null || obj === undefined) return null;
          if (Array.isArray(obj)) {
            return obj.map(cleanUndefined).filter(val => val !== undefined && val !== null);
          }
          if (typeof obj === 'object') {
            const newObj: any = {};
            for (const key of Object.keys(obj)) {
              if (obj[key] !== undefined) {
                newObj[key] = cleanUndefined(obj[key]);
              }
            }
            return newObj;
          }
          return obj;
        };

        setBackupStatus(pickLang(lang, {
          ru: 'Восстановление публикаций и активностей...',
          en: 'Restoring activities and posts...',
          by: 'Аднаўленне публікацый і актыўнасцяў...',
          de: 'Aktivitäten und Beiträge werden wiederhergestellt...',
          fr: 'Restauration des activités et publications...',
          zh: '正在恢复动态与帖子...',
        }));

        let threadsRestored = 0;
        let theoriesRestored = 0;
        let commentsRestored = 0;

        // Migrate legacy userPosts into forum_threads if needed or restore both safely
        if (data.forumThreads && Array.isArray(data.forumThreads)) {
          for (const thread of data.forumThreads) {
            const threadId = thread.id;
            if (threadId) {
              const threadData = { ...thread };
              delete threadData.id;
              threadData.authorId = user.uid;
              await setDoc(doc(db, 'forum_threads', threadId), cleanUndefined(threadData), { merge: true });
              threadsRestored++;
            }
          }
        }

        if (data.userPosts && Array.isArray(data.userPosts)) {
          for (const post of data.userPosts) {
            const postId = post.id;
            if (postId) {
              const postData = { ...post };
              delete postData.id;
              postData.uid = user.uid;
              await setDoc(doc(db, 'user_posts', postId), cleanUndefined(postData), { merge: true });
              threadsRestored++;
            }
          }
        }

        if (data.theories && Array.isArray(data.theories)) {
          for (const theory of data.theories) {
            const theoryId = theory.id;
            if (theoryId) {
              const theoryData = { ...theory };
              delete theoryData.id;
              theoryData.authorUid = user.uid;
              await setDoc(doc(db, 'theories', theoryId), cleanUndefined(theoryData), { merge: true });
              theoriesRestored++;
            }
          }
        }

        const allComments = [...(data.comments || [])];
        for (const comment of allComments) {
          const commentId = comment.id;
          if (commentId) {
            const commentData = { ...comment };
            delete commentData.id;
            if (commentData.authorUid) commentData.authorUid = user.uid;
            await setDoc(doc(db, 'comments', commentId), cleanUndefined(commentData), { merge: true });
            commentsRestored++;
          }
        }

        showToast(
          pickLang(lang, {
            ru: `Восстановлено: ${threadsRestored} публикаций, ${theoriesRestored} теорий${commentsRestored > 0 ? `, ${commentsRestored} коммент.` : ''}`,
            en: `Restored: ${threadsRestored} posts, ${theoriesRestored} theories${commentsRestored > 0 ? `, ${commentsRestored} comments` : ''}`,
            by: `Адноўлена: ${threadsRestored} публікацый, ${theoriesRestored} тэорый${commentsRestored > 0 ? `, ${commentsRestored} камент.` : ''}`,
            de: `Wiederhergestellt: ${threadsRestored} Beiträge, ${theoriesRestored} Theorien${commentsRestored > 0 ? `, ${commentsRestored} Kommentare` : ''}`,
            fr: `Restauré : ${threadsRestored} publications, ${theoriesRestored} théories${commentsRestored > 0 ? `, ${commentsRestored} commentaires` : ''}`,
            zh: `已恢复：${threadsRestored} 篇帖子，${theoriesRestored} 篇理论${commentsRestored > 0 ? `，${commentsRestored} 条评论` : ''}`,
          }),
          5000
        );
      } catch (err: any) {
        console.error('Backup restoration error:', err);
        showToast(
          pickLang(lang, {
            ru: `Ошибка восстановления: ${err.message}`,
            en: `Restoration failed: ${err.message}`,
            by: `Памылка аднаўлення: ${err.message}`,
            de: `Wiederherstellung fehlgeschlagen: ${err.message}`,
            fr: `Échec de la restauration : ${err.message}`,
            zh: `恢复失败：${err.message}`,
          }),
          5000
        );
      } finally {
        setIsUploadingBackup(false);
        setBackupStatus('');
        setPendingRestoreFile(null);
        if (backupFileInputRef.current) {
          backupFileInputRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  const processFile = async (file: File) => {
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast(pickLang(lang, {
        ru: 'Файл слишком большой. Максимальный размер 10MB',
        en: 'File is too large. Max size is 10MB',
        by: 'Файл занадта вялікі. Максімальны памер 10MB',
        de: 'Datei ist zu groß. Maximalgröße: 10 MB',
        fr: 'Fichier trop volumineux. Taille max : 10 Mo',
        zh: '文件过大，最大支持 10MB',
      }));
      return;
    }

    setIsUpdating(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const size = 256;
        canvas.width = size;
        canvas.height = size;

        if (ctx) {
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
          try {
            if (currentUser) {
              if (updateGlobalPhoto) {
                updateGlobalPhoto(compressedBase64);
              }
              await updateUserData('', '', 0, '', '', compressedBase64);
              await setDoc(doc(db, 'public_profiles', currentUser.uid), {
                photoURL: compressedBase64
              }, { merge: true });

              setNewPhotoURL(compressedBase64);
              setIsEditingPhoto(false);
              showToast(t.profilePhotoUpdated);
            }
          } catch (error) {
            console.error('Error saving uploaded photo:', error);
            showToast(t.profilePhotoError);
          } finally {
            setIsUpdating(false);
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.endsWith('.json') || file.type === 'application/json' || file.type === 'text/plain') {
      setPendingRestoreFile(file);
    } else if (file.type.startsWith('image/')) {
      await processFile(file);
    } else {
      showToast(pickLang(lang, {
        ru: 'Загрузите изображение или файл архива (.json)',
        en: 'Please upload an image or a backup archive (.json)',
        by: 'Загрузіце выяву або файл архіва (.json)',
        de: 'Bitte laden Sie ein Bild oder ein Backup-Archiv (.json) hoch',
        fr: 'Veuillez téléverser une image ou une archive (.json)',
        zh: '请上传图片或备份归档文件 (.json)',
      }));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (file.name.endsWith('.json') || file.type === 'application/json' || file.type === 'text/plain') {
      setPendingRestoreFile(file);
    } else if (file.type.startsWith('image/')) {
      await processFile(file);
    } else {
      showToast(pickLang(lang, {
        ru: 'Загрузите изображение или файл архива (.json)',
        en: 'Please upload an image or a backup archive (.json)',
        by: 'Загрузіце выяву або файл архіва (.json)',
        de: 'Bitte laden Sie ein Bild oder ein Backup-Archiv (.json) hoch',
        fr: 'Veuillez téléverser une image ou une archive (.json)',
        zh: '请上传图片或备份归档文件 (.json)',
      }));
    }
  };

  const level = Math.floor(xp / 1000) + 1;
  const xpInLevel = xp % 1000;
  const xpNeeded = 1000;

  if (!isOpen || !user) return null;

  const handleUpdateName = async () => {
    const trimmedName = newName.trim();
    if (!trimmedName || trimmedName === user.displayName) {
      setIsEditingName(false);
      return;
    }

    if (trimmedName.length > 20) {
      showToast((t as any).nicknameLengthLimit || pickLang(lang, {
        ru: 'Максимальная длина никнейма — 20 символов',
        en: 'Max nickname length is 20 characters',
        by: 'Максімальная даўжыня нікнэйма — 20 сімвалаў',
        de: 'Maximal 20 Zeichen für den Spitznamen',
        fr: 'Longueur maximale du pseudo : 20 caractères',
        zh: '昵称最长 20 个字符',
      }));
      return;
    }

    if (trimmedName.length < 2) {
      showToast(pickLang(lang, {
        ru: 'Минимальная длина никнейма — 2 символа',
        en: 'Nickname must be at least 2 characters',
        by: 'Мінімальная даўжыня нікнэйма — 2 сімвалы',
        de: 'Spitzname muss mindestens 2 Zeichen lang sein',
        fr: 'Le pseudo doit comporter au moins 2 caractères',
        zh: '昵称至少需要 2 个字符',
      }));
      return;
    }

    setIsUpdating(true);
    try {
      if (currentUser) {
        await updateAuthProfile(currentUser, { displayName: trimmedName });
        await setDoc(doc(db, 'public_profiles', currentUser.uid), {
          displayName: trimmedName
        }, { merge: true });

        setIsEditingName(false);
        showToast(t.profileNameUpdated);
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      showToast(t.profileNameError);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdatePhoto = async () => {
    if (!newPhotoURL.trim() || newPhotoURL === photoURL) {
      setIsEditingPhoto(false);
      return;
    }

    setIsUpdating(true);
    try {
      if (currentUser) {
        if (newPhotoURL.trim().length <= 2000) {
          await updateAuthProfile(currentUser, { photoURL: newPhotoURL.trim() });
        }
        if (updateGlobalPhoto) {
          updateGlobalPhoto(newPhotoURL.trim());
        }
        await updateUserData('', '', 0, '', '', newPhotoURL.trim());
        await setDoc(doc(db, 'public_profiles', currentUser.uid), {
          photoURL: newPhotoURL.trim()
        }, { merge: true });

        setIsEditingPhoto(false);
        showToast(t.profilePhotoUpdated);
      }
    } catch (error) {
      console.error('Error updating photo:', error);
      showToast(t.profilePhotoError);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleNewPostTextChange = (nextText: string) => {
    setNewPostText((prev) => {
      if (prev === nextText) return prev;
      setCreateHistoryPast((past) => [...past, prev].slice(-30));
      setCreateHistoryFuture([]);
      return nextText;
    });
  };

  const handleCreatePostUndo = () => {
    setCreateHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setNewPostText((current) => {
        setCreateHistoryFuture((future) => [current, ...future]);
        return previous;
      });
      return past.slice(0, -1);
    });
  };

  const handleCreatePostRedo = () => {
    setCreateHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setNewPostText((current) => {
        setCreateHistoryPast((past) => [...past, current].slice(-30));
        return next;
      });
      return future.slice(1);
    });
  };

  const handleCreateActivityPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !newPostText.trim() || isPublishingPost) return;

    setIsPublishingPost(true);
    try {
      const content = sanitizeMarkdownText(newPostText, 8000);
      const title = sanitizePlainText(newPostTitle.trim() || content.slice(0, 60), 120);

      await addDoc(collection(db, 'forum_threads'), {
        title,
        content,
        authorId: currentUser.uid,
        authorName: currentUser.displayName || 'Путник Радости',
        authorPhoto: photoURL || currentUser.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.displayName || 'User')}&background=18181b&color=fff`,
        createdAt: serverTimestamp(),
        reactions: {},
        category: 'general',
        isProtected: false
      });

      setNewPostTitle('');
      setNewPostText('');
      setCreateHistoryPast([]);
      setCreateHistoryFuture([]);
      setCreateViewMode('edit');
      showToast(pickLang(lang, {
        ru: 'Опубликовано в «Активности и посты»!',
        en: 'Published to Activities & Posts!',
        by: 'Апублікавана ў «Актыўнасці і пасты»!',
        de: 'In „Aktivitäten & Beiträge“ veröffentlicht!',
        fr: 'Publié dans Activités & Publications !',
        zh: '已发布到“动态与帖子”！',
      }));
    } catch (err) {
      console.error('Error creating activity post:', err);
      showToast(pickLang(lang, {
        ru: 'Ошибка публикации',
        en: 'Publish failed',
        by: 'Памылка публікацыі',
        de: 'Veröffentlichung fehlgeschlagen',
        fr: 'Échec de publication',
        zh: '发布失败',
      }));
    } finally {
      setIsPublishingPost(false);
    }
  };

  const handleSaveActivityEdit = async (item: UnifiedActivityItem) => {
    const trimmed = sanitizeMarkdownText(editingActivityText, 8000);
    if (!trimmed) return;
    try {
      if (item.source === 'thread') {
        const cleanTitle = sanitizePlainText(editingActivityTitle.trim() || trimmed.slice(0, 60), 120);
        await updateDoc(doc(db, 'forum_threads', item.id), {
          title: cleanTitle,
          content: trimmed,
          isEdited: true
        });
      } else if (item.source === 'user_post') {
        await updateLegacyPost(item.id, trimmed);
      }
      setEditingActivityKey(null);
      setEditingActivityTitle('');
      setEditingActivityText('');
      setEditActivityViewMode('edit');
      showToast(pickLang(lang, { ru: 'Обновлено!', en: 'Updated!', by: 'Абноўлена!', de: 'Aktualisiert!', fr: 'Mis à jour !', zh: '已更新！' }));
    } catch (err) {
      console.error('Error updating activity item:', err);
    }
  };

  const handleDeleteActivity = async (item: UnifiedActivityItem) => {
    try {
      if (item.source === 'thread') {
        await deleteDoc(doc(db, 'forum_threads', item.id));
      } else if (item.source === 'user_post') {
        await deleteLegacyPost(item.id);
      } else if (item.source === 'legacy_story') {
        await deleteDoc(doc(db, 'user_stories', item.id));
      }
      showToast(pickLang(lang, { ru: 'Удалено', en: 'Deleted', by: 'Выдалена', de: 'Gelöscht', fr: 'Supprimé', zh: '已删除' }));
    } catch (err) {
      console.error('Error deleting activity item:', err);
    }
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(user.uid);
    showToast(t.profileIdCopied);
  };

  const getFallbackDate = (uid: string) => {
    let hash = 0;
    for (let i = 0; i < uid.length; i++) {
      hash = uid.charCodeAt(i) + ((hash << 5) - hash);
    }
    const start = new Date('2026-05-01').getTime();
    const end = new Date('2026-07-01').getTime();
    const range = end - start;
    const offset = Math.abs(hash) % range;
    return new Date(start + offset);
  };

  const creationDate = ((user as any).metadata?.creationTime || (user as any).createdAt)
    ? new Date((user as any).metadata?.creationTime || (user as any).createdAt).toLocaleDateString(getIntlLocale(lang), {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    : getFallbackDate(user.uid).toLocaleDateString(getIntlLocale(lang), {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

  const stats = [
    { label: t.profileLevel, value: level.toString(), icon: Zap, color: 'text-yellow-400' },
    { label: t.profileExp, value: `${xpInLevel}/${xpNeeded}`, icon: Star, color: 'text-[#ff4d4d]' },
    { label: t.profileReputation, value: reputation.toString(), icon: Award, color: 'text-green-400' },
  ];

  const getRoleDisplay = () => {
    if (userRole === 'admin') return t.profileAdmin;
    if (userRole === 'moderator') return t.profileModerator;
    if (userRole === 'beta-tester') return t.profileBetaTester;
    return t.profileActiveTrailblazer;
  };

  const canSeeEmail = isOwnProfile || isAdmin;

  const handleDownloadData = async () => {
    if (!user) return;
    const pass = backupPassphrase.trim();
    if (pass.length < 4) {
      showToast(pickLang(lang, {
        ru: 'Введите кодовую фразу (минимум 4 символа) для шифрования копии',
        en: 'Enter a passphrase (min 4 chars) to encrypt backup',
        by: 'Увядзіце кодавую фразу (мінімум 4 сімвалы) для шыфравання копіі',
        de: 'Passphrase (min. 4 Zeichen) zum Verschlüsseln eingeben',
        fr: 'Saisissez une phrase secrète (min. 4 caractères)',
        zh: '请输入至少 4 位加密口令',
      }));
      return;
    }

    setIsDownloadingData(true);
    try {
      const dataArchive: Record<string, any> = {
        exportedAt: new Date().toISOString(),
        profile: {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoURL: photoURL || user.photoURL || '',
          xp,
          reputation,
          role: userRole,
          createdAt: creationDate
        },
        theories: [],
        userPosts: [],
        forumThreads: [],
        comments: []
      };

      try {
        if (vercelFallback.isAvailable()) {
          const fallbackData = await vercelFallback.lrange(`user_posts:${user.uid}`, 0, 100);
          if (fallbackData && fallbackData.length > 0) {
            dataArchive.userPosts = fallbackData.map((str: any) => typeof str === 'string' ? JSON.parse(str) : str);
          }
        } else {
          const postsQuery = query(collection(db, 'user_posts'), where('uid', '==', user.uid));
          const postsSnap = await getDocs(postsQuery);
          dataArchive.userPosts = postsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (err) {
        console.error('Error exporting user posts:', err);
      }

      try {
        if (vercelFallback.isAvailable()) {
          const fallbackData = await vercelFallback.lrange('theories', 0, 200);
          if (fallbackData && fallbackData.length > 0) {
            const parsed = fallbackData.map((str: any) => typeof str === 'string' ? JSON.parse(str) : str);
            dataArchive.theories = parsed.filter((item: any) => item.authorUid === user.uid);
          }
        } else {
          const theoriesQuery = query(collection(db, 'theories'), where('authorUid', '==', user.uid));
          const theoriesSnap = await getDocs(theoriesQuery);
          dataArchive.theories = theoriesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (err) {
        console.error('Error exporting theories:', err);
      }

      try {
        const forumThreadsQuery = query(collection(db, 'forum_threads'), where('authorId', '==', user.uid));
        const forumThreadsSnap = await getDocs(forumThreadsQuery);
        dataArchive.forumThreads = forumThreadsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (err) {
        console.error('Error exporting forum threads:', err);
      }

      try {
        const commentsQuery = query(collection(db, 'comments'), where('authorUid', '==', user.uid));
        const commentsSnap = await getDocs(commentsQuery);
        dataArchive.comments = commentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (err) {
        console.error('Error exporting blog comments:', err);
      }

      const rawJson = JSON.stringify(dataArchive);
      const salt = CryptoJS.lib.WordArray.random(16);
      const derivedKey = CryptoJS.PBKDF2(pass, salt, {
        keySize: 256 / 32,
        iterations: 10000
      }).toString();
      const encryptedPayload = CryptoJS.AES.encrypt(rawJson, derivedKey).toString();

      const backupContainer = {
        type: 'AHA_SECURE_BACKUP',
        version: '3.0',
        salt: salt.toString(CryptoJS.enc.Hex),
        checksum: CryptoJS.SHA256(encryptedPayload).toString().substring(0, 16),
        payload: encryptedPayload
      };

      const jsonString = `data:application/json;charset=utf-8,${encodeURIComponent(
        JSON.stringify(backupContainer, null, 2)
      )}`;
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', jsonString);
      downloadAnchor.setAttribute(
        'download',
        `aha_backup_secure_${user.uid}_${new Date().toISOString().split('T')[0]}.json`
      );
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      showToast(pickLang(lang, {
        ru: 'Зашифрованная копия создана!',
        en: 'Encrypted backup created!',
        by: 'Зашыфраваная копія створана!',
        de: 'Verschlüsseltes Backup erstellt!',
        fr: 'Sauvegarde chiffrée créée !',
        zh: '已创建加密备份！',
      }));
    } catch (error) {
      console.error('Error gathering user data:', error);
      showToast(pickLang(lang, {
        ru: 'Ошибка создания копии!',
        en: 'Error creating backup!',
        by: 'Памылка стварэння копіі!',
        de: 'Fehler beim Erstellen des Backups!',
        fr: 'Erreur lors de la sauvegarde !',
        zh: '创建备份失败！',
      }));
    } finally {
      setIsDownloadingData(false);
    }
  };

  const handleUploadBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setPendingRestoreFile(file);
  };

  return (
    <ModalPortal>
      <AnimatePresence>
        <div className="fixed inset-0 z-[99999] flex items-center justify-center px-4 bg-black/75 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            className={`glass-modal border border-white/15 rounded-[2rem] sm:rounded-[2.5rem] shadow-[0_0_60px_rgba(0,0,0,0.75)] w-full transition-all duration-300 overflow-hidden relative max-h-[92vh] flex flex-col ${
              activeProfileTab === 'security' || activeProfileTab === 'activity_logs'
                ? 'max-w-2xl'
                : 'max-w-lg'
            }`}
          >
            {/* Header Cover */}
            <div className="relative shrink-0">
              <div className="h-28 bg-gradient-to-br from-zinc-900/90 via-neutral-800/70 to-zinc-950/95 relative overflow-hidden border-b border-white/10">
                <div className="absolute inset-0 opacity-35">
                  <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-72 h-72 bg-[radial-gradient(circle_at_50%_50%,#ff4d4d,transparent_70%)] blur-2xl pointer-events-none" />
                </div>
                <button
                  onClick={onClose}
                  className="absolute top-5 right-5 p-2 bg-black/40 hover:bg-black/60 rounded-xl text-white/80 hover:text-white transition-all z-20 border border-white/15 hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="px-6 sm:px-8 pt-4 pb-8 flex-1 overflow-y-auto custom-scrollbar">
              {/* Avatar */}
              <div className="flex flex-col items-center justify-center mb-6 -mt-16 gap-3">
                <div className="relative group">
                  <img
                    src={photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=18181b&color=fff`}
                    alt="Avatar"
                    className="w-32 h-32 sm:w-36 sm:h-36 shrink-0 aspect-square rounded-full border-4 border-white/20 bg-zinc-900 object-cover shadow-[0_10px_30px_rgba(0,0,0,0.6)] ring-4 ring-black/40 transition-transform group-hover:scale-105"
                  />

                  {isOwnProfile && (
                    <button
                      onClick={() => setIsEditingPhoto(true)}
                      className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-full text-white cursor-pointer"
                      title={pickLang(lang, { ru: 'Изменить фото профиля', en: 'Change avatar', by: 'Змяніць фота профілю', de: 'Profilbild ändern', fr: 'Changer l’avatar', zh: '更换头像' })}
                    >
                      <Camera size={32} />
                    </button>
                  )}

                  <div className="absolute -bottom-1 -right-1 p-2 bg-[#ff4d4d] rounded-full shadow-lg border-2 border-zinc-950 text-white">
                    <Award size={16} />
                  </div>
                </div>
              </div>

              {isEditingPhoto && isOwnProfile && (
                <div className="mb-6 p-6 glass-panel rounded-[2rem] border-2 border-dashed border-[#ff4d4d]/35 hover:border-[#ff4d4d]/60 transition-colors space-y-5 relative overflow-hidden shadow-2xl">
                  {/* Drag-and-drop zone */}
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-6 bg-black/30 border border-white/15 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center transition-all ${
                      isDragging
                        ? 'bg-[#ff4d4d]/10 border-[#ff4d4d] scale-[0.98]'
                        : 'hover:bg-white/[0.06] hover:border-[#ff4d4d]/40'
                    }`}
                  >
                    {isUpdating ? (
                      <div className="space-y-3">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#ff4d4d] mx-auto" />
                        <p className="text-xs font-black uppercase tracking-widest text-white/60">
                          {pickLang(lang, { ru: 'Обработка файла...', en: 'Processing file...', by: 'Апрацоўка файла...', de: 'Datei wird verarbeitet...', fr: 'Traitement du fichier...', zh: '正在处理文件...' })}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="w-12 h-12 bg-[#ff4d4d]/10 rounded-full flex items-center justify-center mb-3 text-[#ff4d4d] border border-[#ff4d4d]/20">
                          <Upload size={22} className={isDragging ? 'animate-bounce' : ''} />
                        </div>
                        <h5 className="text-sm font-black text-white uppercase tracking-wider mb-1">
                          {pickLang(lang, { ru: 'Перетащите изображение сюда', en: 'Drag & drop image here', by: 'Перацягніце выяву сюды', de: 'Bild hierher ziehen', fr: 'Glissez-déposez l’image ici', zh: '将图片拖放到此处' })}
                        </h5>
                        <p className="text-[10px] text-white/50 font-black uppercase tracking-widest mb-3">
                          {pickLang(lang, { ru: 'или нажмите, чтобы выбрать файл', en: 'or click to browse files', by: 'або націсніце, каб выбраць файл', de: 'oder klicken zum Auswählen', fr: 'ou cliquez pour parcourir', zh: '或点击浏览文件' })}
                        </p>
                        <span className="text-[9px] bg-white/10 text-white/60 border border-white/15 px-2 py-1 rounded-lg uppercase tracking-widest font-mono">
                          JPG, PNG, WEBP (Max 10MB)
                        </span>
                      </>
                    )}
                  </div>

                  {/* Or URL block */}
                  <div className="relative flex py-1 items-center">
                    <div className="flex-grow border-t border-white/10"></div>
                    <span className="flex-shrink mx-4 text-[10px] font-black uppercase tracking-widest text-white/40">
                      {pickLang(lang, { ru: 'или используйте ссылку', en: 'or use web link', by: 'або выкарыстоўвайце спасылку', de: 'oder Weblink verwenden', fr: 'ou utiliser un lien web', zh: '或使用网页链接' })}
                    </span>
                    <div className="flex-grow border-t border-white/10"></div>
                  </div>

                  <div className="space-y-4">
                    <input
                      type="text"
                      value={newPhotoURL}
                      onChange={(e) => setNewPhotoURL(e.target.value)}
                      className="w-full glass-input border border-white/15 rounded-xl px-4 py-3.5 text-sm text-white outline-none focus:border-[#ff4d4d] transition-all"
                      placeholder={pickLang(lang, { ru: 'Вставьте URL картинки...', en: 'Paste image URL here...', by: 'Устаўце URL карцінкі...', de: 'Bild-URL hier einfügen...', fr: 'Collez l’URL de l’image...', zh: '在此粘贴图片 URL...' })}
                    />

                    <div className="flex gap-3 items-center justify-end">
                      <button
                        onClick={() => setIsEditingPhoto(false)}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 text-white/70 hover:text-white px-4 py-3 hover:bg-white/10 border border-white/15 rounded-xl transition-all cursor-pointer font-black uppercase tracking-widest text-[10px] h-[46px]"
                      >
                        <X size={14} />
                        {t.profileCancel}
                      </button>

                      <button
                        onClick={handleUpdatePhoto}
                        disabled={isUpdating || !newPhotoURL.trim()}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-3 bg-[#ff4d4d] text-white font-black uppercase tracking-widest text-xs rounded-xl hover:bg-white hover:text-zinc-950 transition-all disabled:opacity-50 active:scale-95 shadow-lg cursor-pointer h-[46px]"
                      >
                        <Check size={16} />
                        OK
                      </button>
                    </div>
                  </div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              )}

              <div className="flex flex-col items-center justify-center text-center mb-6">
                {isEditingName && isOwnProfile ? (
                  <div className="flex flex-col gap-1 w-full max-w-xs">
                    <div className="flex items-center gap-2 w-full">
                      <input
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="flex-1 min-w-0 bg-white/5 border border-[#ff4d4d] rounded-xl px-4 py-2 text-white focus:outline-none text-lg font-bold text-center"
                        placeholder={t.profileEnterName}
                        maxLength={20}
                        autoFocus
                      />
                      <button
                        onClick={handleUpdateName}
                        disabled={isUpdating}
                        className="shrink-0 p-2.5 bg-[#ff4d4d] text-white rounded-xl hover:bg-white hover:text-zinc-950 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Check size={18} />
                      </button>
                    </div>
                    <span className="text-[10px] text-gray-400 font-mono font-bold px-1">
                      {newName.length}/20 {pickLang(lang, { ru: 'символов', en: 'chars', by: 'сімвалаў', de: 'Zeichen', fr: 'car.', zh: '字符' })}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2 group">
                    <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-sm">{user.displayName}</h2>
                    {isOwnProfile && (
                      <button
                        onClick={() => setIsEditingName(true)}
                        className="p-1.5 text-white/50 hover:text-[#ff4d4d] opacity-80 hover:opacity-100 transition-all rounded-lg hover:bg-white/5 cursor-pointer"
                        title={pickLang(lang, { ru: 'Изменить имя', en: 'Edit name', by: 'Змяніць імя', de: 'Namen bearbeiten', fr: 'Modifier le nom', zh: '修改名称' })}
                      >
                        <Edit2 size={16} />
                      </button>
                    )}
                  </div>
                )}
                <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[#ff4d4d] text-xs font-black uppercase tracking-wider">
                  <Zap size={13} className="text-[#ff4d4d]" />
                  <span>{getRoleDisplay()}</span>
                </div>
              </div>

              {/* Logout */}
              {(isOwnProfile || (user && currentUser && user.uid === currentUser.uid)) && (
                <div className="mb-6">
                  <button
                    onClick={logout}
                    className="w-full flex items-center justify-center gap-2 bg-red-500/10 text-red-400 border border-red-500/20 px-4 py-3 rounded-2xl font-black uppercase tracking-wider hover:bg-red-500/20 transition-all active:scale-95 text-xs cursor-pointer"
                  >
                    <LogOut size={16} className="shrink-0" />
                    <span className="truncate">{t.logout}</span>
                  </button>
                </div>
              )}

              {/* Tab Switcher */}
              <div className="mb-6">
                <div
                  ref={profileTabsRef}
                  className="flex items-center overflow-x-auto no-scrollbar gap-1.5 p-1.5 bg-white/[0.04] border border-white/10 rounded-2xl"
                >
                  <button
                    onClick={() => setActiveProfileTab('info')}
                    className={`px-3 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      activeProfileTab === 'info'
                        ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {t.profileInfo}
                  </button>

                  {isOwnProfile && (
                    <>
                      <button
                        onClick={() => {
                          setActiveProfileTab('security');
                          setSecuritySubTab('2fa');
                        }}
                        className={`px-3 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer ${
                          activeProfileTab === 'security' && securitySubTab === '2fa'
                            ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                            : 'text-white/60 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Smartphone size={13} className="shrink-0" />
                        <span>2FA</span>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${totpConfig?.enabled ? 'bg-emerald-400' : 'bg-white/25'}`} />
                      </button>

                      <button
                        onClick={() => {
                          setActiveProfileTab('activity_logs');
                          setSecuritySubTab('activity_logs');
                        }}
                        className={`px-3 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer ${
                          (activeProfileTab === 'activity_logs' || (activeProfileTab === 'security' && securitySubTab === 'activity_logs'))
                            ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                            : 'text-white/60 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Clock size={13} className="shrink-0" />
                        <span>{pickLang(lang, { ru: 'Журнал', en: 'Logs', by: 'Журнал', de: 'Protokoll', fr: 'Journaux', zh: '日志' })}</span>
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => setActiveProfileTab('activities')}
                    className={`px-3 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      activeProfileTab === 'activities'
                        ? 'bg-[#ff4d4d] text-white border border-white/20 shadow-sm'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Sparkles size={13} className="shrink-0" />
                    <span>{pickLang(lang, { ru: 'Активности и посты', en: 'Activities & Posts', by: 'Актыўнасці і пасты', de: 'Aktivitäten & Beiträge', fr: 'Activités & Publications', zh: '动态与帖子' })}</span>
                    {unifiedActivities.length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/25 font-mono">
                        {unifiedActivities.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {activeProfileTab === 'activities' ? (
                  <motion.div
                    key="activities"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-4 mb-8"
                  >
                    {/* Header link to main "Активности и посты" feed */}
                    <div className="glass-panel border border-white/15 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles size={14} className="text-[#ff4d4d] shrink-0" />
                          <span>{pickLang(lang, { ru: 'Все публикации и активности', en: 'All Posts & Activities', by: 'Усе публікацыі і актыўнасці', de: 'Alle Beiträge & Aktivitäten', fr: 'Toutes les publications', zh: '所有帖子与动态' })}</span>
                        </div>
                        <p className="text-[11px] text-white/55 mt-0.5">
                          {pickLang(lang, {
                            ru: 'Новые посты сразу появляются в ленте «Активности и посты».',
                            en: 'New posts are published directly to the Activities & Posts feed.',
                            by: 'Новыя пасты адразу з’яўляюцца ў стужцы «Актыўнасці і пасты».',
                            de: 'Neue Beiträge erscheinen direkt im Feed „Aktivitäten & Beiträge“.',
                            fr: 'Les nouvelles publications apparaissent directement dans le fil.',
                            zh: '新帖子会直接发布到“动态与帖子”信息流中。',
                          })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateToActivitiesSection()}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#ff4d4d] text-white hover:bg-white hover:text-zinc-950 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer active:scale-95"
                      >
                        <span>{pickLang(lang, { ru: 'Открыть ленту', en: 'Open Feed', by: 'Адкрыць стужку', de: 'Feed öffnen', fr: 'Ouvrir le fil', zh: '打开动态' })}</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>

                    {isOwnProfile && (
                      <form onSubmit={handleCreateActivityPost} className="space-y-2.5 glass-panel border border-white/10 rounded-2xl p-3.5">
                        <input
                          type="text"
                          value={newPostTitle}
                          onChange={(e) => setNewPostTitle(e.target.value)}
                          placeholder={pickLang(lang, { ru: 'Заголовок (необязательно)...', en: 'Title (optional)...', by: 'Загаловак (неабавязкова)...', de: 'Titel (optional)...', fr: 'Titre (facultatif)...', zh: '标题（可选）...' })}
                          className="w-full glass-input border border-white/10 rounded-xl px-3.5 py-2 text-xs font-bold text-white placeholder-white/40 outline-none focus:border-[#ff4d4d]"
                        />

                        <MarkdownEditorToolbar
                          textareaRef={createPostTextareaRef}
                          content={newPostText}
                          onChange={handleNewPostTextChange}
                          viewMode={createViewMode}
                          setViewMode={setCreateViewMode}
                          lang={lang}
                          compact={true}
                          onUndo={handleCreatePostUndo}
                          onRedo={handleCreatePostRedo}
                          canUndo={createHistoryPast.length > 0}
                          canRedo={createHistoryFuture.length > 0}
                        />

                        {createViewMode !== 'preview' && (
                          <textarea
                            ref={createPostTextareaRef}
                            value={newPostText}
                            onChange={(e) => handleNewPostTextChange(e.target.value)}
                            placeholder={t.profileWhatsNew}
                            className="w-full glass-input border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/40 outline-none focus:border-[#ff4d4d] transition-colors resize-y min-h-[100px]"
                          />
                        )}

                        {createViewMode !== 'edit' && (
                          <div className="glass-panel border border-white/10 rounded-xl p-3 min-h-[90px] max-h-[240px] overflow-y-auto custom-scrollbar">
                            {newPostText.trim() ? (
                              <MarkdownRenderer content={newPostText} />
                            ) : (
                              <p className="text-xs text-white/40 italic">
                                {pickLang(lang, { ru: 'Предпросмотр форматирования...', en: 'Formatting preview...', by: 'Папярэдні прагляд фарматавання...', de: 'Formatierungsvorschau...', fr: 'Aperçu du formatage...', zh: '格式化预览...' })}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={!newPostText.trim() || isPublishingPost}
                            className="bg-[#ff4d4d] text-white hover:bg-white hover:text-zinc-950 px-5 py-2 rounded-xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 cursor-pointer active:scale-95"
                          >
                            {isPublishingPost
                              ? pickLang(lang, { ru: 'Публикация...', en: 'Publishing...', by: 'Публікацыя...', de: 'Wird veröffentlicht...', fr: 'Publication...', zh: '发布中...' })
                              : t.profilePost}
                          </button>
                        </div>
                      </form>
                    )}

                    {(threadsLoading || legacyPostsLoading) && unifiedActivities.length === 0 ? (
                      <div className="flex justify-center py-8">
                        <div className="w-6 h-6 border-2 border-[#ff4d4d] border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : unifiedActivities.length === 0 ? (
                      <div className="text-center py-10 glass-panel rounded-2xl border border-white/10 text-white/50 text-sm">
                        {pickLang(lang, { ru: 'Пока нет публикаций и активностей', en: 'No activities or posts yet', by: 'Пакуль няма публікацый і актыўнасцяў', de: 'Noch keine Aktivitäten oder Beiträge', fr: 'Aucune activité pour le moment', zh: '暂无动态或帖子' })}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {unifiedActivities.map((item) => {
                          const itemKey = `${item.source}:${item.id}`;
                          const isEditing = editingActivityKey === itemKey;
                          return (
                            <div key={itemKey} className="glass-card p-4 rounded-2xl border border-white/10 group space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                    item.source === 'thread'
                                      ? 'bg-[#ff4d4d]/15 text-[#ff6b6b] border-[#ff4d4d]/30'
                                      : item.source === 'legacy_story'
                                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                        : 'bg-white/10 text-white/75 border-white/15'
                                  }`}>
                                    {item.source === 'thread'
                                      ? pickLang(lang, { ru: 'Лента', en: 'Feed', by: 'Стужка', de: 'Feed', fr: 'Fil', zh: '动态' })
                                      : item.source === 'legacy_story'
                                        ? pickLang(lang, { ru: 'Архив истории', en: 'Story Archive', by: 'Архіў гісторыі', de: 'Story-Archiv', fr: 'Archive', zh: '历史归档' })
                                        : pickLang(lang, { ru: 'Запись профиля', en: 'Profile Note', by: 'Запіс профілю', de: 'Profilnotiz', fr: 'Note de profil', zh: '个人笔记' })}
                                  </span>
                                  {item.title && item.title !== item.text && (
                                    <span className="text-xs font-bold text-white truncate">{item.title}</span>
                                  )}
                                </div>

                                {item.source === 'thread' && (
                                  <button
                                    type="button"
                                    onClick={() => navigateToActivitiesSection(item.id)}
                                    className="text-[11px] font-bold text-[#ff6b6b] hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                  >
                                    <span>{pickLang(lang, { ru: 'Открыть', en: 'View', by: 'Адкрыць', de: 'Öffnen', fr: 'Ouvrir', zh: '查看' })}</span>
                                    <ExternalLink size={11} />
                                  </button>
                                )}
                              </div>

                              {isEditing ? (
                                <div className="space-y-2.5">
                                  {item.source === 'thread' && (
                                    <input
                                      type="text"
                                      value={editingActivityTitle}
                                      onChange={(e) => setEditingActivityTitle(e.target.value)}
                                      placeholder={pickLang(lang, { ru: 'Заголовок...', en: 'Title...', by: 'Загаловак...', de: 'Titel...', fr: 'Titre...', zh: '标题...' })}
                                      className="w-full glass-input border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#ff4d4d]"
                                    />
                                  )}
                                  <MarkdownEditorToolbar
                                    textareaRef={editActivityTextareaRef}
                                    content={editingActivityText}
                                    onChange={setEditingActivityText}
                                    viewMode={editActivityViewMode}
                                    setViewMode={setEditActivityViewMode}
                                    lang={lang}
                                    compact={true}
                                  />
                                  {editActivityViewMode !== 'preview' && (
                                    <textarea
                                      ref={editActivityTextareaRef}
                                      value={editingActivityText}
                                      onChange={(e) => setEditingActivityText(e.target.value)}
                                      className="w-full glass-input border border-[#ff4d4d]/60 rounded-xl p-3 text-sm text-white outline-none min-h-[110px] resize-y"
                                    />
                                  )}
                                  {editActivityViewMode !== 'edit' && (
                                    <div className="glass-panel border border-white/10 rounded-xl p-3 min-h-[90px] max-h-[220px] overflow-y-auto custom-scrollbar">
                                      <MarkdownRenderer content={editingActivityText} />
                                    </div>
                                  )}
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingActivityKey(null);
                                        setEditingActivityTitle('');
                                        setEditingActivityText('');
                                        setEditActivityViewMode('edit');
                                      }}
                                      className="text-xs text-white/55 hover:text-white uppercase font-bold cursor-pointer"
                                    >
                                      {t.profileCancel}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveActivityEdit(item)}
                                      className="text-xs text-[#ff6b6b] hover:text-white uppercase font-bold cursor-pointer"
                                    >
                                      {t.profileSave}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div className="text-sm text-white/90 leading-relaxed break-words">
                                    <MarkdownRenderer content={item.text} />
                                  </div>

                                  {item.mediaUrl && (
                                    item.mediaUrl.trim().startsWith('{') ? (
                                      <div className="mt-2 aspect-square max-w-[200px] w-full bg-black/50 rounded-lg overflow-hidden border border-white/15">
                                        <div
                                          className="w-full h-full grid"
                                          style={{
                                            gridTemplateColumns: 'repeat(32, 1fr)',
                                            gridTemplateRows: 'repeat(32, 1fr)'
                                          }}
                                        >
                                          {(() => {
                                            let pixelsObj: any = {};
                                            try { pixelsObj = JSON.parse(item.mediaUrl); } catch {}
                                            const cells = [];
                                            for (let y = 0; y < 32; y++) {
                                              for (let x = 0; x < 32; x++) {
                                                const pixelId = `${x},${y}`;
                                                const pixel = pixelsObj[pixelId];
                                                cells.push(
                                                  <div key={pixelId} style={{ backgroundColor: pixel?.color || '#111116' }} />
                                                );
                                              }
                                            }
                                            return cells;
                                          })()}
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="mt-2 max-w-full rounded-xl overflow-hidden border border-white/15 bg-black/40">
                                        <MediaViewer url={item.mediaUrl} isCompact={true} />
                                      </div>
                                    )
                                  )}

                                  <div className="flex justify-between items-center pt-1 text-[10px] text-white/45 font-bold uppercase tracking-wider">
                                    <div className="flex items-center gap-3">
                                      <span>
                                        {item.createdAtMs
                                          ? new Date(item.createdAtMs).toLocaleDateString(getIntlLocale(lang), {
                                              day: 'numeric',
                                              month: 'short',
                                              hour: '2-digit',
                                              minute: '2-digit'
                                            })
                                          : ''}
                                      </span>
                                    </div>

                                    {isOwnProfile && (
                                      <div className="flex gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                        {item.source !== 'legacy_story' && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingActivityKey(itemKey);
                                                setEditingActivityTitle(item.title || '');
                                                setEditingActivityText(item.text);
                                                setEditActivityViewMode('edit');
                                              }}
                                              className="text-white/50 hover:text-white cursor-pointer"
                                              title={pickLang(lang, { ru: 'Редактировать', en: 'Edit', by: 'Рэдагаваць', de: 'Bearbeiten', fr: 'Modifier', zh: '编辑' })}
                                            >
                                              <Edit2 size={14} />
                                            </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteActivity(item)}
                                          className="text-white/50 hover:text-red-400 cursor-pointer"
                                          title={pickLang(lang, { ru: 'Удалить', en: 'Delete', by: 'Выдаліць', de: 'Löschen', fr: 'Supprimer', zh: '删除' })}
                                        >
                                          <Trash2 size={14} />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                ) : (activeProfileTab === 'security' || activeProfileTab === 'activity_logs') && isOwnProfile && user ? (
                  <motion.div
                    key="security_and_logs"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-8 space-y-6"
                  >
                    <div className="grid grid-cols-2 gap-2 p-1.5 glass-panel border border-white/15 rounded-2xl">
                      <button
                        onClick={() => {
                          setActiveProfileTab('security');
                          setSecuritySubTab('2fa');
                        }}
                        className={`py-2.5 px-3 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                          (activeProfileTab === 'security' && securitySubTab === '2fa')
                            ? 'bg-[#ff4d4d] text-white shadow-md'
                            : 'text-white/60 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Smartphone size={14} className="shrink-0" />
                        <span className="truncate">{pickLang(lang, { ru: '2FA Защита', en: '2FA Security', by: '2FA Абарона', de: '2FA-Schutz', fr: 'Sécurité 2FA', zh: '2FA 防护' })}</span>
                        <span className={`w-2 h-2 rounded-full shrink-0 ${totpConfig?.enabled ? 'bg-emerald-400' : 'bg-white/25'}`} />
                      </button>

                      <button
                        onClick={() => {
                          setActiveProfileTab('activity_logs');
                          setSecuritySubTab('activity_logs');
                        }}
                        className={`py-2.5 px-3 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                          activeProfileTab === 'activity_logs' || securitySubTab === 'activity_logs'
                            ? 'bg-gradient-to-r from-amber-500 to-[#ff4d4d] text-white shadow-md font-black'
                            : 'text-white/60 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Clock size={14} className="shrink-0" />
                        <span className="truncate">{pickLang(lang, { ru: 'Журнал проверок', en: 'Checkpoint Logs', by: 'Журнал праверак', de: 'Prüfprotokoll', fr: 'Journaux', zh: '验证日志' })}</span>
                      </button>
                    </div>

                    {activeProfileTab === 'activity_logs' || securitySubTab === 'activity_logs' ? (
                      <SecurityActivityLogSection
                        userId={user.uid}
                        lang={lang}
                        onToast={(msg) => showToast(msg)}
                      />
                    ) : (
                      <TotpProfileSection
                        userId={user.uid}
                        userEmail={user.email || ''}
                        lang={lang}
                        onTotpStatusChanged={() => {
                          if (user.uid) {
                            fetchUserTotpConfig(user.uid).then(cfg => setTotpConfig(cfg));
                          }
                        }}
                        onToast={(msg) => showToast(msg)}
                      />
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="info"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    {/* Stats Grid */}
                    <div className="grid grid-cols-3 gap-3 mb-6">
                      {stats.map((stat, i) => (
                        <div key={i} className="glass-panel p-3.5 rounded-2xl border border-white/10 hover:border-white/20 transition-all flex flex-col items-center text-center group bg-white/[0.03]">
                          <div className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                            <stat.icon size={17} className={stat.color} />
                          </div>
                          <div className="text-[10px] font-bold text-white/45 uppercase tracking-wider mb-0.5">{stat.label}</div>
                          <div className="text-sm font-black text-white font-mono">{stat.value}</div>
                        </div>
                      ))}
                    </div>

                    {/* Info List */}
                    <div className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 glass-panel p-3.5 sm:p-4 rounded-2xl border border-white/10 group hover:border-white/20 transition-all">
                        <div className="flex items-center gap-3.5 flex-1">
                          <div className={`p-2 rounded-xl shrink-0 ${isVerified ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                            {isVerified ? <Check size={18} /> : <Shield size={18} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[10px] font-bold text-white/45 uppercase tracking-wider mb-0.5">
                              {pickLang(lang, { ru: 'Статус верификации', en: 'Verification Status', by: 'Статус верыфікацыі', de: 'Verifizierungsstatus', fr: 'Statut de vérification', zh: '认证状态' })}
                            </div>
                            <div className={`text-xs font-black uppercase tracking-wider ${isVerified ? 'text-emerald-400' : 'text-red-400'}`}>
                              {isVerified
                                ? pickLang(lang, { ru: 'Верифицирован', en: 'Verified', by: 'Верыфікаваны', de: 'Verifiziert', fr: 'Vérifié', zh: '已认证' })
                                : pickLang(lang, { ru: 'Не верифицирован', en: 'Not Verified', by: 'Не верыфікаваны', de: 'Nicht verifiziert', fr: 'Non vérifié', zh: '未认证' })}
                            </div>
                          </div>
                        </div>
                        {isOwnProfile && !isVerified && (
                          <button
                            onClick={async () => {
                              try {
                                if (sendVerificationEmail) {
                                  await sendVerificationEmail();
                                  showToast(
                                    pickLang(lang, {
                                      ru: 'Ссылка для подтверждения отправлена на вашу почту!',
                                      en: 'Verification link sent!',
                                      by: 'Спасылка для пацвярджэння адпраўлена на вашу пошту!',
                                      de: 'Bestätigungslink gesendet!',
                                      fr: 'Lien de vérification envoyé !',
                                      zh: '验证链接已发送至您的邮箱！',
                                    }),
                                    4000
                                  );
                                }
                              } catch {
                                showToast(pickLang(lang, {
                                  ru: 'Ошибка отправки ссылки!',
                                  en: 'Error sending verification link!',
                                  by: 'Памылка адпраўкі спасылкі!',
                                  de: 'Fehler beim Senden des Links!',
                                  fr: 'Erreur lors de l’envoi du lien !',
                                  zh: '发送验证链接失败！',
                                }));
                              }
                            }}
                            className="w-full sm:w-auto shrink-0 text-center text-[10px] font-black uppercase tracking-wider bg-[#ff4d4d] text-white px-4 py-2 rounded-xl hover:bg-white hover:text-zinc-950 hover:scale-105 transition-all cursor-pointer shadow-md"
                          >
                            {pickLang(lang, { ru: 'Подтвердить', en: 'Verify', by: 'Пацвердзіць', de: 'Verifizieren', fr: 'Vérifier', zh: '去认证' })}
                          </button>
                        )}
                      </div>

                      {canSeeEmail && (
                        <div className="flex items-center gap-3.5 glass-panel p-3.5 sm:p-4 rounded-2xl border border-white/10 group hover:border-white/20 transition-all">
                          <div className="p-2 bg-[#ff4d4d]/10 rounded-xl text-[#ff4d4d] border border-[#ff4d4d]/20">
                            <Mail size={18} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[10px] font-bold text-white/45 uppercase tracking-wider mb-0.5">{t.profileEmail}</div>
                            <div className="text-xs text-white/90 truncate font-mono">{user.email}</div>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-3.5 glass-panel p-3.5 sm:p-4 rounded-2xl border border-white/10 group hover:border-white/20 transition-all">
                        <div className="p-2 bg-[#ff4d4d]/10 rounded-xl text-[#ff4d4d] border border-[#ff4d4d]/20">
                          <Calendar size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-bold text-white/45 uppercase tracking-wider mb-0.5">{t.profileMemberSince}</div>
                          <div className="text-xs text-white/90">{creationDate}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3.5 glass-panel p-3.5 sm:p-4 rounded-2xl border border-white/10 group hover:border-white/20 transition-all">
                        <div className="p-2 bg-[#ff4d4d]/10 rounded-xl text-[#ff4d4d] border border-[#ff4d4d]/20">
                          <Hash size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-bold text-white/45 uppercase tracking-wider mb-0.5">UID</div>
                          <div className="text-xs font-mono text-white/60 truncate">{user.uid}</div>
                        </div>
                        <button
                          onClick={handleCopyId}
                          className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/50 hover:text-white cursor-pointer"
                          title={pickLang(lang, { ru: 'Скопировать UID', en: 'Copy UID', by: 'Скапіяваць UID', de: 'UID kopieren', fr: 'Copier l’UID', zh: '复制 UID' })}
                        >
                          <Copy size={15} />
                        </button>
                      </div>

                      {isOwnProfile && (
                        <div className="mt-6 glass-panel border border-white/10 p-5 rounded-2xl flex flex-col gap-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h4 className="text-xs font-black text-[#ff4d4d] uppercase tracking-wider mb-1 flex items-center gap-2">
                                <Smartphone size={14} />
                                {pickLang(lang, {
                                  ru: 'Двухфакторная Аутентификация (2FA / TOTP)',
                                  en: 'Two-Factor Authentication (2FA / TOTP)',
                                  by: 'Двухфактарная Аўтэнтыфікацыя (2FA / TOTP)',
                                  de: 'Zwei-Faktor-Authentifizierung (2FA / TOTP)',
                                  fr: 'Authentification à deux facteurs (2FA / TOTP)',
                                  zh: '双重身份验证 (2FA / TOTP)',
                                })}
                              </h4>
                              <p className="text-[10px] text-white/55 leading-relaxed">
                                {pickLang(lang, {
                                  ru: 'Защитите аккаунт одноразовыми 6-значными кодами из Google Authenticator, Microsoft Authenticator или Apple Passwords. Требуется для подтверждения критических операций.',
                                  en: 'Protect your account with 6-digit one-time passcodes from Google Authenticator, Authy, or Apple Passwords. Required for critical security actions.',
                                  by: 'Абараніце акаўнт аднаразовымі 6-значнымі кодамі з Google Authenticator, Microsoft Authenticator ці Apple Passwords. Патрабуецца для пацвярджэння крытычных аперацый.',
                                  de: 'Schützen Sie Ihr Konto mit 6-stelligen Einmalcodes (Google Authenticator, Authy usw.). Erforderlich für kritische Sicherheitsaktionen.',
                                  fr: 'Protégez votre compte avec des codes à 6 chiffres (Google Authenticator, Authy, Apple Passwords). Requis pour les actions critiques.',
                                  zh: '使用来自身份验证器的 6 位动态验证码保护账号安全，用于确认关键安全操作。',
                                })}
                              </p>
                            </div>
                            <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shrink-0 border ${
                              totpConfig?.enabled
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                : 'bg-white/10 text-white/55 border-white/20'
                            }`}>
                              {totpConfig?.enabled
                                ? pickLang(lang, { ru: 'АКТИВНА', en: 'ACTIVE', by: 'АКТЫЎНА', de: 'AKTIV', fr: 'ACTIF', zh: '已启用' })
                                : pickLang(lang, { ru: 'ОТКЛЮЧЕНА', en: 'OFF', by: 'АДКЛЮЧАНА', de: 'AUS', fr: 'DÉSACTIVÉ', zh: '已关闭' })}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              onClick={() => {
                                setActiveProfileTab('security');
                                setSecuritySubTab('2fa');
                              }}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#ff4d4d] hover:bg-white hover:text-zinc-950 text-white transition-all rounded-xl text-xs font-black uppercase tracking-wider shadow-md active:scale-95 cursor-pointer"
                            >
                              <KeyRound size={14} className="shrink-0" />
                              <span>
                                {totpConfig?.enabled
                                  ? pickLang(lang, { ru: 'Настройки 2FA', en: '2FA Settings', by: 'Налады 2FA', de: '2FA-Einstellungen', fr: 'Paramètres 2FA', zh: '2FA 设置' })
                                  : pickLang(lang, { ru: 'Настроить 2FA с QR', en: 'Setup 2FA with QR', by: 'Наладзіць 2FA з QR', de: '2FA per QR einrichten', fr: 'Configurer 2FA par QR', zh: '通过二维码设置 2FA' })}
                              </span>
                            </button>

                            <button
                              onClick={() => {
                                setActiveProfileTab('activity_logs');
                                setSecuritySubTab('activity_logs');
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white/5 hover:bg-white/15 text-white/90 transition-all rounded-xl text-xs font-black uppercase tracking-wider active:scale-95 cursor-pointer border border-white/15 glass-pill"
                            >
                              <Clock size={14} className="shrink-0 text-[#ff4d4d]" />
                              <span>{pickLang(lang, { ru: 'Журнал проверок', en: 'Checkpoint Logs', by: 'Журнал праверак', de: 'Prüfprotokoll', fr: 'Journaux', zh: '验证日志' })}</span>
                            </button>

                            <button
                              onClick={() => setIsTotpModalOpen(true)}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white/5 hover:bg-white/15 text-white/90 transition-all rounded-xl text-xs font-bold active:scale-95 cursor-pointer border border-white/15 glass-pill"
                            >
                              <QrCode size={14} className="shrink-0 text-[#ff4d4d]" />
                              <span>{pickLang(lang, { ru: 'Мастер', en: 'Wizard', by: 'Майстар', de: 'Assistent', fr: 'Assistant', zh: '设置向导' })}</span>
                            </button>

                            {totpConfig?.enabled && (
                              <span className="text-[11px] text-white/50 font-mono">
                                {totpConfig.backupCodes?.length || 0} {pickLang(lang, { ru: 'резервных кодов', en: 'backup codes', by: 'рэзервовых кодаў', de: 'Backup-Codes', fr: 'codes de secours', zh: '个备用码' })}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {isOwnProfile && (
                        <div className="mt-4 glass-panel border border-white/10 p-5 rounded-2xl flex flex-col gap-4">
                          <div>
                            <h4 className="text-xs font-black text-[#ff4d4d] uppercase tracking-wider mb-1 flex items-center gap-2">
                              <Shield size={14} />
                              {pickLang(lang, { ru: 'Защищенное резервное копирование', en: 'Secure Backup & Restore', by: 'Абароненае рэзервовае капіяванне', de: 'Sicheres Backup & Wiederherstellung', fr: 'Sauvegarde sécurisée', zh: '安全备份与恢复' })}
                            </h4>
                            <p className="text-[10px] text-white/55 leading-relaxed">
                              {pickLang(lang, {
                                ru: 'Экспортируйте ваши публикации, активности и теории в виде зашифрованного архива. Данные защищены вашей кодовой фразой и могут быть восстановлены только с её помощью.',
                                en: 'Export your activities, posts, and theories into a passphrase-encrypted archive. Your data stays private and requires your passphrase to restore.',
                                by: 'Экспартуйце вашы публікацыі, актыўнасці і тэорыі ў выглядзе зашыфраванага архіва. Даныя абаронены вашай кодавай фразай.',
                                de: 'Exportieren Sie Ihre Aktivitäten, Beiträge und Theorien in ein verschlüsseltes Archiv. Ihre Daten bleiben geschützt.',
                                fr: 'Exportez vos activités, publications et théories dans une archive chiffrée protégée par votre phrase secrète.',
                                zh: '将您的动态、帖子和理论导出为口令加密档案，只有使用您的口令才能恢复。',
                              })}
                            </p>
                          </div>

                          <div className="relative">
                            <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" />
                            <input
                              type="password"
                              value={backupPassphrase}
                              onChange={(e) => setBackupPassphrase(e.target.value)}
                              placeholder={pickLang(lang, {
                                ru: 'Кодовая фраза для шифрования / расшифровки...',
                                en: 'Backup encryption / restore passphrase...',
                                by: 'Кодавая фраза для шыфравання / расшыфроўкі...',
                                de: 'Passphrase für Verschlüsselung / Wiederherstellung...',
                                fr: 'Phrase secrète de chiffrement / restauration...',
                                zh: '备份加密 / 解密口令...',
                              })}
                              className="w-full glass-input border border-white/15 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white placeholder-white/40 outline-none focus:border-[#ff4d4d]"
                            />
                          </div>

                          <input
                            type="file"
                            ref={backupFileInputRef}
                            onChange={handleUploadBackup}
                            accept=".json"
                            className="hidden"
                          />

                          {pendingRestoreFile && !isUploadingBackup && (
                            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="text-xs text-white/90 min-w-0">
                                <div className="font-bold truncate">{pendingRestoreFile.name}</div>
                                <div className="text-[10px] text-white/60">
                                  {pickLang(lang, {
                                    ru: 'Подтвердите восстановление из архива',
                                    en: 'Confirm restoring from archive',
                                    by: 'Пацвердзіце аднаўленне з архіва',
                                    de: 'Wiederherstellung aus Archiv bestätigen',
                                    fr: 'Confirmer la restauration de l’archive',
                                    zh: '确认从归档文件恢复',
                                  })}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingRestoreFile(null);
                                    if (backupFileInputRef.current) backupFileInputRef.current.value = '';
                                  }}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-white/70 hover:text-white bg-white/10 cursor-pointer"
                                >
                                  {pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => performRestoreBackup(pendingRestoreFile)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-black uppercase bg-[#ff4d4d] text-white hover:bg-white hover:text-zinc-950 cursor-pointer"
                                >
                                  {pickLang(lang, { ru: 'Восстановить', en: 'Confirm', by: 'Аднавіць', de: 'Wiederherstellen', fr: 'Confirmer', zh: '确认恢复' })}
                                </button>
                              </div>
                            </div>
                          )}

                          {isUploadingBackup ? (
                            <div className="flex flex-col items-center justify-center p-4 glass-card rounded-xl border border-[#ff4d4d]/20 gap-3">
                              <div className="w-6 h-6 border-2 border-[#ff4d4d] border-t-transparent rounded-full animate-spin" />
                              <div className="text-[10px] font-bold text-[#ff4d4d] uppercase tracking-widest text-center">
                                {backupStatus}
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <button
                                onClick={handleDownloadData}
                                disabled={isDownloadingData}
                                className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#ff4d4d] text-white hover:bg-white hover:text-zinc-950 hover:scale-[1.02] transition-all rounded-xl text-xs font-black uppercase tracking-widest disabled:opacity-50 active:scale-95 shadow-md shadow-[#ff4d4d]/15 cursor-pointer"
                              >
                                {isDownloadingData ? (
                                  <>
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                                    <span>{pickLang(lang, { ru: 'Шифрование...', en: 'Encrypting...', by: 'Шыфраванне...', de: 'Verschlüsselung...', fr: 'Chiffrement...', zh: '加密中...' })}</span>
                                  </>
                                ) : (
                                  <>
                                    <Download size={14} className="shrink-0" />
                                    <span>{pickLang(lang, { ru: 'Скачать копию', en: 'Create Backup', by: 'Спампаваць копію', de: 'Backup erstellen', fr: 'Créer une sauvegarde', zh: '下载备份' })}</span>
                                  </>
                                )}
                              </button>

                              <button
                                onClick={() => backupFileInputRef.current?.click()}
                                className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-white/5 text-white border border-white/20 hover:border-[#ff4d4d] hover:bg-[#ff4d4d]/10 hover:scale-[1.02] transition-all rounded-xl text-xs font-black uppercase tracking-widest active:scale-95 cursor-pointer glass-pill"
                              >
                                <Upload size={14} className="shrink-0 text-[#ff4d4d]" />
                                <span>{pickLang(lang, { ru: 'Восстановить', en: 'Restore Backup', by: 'Аднавіць', de: 'Wiederherstellen', fr: 'Restaurer', zh: '恢复备份' })}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Toast */}
            <AnimatePresence>
              {toast && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-[#ff4d4d] text-white px-6 py-3 rounded-2xl text-sm font-black shadow-2xl border border-white/25 uppercase tracking-wider z-[70] text-center max-w-[90%]"
                >
                  {toast}
                </motion.div>
              )}
            </AnimatePresence>

            {/* TOTP 2FA Setup Modal */}
            {user && (
              <TotpSetupModal
                isOpen={isTotpModalOpen}
                onClose={() => {
                  setIsTotpModalOpen(false);
                  if (user.uid) {
                    fetchUserTotpConfig(user.uid).then(cfg => setTotpConfig(cfg));
                  }
                }}
                lang={lang}
                userId={user.uid}
                userEmail={user.email || ''}
                onTotpStatusChanged={() => {
                  if (user.uid) {
                    fetchUserTotpConfig(user.uid).then(cfg => setTotpConfig(cfg));
                  }
                }}
              />
            )}
          </motion.div>
        </div>
      </AnimatePresence>
    </ModalPortal>
  );
};
