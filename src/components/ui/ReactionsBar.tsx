import React, { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import { ThumbsUp } from 'lucide-react';
import { db } from '../../firebase';
import { useAuth } from '../../hooks/useAuth';
import { handleFirestoreError, OperationType } from '../../utils/errorHandlers';
import { Language } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';

interface ReactionsBarProps {
  targetId: string;
  lang: Language;
  collectionName?: string;
}

export const ReactionsBar: React.FC<ReactionsBarProps> = ({
  targetId,
  lang,
  collectionName = 'postReactions',
}) => {
  const { user } = useAuth();
  const [reactions, setReactions] = useState<Record<string, string[]>>({});
  const likeLabel = pickLang(lang, {
    ru: 'Нравится',
    en: 'Like',
    by: 'Падабаецца',
    de: 'Gefällt mir',
    fr: 'J’aime',
    zh: '赞',
  });

  useEffect(() => {
    if (!targetId) return;

    const docRef = doc(db, collectionName, targetId);
    const unsubscribe = onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap.exists()) {
          setReactions(docSnap.data().reactions || {});
        } else {
          setReactions({});
        }
      },
      (error) => {
        if (!error.message.includes('Missing or insufficient permissions')) {
          console.error('Error fetching likes:', error);
        }
      }
    );

    return () => unsubscribe();
  }, [targetId, collectionName]);

  const likedUsers = Array.isArray(reactions['👍']) ? reactions['👍'] : [];
  const likeCount = likedUsers.length;
  const hasLiked = Boolean(user && likedUsers.includes(user.uid));

  const handleToggleLike = async () => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('openEmailLogin'));
      return;
    }

    try {
      const docRef = doc(db, collectionName, targetId);
      const docSnap = await getDoc(docRef);
      const currentReactions: Record<string, string[]> = docSnap.exists()
        ? docSnap.data().reactions || {}
        : {};

      const currentLikes = Array.isArray(currentReactions['👍'])
        ? currentReactions['👍']
        : [];
      const alreadyLiked = currentLikes.includes(user.uid);

      const nextLikes = alreadyLiked
        ? currentLikes.filter((uid) => uid !== user.uid)
        : Array.from(new Set([...currentLikes, user.uid]));

      const nextReactions: Record<string, string[]> = {};
      if (nextLikes.length > 0) {
        nextReactions['👍'] = nextLikes;
      }

      await setDoc(docRef, { reactions: nextReactions }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${targetId}`);
    }
  };

  return (
    <div
      className="flex items-center gap-2 mt-3"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleToggleLike();
        }}
        title={likeLabel}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors border shrink-0 cursor-pointer active:scale-95 ${
          hasLiked
            ? 'bg-blue-500/20 border-blue-400/50 text-blue-300'
            : 'glass-pill text-white/75 border-white/15 hover:text-white hover:border-white/30'
        }`}
      >
        <ThumbsUp size={14} className={hasLiked ? 'fill-blue-400/30 text-blue-400' : 'text-white/70'} />
        <span>{likeLabel}</span>
        {likeCount > 0 && (
          <span className="font-mono font-bold text-[11px] leading-none tabular-nums ml-0.5">
            {likeCount}
          </span>
        )}
      </button>
    </div>
  );
};
