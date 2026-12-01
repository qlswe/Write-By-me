import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../hooks/useAuth';
import { Language, translations } from '../../data/translations';
import { handleFirestoreError, OperationType } from '../../utils/errorHandlers';
import { ConfirmModal } from '../ui/ConfirmModal';
import { Plus, Trash2, Edit2, X, Check, Gift, Calendar, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { vercelFallback } from '../../utils/vercelFallback';
import { getIntlLocale, pickLang } from '../../utils/i18nHelpers';

interface PromoCode {
  id: string;
  code: string;
  reward: string;
  description: string;
  expiresAt?: string;
  isActive: boolean;
}

interface PromoEditorProps {
  lang: Language;
  role?: string;
  onClose: () => void;
  initialPromo?: PromoCode | null;
}

export const PromoEditor: React.FC<PromoEditorProps> = ({ lang, role, onClose, initialPromo }) => {
  const { user } = useAuth();
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [isAdding, setIsAdding] = useState(!!initialPromo);
  const [promoToDelete, setPromoToDelete] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(initialPromo?.id || null);
  const [formData, setFormData] = useState({
    code: initialPromo?.code || '',
    reward: initialPromo?.reward || '',
    description: initialPromo?.description || '',
    expiresAt: initialPromo?.expiresAt || '',
    isActive: initialPromo?.isActive ?? true
  });
  const t = translations[lang];

  const isAdmin = role === 'admin';

  useEffect(() => {
    if (!isAdmin) return;

    const q = query(collection(db, 'promo_codes'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as PromoCode[];
      setPromoCodes(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'promo_codes');
    });

    const fetchFallback = async () => {
      if (vercelFallback.isAvailable()) {
        try {
          const fallbackData = await vercelFallback.lrange('promo_codes', 0, 50);
          if (fallbackData && fallbackData.length > 0) {
            const parsed = fallbackData.map((str: any) => typeof str === 'string' ? JSON.parse(str) : str);
            setPromoCodes(prev => {
              const prevIds = new Set(prev.map(t => t.id));
              const newItems = parsed.filter(t => !prevIds.has(t.id));
              return newItems.length > 0 ? [...newItems, ...prev] : prev;
            });
          }
        } catch (e) {}
      }
    };

    fetchFallback();
    const fallbackInterval = setInterval(fetchFallback, 10000);

    return () => {
      unsubscribe();
      clearInterval(fallbackInterval);
    };
  }, [isAdmin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !formData.code || !formData.reward) return;

    try {
      if (vercelFallback.isAvailable()) {
         const uid = editingId || Date.now().toString();
         const payload = {
             ...formData,
             id: uid,
             createdAt: new Date().toISOString()
         };
         await vercelFallback.lpush('promo_codes', JSON.stringify(payload));
      } else {
        if (editingId) {
          await updateDoc(doc(db, 'promo_codes', editingId), formData);
        } else {
          await addDoc(collection(db, 'promo_codes'), {
            ...formData,
            createdAt: new Date().toISOString()
          });
        }
      }
      setEditingId(null);
      setIsAdding(false);

      setFormData({
        code: '',
        reward: '',
        description: '',
        expiresAt: '',
        isActive: true
      });
    } catch (error) {
      handleFirestoreError(error, editingId ? OperationType.UPDATE : OperationType.CREATE, 'promo_codes');
    }
  };

  const handleDelete = async () => {
    if (!isAdmin || !promoToDelete) return;
    try {
      await deleteDoc(doc(db, 'promo_codes', promoToDelete));
      setPromoToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `promo_codes/${promoToDelete}`);
    }
  };

  const startEdit = (promo: PromoCode) => {
    setEditingId(promo.id);
    setFormData({
      code: promo.code,
      reward: promo.reward,
      description: promo.description,
      expiresAt: promo.expiresAt || '',
      isActive: promo.isActive
    });
    setIsAdding(true);
  };

  if (!isAdmin) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-[#15101e] rounded-[3rem] w-full max-w-4xl max-h-[90vh] overflow-hidden border border-[#3d2b4f]/30 shadow-[0_0_100px_rgba(0,0,0,0.5)] flex flex-col"
      >
        {/* Header */}
        <div className="bg-[#251c35]/50 p-4 sm:p-8 border-b border-[#3d2b4f]/30 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
          <div className="flex items-center justify-between w-full sm:w-auto gap-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#ff4d4d]/10 flex items-center justify-center border border-[#ff4d4d]/20">
                <Tag className="text-[#ff4d4d] w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div>
                <h2 className="text-xl sm:text-3xl font-black text-white uppercase tracking-tighter italic leading-none">
                  {t.promoEditorTitle}
                </h2>
                <p className="text-[8px] sm:text-xs text-gray-400 font-bold uppercase tracking-widest mt-1">{t.promoProtocol}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="sm:hidden w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all active:scale-90 shrink-0"
            >
              <X size={18} />
            </button>
          </div>
          <div className="flex items-center gap-4 w-full sm:w-auto">
            {!isAdding && (
              <button
                onClick={() => setIsAdding(true)}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 sm:gap-3 bg-[#ff4d4d] text-white px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-black uppercase tracking-widest text-[8px] sm:text-[10px] hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(255,77,77,0.3)] border border-white/20 shrink-0 cursor-pointer"
              >
                <Plus size={16} />
                {t.addPromoBtn}
              </button>
            )}
            <button
              onClick={onClose}
              className="hidden sm:flex w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 items-center justify-center text-gray-400 hover:text-white transition-all active:scale-90 shrink-0"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar flex-1">
          <AnimatePresence>
            {isAdding && (
              <motion.form
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                onSubmit={handleSubmit}
                className="bg-[#1A1528]/50 rounded-[2.5rem] p-8 border border-[#ff4d4d]/30 mb-12 space-y-8 shadow-2xl"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-4">{t.promoCodeLabel}</label>
                    <input
                      type="text"
                      value={formData.code}
                      onChange={e => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                      className="w-full bg-[#15101e]/50 border border-[#3d2b4f]/30 rounded-2xl px-6 py-4 text-white font-black tracking-widest focus:outline-none focus:border-[#ff4d4d] transition-all placeholder:text-gray-700"
                      placeholder="HSR2026"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-4">{t.rewardLabel}</label>
                    <input
                      type="text"
                      value={formData.reward}
                      onChange={e => setFormData({ ...formData, reward: e.target.value })}
                      className="w-full bg-[#15101e]/50 border border-[#3d2b4f]/30 rounded-2xl px-6 py-4 text-white font-bold focus:outline-none focus:border-[#ff4d4d] transition-all placeholder:text-gray-700"
                      placeholder="60 Stellar Jades"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-4">{t.descriptionLabel}</label>
                  <textarea
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="w-full bg-[#15101e]/50 border border-[#3d2b4f]/30 rounded-3xl px-6 py-4 text-white font-medium focus:outline-none focus:border-[#ff4d4d] transition-all resize-none h-24 placeholder:text-gray-700"
                    placeholder="Special reward for Aha members..."
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-4">{t.expirationLabel}</label>
                    <input
                      type="datetime-local"
                      value={formData.expiresAt}
                      onChange={e => setFormData({ ...formData, expiresAt: e.target.value })}
                      className="w-full bg-[#15101e]/50 border border-[#3d2b4f]/30 rounded-2xl px-6 py-4 text-white font-bold focus:outline-none focus:border-[#ff4d4d] transition-all"
                    />
                  </div>
                  <div className="flex items-center gap-4 pt-8 ml-4">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                      className={`w-12 h-6 rounded-full transition-all relative ${formData.isActive ? 'bg-[#ff4d4d]' : 'bg-[#3d2b4f]'}`}
                    >
                      <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${formData.isActive ? 'left-7' : 'left-1'}`} />
                    </button>
                    <label className="text-xs font-black text-gray-300 uppercase tracking-widest cursor-pointer">{t.isActiveLabel}</label>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row justify-end items-center gap-4 sm:gap-6 pt-4">
                  <button
                    type="button"
                    onClick={() => { setIsAdding(false); setEditingId(null); }}
                    className="w-full sm:w-auto text-xs font-black text-gray-400 hover:text-white uppercase tracking-widest transition-colors py-2"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="w-full sm:w-auto bg-[#ff4d4d] text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-xs hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(255,77,77,0.3)] border border-white/20 cursor-pointer"
                  >
                    {editingId ? t.updatePromoBtn : t.addPromoBtn}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="grid grid-cols-1 gap-6">
            {promoCodes.map(promo => (
              <motion.div
                layout
                key={promo.id}
                className={`bg-[#1A1528]/40 rounded-[2rem] p-6 border transition-all group ${
                  promo.isActive ? 'border-[#3d2b4f]/20 hover:border-[#ff4d4d]/40' : 'border-red-500/20 opacity-60'
                } flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6`}
              >
                <div className="flex items-center gap-6">
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center border-2 transition-all ${
                    promo.isActive
                      ? 'bg-[#ff4d4d]/5 border-[#ff4d4d]/20 text-[#ff4d4d] group-hover:bg-[#ff4d4d]/10'
                      : 'bg-[#3d2b4f]/30 border-[#3d2b4f]/50 text-gray-400'
                  }`}>
                    <Gift size={28} />
                  </div>
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <span className="font-black text-xl text-white tracking-widest uppercase italic">{promo.code}</span>
                      {!promo.isActive && (
                        <span className="text-[8px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full uppercase font-black tracking-tighter">
                          {pickLang(lang, {
                            ru: 'Неактивен',
                            en: 'Inactive',
                            by: 'Неактыўны',
                            de: 'Inaktiv',
                            fr: 'Inactif',
                            zh: '已停用',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#ff4d4d] font-bold">{promo.reward}</p>
                    {promo.expiresAt && (
                      <div className="flex items-center gap-2 mt-2 text-[10px] text-gray-500 font-black uppercase tracking-widest">
                        <Calendar size={12} />
                        {t.expirationLabel}: {new Date(promo.expiresAt).toLocaleDateString(getIntlLocale(lang))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all translate-y-0 sm:translate-y-2 sm:group-hover:translate-y-0">
                  <button
                    onClick={() => startEdit(promo)}
                    className="p-2 rounded-xl bg-[#3d2b4f]/30 text-gray-400 hover:text-[#ff4d4d] hover:bg-[#ff4d4d]/10 transition-all border border-transparent hover:border-[#ff4d4d]/20"
                    title={t.editBtn}
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => setPromoToDelete(promo.id)}
                    className="p-2 rounded-xl bg-[#3d2b4f]/30 text-gray-400 hover:text-red-400 hover:bg-red-400/10 transition-all border border-transparent hover:border-red-500/20"
                    title={t.delete}
                  >
                    <Trash2 size={16} />
                  </button>
                  <button
                    onClick={() => {
                      const text = `${promo.code} - ${promo.reward}\n${promo.description}`;
                      navigator.clipboard.writeText(text);
                    }}
                    className="p-2.5 rounded-xl bg-[#3d2b4f]/30 text-gray-400 hover:text-blue-400 hover:bg-blue-400/10 transition-all border border-transparent hover:border-blue-400/20"
                    title={t.share}
                  >
                    <Plus size={18} className="rotate-45" />
                  </button>
                  <div className="p-2.5 rounded-xl bg-[#3d2b4f]/10 text-gray-600 flex items-center justify-center border border-transparent">
                    <Tag size={18} />
                  </div>
                </div>
              </motion.div>
            ))}
            {promoCodes.length === 0 && (
              <div className="text-center py-20 bg-[#1A1528]/20 rounded-[2.5rem] border border-[#3d2b4f]/10">
                <Tag className="mx-auto mb-4 text-gray-700" size={48} />
                <p className="text-sm font-black uppercase tracking-widest text-gray-600">{t.noResults}</p>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <ConfirmModal
        isOpen={!!promoToDelete}
        onClose={() => setPromoToDelete(null)}
        onConfirm={handleDelete}
        title={t.confirmDeleteTitle || "Delete Promo Code"}
        message={t.deletePromoConfirm || "Are you sure you want to delete this promo code? This action cannot be undone."}
        confirmText={t.delete || "Delete"}
        cancelText={t.cancelBtn || "Cancel"}
        isDestructive={true}
      />
    </div>
  );
};
