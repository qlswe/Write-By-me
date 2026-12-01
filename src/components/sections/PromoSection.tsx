import React, { useState, useMemo } from 'react';
import { Copy, Ticket, Settings, Edit2, Trash2, ExternalLink, Check, CheckCircle2, Search, Sparkles, Filter, Gift, Zap, Share2, Award, Flame } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Language, translations } from '../../data/translations';
import { usePerfLogger } from '../../utils/logger';
import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import { handleFirestoreError, OperationType } from '../../utils/errorHandlers';
import { ConfirmModal } from '../ui/ConfirmModal';
import { pickLang } from '../../utils/i18nHelpers';

interface PromoSectionProps {
  lang: Language;
  handleCopy: (text: string) => void;
  promoCodes: any[];
  role?: string;
  onOpenEditor?: () => void;
  onEdit?: (promo: any) => void;
}

function parseRewardBadge(reward: string) {
  const lower = reward.toLowerCase();
  if (lower.includes('нефрит') || lower.includes('jade') || lower.includes('星琼') || lower.includes('нефрыт')) {
    return { icon: '💎', type: 'jade', border: 'border-cyan-500/40', bg: 'bg-cyan-500/10 text-cyan-300' };
  }
  if (lower.includes('кредит') || lower.includes('credit') || lower.includes('信用点') || lower.includes('крэдыт')) {
    return { icon: '🪙', type: 'credits', border: 'border-amber-500/40', bg: 'bg-amber-500/10 text-amber-300' };
  }
  if (lower.includes('топливо') || lower.includes('fuel') || lower.includes('treibstoff') || lower.includes('carburant') || lower.includes('燃料') || lower.includes('паліва')) {
    return { icon: '⛽', type: 'fuel', border: 'border-orange-500/40', bg: 'bg-orange-500/10 text-orange-300' };
  }
  if (lower.includes('путеводитель') || lower.includes('guide') || lower.includes('tagebuch') || lower.includes('指南') || lower.includes('дапаможнік')) {
    return { icon: '📜', type: 'guide', border: 'border-purple-500/40', bg: 'bg-purple-500/10 text-purple-300' };
  }
  return { icon: '✨', type: 'item', border: 'border-pink-500/40', bg: 'bg-pink-500/10 text-pink-300' };
}

