import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from './useAuth';
import { handleFirestoreError, OperationType } from '../utils/errorHandlers';

export interface CustomReaction {
  id: string;
  emoji: string;
  label: string;
  color: string;
  createdBy: string;
  createdByName?: string;
  createdAt: number;
}

const DEFAULT_CUSTOM_REACTIONS: CustomReaction[] = [
  { id: 'preset_chad', emoji: '🗿', label: 'База', color: '#94a3b8', createdBy: 'system', createdAt: 1 },
  { id: 'preset_clown', emoji: '🤡', label: 'Кринж', color: '#f43f5e', createdBy: 'system', createdAt: 2 },
  { id: 'preset_gem', emoji: '💎', label: 'Имба', color: '#38bdf8', createdBy: 'system', createdAt: 3 },
];

// Shared singleton subscription so N post cards do not create N Firestore listeners
let sharedReactions: CustomReaction[] = DEFAULT_CUSTOM_REACTIONS;
let sharedLoading = true;
let activeSubscribers = 0;
let firestoreUnsub: (() => void) | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

function ensureSharedSubscription() {
  if (firestoreUnsub) return;

  const q = query(
    collection(db, 'custom_reactions'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );

  firestoreUnsub = onSnapshot(
    q,
    (snap) => {
      const remote: CustomReaction[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CustomReaction, 'id'>),
      }));

      const merged = [...remote];
      for (const preset of DEFAULT_CUSTOM_REACTIONS) {
        if (!merged.some((r) => r.emoji === preset.emoji)) {
          merged.push(preset);
        }
      }
      sharedReactions = merged;
      sharedLoading = false;
      notifyListeners();
    },
    (error) => {
      if (!error.message.includes('Missing or insufficient permissions')) {
        handleFirestoreError(error, OperationType.LIST, 'custom_reactions');
      }
      sharedLoading = false;
      notifyListeners();
    }
  );
}

export function useCustomReactions() {
  const { user } = useAuth();
  const [customReactions, setCustomReactions] = useState<CustomReaction[]>(sharedReactions);
  const [loading, setLoading] = useState(sharedLoading);

  useEffect(() => {
    const sync = () => {
      setCustomReactions(sharedReactions);
      setLoading(sharedLoading);
    };

    listeners.add(sync);
    activeSubscribers++;
    ensureSharedSubscription();
    sync();

    return () => {
      listeners.delete(sync);
      activeSubscribers--;
      if (activeSubscribers <= 0 && firestoreUnsub) {
        firestoreUnsub();
        firestoreUnsub = null;
        activeSubscribers = 0;
      }
    };
  }, []);

  const createCustomReaction = useCallback(async (input: {
    emoji: string;
    label: string;
    color: string;
  }) => {
    if (!user) throw new Error('Authentication required');

    const cleanEmoji = input.emoji.trim().slice(0, 16);
    const cleanLabel = input.label.trim().slice(0, 32);
    const cleanColor = /^#[0-9a-fA-F]{3,6}$/.test(input.color) ? input.color : '#ff4d4d';

    if (!cleanEmoji || !cleanLabel) {
      throw new Error('Emoji and label are required');
    }

    const docRef = await addDoc(collection(db, 'custom_reactions'), {
      emoji: cleanEmoji,
      label: cleanLabel,
      color: cleanColor,
      createdBy: user.uid,
      createdByName: user.displayName || 'User',
      createdAt: Date.now(),
    });

    return {
      id: docRef.id,
      emoji: cleanEmoji,
      label: cleanLabel,
      color: cleanColor,
      createdBy: user.uid,
      createdByName: user.displayName || 'User',
      createdAt: Date.now(),
    } as CustomReaction;
  }, [user]);

  const deleteCustomReaction = useCallback(async (id: string) => {
    if (!user) return;
    if (id.startsWith('preset_')) return;
    await deleteDoc(doc(db, 'custom_reactions', id));
  }, [user]);

  return {
    customReactions,
    loading,
    createCustomReaction,
    deleteCustomReaction,
  };
}
