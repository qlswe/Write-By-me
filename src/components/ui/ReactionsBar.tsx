import React, { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc, updateDoc, arrayUnion, arrayRemove, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../hooks/useAuth';
import { handleFirestoreError, OperationType } from '../../utils/errorHandlers';
import { Language, translations } from '../../data/translations';
import { SvgReaction } from './SvgReaction';
import { POST_REACTIONS as STANDARD_REACTIONS } from '../../constants/reactions';

interface ReactionsBarProps {
  targetId: string;
  lang: Language;
  collectionName?: string; // 'postReactions' by default
}

export const ReactionsBar: React.FC<ReactionsBarProps> = ({ targetId, lang, collectionName = 'postReactions' }) => {
  const { user } = useAuth();
  const t = translations[lang];
  const [reactions, setReactions] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!targetId) return;

    const docRef = doc(db, collectionName, targetId);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setReactions(docSnap.data().reactions || {});
      } else {
        setReactions({});
      }
    }, (error) => {
      // Ignore missing document errors for reactions
      if (!error.message.includes('Missing or insufficient permissions')) {
        console.error("Error fetching reactions:", error);
      }
    });

    return () => unsubscribe();
  }, [targetId, collectionName]);

  const handleReaction = async (key: string) => {
    if (!user) return;
    try {
      const docRef = doc(db, collectionName, targetId);
      const docSnap = await getDoc(docRef);
      
      const currentReactions = docSnap.exists() ? (docSnap.data().reactions || {}) : {};
      const updates: Record<string, any> = {};
      
      const usersForEmoji = currentReactions[key] || [];

      if (usersForEmoji.includes(user.uid)) {
        updates[`reactions.${key}`] = arrayRemove(user.uid);
      } else {
        // Enforce 1 reaction per user: remove from all other emojis
        Object.keys(currentReactions).forEach(existingKey => {
          if (existingKey !== key && currentReactions[existingKey].includes(user.uid)) {
            updates[`reactions.${existingKey}`] = arrayRemove(user.uid);
          }
        });
        updates[`reactions.${key}`] = arrayUnion(user.uid);
      }
      
      if (Object.keys(updates).length > 0) {
        if (!docSnap.exists()) {
          // Initialize document if it doesn't exist
          const initialReactions: Record<string, string[]> = {};
          initialReactions[key] = [user.uid];
          await setDoc(docRef, { reactions: initialReactions });
        } else {
          await updateDoc(docRef, updates);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${targetId}`);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-3.5 w-full overflow-visible" onClick={(e) => e.stopPropagation()}>
      {STANDARD_REACTIONS.map(emoji => {
        const users = reactions[emoji] || [];
        const count = users.length;
        const hasReacted = user && users.includes(user.uid);
        
        return (
          <button
            key={emoji}
            onClick={(e) => { e.stopPropagation(); handleReaction(emoji); }}
            disabled={!user}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs transition-all border shrink-0 cursor-pointer ${
              hasReacted 
                ? 'bg-[#e04343]/20 border-[#e04343]/60 text-white shadow-[0_2px_10px_rgba(224,67,67,0.25)] scale-[1.03]' 
                : count > 0
                  ? 'bg-[#181126]/90 border-[#382650] text-gray-200 hover:border-[#e04343]/50 hover:bg-[#201533]'
                  : 'bg-[#120b1e]/60 border-[#261938]/60 text-gray-400 hover:border-[#382650] hover:text-gray-200'
            } ${!user ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105 active:scale-95'}`}
          >
            <div className={`flex items-center justify-center ${!hasReacted && count === 0 ? 'opacity-60 grayscale-[40%]' : ''}`}>
              <SvgReaction type={emoji} size={15} />
            </div>
            {count > 0 && <span className="font-mono font-bold text-[11px] leading-none">{count}</span>}
          </button>
        );
      })}
    </div>
  );
};