const PromoCard = React.memo(({
  promo,
  index,
  t,
  lang,
  isAdmin,
  isClaimed,
  onToggleClaim,
  handleCopy,
  onEdit,
  onDelete
}: {
  promo: any,
  index: number,
  t: any,
  lang: Language,
  isAdmin: boolean,
  isClaimed: boolean,
  onToggleClaim: (code: string) => void,
  handleCopy: (text: string) => void,
  onEdit?: (promo: any) => void,
  onDelete: (id: string) => void
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [copied, setCopied] = useState(false);

  const onCopyClick = () => {
    handleCopy(promo.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const rawRewards = typeof promo.rewards === 'string'
    ? promo.rewards
    : (promo.rewards?.[lang] || promo.rewards?.['ru'] || promo.rewards?.['en'] || promo.reward || '');

  const rewardsList = rawRewards ? rawRewards.split(',').map((r: string) => r.trim()).filter(Boolean) : [];
  const hoyoRedeemUrl = `https://hsr.hoyoverse.com/gift?code=${encodeURIComponent(promo.code)}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: Math.min(index * 0.05, 0.35), duration: 0.35, type: 'spring', stiffness: 140 }}
      whileHover={{ y: -4, scale: 1.01 }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className={`group relative glass-panel p-6 sm:p-7 rounded-3xl transition-all duration-300 overflow-hidden flex flex-col justify-between backdrop-blur-xl ${
        promo.isActive === false
          ? 'border-red-500/20 opacity-60 grayscale-[0.4]'
          : isClaimed
            ? 'border-emerald-500/30 bg-emerald-950/10'
            : 'border-white/10 hover:border-white/25 hover:shadow-[0_12px_36px_rgba(255,77,77,0.12)]'
      }`}
    >
      <motion.div
        animate={{
          scale: isHovered ? [1, 1.2, 1.05] : 1,
          opacity: isHovered ? 0.6 : 0.25
        }}
        transition={{ duration: 2.5, repeat: isHovered ? Infinity : 0, repeatType: 'reverse' }}
        className="absolute -top-24 -right-24 w-60 h-60 bg-[#ff4d4d]/15 rounded-full blur-[60px] pointer-events-none"
      />

      <div>
        <div className="flex items-center justify-between gap-3 mb-4 relative z-10">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-[#ff4d4d] uppercase tracking-wider font-black backdrop-blur-md">
              <Ticket size={11} />
              <span>{t.activationCode || 'ПРОМОКОД'}</span>
            </div>

            {isClaimed && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-black uppercase tracking-wider">
                <CheckCircle2 size={11} />
                {pickLang(lang, { ru: 'Использован', en: 'Claimed', by: 'Выкарыстаны', de: 'Eingelöst', fr: 'Utilisé', zh: '已领取' })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
                <button
                  onClick={() => onEdit?.(promo)}
                  className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                  title={t.editBtn || 'Edit'}
                >
                  <Edit2 size={13} />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(promo.id); }}
                  className="p-1.5 rounded-lg text-white/50 hover:text-red-400 hover:bg-red-400/20 transition-all cursor-pointer"
                  title={t.deleteBtn || 'Delete'}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}

            <button
              onClick={() => onToggleClaim(promo.code)}
              className={`p-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                isClaimed
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
                  : 'bg-white/5 border-white/10 text-white/40 hover:text-white hover:border-white/25 hover:bg-white/10'
              }`}
              title={isClaimed
                ? pickLang(lang, { ru: 'Снять отметку об активации', en: 'Mark as unclaimed', by: 'Зняць адзнаку', de: 'Als uneingelöst markieren', fr: 'Marquer non utilisé', zh: '标记为未领取' })
                : pickLang(lang, { ru: 'Отметить как активированный в игре', en: 'Mark as claimed in game', by: 'Адзначыць актываваным', de: 'Als eingelöst markieren', fr: 'Marquer utilisé', zh: '标记为已领取' })}
            >
              <Check size={14} className={isClaimed ? 'text-emerald-400' : 'opacity-40'} />
            </button>
          </div>
        </div>

        <div className="mb-5 relative z-10">
          <div className="flex items-baseline justify-between gap-2">
            <code className="text-2xl sm:text-3xl font-mono font-black text-white tracking-wider group-hover:text-[#ff4d4d] transition-colors drop-shadow-[0_0_15px_rgba(255,77,77,0.25)] select-all break-all">
              {promo.code}
            </code>
          </div>
          {promo.description && (
            <p className="text-xs text-white/60 mt-1 italic">
              {promo.description}
            </p>
          )}
        </div>

        <div className="space-y-2 mb-6 relative z-10">
          <div className="text-[10px] font-mono text-white/40 uppercase tracking-widest font-black flex items-center gap-1.5">
            <Gift size={12} className="text-[#ff4d4d]" />
            <span>{t.rewards || pickLang(lang, { ru: 'Награды', en: 'Rewards', by: 'Узнагароды', de: 'Belohnungen', fr: 'Récompenses', zh: '奖励' })}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {rewardsList.map((reward: string, i: number) => {
              const badge = parseRewardBadge(reward);
              return (
                <motion.span
                  key={i}
                  whileHover={{ scale: 1.04, y: -2 }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border shadow-sm transition-all ${badge.bg} ${badge.border}`}
                >
                  <span>{badge.icon}</span>
                  <span>{reward}</span>
                </motion.span>
              );
            })}
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 relative z-10">
        <a
          href={hoyoRedeemUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 text-white/90 text-xs font-black uppercase tracking-wider transition-all hover:scale-105 active:scale-95"
          title={pickLang(lang, { ru: 'Активировать на официальном сайте Hoyoverse', en: 'Redeem on official Hoyoverse website', by: 'Актываваць на сайце Hoyoverse', de: 'Auf Hoyoverse einlösen', fr: 'Activer sur Hoyoverse', zh: '前往官网兑换' })}
        >
          <ExternalLink size={13} className="text-[#ff4d4d]" />
          <span>{pickLang(lang, { ru: 'Активировать', en: 'Redeem Site', by: 'Актываваць', de: 'Einlösen', fr: 'Activer', zh: '前往兑换' })}</span>
        </a>

        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={onCopyClick}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md cursor-pointer ${
            copied
              ? 'bg-emerald-500 text-white shadow-emerald-500/30'
              : 'bg-[#ff4d4d] text-white hover:bg-white hover:text-[#15101e] shadow-[#ff4d4d]/20'
          }`}
          title={t.copyToClipboard || 'Copy to clipboard'}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>
            {copied
              ? pickLang(lang, { ru: 'Скопировано!', en: 'Copied!', by: 'Скапіявана!', de: 'Kopiert!', fr: 'Copié !', zh: '已复制！' })
              : (t.copyCode || pickLang(lang, { ru: 'Скопировать', en: 'Copy', by: 'Скапіяваць', de: 'Kopieren', fr: 'Copier', zh: '复制' }))}
          </span>
        </motion.button>
      </div>
    </motion.div>
  );
});

export const PromoSection: React.FC<PromoSectionProps> = ({
  lang,
  handleCopy,
  promoCodes,
  role,
  onOpenEditor,
  onEdit
}) => {
  const t = translations[lang];
  const { trackRender } = usePerfLogger('PromoSection');
  const [promoToDelete, setPromoToDelete] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'jade' | 'unclaimed'>('all');
  const [copiedAll, setCopiedAll] = useState(false);
  const [claimedTestCode, setClaimedTestCode] = useState('');
  const [claimFeedback, setClaimFeedback] = useState<{ status: 'success' | 'error' | 'already' | null; message: string }>({ status: null, message: '' });

  // Claimed Promo Codes in localStorage
  const [claimedCodes, setClaimedCodes] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('aha_claimed_promos');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  trackRender();
  const isAdmin = role === 'admin';

  const toggleClaim = (code: string) => {
    setClaimedCodes(prev => {
      const next = prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code];
      try {
        localStorage.setItem('aha_claimed_promos', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleDelete = async () => {
    if (!promoToDelete) return;
    try {
      await deleteDoc(doc(db, 'promo_codes', promoToDelete));
      setPromoToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `promo_codes/${promoToDelete}`);
    }
  };

  // Quick In-App Code Tester / Simulator
  const handleTestRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = claimedTestCode.trim().toUpperCase();
    if (!cleanCode) return;

    const matched = promoCodes.find(p => p.code?.toUpperCase() === cleanCode);
    if (!matched) {
      setClaimFeedback({
        status: 'error',
        message: pickLang(lang, {
          ru: '❌ Неизвестный или устаревший промокод.',
          en: '❌ Unknown or expired promo code.',
          by: '❌ Невядомы або састарэлы промакод.',
          de: '❌ Unbekannter oder abgelaufener Code.',
          fr: '❌ Code inconnu ou expiré.',
          zh: '❌ 未知或已过期的兑换码。',
        })
      });
      return;
    }

    if (claimedCodes.includes(matched.code)) {
      setClaimFeedback({
        status: 'already',
        message: pickLang(lang, {
          ru: `ℹ️ Промокод "${matched.code}" уже отмечен как использованный.`,
          en: `ℹ️ Promo code "${matched.code}" is already marked as claimed.`,
          by: `ℹ️ Промакод "${matched.code}" ужо адзначаны як выкарыстаны.`,
          de: `ℹ️ Code "${matched.code}" bereits als eingelöst markiert.`,
          fr: `ℹ️ Le code "${matched.code}" est déjà marqué utilisé.`,
          zh: `ℹ️ 兑换码 "${matched.code}" 已标记为已使用。`,
        })
      });
      return;
    }

    toggleClaim(matched.code);
    const rawRewards = typeof matched.rewards === 'string'
      ? matched.rewards
      : (matched.rewards?.[lang] || matched.rewards?.['ru'] || matched.rewards?.['en'] || matched.reward || '');

    setClaimFeedback({
      status: 'success',
      message: pickLang(lang, {
        ru: `🎉 Код ${matched.code} успешно активирован! Награда: ${rawRewards}`,
        en: `🎉 Code ${matched.code} claimed! Rewards: ${rawRewards}`,
        by: `🎉 Код ${matched.code} актываваны! Узнагарода: ${rawRewards}`,
        de: `🎉 Code ${matched.code} eingelöst! Belohnung: ${rawRewards}`,
        fr: `🎉 Code ${matched.code} activé ! Récompenses : ${rawRewards}`,
        zh: `🎉 兑换码 ${matched.code} 已标记！奖励：${rawRewards}`,
      })
    });
    setClaimedTestCode('');
    setTimeout(() => {
      setClaimFeedback({ status: null, message: '' });
    }, 6000);
  };

  // Copy all active promo codes formatted cleanly
  const handleCopyAll = () => {
    const activeList = promoCodes.filter(p => p.isActive !== false);
    const text = activeList.map(p => p.code).join('\n');
    handleCopy(text);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2500);
  };

  // Total Stellar Jade calculation
  const totalStellarJade = useMemo(() => {
    let sum = 0;
    promoCodes.forEach(p => {
      if (p.isActive === false) return;
      const str = typeof p.rewards === 'string' ? p.rewards : JSON.stringify(p.rewards || {});
      const match = str.match(/(?:нефрит|jade|星琼|нефрыт)[^\d]*(\d+)/i) || str.match(/(\d+)[^\d]*(?:нефрит|jade|星琼|нефрыт)/i);
      if (match && match[1]) {
        sum += parseInt(match[1], 10);
      }
    });
    return sum;
  }, [promoCodes]);

  // Filtering
  const filteredPromos = useMemo(() => {
    return promoCodes.filter(promo => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const codeMatch = (promo.code || '').toLowerCase().includes(q);
        const descMatch = (promo.description || '').toLowerCase().includes(q);
        const rewardStr = typeof promo.rewards === 'string' ? promo.rewards : JSON.stringify(promo.rewards || '');
        const rewardMatch = rewardStr.toLowerCase().includes(q);
        if (!codeMatch && !descMatch && !rewardMatch) return false;
      }

      // Filter tabs
      if (activeFilter === 'active' && promo.isActive === false) return false;
      if (activeFilter === 'unclaimed' && claimedCodes.includes(promo.code)) return false;
      if (activeFilter === 'jade') {
        const str = typeof promo.rewards === 'string' ? promo.rewards : JSON.stringify(promo.rewards || {});
        if (!str.toLowerCase().includes('нефрит') && !str.toLowerCase().includes('jade') && !str.toLowerCase().includes('星琼') && !str.toLowerCase().includes('нефрыт')) {
          return false;
        }
      }
      return true;
    });
  }, [promoCodes, searchQuery, activeFilter, claimedCodes]);

  const claimedCount = promoCodes.filter(p => claimedCodes.includes(p.code)).length;
  const progressPercent = promoCodes.length > 0 ? Math.round((claimedCount / promoCodes.length) * 100) : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-7 relative">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ff4d4d]/20 to-[#ff4d4d]/5 flex items-center justify-center border border-[#ff4d4d]/30 text-[#ff4d4d] shadow-[0_0_25px_rgba(255,77,77,0.2)]">
              <Ticket size={26} />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight uppercase flex items-center gap-2.5">
                <span>{t.navPromo || 'Промокоды'}</span>
                <span className="text-xs px-2.5 py-0.5 bg-[#ff4d4d]/15 text-[#ff4d4d] border border-[#ff4d4d]/30 rounded-full font-mono font-bold">
                  {promoCodes.length}
                </span>
              </h2>
              <p className="text-white/50 font-semibold tracking-wide text-xs">
                {t.promoCodesSubtitle || pickLang(lang, {
                  ru: 'Актуальные коды на Звёздный Нефрит, Топливо и Кредиты',
                  en: 'Active codes for Stellar Jade, Fuel and Credits',
                  by: 'Актуальныя коды на Зорны Нефрыт, Паліва і Крэдыты',
                  de: 'Aktuelle Codes für Stellare Jade, Treibstoff & Credits',
                  fr: 'Codes actifs pour Jade stellaire, Carburant et Crédits',
                  zh: '星琼、燃料与信用点有效兑换码',
                })}
              </p>
            </div>
          </div>
        </motion.div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleCopyAll}
            className="inline-flex items-center gap-2 glass-pill text-white/90 hover:text-white px-4 py-2.5 rounded-2xl font-black uppercase tracking-wider text-xs border border-white/10 hover:border-white/25 transition-all shadow-md cursor-pointer"
            title={pickLang(lang, { ru: 'Скопировать все активные коды', en: 'Copy all active promo codes', by: 'Скапіяваць усе актыўныя коды', de: 'Alle aktiven Codes kopieren', fr: 'Copier tous les codes actifs', zh: '复制所有有效兑换码' })}
          >
            {copiedAll ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} className="text-[#ff4d4d]" />}
            <span>
              {copiedAll
                ? pickLang(lang, { ru: 'Все скопированы!', en: 'All Copied!', by: 'Усе скапіяваны!', de: 'Alle kopiert!', fr: 'Tous copiés !', zh: '已全部复制！' })
                : pickLang(lang, { ru: 'Скопировать все', en: 'Copy All', by: 'Скапіяваць усе', de: 'Alle kopieren', fr: 'Tout copier', zh: '全部复制' })}
            </span>
          </motion.button>

          <a
            href="https://hsr.hoyoverse.com/gift"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#ff4d4d] hover:bg-white text-white hover:text-[#15101e] px-4 py-2.5 rounded-2xl font-black uppercase tracking-wider text-xs shadow-[0_0_20px_rgba(255,77,77,0.25)] transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            <ExternalLink size={14} />
            <span>{pickLang(lang, { ru: 'Сайт Hoyoverse', en: 'Hoyoverse Site', by: 'Сайт Hoyoverse', de: 'Hoyoverse-Seite', fr: 'Site Hoyoverse', zh: 'Hoyoverse 官网' })}</span>
          </a>

          {isAdmin && (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOpenEditor}
              className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white/90 hover:text-white px-4 py-2.5 rounded-2xl font-black uppercase tracking-wider text-xs border border-white/10 hover:border-white/20 transition-all cursor-pointer glass-pill"
            >
              <Settings size={14} className="text-[#ff4d4d]" />
              <span>{t.manageBtn || pickLang(lang, { ru: 'Управление', en: 'Manage', by: 'Кіраванне', de: 'Verwalten', fr: 'Gérer', zh: '管理' })}</span>
            </motion.button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-cyan-500/20 flex items-center gap-4 shadow-lg bg-cyan-950/10">
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-xl shrink-0">
            💎
          </div>
          <div>
            <div className="text-[10px] font-mono text-cyan-400 uppercase font-black tracking-wider">
              {pickLang(lang, { ru: 'Всего в кодах', en: 'Total In Codes', by: 'Усяго ў кодах', de: 'Gesamt in Codes', fr: 'Total en codes', zh: '兑换码总计' })}
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono">
              +{totalStellarJade} <span className="text-xs text-cyan-300 font-sans font-normal">{pickLang(lang, { ru: 'Нефрита', en: 'Jade', by: 'Нефрыту', de: 'Jade', fr: 'Jade', zh: '星琼' })}</span>
            </div>
          </div>
        </div>

        <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-emerald-500/20 flex items-center gap-4 shadow-lg bg-emerald-950/10">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <CheckCircle2 size={22} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-emerald-400 uppercase font-black tracking-wider mb-1.5">
              <span>{pickLang(lang, { ru: 'Использовано вами', en: 'Claimed by you', by: 'Выкарыстана вамі', de: 'Eingelöst', fr: 'Utilisés', zh: '您已领取' })}</span>
              <span>{claimedCount} / {promoCodes.length} ({progressPercent}%)</span>
            </div>
            <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-white/10 flex items-center gap-4 shadow-lg">
          <div className="w-11 h-11 rounded-2xl bg-[#ff4d4d]/10 border border-[#ff4d4d]/30 flex items-center justify-center text-[#ff4d4d] shrink-0">
            <Zap size={22} />
          </div>
          <div>
            <div className="text-[10px] font-mono text-white/40 uppercase font-black tracking-wider">
              {pickLang(lang, { ru: 'Авто-Активация', en: 'Auto-Redeem', by: 'Аўта-Актывацыя', de: 'Auto-Einlösung', fr: 'Activation Auto', zh: '快捷兑换' })}
            </div>
            <div className="text-xs text-white/80 font-bold leading-relaxed">
              {pickLang(lang, {
                ru: 'Нажмите «Активировать» для перехода с кодом на Hoyoverse',
                en: 'Click "Redeem" for 1-click gift injection',
                by: 'Націсніце «Актываваць» для пераходу на Hoyoverse',
                de: 'Klicken Sie "Einlösen" für die Weiterleitung zu Hoyoverse',
                fr: 'Cliquez « Activer » pour accéder à Hoyoverse',
                zh: '点击“前往兑换”即可一键跳转官网兑换',
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="glass-panel p-4 rounded-2xl border border-white/10 shadow-lg">
        <form onSubmit={handleTestRedeem} className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Ticket className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" size={17} />
            <input
              type="text"
              value={claimedTestCode}
              onChange={(e) => setClaimedTestCode(e.target.value)}
              placeholder={pickLang(lang, {
                ru: 'Введите код для быстрой проверки и отметки (напр., CREATIONNYMPH)...',
                en: 'Enter promo code to check and mark as claimed...',
                by: 'Увядзіце код для праверкі і адзнакі...',
                de: 'Code zur Prüfung eingeben...',
                fr: 'Saisissez un code à vérifier...',
                zh: '输入兑换码进行验证并标记...',
              })}
              className="w-full bg-white/5 border border-white/10 focus:border-[#ff4d4d] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-white/40 outline-none uppercase font-mono tracking-wider transition-all"
            />
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#ff4d4d] hover:bg-white text-white hover:text-[#15101e] text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md shrink-0 flex items-center justify-center gap-2"
          >
            <Sparkles size={14} />
            <span>{pickLang(lang, { ru: 'Проверить / Отметить', en: 'Verify & Claim', by: 'Праверыць / Адзначыць', de: 'Prüfen & Einlösen', fr: 'Vérifier & Valider', zh: '验证并标记' })}</span>
          </button>
        </form>

        {claimFeedback.status && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-3 p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
              claimFeedback.status === 'success'
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                : claimFeedback.status === 'already'
                  ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-300'
                  : 'bg-red-500/15 border border-red-500/30 text-red-300'
            }`}
          >
            <span>{claimFeedback.message}</span>
          </motion.div>
        )}
      </div>

      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {[
            { id: 'all' as const, label: pickLang(lang, { ru: 'Все коды', en: 'All Codes', by: 'Усе коды', de: 'Alle Codes', fr: 'Tous les codes', zh: '全部兑换码' }), count: promoCodes.length },
            { id: 'active' as const, label: pickLang(lang, { ru: 'Только активные', en: 'Active Only', by: 'Толькі актыўныя', de: 'Nur aktive', fr: 'Actifs uniquement', zh: '仅有效' }), count: promoCodes.filter(p => p.isActive !== false).length },
            { id: 'jade' as const, label: pickLang(lang, { ru: '💎 С Нефритом', en: '💎 With Jade', by: '💎 З Нефрытам', de: '💎 Mit Jade', fr: '💎 Avec Jade', zh: '💎 含星琼' }) },
            { id: 'unclaimed' as const, label: pickLang(lang, { ru: 'Не использованные', en: 'Unclaimed', by: 'Не выкарыстаныя', de: 'Nicht eingelöst', fr: 'Non utilisés', zh: '未领取' }), count: promoCodes.length - claimedCount }
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setActiveFilter(f.id)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border ${
                activeFilter === f.id
                  ? 'bg-[#ff4d4d] border-[#ff4d4d] text-white shadow-md shadow-[#ff4d4d]/20'
                  : 'glass-pill border-white/10 text-white/60 hover:text-white hover:border-white/20'
              }`}
            >
              <span>{f.label}</span>
              {f.count !== undefined && (
                <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] ${activeFilter === f.id ? 'bg-black/25 text-white' : 'bg-white/10 text-white/60'}`}>
                  {f.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" size={15} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={pickLang(lang, {
              ru: 'Поиск по коду или награде...',
              en: 'Search by code or reward...',
              by: 'Пошук па кодзе або ўзнагародзе...',
              de: 'Nach Code oder Belohnung suchen...',
              fr: 'Rechercher par code ou récompense...',
              zh: '按兑换码或奖励搜索...',
            })}
            className="w-full bg-white/5 border border-white/10 focus:border-[#ff4d4d] rounded-2xl pl-10 pr-8 py-2 text-xs text-white placeholder-white/40 outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {filteredPromos.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredPromos.map((promo, index) => (
            <PromoCard
              key={promo.id || promo.code}
              promo={promo}
              index={index}
              t={t}
              lang={lang}
              isAdmin={isAdmin}
              isClaimed={claimedCodes.includes(promo.code)}
              onToggleClaim={toggleClaim}
              handleCopy={handleCopy}
              onEdit={onEdit}
              onDelete={setPromoToDelete}
            />
          ))}
        </div>
      ) : (
        <div className="glass-panel rounded-3xl p-12 text-center border border-white/10 space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#ff4d4d]/10 border border-[#ff4d4d]/30 text-[#ff4d4d] flex items-center justify-center mx-auto">
            <Ticket size={28} />
          </div>
          <h3 className="text-base font-black text-white">
            {pickLang(lang, { ru: 'Коды не найдены', en: 'No promo codes found', by: 'Коды не знойдзены', de: 'Keine Codes gefunden', fr: 'Aucun code trouvé', zh: '未找到兑换码' })}
          </h3>
          <p className="text-xs text-white/50 max-w-sm mx-auto">
            {pickLang(lang, {
              ru: 'Попробуйте изменить параметры поиска или фильтрации.',
              en: 'Try changing your search parameters or active filters.',
              by: 'Паспрабуйце змяніць параметры пошуку або фільтраў.',
              de: 'Ändern Sie Ihre Such- oder Filterparameter.',
              fr: 'Essayez de modifier vos filtres ou votre recherche.',
              zh: '请尝试更改搜索词或筛选条件。',
            })}
          </p>
          <button
            onClick={() => { setSearchQuery(''); setActiveFilter('all'); }}
            className="mt-2 px-4 py-2 rounded-xl bg-[#ff4d4d] text-white text-xs font-black uppercase tracking-wider cursor-pointer shadow-md"
          >
            {pickLang(lang, { ru: 'Сбросить фильтры', en: 'Reset filters', by: 'Скінуць фільтры', de: 'Filter zurücksetzen', fr: 'Réinitialiser filtres', zh: '重置筛选' })}
          </button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!promoToDelete}
        onClose={() => setPromoToDelete(null)}
        onConfirm={handleDelete}
        title={t.confirmDeletePromoTitle || "Delete Promo Code"}
        message={t.confirmDeletePromoMessage || "Are you sure you want to delete this promo code? This action cannot be undone."}
        confirmText={t.delete || "Delete"}
        cancelText={t.cancelBtn || "Cancel"}
        isDestructive={true}
      />
    </div>
  );
};
