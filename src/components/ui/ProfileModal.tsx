import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, User, Mail, Calendar, Hash, Edit2, Check, Copy, Award, Star, Zap, Shield, LogOut, MessageSquare, Camera, Upload, Download, Sparkles, Plus, Eye, Flame, Trash2, Smartphone, KeyRound, QrCode, Clock, ShieldCheck, History, ChevronLeft, ChevronRight } from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { updateProfile as updateAuthProfile } from 'firebase/auth';
import { ChatsList } from '../chat/ChatsList';
import { UserData } from '../../hooks/useUsers';
import { useUserPosts } from '../../hooks/useUserPosts';
import { useUserData } from '../../hooks/useUserData';
import { doc, setDoc, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import { encrypt, decrypt } from '../../utils/encryption';
import CryptoJS from 'crypto-js';
import { vercelFallback } from '../../utils/vercelFallback';
import { MediaViewer } from './MediaViewer';
import { useStories } from '../../hooks/useStories';
import { CreateStoryModal } from '../feed/CreateStoryModal';
import { StoryViewerModal } from '../feed/StoryViewerModal';
import { ModalPortal } from './ModalPortal';
import { useGamification } from '../../hooks/useGamification';
import { GamificationAvatarBadge } from '../gamification/GamificationAvatarBadge';
import { TotpSetupModal } from '../security/TotpSetupModal';
import { TotpProfileSection } from '../security/TotpProfileSection';
import { SecurityActivityLogSection } from '../security/SecurityActivityLogSection';
import { fetchUserTotpConfig, TotpConfig } from '../../utils/totp';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  viewUser?: UserData | null;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose, lang, viewUser }) => {
  const t = translations[lang];
  const { user: currentUser, logout, isAdmin, role: currentUserRole, updateGlobalPhoto, isVerified: isOwnVerified, sendVerificationEmail, reloadUser } = useAuth();
  const { xp: currentXp, reputation: currentRep, role: currentRole, photoURL: currentPhoto, updateProfile: updateUserData } = useUserData(lang);
  const { points: gamificationPoints, level: gamificationLevel, unclaimedCount: gamificationUnclaimed, claimAll: claimAllGamification } = useGamification();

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
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [showChats, setShowChats] = useState(false);
  const [showPosts, setShowPosts] = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState<'info' | 'posts' | 'stories' | 'security' | 'activity_logs'>('info');
  const [securitySubTab, setSecuritySubTab] = useState<'2fa' | 'activity_logs'>('2fa');
  const [isCreateStoryOpen, setIsCreateStoryOpen] = useState(false);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [isTotpModalOpen, setIsTotpModalOpen] = useState(false);
  const [totpConfig, setTotpConfig] = useState<TotpConfig | null>(null);

  const tabsNavRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isTabsDragging, setIsTabsDragging] = useState(false);
  const [tabsStartX, setTabsStartX] = useState(0);
  const [tabsScrollLeft, setTabsScrollLeft] = useState(0);

  const checkTabsScroll = () => {
    if (tabsNavRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = tabsNavRef.current;
      setCanScrollLeft(scrollLeft > 4);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 4);
    }
  };

  useEffect(() => {
    checkTabsScroll();
    window.addEventListener('resize', checkTabsScroll);
    return () => window.removeEventListener('resize', checkTabsScroll);
  }, [isOpen, activeProfileTab]);

  const handleTabsWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (tabsNavRef.current && (e.deltaY !== 0 || e.deltaX !== 0)) {
      e.preventDefault();
      tabsNavRef.current.scrollLeft += e.deltaY !== 0 ? e.deltaY * 0.9 : e.deltaX;
      checkTabsScroll();
    }
  };

  const handleTabsMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tabsNavRef.current) return;
    setIsTabsDragging(true);
    setTabsStartX(e.pageX - tabsNavRef.current.offsetLeft);
    setTabsScrollLeft(tabsNavRef.current.scrollLeft);
  };

  const handleTabsMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isTabsDragging || !tabsNavRef.current) return;
    e.preventDefault();
    const x = e.pageX - tabsNavRef.current.offsetLeft;
    const walk = (x - tabsStartX) * 1.5;
    tabsNavRef.current.scrollLeft = tabsScrollLeft - walk;
    checkTabsScroll();
  };

  const handleTabsMouseUpOrLeave = () => {
    setIsTabsDragging(false);
  };

  const scrollTabs = (direction: 'left' | 'right') => {
    if (tabsNavRef.current) {
      const amount = direction === 'left' ? -180 : 180;
      tabsNavRef.current.scrollBy({ left: amount, behavior: 'smooth' });
      setTimeout(checkTabsScroll, 200);
    }
  };

  useEffect(() => {
    if (!isOpen || !user?.uid) return;
    let mounted = true;
    fetchUserTotpConfig(user.uid).then(cfg => {
      if (mounted) setTotpConfig(cfg);
    });
    return () => { mounted = false; };
  }, [isOpen, user?.uid]);

  const { stories, createStory, toggleLikeStory, deleteStory, markStoryViewed } = useStories();
  const userStories = stories.filter(s => s.authorId === user?.uid);

  const handleGenerateAiAvatar = async () => {
    if (!user || isGeneratingAi) return;

    setIsGeneratingAi(true);
    try {
      const seed = `${user.uid}_${Date.now()}`;
      const nameStr = user.displayName || 'User';

      const styles = [
        `High quality 3D digital art avatar portrait of ${nameStr}, futuristic cyberpunk glowing lights, dark background, 8k render, profile avatar`,
        `Stylized futuristic anime portrait of ${nameStr}, vibrant neon purple aesthetic, detailed avatar icon`,
        `Cool 3D character portrait of ${nameStr}, dark tech background with cyan neon accents, highly detailed 3D avatar`,
        `Futuristic digital avatar of ${nameStr}, soft lighting, epic avatar icon, 3D render`
      ];
      const selectedStyle = styles[Math.floor(Math.random() * styles.length)];
      const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(selectedStyle)}?width=512&height=512&seed=${seed}&nologo=true`;

      let finalPhotoData = imageUrl;

      const response = await fetch(imageUrl, { mode: 'cors' }).catch(() => null);

      if (response && response.ok) {
        const blob = await response.blob();
        const base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              const ctx = canvas.getContext('2d');
              canvas.width = 256;
              canvas.height = 256;
              if (ctx) {
                ctx.drawImage(img, 0, 0, 256, 256);
                resolve(canvas.toDataURL('image/jpeg', 0.85));
              } else {
                resolve(reader.result as string);
              }
            };
            img.onerror = () => resolve(imageUrl);
            img.src = reader.result as string;
          };
          reader.onerror = () => resolve(imageUrl);
          reader.readAsDataURL(blob);
        });
        finalPhotoData = base64Data;
      } else {
        finalPhotoData = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(seed)}`;
      }

      if (updateGlobalPhoto) {
        updateGlobalPhoto(finalPhotoData);
      }
      await updateUserData('', '', 0, '', '', finalPhotoData);
      await setDoc(doc(db, 'public_profiles', user.uid), {
        photoURL: finalPhotoData
      }, { merge: true });

      setNewPhotoURL(finalPhotoData);
      setIsEditingPhoto(false);
      setToast(lang === 'ru' ? 'ИИ аватар успешно сгенерирован!' : 'AI avatar generated successfully!');
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      console.error('Error generating AI avatar:', err);
      const fallbackUrl = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.displayName || user.email || 'Aha')}`;
      if (updateGlobalPhoto) updateGlobalPhoto(fallbackUrl);
      await updateUserData('', '', 0, '', '', fallbackUrl);
      await setDoc(doc(db, 'public_profiles', user.uid), { photoURL: fallbackUrl }, { merge: true });
      setToast(lang === 'ru' ? 'Сгенерирован уникальный аватар!' : 'Unique avatar generated!');
      setTimeout(() => setToast(null), 3000);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const performRestoreBackup = async (file: File) => {
    if (!file || !user) return;

    setIsUploadingBackup(true);
    setBackupStatus(lang === 'ru' ? 'Чтение резервной копии...' : 'Reading backup file...');

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const fileContent = event.target?.result as string;
        const backupData = JSON.parse(fileContent);

        if (backupData.type !== "AHA_SECURE_BACKUP" || !backupData.payload) {
          throw new Error(lang === 'ru' ? 'Неверный формат резервной копии или файл поврежден.' : 'Invalid backup format or file is corrupted.');
        }

        setBackupStatus(lang === 'ru' ? 'Расшифровка резервной копии...' : 'Decrypting backup database...');

        let decryptedJson = '';
        try {
          const bytes = CryptoJS.AES.decrypt(backupData.payload, "AHA_SECURE_BACKUP_KEY_2026_V2");
          decryptedJson = bytes.toString(CryptoJS.enc.Utf8);
        } catch (e) {
          console.error("Backup decryption error:", e);
        }

        if (!decryptedJson) {
          throw new Error(lang === 'ru' ? 'Ошибка расшифровки. Возможно, ключ или файл не поддерживаются.' : 'Decryption failed. Unsupported or modified backup file.');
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

        setBackupStatus(lang === 'ru' ? 'Восстановление профиля...' : 'Restoring profile elements...');

        let postsRestored = 0;
        let theoriesRestored = 0;
        let forumThreadsRestored = 0;
        let commentsRestored = 0;
        let chatsRestored = 0;
        let messagesRestored = 0;

        if (data.userPosts && Array.isArray(data.userPosts)) {
          setBackupStatus(lang === 'ru' ? 'Восстановление публикаций...' : 'Restoring user posts...');
          for (const post of data.userPosts) {
            const postId = post.id;
            if (postId) {
              const postData = { ...post };
              delete postData.id;
              postData.uid = user.uid;
              await setDoc(doc(db, 'user_posts', postId), cleanUndefined(postData), { merge: true });
              postsRestored++;
            }
          }
        }

        if (data.theories && Array.isArray(data.theories)) {
          setBackupStatus(lang === 'ru' ? 'Восстановление теорий...' : 'Restoring theories...');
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

        if (data.forumThreads && Array.isArray(data.forumThreads)) {
          setBackupStatus(lang === 'ru' ? 'Восстановление тем форума...' : 'Restoring forum threads...');
          for (const thread of data.forumThreads) {
            const threadId = thread.id;
            if (threadId) {
              const threadData = { ...thread };
              delete threadData.id;
              threadData.authorId = user.uid;
              await setDoc(doc(db, 'forum_threads', threadId), cleanUndefined(threadData), { merge: true });
              forumThreadsRestored++;
            }
          }
        }

        const allComments = [
          ...(data.forumComments || []),
          ...(data.comments || [])
        ];
        if (allComments.length > 0) {
          setBackupStatus(lang === 'ru' ? 'Восстановление комментариев...' : 'Restoring comments...');
          for (const comment of allComments) {
            const commentId = comment.id;
            if (commentId) {
              const commentData = { ...comment };
              delete commentData.id;
              if (commentData.authorId) commentData.authorId = user.uid;
              if (commentData.authorUid) commentData.authorUid = user.uid;

              const colName = comment.authorId ? 'forum_comments' : 'comments';
              await setDoc(doc(db, colName, commentId), cleanUndefined(commentData), { merge: true });
              commentsRestored++;
            }
          }
        }

        if (data.chats && Array.isArray(data.chats)) {
          setBackupStatus(lang === 'ru' ? 'Восстановление чатов...' : 'Restoring chat rooms...');
          for (const chat of data.chats) {
            const chatId = chat.chatId;
            if (chatId) {
              const chatRef = doc(db, 'chats', chatId);

              const lastMsgEncrypted = chat.lastMessage ? encrypt(chat.lastMessage, chatId) : '';

              const chatData = {
                participants: chat.participants || [user.uid],
                lastMessage: lastMsgEncrypted,
                lastMessageAt: chat.lastMessageAt ? new Date(chat.lastMessageAt) : new Date()
              };

              await setDoc(chatRef, cleanUndefined(chatData), { merge: true });
              chatsRestored++;

              if (chat.messages && Array.isArray(chat.messages)) {
                for (const msg of chat.messages) {
                  const messageId = msg.id;
                  if (messageId) {
                    const msgRef = doc(db, 'chats', chatId, 'messages', messageId);

                    const encryptedText = msg.text ? encrypt(msg.text, chatId) : '';

                    const msgData: any = {
                      senderId: msg.senderId,
                      text: encryptedText,
                      type: msg.type || 'text',
                      createdAt: msg.createdAt ? new Date(msg.createdAt) : new Date(),
                      isEdited: msg.isEdited || false,
                      isDeleted: msg.isDeleted || false,
                      reactions: msg.reactions || {}
                    };

                    if (msg.images && Array.isArray(msg.images)) {
                      msgData.images = msg.images.map((img: string) => encrypt(img, chatId)).filter((img: any) => img !== undefined && img !== null);
                    }

                    await setDoc(msgRef, cleanUndefined(msgData), { merge: true });
                    messagesRestored++;
                  }
                }
              }
            }
          }
        }

        setToast(lang === 'ru'
          ? `Успешно импортировано! Восстановлено: ${chatsRestored} чатов, ${messagesRestored} сообщений, ${postsRestored} постов.`
          : `Import completed! Restored: ${chatsRestored} chats, ${messagesRestored} messages, ${postsRestored} posts.`);
        setTimeout(() => setToast(null), 5000);
      } catch (err: any) {
        console.error("Backup restoration error:", err);
        setToast(lang === 'ru' ? `Ошибка восстановления: ${err.message}` : `Restoration failed: ${err.message}`);
        setTimeout(() => setToast(null), 5000);
      } finally {
        setIsUploadingBackup(false);
        setBackupStatus('');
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
      alert(lang === 'ru' ? 'Файл слишком большой. Максимальный размер 10MB' : 'File is too large. Max size is 10MB');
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
              // Firebase Auth's photoURL has a limit of 2048 characters.
              // To avoid "auth/invalid-profile-attribute" errors, we do NOT set base64 on it.
              // Instead, we use the local in-memory proxy helper to reflect it instantly,
              // and save the full resolution base64 image securely in Firestore.
              if (updateGlobalPhoto) {
                updateGlobalPhoto(compressedBase64);
              }
              await updateUserData('', '', 0, '', '', compressedBase64);
              await setDoc(doc(db, 'public_profiles', currentUser.uid), {
                photoURL: compressedBase64
              }, { merge: true });

              setNewPhotoURL(compressedBase64);
              setIsEditingPhoto(false);
              setToast(t.profilePhotoUpdated);
              setTimeout(() => setToast(null), 3000);
            }
          } catch (error) {
            console.error('Error saving uploaded photo:', error);
            setToast(t.profilePhotoError);
            setTimeout(() => setToast(null), 3000);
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
      const confirmRestore = window.confirm(lang === 'ru'
        ? 'Обнаружен файл резервной копии. Вы хотите восстановить данные из этого архива?'
        : 'Backup file detected. Do you want to restore your data from this archive?');
      if (confirmRestore) {
        await performRestoreBackup(file);
      }
    } else if (file.type.startsWith('image/')) {
      await processFile(file);
    } else {
      alert(lang === 'ru' ? 'Пожалуйста, загрузите корректный файл изображения или архив резервной копии (.json)' : 'Please upload a valid image file or a backup archive file (.json)');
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
      const confirmRestore = window.confirm(lang === 'ru'
        ? 'Обнаружен файл резервной копии. Вы хотите восстановить данные из этого архива?'
        : 'Backup file detected. Do you want to restore your data from this archive?');
      if (confirmRestore) {
        await performRestoreBackup(file);
      }
    } else if (file.type.startsWith('image/')) {
      await processFile(file);
    } else {
      alert(lang === 'ru' ? 'Пожалуйста, загрузите корректный файл изображения или архив резервной копии (.json)' : 'Please upload a valid image file or a backup archive file (.json)');
    }
  };

  const { posts, createPost, updatePost, deletePost, loading: postsLoading } = useUserPosts(user?.uid);
  const [newPostText, setNewPostText] = useState('');
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [isDownloadingData, setIsDownloadingData] = useState(false);
  const [isUploadingBackup, setIsUploadingBackup] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');
  const backupFileInputRef = React.useRef<HTMLInputElement>(null);

  // Level calculation: 1000 XP per level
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
      setToast((t as any).nicknameLengthLimit || 'Максимальная длина никнейма — 20 символов');
      setTimeout(() => setToast(null), 3000);
      return;
    }

    if (trimmedName.length < 2) {
      setToast(lang === 'ru' ? 'Минимальная длина никнейма — 2 символа' : 'Nickname must be at least 2 characters');
      setTimeout(() => setToast(null), 3000);
      return;
    }

    setIsUpdating(true);
    try {
      if (currentUser) {
        await updateAuthProfile(currentUser, { displayName: trimmedName });
        // Also update public profile
        await setDoc(doc(db, 'public_profiles', currentUser.uid), {
          displayName: trimmedName
        }, { merge: true });

        setIsEditingName(false);
        setToast(t.profileNameUpdated);
        setTimeout(() => setToast(null), 3000);
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      setToast(t.profileNameError);
      setTimeout(() => setToast(null), 3000);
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
        // Firebase Auth's photoURL is limited to 2048 characters.
        // If the custom URL is a standard URL (<= 2000 chars), we sync it with Auth profile too.
        if (newPhotoURL.trim().length <= 2000) {
          await updateAuthProfile(currentUser, { photoURL: newPhotoURL.trim() });
        }

        if (updateGlobalPhoto) {
          updateGlobalPhoto(newPhotoURL.trim());
        }

        // Update via useUserData hook
        await updateUserData('', '', 0, '', '', newPhotoURL.trim());

        // Also update public profile
        await setDoc(doc(db, 'public_profiles', currentUser.uid), {
          photoURL: newPhotoURL.trim()
        }, { merge: true });

        setIsEditingPhoto(false);
        setToast(t.profilePhotoUpdated);
        setTimeout(() => setToast(null), 3000);
      }
    } catch (error) {
      console.error('Error updating photo:', error);
      setToast(t.profilePhotoError);
      setTimeout(() => setToast(null), 3000);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostText.trim()) return;
    await createPost(newPostText);
    setNewPostText('');
  };

  const handleUpdatePost = async (postId: string, text: string) => {
    await updatePost(postId, text);
    setEditingPostId(null);
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(user.uid);
    setToast(t.profileIdCopied);
    setTimeout(() => setToast(null), 3000);
  };

  const getFallbackDate = (uid: string) => {
    let hash = 0;
    for (let i = 0; i < uid.length; i++) {
      hash = uid.charCodeAt(i) + ((hash << 5) - hash);
    }
    // Map to a range of registration dates between May 1, 2026 and July 1, 2026
    const start = new Date('2026-05-01').getTime();
    const end = new Date('2026-07-01').getTime();
    const range = end - start;
    const offset = Math.abs(hash) % range;
    return new Date(start + offset);
  };

  const creationDate = ((user as any).metadata?.creationTime || (user as any).createdAt)
    ? new Date((user as any).metadata?.creationTime || (user as any).createdAt).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    : getFallbackDate(user.uid).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', {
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
    setIsDownloadingData(true);
    try {
      const dataArchive: Record<string, any> = {
        exportedAt: new Date().toISOString(),
        profile: {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoURL: photoURL || user.photoURL || '',
          xp: xp,
          reputation: reputation,
          role: userRole,
          createdAt: creationDate
        },
        theories: [],
        userPosts: [],
        forumThreads: [],
        forumComments: [],
        comments: [],
        chats: []
      };

      // 1. Fetch user profile posts
      try {
        if (vercelFallback.isAvailable()) {
          const fallbackData = await vercelFallback.lrange(`user_posts:${user.uid}`, 0, 100);
          if (fallbackData && fallbackData.length > 0) {
            dataArchive.userPosts = fallbackData.map((str: any) => typeof str === 'string' ? JSON.parse(str) : str);
          }
        } else {
          const postsQuery = query(collection(db, 'user_posts'), where('uid', '==', user.uid));
          const postsSnap = await getDocs(postsQuery);
          dataArchive.userPosts = postsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        }
      } catch (err) {
        console.error("Error exporting user posts:", err);
      }

      // 2. Fetch theories
      try {
        if (vercelFallback.isAvailable()) {
          const fallbackData = await vercelFallback.lrange('theories', 0, 200);
          if (fallbackData && fallbackData.length > 0) {
            const parsed = fallbackData.map((str: any) => typeof str === 'string' ? JSON.parse(str) : str);
            dataArchive.theories = parsed.filter((t: any) => t.authorUid === user.uid);
          }
        } else {
          const theoriesQuery = query(collection(db, 'theories'), where('authorUid', '==', user.uid));
          const theoriesSnap = await getDocs(theoriesQuery);
          dataArchive.theories = theoriesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        }
      } catch (err) {
        console.error("Error exporting theories:", err);
      }

      // 3. Fetch forum threads
      try {
        if (vercelFallback.isAvailable()) {
          const fallbackData = await vercelFallback.lrange('forum_threads', 0, 200);
          if (fallbackData && fallbackData.length > 0) {
            const parsed = fallbackData.map((str: any) => typeof str === 'string' ? JSON.parse(str) : str);
            dataArchive.forumThreads = parsed.filter((t: any) => t.authorId === user.uid);
          }
        } else {
          const forumThreadsQuery = query(collection(db, 'forum_threads'), where('authorId', '==', user.uid));
          const forumThreadsSnap = await getDocs(forumThreadsQuery);
          dataArchive.forumThreads = forumThreadsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        }
      } catch (err) {
        console.error("Error exporting forum threads:", err);
      }

      // 4. Fetch forum comments
      try {
        const forumCommentsQuery = query(collection(db, 'forum_comments'), where('authorId', '==', user.uid));
        const forumCommentsSnap = await getDocs(forumCommentsQuery);
        dataArchive.forumComments = forumCommentsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (err) {
        console.error("Error exporting forum comments:", err);
      }

      // 5. Fetch blog comments
      try {
        const commentsQuery = query(collection(db, 'comments'), where('authorUid', '==', user.uid));
        const commentsSnap = await getDocs(commentsQuery);
        dataArchive.comments = commentsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (err) {
        console.error("Error exporting blog comments:", err);
      }

      // 6. Fetch chats and decrypt messages
      try {
        const chatsQuery = query(collection(db, 'chats'), where('participants', 'array-contains', user.uid));
        const chatsSnap = await getDocs(chatsQuery);

        const chatsList = [];
        for (const chatDoc of chatsSnap.docs) {
          const chatData = chatDoc.data();
          const chatId = chatDoc.id;

          // Fetch messages for this chat
          const messagesQuery = query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc'));
          const messagesSnap = await getDocs(messagesQuery);

          const decryptedMessages = messagesSnap.docs.map(msgDoc => {
            const msgData = msgDoc.data();
            let decryptedText = '';
            try {
              decryptedText = decrypt(msgData.text || '', chatId);
            } catch (e) {
              decryptedText = msgData.text || '';
            }

            let decryptedImages = undefined;
            if (msgData.images) {
              try {
                decryptedImages = msgData.images.map((img: string) => decrypt(img, chatId));
              } catch (e) {
                decryptedImages = msgData.images;
              }
            }

            return {
              id: msgDoc.id,
              senderId: msgData.senderId,
              text: decryptedText,
              type: msgData.type || 'text',
              images: decryptedImages,
              createdAt: msgData.createdAt?.toDate ? msgData.createdAt.toDate().toISOString() : msgData.createdAt,
              isEdited: msgData.isEdited || false,
              isDeleted: msgData.isDeleted || false,
              reactions: msgData.reactions || {}
            };
          });

          chatsList.push({
            chatId: chatId,
            participants: chatData.participants,
            messages: decryptedMessages,
            lastMessage: chatData.lastMessage ? decrypt(chatData.lastMessage, chatId) : '',
            lastMessageAt: chatData.lastMessageAt?.toDate ? chatData.lastMessageAt.toDate().toISOString() : chatData.lastMessageAt
          });
        }
        dataArchive.chats = chatsList;
      } catch (err) {
        console.error("Error exporting chats:", err);
      }

      // Convert entire archive to a JSON string
      const rawJson = JSON.stringify(dataArchive);

      // Encrypt the JSON string using AES with a secure backup key
      const encryptedPayload = CryptoJS.AES.encrypt(rawJson, "AHA_SECURE_BACKUP_KEY_2026_V2").toString();

      // Wrap it in a secure backup container
      const backupContainer = {
        type: "AHA_SECURE_BACKUP",
        version: "2.0",
        checksum: CryptoJS.SHA256(encryptedPayload).toString().substring(0, 16),
        payload: encryptedPayload
      };

      // Trigger the JSON file download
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

      setToast(lang === 'ru' ? 'Зашифрованная копия создана!' : 'Encrypted backup created!');
      setTimeout(() => setToast(null), 3000);
    } catch (error) {
      console.error("Error gathering user data:", error);
      setToast(lang === 'ru' ? 'Ошибка создания копии!' : 'Error creating backup!');
      setTimeout(() => setToast(null), 3000);
    } finally {
      setIsDownloadingData(false);
    }
  };

  const handleUploadBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    await performRestoreBackup(file);
  };

  return (
    <ModalPortal>
      <AnimatePresence>
        <div className="fixed inset-0 z-[99999] flex items-center justify-center px-4 bg-black/75 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className={`glass-modal border border-white/15 rounded-[2rem] sm:rounded-[2.5rem] shadow-[0_0_60px_rgba(0,0,0,0.75)] w-full transition-all duration-300 overflow-hidden relative max-h-[92vh] flex flex-col ${
              activeProfileTab === 'security' || activeProfileTab === 'activity_logs'
                ? 'max-w-2xl'
                : 'max-w-lg'
            }`}
          >
            {/* Header Section (Non-scrolling) */}
            <div className="relative shrink-0">
              {/* Header Cover */}
              <div className="h-32 bg-gradient-to-br from-[#1b1429] via-[#2a1d3d] to-[#452e59] relative overflow-hidden">
                <div className="absolute inset-0 opacity-40">
                  <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-72 h-72 bg-[radial-gradient(circle_at_50%_50%,#ff4d4d,transparent_70%)] blur-2xl pointer-events-none" />
                </div>
                <button
                  onClick={onClose}
                  className="absolute top-5 right-5 p-2 bg-black/40 hover:bg-black/60 rounded-xl text-white/80 hover:text-white transition-all z-20 border border-white/10 hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-md"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="px-6 sm:px-8 pt-4 pb-8 flex-1 overflow-y-auto custom-scrollbar">
              {/* Avatar with dynamic Story Frame */}
              <div className="flex flex-col items-center justify-center mb-6 -mt-16 gap-3">
                <div className="relative group">
                  {/* Story Frame if user has active stories */}
                  {userStories.length > 0 ? (
                    <div
                      onClick={() => {
                        setViewerIndex(0);
                        setIsViewerOpen(true);
                      }}
                      className="p-1 rounded-full bg-gradient-to-tr from-amber-400 via-[#ff4d4d] to-fuchsia-500 shadow-[0_0_35px_rgba(255,77,77,0.4)] cursor-pointer transition-transform hover:scale-105"
                      title={lang === 'ru' ? 'Смотреть историю профиля' : 'View profile story'}
                    >
                      <img
                        src={photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=1c1528&color=fff`}
                        alt="Avatar"
                        className="w-32 h-32 sm:w-36 sm:h-36 shrink-0 aspect-square rounded-full border-4 border-[#120d1c] bg-[#251c35] object-cover shadow-2xl"
                      />
                    </div>
                  ) : (
                    <div className="relative">
                      <img
                        src={photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=1c1528&color=fff`}
                        alt="Avatar"
                        className="w-32 h-32 sm:w-36 sm:h-36 shrink-0 aspect-square rounded-full border-4 border-white/20 bg-[#251c35] object-cover shadow-[0_10px_30px_rgba(0,0,0,0.6)] ring-4 ring-black/40 transition-transform group-hover:scale-105"
                      />
                    </div>
                  )}

                  {/* Gamification Notification Badge on Avatar */}
                  {isOwnProfile && (
                    <GamificationAvatarBadge
                      lang={lang}
                      size="lg"
                      position="top-right"
                      onOpenChallenges={() => {
                        onClose();
                        window.dispatchEvent(new CustomEvent('aha_navigate_section', { detail: { section: 'warp' } }));
                      }}
                    />
                  )}

                  {isOwnProfile && (
                    <button
                      onClick={() => setIsEditingPhoto(true)}
                      className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-full text-white backdrop-blur-xs cursor-pointer"
                      title={lang === 'ru' ? 'Изменить фото профиля' : 'Change avatar'}
                    >
                      <Camera size={32} />
                    </button>
                  )}

                  {/* Story indicator pill or Award badge */}
                  {userStories.length > 0 ? (
                    <button
                      onClick={() => {
                        setViewerIndex(0);
                        setIsViewerOpen(true);
                      }}
                      className="absolute -bottom-1 -right-1 px-3 py-1 bg-gradient-to-r from-amber-400 to-[#ff4d4d] rounded-full shadow-lg border-2 border-[#15101e] text-[#15101e] font-black text-[10px] uppercase tracking-wider flex items-center gap-1 active:scale-95 cursor-pointer"
                    >
                      <Sparkles size={11} />
                      <span>{lang === 'ru' ? 'Сториз' : 'Story'}</span>
                    </button>
                  ) : (
                    <div className="absolute -bottom-1 -right-1 p-2 bg-[#ff4d4d] rounded-full shadow-lg border-2 border-[#15101e] text-[#15101e]">
                      <Award size={16} />
                    </div>
                  )}
                </div>

                {/* AI Avatar & Story Actions */}
                <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                  {isOwnProfile && (
                    <>
                      <button
                        onClick={handleGenerateAiAvatar}
                        disabled={isGeneratingAi}
                        className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-purple-600/80 via-[#ff4d4d]/80 to-indigo-600/80 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-[11px] uppercase tracking-wider rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 border border-white/10"
                      >
                        <Sparkles size={13} className={isGeneratingAi ? 'animate-spin text-yellow-300' : 'text-yellow-300'} />
                        <span>
                          {isGeneratingAi
                            ? (lang === 'ru' ? 'Генерация...' : 'Generating...')
                            : (lang === 'ru' ? 'ИИ Аватар' : 'AI Avatar')}
                        </span>
                      </button>

                      <button
                        onClick={() => setIsCreateStoryOpen(true)}
                        className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-white/5 hover:bg-white/10 border border-white/15 text-[#ff4d4d] hover:text-white font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all active:scale-95"
                      >
                        <Plus size={13} className="stroke-[3]" />
                        <span>{lang === 'ru' ? 'Сториз' : 'Story'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
              {isEditingPhoto && isOwnProfile && (
                <div className="mb-6 p-6 bg-[#1a1326] rounded-[2rem] border-2 border-dashed border-[#ff4d4d]/30 hover:border-[#ff4d4d]/60 transition-colors space-y-6 relative overflow-hidden shadow-2xl">
                  {/* AI Quick Generator inside editing box */}
                  <div className="p-4 bg-gradient-to-r from-purple-900/40 via-[#ff4d4d]/10 to-indigo-900/40 border border-purple-500/30 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-purple-500/20 rounded-xl text-yellow-300 border border-purple-500/30">
                        <Sparkles size={20} className="animate-pulse" />
                      </div>
                      <div>
                        <h6 className="text-xs font-black text-white uppercase tracking-wider">
                          {lang === 'ru' ? 'Генерация через ИИ' : 'Generate with AI'}
                        </h6>
                        <p className="text-[10px] text-white/50">
                          {lang === 'ru' ? 'Создать уникальный аватар на основе имени' : 'Create unique avatar based on your name'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={handleGenerateAiAvatar}
                      disabled={isGeneratingAi}
                      className="w-full sm:w-auto px-4 py-2.5 bg-[#ff4d4d] hover:bg-[#ff6666] text-[#15101e] font-black text-xs uppercase tracking-wider rounded-xl transition-all disabled:opacity-50 active:scale-95 shrink-0"
                    >
                      {isGeneratingAi
                        ? (lang === 'ru' ? 'Генерация...' : 'Generating...')
                        : (lang === 'ru' ? 'Сгенерировать' : 'Generate')
                      }
                    </button>
                  </div>

                  {/* Drag-and-drop zone */}
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-6 bg-[#15101e]/80 border border-[#3d2b4f]/40 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center transition-all ${
                      isDragging
                        ? 'bg-[#ff4d4d]/10 border-[#ff4d4d] scale-[0.98]'
                        : 'hover:bg-[#251c35]/40 hover:border-[#ff4d4d]/40'
                    }`}
                  >
                    {isUpdating ? (
                      <div className="space-y-3">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#ff4d4d] mx-auto" />
                        <p className="text-xs font-black uppercase tracking-widest text-white/60">
                          {lang === 'ru' ? 'Обработка файла...' : 'Processing file...'}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="w-12 h-12 bg-[#ff4d4d]/10 rounded-full flex items-center justify-center mb-3 text-[#ff4d4d] border border-[#ff4d4d]/20">
                          <Upload size={22} className={isDragging ? 'animate-bounce' : ''} />
                        </div>
                        <h5 className="text-sm font-black text-white uppercase tracking-wider mb-1">
                          {lang === 'ru' ? 'Перетащите изображение сюда' : 'Drag & drop image here'}
                        </h5>
                        <p className="text-[10px] text-white/40 font-black uppercase tracking-widest mb-3">
                          {lang === 'ru' ? 'или нажмите, чтобы выбрать на ПК' : 'or click to browse local files'}
                        </p>
                        <span className="text-[9px] bg-[#3d2b4f]/40 text-white/40 border border-[#3d2b4f]/50 px-2 py-1 rounded-lg uppercase tracking-widest font-mono">
                          JPG, PNG, WEBP (Max 10MB)
                        </span>
                      </>
                    )}
                  </div>

                  {/* Or URL block */}
                  <div className="relative flex py-1 items-center">
                    <div className="flex-grow border-t border-[#3d2b4f]/30"></div>
                    <span className="flex-shrink mx-4 text-[10px] font-black uppercase tracking-widest text-white/30">
                      {lang === 'ru' ? 'или используйте ссылку' : 'or use web link'}
                    </span>
                    <div className="flex-grow border-t border-[#3d2b4f]/30"></div>
                  </div>

                  <div className="space-y-4">
                    <input
                      type="text"
                      value={newPhotoURL}
                      onChange={(e) => setNewPhotoURL(e.target.value)}
                      className="w-full bg-[#15101e] border border-[#3d2b4f] rounded-xl px-4 py-3.5 text-sm text-white outline-none focus:border-[#ff4d4d] transition-all"
                      placeholder={lang === 'ru' ? 'Вставьте URL картинки...' : 'Paste image URL here...'}
                    />

                    <div className="flex gap-3 items-center justify-end">
                      <button
                        onClick={() => setIsEditingPhoto(false)}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 text-xs text-white/50 hover:text-white px-4 py-3 hover:bg-white/5 border border-[#3d2b4f]/30 rounded-xl transition-all cursor-pointer font-black uppercase tracking-widest text-[10px] h-[46px]"
                      >
                        <X size={14} />
                        {t.profileCancel}
                      </button>

                      <button
                        onClick={handleUpdatePhoto}
                        disabled={isUpdating || !newPhotoURL.trim()}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-3 bg-[#ff4d4d] text-[#15101e] font-black uppercase tracking-widest text-xs rounded-xl hover:bg-[#ff7a7a] transition-all disabled:opacity-50 active:scale-95 shadow-lg cursor-pointer h-[46px]"
                      >
                        <Check size={16} />
                        {lang === 'ru' ? 'ОК' : 'OK'}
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
                        className="shrink-0 p-2.5 bg-[#ff4d4d] text-[#15101e] rounded-xl hover:bg-[#ff7a7a] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Check size={18} />
                      </button>
                    </div>
                    <span className="text-[10px] text-gray-400 font-mono font-bold px-1">
                      {newName.length}/20 {lang === 'ru' ? 'символов' : 'chars'}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2 group">
                    <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-sm">{user.displayName}</h2>
                    {isOwnProfile && (
                      <button
                        onClick={() => setIsEditingName(true)}
                        className="p-1.5 text-white/50 hover:text-[#ff4d4d] opacity-80 hover:opacity-100 transition-all rounded-lg hover:bg-white/5 cursor-pointer"
                        title={lang === 'ru' ? 'Изменить имя' : 'Edit name'}
                      >
                        <Edit2 size={16} />
                      </button>
                    )}
                  </div>
                )}
                <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[#ff4d4d] text-xs font-black uppercase tracking-wider backdrop-blur-md">
                  <Zap size={13} className="text-[#ff4d4d]" />
                  <span>{getRoleDisplay()}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="mb-6">
                {isOwnProfile || (user && currentUser && user.uid === currentUser.uid) ? (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => { setShowChats(!showChats); setShowPosts(false); }}
                      className={`flex items-center justify-center gap-2 px-3 py-3 rounded-2xl font-black uppercase tracking-wider transition-all active:scale-95 text-xs cursor-pointer ${
                        showChats
                          ? 'bg-[#ff4d4d] text-[#15101e] border border-white/30 shadow-[0_4px_20px_rgba(255,77,77,0.35)]'
                          : 'glass-pill border border-white/10 text-white/90 hover:text-white hover:border-white/25 hover:bg-white/10'
                      }`}
                    >
                      <MessageSquare size={16} className="shrink-0" />
                      <span className="truncate">{t.navChats}</span>
                    </button>
                    <button
                      onClick={logout}
                      className="flex items-center justify-center gap-2 bg-red-500/10 text-red-400 border border-red-500/20 px-3 py-3 rounded-2xl font-black uppercase tracking-wider hover:bg-red-500/20 transition-all active:scale-95 text-xs cursor-pointer"
                    >
                      <LogOut size={16} className="shrink-0" />
                      <span className="truncate">{t.logout}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('openChat', { detail: { uid: user.uid, displayName: user.displayName, photoURL: user.photoURL } }));
                      onClose();
                    }}
                    className="w-full flex items-center justify-center gap-2.5 bg-gradient-to-r from-[#ff4d4d] via-[#f43f5e] to-[#ff4d4d] text-white border border-white/20 px-4 py-3.5 rounded-2xl font-black uppercase tracking-wider hover:brightness-110 transition-all active:scale-[0.98] text-xs sm:text-sm shadow-[0_8px_25px_rgba(244,63,94,0.35)] cursor-pointer"
                  >
                    <MessageSquare size={18} className="shrink-0" />
                    <span className="truncate">{t.profileSendMessage}</span>
                  </button>
                )}
              </div>

              {/* Modern Glass Capsule Tab Switcher */}
              <div className="relative mb-6">
                {canScrollLeft && (
                  <button
                    onClick={() => scrollTabs('left')}
                    className="absolute -left-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-[#1e162a]/95 border border-white/15 text-white/80 hover:text-white shadow-lg flex items-center justify-center transition-all active:scale-90 cursor-pointer"
                    aria-label="Scroll Left"
                  >
                    <ChevronLeft size={14} />
                  </button>
                )}

                {canScrollRight && (
                  <button
                    onClick={() => scrollTabs('right')}
                    className="absolute -right-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-[#1e162a]/95 border border-white/15 text-white/80 hover:text-white shadow-lg flex items-center justify-center transition-all active:scale-90 cursor-pointer"
                    aria-label="Scroll Right"
                  >
                    <ChevronRight size={14} />
                  </button>
                )}

                <div
                  ref={tabsNavRef}
                  onWheel={handleTabsWheel}
                  onMouseDown={handleTabsMouseDown}
                  onMouseMove={handleTabsMouseMove}
                  onMouseUp={handleTabsMouseUpOrLeave}
                  onMouseLeave={handleTabsMouseUpOrLeave}
                  onScroll={checkTabsScroll}
                  className="flex items-center gap-1.5 p-1.5 bg-white/[0.04] border border-white/10 rounded-2xl backdrop-blur-xl overflow-x-auto scroll-smooth touch-pan-x select-none cursor-grab active:cursor-grabbing no-scrollbar"
                >
                  <button
                    onClick={(e) => {
                      setActiveProfileTab('info');
                      setShowChats(false);
                      (e.currentTarget as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                    }}
                    className={`px-3.5 sm:px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      !showChats && activeProfileTab === 'info'
                        ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                        : 'text-white/50 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {t.profileInfo}
                  </button>

                  {isOwnProfile && (
                    <>
                      <button
                        onClick={(e) => {
                          setActiveProfileTab('security');
                          setSecuritySubTab('2fa');
                          setShowChats(false);
                          (e.currentTarget as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                        }}
                        className={`px-3.5 sm:px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer ${
                          !showChats && activeProfileTab === 'security' && securitySubTab === '2fa'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
                            : 'text-white/50 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Smartphone size={13} className="shrink-0" />
                        <span>{lang === 'ru' ? '2FA Защита' : '2FA Security'}</span>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${totpConfig?.enabled ? 'bg-emerald-400' : 'bg-white/20'}`} />
                      </button>

                      <button
                        onClick={(e) => {
                          setActiveProfileTab('activity_logs');
                          setSecuritySubTab('activity_logs');
                          setShowChats(false);
                          (e.currentTarget as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                        }}
                        className={`px-3.5 sm:px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer ${
                          !showChats && (activeProfileTab === 'activity_logs' || (activeProfileTab === 'security' && securitySubTab === 'activity_logs'))
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                            : 'text-white/50 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <Clock size={13} className="shrink-0" />
                        <span>{lang === 'ru' ? 'Журнал' : 'Logs'}</span>
                      </button>
                    </>
                  )}

                  <button
                    onClick={(e) => {
                      setActiveProfileTab('posts');
                      setShowChats(false);
                      (e.currentTarget as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                    }}
                    className={`px-3.5 sm:px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      !showChats && activeProfileTab === 'posts'
                        ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                        : 'text-white/50 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>{t.profileUses}</span>
                    {posts.length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/15 font-mono">
                        {posts.length}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={(e) => {
                      setActiveProfileTab('stories');
                      setShowChats(false);
                      (e.currentTarget as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                    }}
                    className={`px-3.5 sm:px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      !showChats && activeProfileTab === 'stories'
                        ? 'bg-gradient-to-r from-amber-500/20 to-[#ff4d4d]/20 text-amber-300 border border-amber-500/30 shadow-sm'
                        : 'text-white/50 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>{lang === 'ru' ? 'Истории' : 'Stories'}</span>
                    {userStories.length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-400 to-[#ff4d4d] text-[#15101e] font-black font-mono">
                        {userStories.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {showChats && isOwnProfile ? (
                  <motion.div
                    key="chats"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mb-8"
                  >
                    <h3 className="text-[10px] font-black text-[#ff4d4d] uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                      <MessageSquare size={14} />
                      {t.navChats}
                    </h3>
                    <ChatsList lang={lang as any} onSelectChat={(id, name, photo) => {
                      window.dispatchEvent(new CustomEvent('openChat', { detail: { uid: id, displayName: name, photoURL: photo } }));
                      onClose();
                    }} />
                  </motion.div>
                ) : activeProfileTab === 'stories' ? (
                  <motion.div
                    key="stories"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-4 mb-8"
                  >
                    {/* Create Story Button for Profile */}
                    {isOwnProfile && (
                      <div className="p-4 bg-gradient-to-r from-amber-500/10 via-[#ff4d4d]/10 to-purple-500/10 border border-[#ff4d4d]/30 rounded-2xl flex items-center justify-between gap-3">
                        <div>
                          <h4 className="text-xs font-black text-white uppercase tracking-wider">
                            {lang === 'ru' ? 'Ваши Истории (24 часа)' : 'Your Stories (24h)'}
                          </h4>
                          <p className="text-[10px] text-white/50">
                            {lang === 'ru' ? 'Делитесь текстом, мыслями или фотографиями' : 'Share text, thoughts, or photos'}
                          </p>
                        </div>
                        <button
                          onClick={() => setIsCreateStoryOpen(true)}
                          className="px-4 py-2 bg-[#ff4d4d] hover:bg-[#ff6666] text-[#15101e] font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md active:scale-95 flex items-center gap-1.5 shrink-0"
                        >
                          <Plus size={14} className="stroke-[3]" />
                          <span>{lang === 'ru' ? 'Создать' : 'Create'}</span>
                        </button>
                      </div>
                    )}

                    {userStories.length === 0 ? (
                      <div className="text-center py-12 bg-[#15101e]/30 rounded-2xl border border-[#3d2b4f]/20 p-6 space-y-3">
                        <div className="w-12 h-12 rounded-full bg-[#ff4d4d]/10 border border-[#ff4d4d]/20 text-[#ff4d4d] flex items-center justify-center mx-auto">
                          <Sparkles size={24} />
                        </div>
                        <p className="text-sm font-black text-white/70">
                          {lang === 'ru' ? 'Нет активных историй' : 'No active stories'}
                        </p>
                        <p className="text-xs text-white/40 max-w-xs mx-auto">
                          {lang === 'ru'
                            ? 'Опубликуйте короткую текстовую историю или фото со сроком жизни 24 часа.'
                            : 'Publish a 24-hour story with text and images.'}
                        </p>
                        {isOwnProfile && (
                          <button
                            onClick={() => setIsCreateStoryOpen(true)}
                            className="mt-2 px-5 py-2.5 bg-[#ff4d4d] text-[#15101e] font-black text-xs uppercase tracking-wider rounded-xl shadow-lg hover:bg-white transition-all active:scale-95"
                          >
                            {lang === 'ru' ? 'Опубликовать историю' : 'Post a Story'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {userStories.map((story, idx) => (
                          <div
                            key={story.id}
                            className={`p-4 rounded-2xl border transition-all cursor-pointer relative group flex flex-col justify-between min-h-[140px] overflow-hidden ${
                              story.gradient
                                ? `bg-gradient-to-br ${story.gradient} border-white/20 shadow-lg`
                                : 'bg-[#1a1326] border-[#3d2b4f]/40 hover:border-[#ff4d4d]/50'
                            }`}
                            onClick={() => {
                              const storyIdx = stories.findIndex(s => s.id === story.id);
                              setViewerIndex(storyIdx >= 0 ? storyIdx : 0);
                              setIsViewerOpen(true);
                            }}
                          >

                            {story.mediaUrl && (
                              <div className="absolute inset-0 z-0">
                                <img
                                  src={story.mediaUrl}
                                  alt="Story Media"
                                  className="w-full h-full object-cover opacity-30 group-hover:scale-105 transition-transform duration-500"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-[#15101e] via-[#15101e]/60 to-transparent" />
                              </div>
                            )}

                            <div className="relative z-10 space-y-2">
                              <p className="text-xs font-bold text-white leading-relaxed line-clamp-3 drop-shadow-md">
                                {story.text || (story.mediaUrl ? (lang === 'ru' ? '[Фотография]' : '[Photo]') : '')}
                              </p>
                            </div>

                            <div className="relative z-10 flex items-center justify-between pt-3 border-t border-white/10 text-[10px] text-white/70">
                              <div className="flex items-center gap-3">
                                <span className="flex items-center gap-1 font-mono">
                                  <Eye size={12} className="text-cyan-400" />
                                  {story.views?.length || 0}
                                </span>
                                <span className="flex items-center gap-1 font-mono">
                                  <Flame size={12} className="text-amber-400" />
                                  {story.likes?.length || 0}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-white/40 text-[9px] font-mono">
                                  {new Date(story.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                {isOwnProfile && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteStory(story.id);
                                    }}
                                    className="p-1 rounded-lg text-white/40 hover:text-red-400 hover:bg-black/30 transition-colors"
                                    title={lang === 'ru' ? 'Удалить историю' : 'Delete story'}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                ) : activeProfileTab === 'posts' ? (
                  <motion.div
                    key="posts"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-4 mb-8"
                  >
                    {isOwnProfile && (
                      <form onSubmit={handleCreatePost} className="space-y-2">
                        <textarea
                          value={newPostText}
                          onChange={(e) => setNewPostText(e.target.value)}
                          placeholder={t.profileWhatsNew}
                          className="w-full bg-[#15101e]/50 border border-[#3d2b4f]/30 rounded-2xl p-4 text-sm text-white outline-none focus:border-[#ff4d4d] transition-colors resize-none h-24"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={!newPostText.trim()}
                            className="bg-[#ff4d4d] text-[#15101e] px-6 py-2 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-[#ff7a7a] transition-colors disabled:opacity-50"
                          >
                            {t.profilePost}
                          </button>
                        </div>
                      </form>
                    )}

                    {postsLoading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-6 h-6 border-2 border-[#ff4d4d] border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    ) : posts.length === 0 ? (
                      <div className="text-center py-12 text-white/40 italic text-sm">
                        {t.profileNoUses}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {posts.map((post) => (
                          <div key={post.id} className="bg-[#15101e]/30 p-4 rounded-2xl border border-[#3d2b4f]/20 group">
                            {editingPostId === post.id ? (
                              <div className="space-y-2">
                                <textarea
                                  defaultValue={post.text}
                                  id={`edit-${post.id}`}
                                  className="w-full bg-[#0d0b14] border border-[#ff4d4d] rounded-xl p-3 text-sm text-white outline-none h-20"
                                />
                                <div className="flex justify-end gap-2">
                                  <button onClick={() => setEditingPostId(null)} className="text-xs text-white/40 uppercase font-bold">{t.profileCancel}</button>
                                  <button
                                    onClick={() => handleUpdatePost(post.id, (document.getElementById(`edit-${post.id}`) as HTMLTextAreaElement).value)}
                                    className="text-xs text-[#ff4d4d] uppercase font-bold"
                                  >
                                    {t.profileSave}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <p className="text-sm text-white/90 whitespace-pre-wrap leading-relaxed">{post.text.replace('[CANVAS_SNAPSHOT]', '')}</p>
                                {post.pixelsSnapshot && (
                                  post.pixelsSnapshot.trim().startsWith('{') ? (
                                    <div className="mt-3 aspect-square max-w-[200px] w-full bg-[#15101e] rounded-lg overflow-hidden border border-[#3d2b4f]/50">
                                      <div
                                        className="w-full h-full grid"
                                        style={{
                                          gridTemplateColumns: `repeat(32, 1fr)`,
                                          gridTemplateRows: `repeat(32, 1fr)`
                                        }}
                                      >
                                        {(() => {
                                          let pixelsObj = {};
                                          try { pixelsObj = JSON.parse(post.pixelsSnapshot); } catch (e) {}
                                          const cells = [];
                                          for (let y = 0; y < 32; y++) {
                                            for (let x = 0; x < 32; x++) {
                                              const pixelId = `${x},${y}`;
                                              const pixel = (pixelsObj as any)[pixelId];
                                              cells.push(
                                                <div
                                                  key={pixelId}
                                                  style={{ backgroundColor: pixel?.color || '#15101e' }}
                                                />
                                              );
                                            }
                                          }
                                          return cells;
                                        })()}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="mt-3 max-w-full rounded-xl overflow-hidden border border-[#3d2b4f]/40 bg-black/40">
                                      <MediaViewer url={post.pixelsSnapshot} isCompact={true} />
                                    </div>
                                  )
                                )}
                                <div className="flex justify-between items-center mt-3">
                                  <span className="text-[10px] text-white/40 font-bold uppercase tracking-widest">
                                    {new Date(post.createdAt).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                  {isOwnProfile && (
                                    <div className="flex gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                      <button onClick={() => setEditingPostId(post.id)} className="text-white/40 hover:text-[#ff4d4d]"><Edit2 size={14} /></button>
                                      <button onClick={() => deletePost(post.id)} className="text-white/40 hover:text-red-400"><X size={14} /></button>
                                    </div>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        ))}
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
                    {/* Security Sub-Navigation Switcher */}
                    <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#120d1c] border border-[#3d2b4f] rounded-2xl">
                      <button
                        onClick={() => {
                          setActiveProfileTab('security');
                          setSecuritySubTab('2fa');
                        }}
                        className={`py-2.5 px-3 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                          (activeProfileTab === 'security' && securitySubTab === '2fa')
                            ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                            : 'text-white/50 hover:text-white/80 hover:bg-white/5'
                        }`}
                      >
                        <Smartphone size={14} className="shrink-0" />
                        <span className="truncate">{lang === 'ru' ? '2FA Защита' : '2FA Security'}</span>
                        <span className={`w-2 h-2 rounded-full shrink-0 ${totpConfig?.enabled ? 'bg-emerald-400' : 'bg-white/20'}`} />
                      </button>

                      <button
                        onClick={() => {
                          setActiveProfileTab('activity_logs');
                          setSecuritySubTab('activity_logs');
                        }}
                        className={`py-2.5 px-3 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                          activeProfileTab === 'activity_logs' || securitySubTab === 'activity_logs'
                            ? 'bg-gradient-to-r from-amber-500 to-[#ff4d4d] text-[#15101e] shadow-md shadow-amber-500/20 font-black'
                            : 'text-white/50 hover:text-white/80 hover:bg-white/5'
                        }`}
                      >
                        <Clock size={14} className="shrink-0" />
                        <span className="truncate">{lang === 'ru' ? 'Журнал проверок' : 'Checkpoint Logs'}</span>
                      </button>
                    </div>

                    {/* Active View */}
                    {activeProfileTab === 'activity_logs' || securitySubTab === 'activity_logs' ? (
                      <SecurityActivityLogSection
                        userId={user.uid}
                        lang={lang}
                        onToast={(msg) => {
                          setToast(msg);
                          setTimeout(() => setToast(null), 3500);
                        }}
                      />
                    ) : (
                      <TotpProfileSection
                        userId={user.uid}
                        userEmail={user.email || ''}
                        lang={lang}
                        onTotpStatusChanged={(enabled) => {
                          if (user.uid) {
                            fetchUserTotpConfig(user.uid).then(cfg => setTotpConfig(cfg));
                          }
                        }}
                        onToast={(msg) => {
                          setToast(msg);
                          setTimeout(() => setToast(null), 3500);
                        }}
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
                        <div key={i} className="glass-panel p-3.5 rounded-2xl border border-white/10 hover:border-white/20 transition-all flex flex-col items-center text-center group bg-white/[0.03] backdrop-blur-md">
                          <div className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                            <stat.icon size={17} className={stat.color} />
                          </div>
                          <div className="text-[10px] font-bold text-white/40 uppercase tracking-wider mb-0.5">{stat.label}</div>
                          <div className="text-sm font-black text-white font-mono">{stat.value}</div>
                        </div>
                      ))}
                    </div>

                    {/* Info List */}
                    <div className="space-y-2.5">
                      {/* Verification status */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 glass-panel p-3.5 sm:p-4 rounded-2xl border border-white/10 group hover:border-white/20 transition-all">
                        <div className="flex items-center gap-3.5 flex-1">
                          <div className={`p-2 rounded-xl shrink-0 ${isVerified ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                            {isVerified ? <Check size={18} /> : <Shield size={18} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[10px] font-bold text-white/40 uppercase tracking-wider mb-0.5">
                              {lang === 'ru' ? 'Статус верификации' : 'Verification Status'}
                            </div>
                            <div className={`text-xs font-black uppercase tracking-wider ${isVerified ? 'text-emerald-400' : 'text-red-400'}`}>
                              {isVerified
                                ? (lang === 'ru' ? 'Верифицирован' : 'Verified')
                                : (lang === 'ru' ? 'Не верифицирован' : 'Not Verified')}
                            </div>
                          </div>
                        </div>
                        {isOwnProfile && !isVerified && (
                          <button
                            onClick={async () => {
                              try {
                                if (sendVerificationEmail) {
                                  await sendVerificationEmail();
                                  setToast(lang === 'ru' ? 'Ссылка для подтверждения отправлена на вашу почту!' : 'Verification link has been sent to your email!');
                                  setTimeout(() => setToast(null), 4000);
                                }
                              } catch (err: any) {
                                console.error(err);
                                setToast(lang === 'ru' ? 'Ошибка отправки ссылки!' : 'Error sending verification link!');
                                setTimeout(() => setToast(null), 3000);
                              }
                            }}
                            className="w-full sm:w-auto shrink-0 text-center text-[10px] font-black uppercase tracking-wider bg-[#ff4d4d] text-[#15101e] px-4 py-2 rounded-xl hover:bg-white hover:scale-105 transition-all cursor-pointer shadow-md"
                          >
                            {lang === 'ru' ? 'Подтвердить' : 'Verify'}
                          </button>
                        )}
                      </div>

                      {canSeeEmail && (
                        <div className="flex items-center gap-3.5 glass-panel p-3.5 sm:p-4 rounded-2xl border border-white/10 group hover:border-white/20 transition-all">
                          <div className="p-2 bg-[#ff4d4d]/10 rounded-xl text-[#ff4d4d] border border-[#ff4d4d]/20">
                            <Mail size={18} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[10px] font-bold text-white/40 uppercase tracking-wider mb-0.5">{t.profileEmail}</div>
                            <div className="text-xs text-white/90 truncate font-mono">{user.email}</div>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-3.5 glass-panel p-3.5 sm:p-4 rounded-2xl border border-white/10 group hover:border-white/20 transition-all">
                        <div className="p-2 bg-[#ff4d4d]/10 rounded-xl text-[#ff4d4d] border border-[#ff4d4d]/20">
                          <Calendar size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-bold text-white/40 uppercase tracking-wider mb-0.5">{t.profileMemberSince}</div>
                          <div className="text-xs text-white/90">{creationDate}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3.5 glass-panel p-3.5 sm:p-4 rounded-2xl border border-white/10 group hover:border-white/20 transition-all">
                        <div className="p-2 bg-[#ff4d4d]/10 rounded-xl text-[#ff4d4d] border border-[#ff4d4d]/20">
                          <Hash size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-bold text-white/40 uppercase tracking-wider mb-0.5">UID</div>
                          <div className="text-xs font-mono text-white/60 truncate">{user.uid}</div>
                        </div>
                        <button
                          onClick={handleCopyId}
                          className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/50 hover:text-white cursor-pointer"
                          title={lang === 'ru' ? 'Скопировать UID' : 'Copy UID'}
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
                                {lang === 'ru' ? 'Двухфакторная Аутентификация (2FA / TOTP)' : 'Two-Factor Authentication (2FA / TOTP)'}
                              </h4>
                              <p className="text-[10px] text-white/50 leading-relaxed">
                                {lang === 'ru'
                                  ? 'Защитите аккаунт одноразовыми 6-значными кодами из Google Authenticator, Microsoft Authenticator или Apple Passwords. Требуется для подтверждения критических операций.'
                                  : 'Protect your account with 6-digit one-time passcodes from Google Authenticator, Authy, or Apple Passwords. Required for critical security actions.'}
                              </p>
                            </div>
                            <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shrink-0 border ${
                              totpConfig?.enabled
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                : 'bg-white/10 text-white/50 border-white/20'
                            }`}>
                              {totpConfig?.enabled
                                ? (lang === 'ru' ? 'АКТИВНА' : 'ACTIVE')
                                : (lang === 'ru' ? 'ОТКЛЮЧЕНА' : 'OFF')}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              onClick={() => {
                                setActiveProfileTab('security');
                                setSecuritySubTab('2fa');
                                setShowChats(false);
                              }}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#ff4d4d] hover:bg-white hover:text-[#15101e] text-[#15101e] transition-all rounded-xl text-xs font-black uppercase tracking-wider shadow-md active:scale-95 cursor-pointer glass-pill"
                            >
                              <KeyRound size={14} className="shrink-0" />
                              <span>
                                {totpConfig?.enabled
                                  ? (lang === 'ru' ? 'Настройки 2FA' : '2FA Settings')
                                  : (lang === 'ru' ? 'Настроить 2FA с QR' : 'Setup 2FA with QR')}
                              </span>
                            </button>

                            <button
                              onClick={() => {
                                setActiveProfileTab('activity_logs');
                                setSecuritySubTab('activity_logs');
                                setShowChats(false);
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white/5 hover:bg-white/15 text-white/90 transition-all rounded-xl text-xs font-black uppercase tracking-wider active:scale-95 cursor-pointer border border-white/15 glass-pill"
                            >
                              <Clock size={14} className="shrink-0 text-[#ff4d4d]" />
                              <span>{lang === 'ru' ? 'Журнал проверок' : 'Checkpoint Logs'}</span>
                            </button>

                            <button
                              onClick={() => setIsTotpModalOpen(true)}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white/5 hover:bg-white/15 text-white/90 transition-all rounded-xl text-xs font-bold active:scale-95 cursor-pointer border border-white/15 glass-pill"
                            >
                              <QrCode size={14} className="shrink-0 text-[#ff4d4d]" />
                              <span>{lang === 'ru' ? 'Мастер' : 'Wizard'}</span>
                            </button>

                            {totpConfig?.enabled && (
                              <span className="text-[11px] text-white/40 font-mono">
                                {totpConfig.backupCodes?.length || 0} {lang === 'ru' ? 'резервных кодов' : 'backup codes'}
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
                              {lang === 'ru' ? 'Защищенное резервное копирование' : 'Secure Backup & Restore'}
                            </h4>
                            <p className="text-[10px] text-white/50 leading-relaxed">
                              {lang === 'ru'
                                ? 'Экспортируйте ваши переписки, посты и теории в виде зашифрованного архива. Данные будут полностью скрыты от посторонних и расшифрованы только этой системой при восстановлении.'
                                : 'Export your chat history, posts, and theories into a secure encrypted archive. Your data remains completely private and can only be decrypted by restoring it back onto this site.'}
                            </p>
                          </div>

                          <input
                            type="file"
                            ref={backupFileInputRef}
                            onChange={handleUploadBackup}
                            accept=".json"
                            className="hidden"
                          />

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
                                className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#ff4d4d] text-[#15101e] hover:bg-white hover:scale-[1.02] transition-all rounded-xl text-xs font-black uppercase tracking-widest disabled:opacity-50 active:scale-95 shadow-md shadow-[#ff4d4d]/10 cursor-pointer glass-pill"
                              >
                                {isDownloadingData ? (
                                  <>
                                    <div className="w-4 h-4 border-2 border-[#15101e] border-t-transparent rounded-full animate-spin shrink-0" />
                                    <span>{lang === 'ru' ? 'Шифрование...' : 'Encrypting...'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Download size={14} className="shrink-0" />
                                    <span>{lang === 'ru' ? 'Скачать копию' : 'Create Backup'}</span>
                                  </>
                                )}
                              </button>

                              <button
                                onClick={() => backupFileInputRef.current?.click()}
                                className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-white/5 text-white border border-white/20 hover:border-[#ff4d4d] hover:bg-[#ff4d4d]/10 hover:scale-[1.02] transition-all rounded-xl text-xs font-black uppercase tracking-widest active:scale-95 cursor-pointer glass-pill"
                              >
                                <Upload size={14} className="shrink-0 text-[#ff4d4d]" />
                                <span>{lang === 'ru' ? 'Восстановить' : 'Restore Backup'}</span>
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
                className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-[#ff4d4d] text-[#15101e] px-6 py-3 rounded-2xl text-sm font-black shadow-2xl border-2 border-white/20 uppercase tracking-widest z-[70]"
              >
                {toast}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Story Viewer Modal */}
          <StoryViewerModal
            isOpen={isViewerOpen}
            onClose={() => setIsViewerOpen(false)}
            stories={stories}
            initialIndex={viewerIndex}
            onLikeStory={toggleLikeStory}
            onDeleteStory={deleteStory}
            onMarkViewed={markStoryViewed}
            lang={lang}
          />

          {/* Create Story Modal */}
          <CreateStoryModal
            isOpen={isCreateStoryOpen}
            onClose={() => setIsCreateStoryOpen(false)}
            onPublishStory={async (params) => {
              await createStory(params);
            }}
            lang={lang}
          />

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
              onTotpStatusChanged={(enabled) => {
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
