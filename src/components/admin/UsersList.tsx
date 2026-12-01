import React, { useState, useRef, useEffect } from 'react';
import { useUsers, UserData } from '../../hooks/useUsers';
import { useAuth } from '../../hooks/useAuth';
import { translations, Language } from '../../data/translations';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';
import { Shield, User, UserCheck, ChevronDown, Search, X, Settings, Lock, Trash2, Ban, ImageOff, Plus, Mail, Smartphone, Copy, Check, Megaphone, Bell, Send, AlertTriangle, CheckCircle2, Sparkles, AlertOctagon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, onSnapshot, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { CachedAvatar } from '../ui/CachedAvatar';
import { logTelemetryEvent } from '../../utils/telemetry';
import { auditDeviceDuplicates, isDeviceIdValid, extractRegionFromDeviceId } from '../../utils/deviceId';
import { PullToRefresh } from '../ui/PullToRefresh';
import { CustomSelect } from '../ui/CustomSelect';

interface UsersListProps {
  lang: Language;
  onViewProfile?: (user: UserData) => void;
}

const RoleSelector: React.FC<{
  user: UserData;
  updateUserRole: (uid: string, role: 'admin' | 'user' | 'moderator' | 'beta-tester') => void;
  t: any;
  lang: Language;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}> = ({ user, updateUserRole, t, lang, isOpen, onToggle, onClose }) => {
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  const roles = [
    { value: 'user', label: t.roleUser },
    { value: 'beta-tester', label: t.roleBetaTester },
    { value: 'moderator', label: t.roleModerator },
    { value: 'admin', label: t.roleAdmin },
  ];

  const currentRole = roles.find(r => r.value === user.role) || roles[0];

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className={`glass-pill border ${
          isOpen ? 'border-[#ff4d4d] bg-white/10 text-white' : 'border-white/10 hover:border-white/20 text-white/80'
        } text-[10px] font-black uppercase tracking-wider rounded-2xl px-3.5 py-2.5 outline-none transition-all cursor-pointer flex items-center gap-2 shadow-md hover:text-white shrink-0`}
      >
        <span>{currentRole.label}</span>
        <ChevronDown size={12} className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#ff4d4d]' : 'text-white/40'}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-48 glass-dropdown border border-white/15 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.8)] z-50 p-1.5 backdrop-blur-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-1.5 border-b border-white/10 mb-1">
              <h4 className="text-white/40 font-bold text-[9px] uppercase tracking-wider">
                {t.selectRole || "Выберите роль"}
              </h4>
            </div>
            <div className="flex flex-col gap-1">
              {roles.map((role) => {
                const isSelected = user.role === role.value;
                return (
                  <button
                    key={role.value}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateUserRole(user.uid, role.value as any);
                      onClose();
                    }}
                    className={`w-full text-left px-3 py-2 text-[11px] font-black uppercase tracking-wider transition-all rounded-xl flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-[#ff4d4d] text-white font-black shadow-md'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span>{role.label}</span>
                    {isSelected && <Check size={12} className="text-white stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const UserListItem = React.memo(({
  user,
  isAdmin,
  isModeratorOrAdmin,
  t,
  lang,
  openDropdownId,
  setOpenDropdownId,
  onViewProfile,
  updateUserRole,
  updateUserVerification,
  deleteUser,
  toggleBlockUser,
  deleteAvatar,
  currentUserId,
  blockedDeviceIds = [],
  blockDeviceId,
  unblockDeviceId,
  deviceDuplicatesMap = {},
  onFilterByDeviceId
}: {
  user: UserData,
  isAdmin: boolean,
  isModeratorOrAdmin: boolean,
  t: any,
  lang: Language,
  openDropdownId: string | null,
  setOpenDropdownId: (id: string | null) => void,
  onViewProfile?: (user: UserData) => void,
  updateUserRole: (uid: string, role: 'admin' | 'user' | 'moderator' | 'beta-tester') => void,
  updateUserVerification: (uid: string, isVerified: boolean) => void,
  deleteUser: (uid: string) => void,
  toggleBlockUser: (uid: string, currentStatus?: boolean) => void,
  deleteAvatar: (uid: string) => void,
  currentUserId?: string,
  blockedDeviceIds?: string[],
  blockDeviceId?: (id: string) => void,
  unblockDeviceId?: (id: string) => void,
  deviceDuplicatesMap?: Record<string, number>,
  onFilterByDeviceId?: (devId: string) => void
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmAvatar, setConfirmAvatar] = useState(false);
  const [copiedDevice, setCopiedDevice] = useState(false);

  const isDeviceBlocked = user.deviceId ? blockedDeviceIds.includes(user.deviceId) : false;
  const duplicateDeviceCount = (user.deviceId && deviceDuplicatesMap?.[user.deviceId]) || 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`glass-panel border ${user.isBlocked || isDeviceBlocked ? 'border-red-500/40 bg-red-950/20' : 'border-white/10'} rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group hover:border-white/20 transition-all backdrop-blur-xl relative ${openDropdownId === user.uid ? 'z-50' : 'z-10'}`}
    >
      <div className="flex items-center gap-4 sm:gap-5 flex-1 min-w-0">
        <button
          onClick={() => onViewProfile?.(user)}
          className="relative shrink-0 hover:scale-105 transition-transform cursor-pointer"
        >
          <CachedAvatar
            src={user.photoURL}
            alt={user.displayName}
            customSizeClass="w-12 h-12 sm:w-14 sm:h-14"
            className="rounded-2xl border-2 border-white/15 group-hover:border-[#ff4d4d] transition-colors shadow-lg"
            fallbackText={user.displayName}
          />
          <div className={`absolute -bottom-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 border-[#120d1c] ${
            user.lastSeen && (Date.now() - new Date(user.lastSeen).getTime() < 3 * 60 * 1000)
              ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.6)]'
              : 'bg-white/20 shadow-none'
          }`} />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="font-black text-white flex items-center gap-2 sm:gap-3 truncate uppercase tracking-tight text-sm sm:text-base flex-wrap">
            <span className="truncate">{user.displayName}</span>
            {user.isBlocked && (
              <span className="bg-red-500/20 text-red-400 text-[10px] px-2.5 py-0.5 rounded-lg border border-red-500/30 uppercase tracking-wider font-black">
                {pickLang(lang, { ru: 'Заблокирован', en: 'Blocked', by: 'Заблакаваны', de: 'Gesperrt', fr: 'Bloqué', zh: '已封禁' })}
              </span>
            )}
            {isDeviceBlocked && (
              <span className="bg-purple-500/20 text-purple-300 text-[10px] px-2.5 py-0.5 rounded-lg border border-purple-500/40 uppercase tracking-wider font-black flex items-center gap-1">
                <Smartphone size={10} />
                {pickLang(lang, { ru: 'Устройство заблокировано', en: 'Device Blocked', by: 'Прылада заблакавана', de: 'Gerät gesperrt', fr: 'Appareil bloqué', zh: '设备已封禁' })}
              </span>
            )}
            {user.isVerified && <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />}
            {user.role === 'admin' && <Shield className="w-4 h-4 text-[#ff4d4d] shrink-0" />}
          </h3>
          <div className="flex items-center gap-2.5 flex-wrap mt-1">
            {isAdmin && user.email && <p className="text-[10px] text-white/40 truncate font-mono">{user.email}</p>}
            {isAdmin && user.deviceId && (
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-purple-300/90 bg-purple-950/40 border border-purple-500/30 px-2 py-0.5 rounded-lg max-w-full">
                <Smartphone size={10} className="text-purple-400 shrink-0" />
                <span className="font-bold text-cyan-300 shrink-0">{extractRegionFromDeviceId(user.deviceId)}</span>
                <span className="text-white/30">·</span>
                <span className="truncate max-w-[150px]">{user.deviceId}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(user.deviceId!);
                    setCopiedDevice(true);
                    setTimeout(() => setCopiedDevice(false), 2000);
                  }}
                  className="hover:text-white transition-colors ml-1 cursor-pointer shrink-0"
                  title={pickLang(lang, { ru: 'Скопировать ID устройства', en: 'Copy Device ID', by: 'Скапіяваць ID прылады', de: 'Geräte-ID kopieren', fr: 'Copier l’ID appareil', zh: '复制设备 ID' })}
                >
                  {copiedDevice ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                </button>
              </div>
            )}
            {isAdmin && duplicateDeviceCount > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (user.deviceId) onFilterByDeviceId?.(user.deviceId);
                }}
                className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] px-2 py-0.5 rounded-lg border border-amber-500/40 font-mono flex items-center gap-1 transition-all cursor-pointer"
                title={pickLang(lang, {
                  ru: 'Нажмите для фильтрации всех аккаунтов с этим устройством',
                  en: 'Click to filter accounts sharing this device ID',
                  by: 'Націсніце для фільтрацыі ўсіх акаўнтаў з гэтай прыладай',
                  de: 'Klicken, um Konten mit dieser Geräte-ID zu filtern',
                  fr: 'Cliquer pour filtrer les comptes avec cet appareil',
                  zh: '点击筛选共享此设备 ID 的账号',
                })}
              >
                <AlertTriangle size={10} className="text-amber-400" />
                <span>
                  {pickLang(lang, {
                    ru: `Дубликат (${duplicateDeviceCount} акк.)`,
                    en: `Duplicate (${duplicateDeviceCount} accs)`,
                    by: `Дублікат (${duplicateDeviceCount} ак.)`,
                    de: `Duplikat (${duplicateDeviceCount})`,
                    fr: `Doublon (${duplicateDeviceCount})`,
                    zh: `重复 (${duplicateDeviceCount} 账号)`,
                  })}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 flex-wrap justify-end">
        <button
          onClick={() => onViewProfile?.(user)}
          className="p-2.5 sm:p-3 glass-pill text-white/80 hover:text-white hover:border-white/25 rounded-2xl transition-all active:scale-95 border border-white/10 shadow-md cursor-pointer"
          title={t.adminProfile}
        >
          <User className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        {isModeratorOrAdmin && (
          <button
            onClick={() => updateUserVerification(user.uid, !user.isVerified)}
            className={`p-2.5 sm:p-3 rounded-2xl transition-all active:scale-95 border shadow-md cursor-pointer ${
              user.isVerified
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500 hover:text-black'
                : 'glass-pill text-white/80 border-white/10 hover:border-emerald-500/40 hover:text-emerald-400'
            }`}
            title={user.isVerified
              ? pickLang(lang, { ru: 'Отменить верификацию', en: 'Revoke verification', by: 'Скасаваць верыфікацыю', de: 'Verifizierung widerrufen', fr: 'Révoquer la vérification', zh: '取消认证' })
              : pickLang(lang, { ru: 'Верифицировать', en: 'Verify user', by: 'Верыфікаваць', de: 'Verifizieren', fr: 'Vérifier', zh: '认证用户' })}
          >
            <UserCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        )}

        {isAdmin && !user.isBot && (
          <>
            {user.photoURL && (
              confirmAvatar ? (
                <div className="flex items-center gap-1 bg-amber-950/80 border border-amber-500/50 p-1 rounded-2xl animate-fadeIn">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteAvatar(user.uid);
                      setConfirmAvatar(false);
                    }}
                    className="bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs uppercase px-2.5 py-1.5 rounded-xl transition-all cursor-pointer"
                  >
                    {pickLang(lang, { ru: 'Удалить', en: 'Delete', by: 'Выдаліць', de: 'Löschen', fr: 'Supprimer', zh: '删除' })}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmAvatar(false);
                    }}
                    className="p-1.5 text-white/50 hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmAvatar(true);
                  }}
                  className="p-2.5 sm:p-3 bg-amber-500/10 hover:bg-amber-500 text-amber-400 hover:text-white rounded-2xl transition-all active:scale-95 border border-amber-500/30 shadow-md cursor-pointer"
                  title={pickLang(lang, { ru: 'Удалить аватарку', en: 'Delete Avatar', by: 'Выдаліць аватар', de: 'Avatar löschen', fr: 'Supprimer l’avatar', zh: '删除头像' })}
                >
                  <ImageOff className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              )
            )}

            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleBlockUser(user.uid, user.isBlocked);
              }}
              className={`p-2.5 sm:p-3 rounded-2xl transition-all active:scale-95 border shadow-md cursor-pointer ${
                user.isBlocked
                  ? 'bg-red-600 text-white border-red-500'
                  : 'bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border-red-500/30'
              }`}
              title={user.isBlocked
                ? pickLang(lang, { ru: 'Разблокировать аккаунт', en: 'Unblock Account', by: 'Разблакаваць акаўнт', de: 'Konto entsperren', fr: 'Débloquer le compte', zh: '解封账号' })
                : pickLang(lang, { ru: 'Заблокировать аккаунт', en: 'Block Account', by: 'Заблакаваць акаўнт', de: 'Konto sperren', fr: 'Bloquer le compte', zh: '封禁账号' })}
            >
              <Ban className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {user.deviceId && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (isDeviceBlocked) {
                    unblockDeviceId?.(user.deviceId!);
                  } else {
                    blockDeviceId?.(user.deviceId!);
                  }
                }}
                className={`p-2.5 sm:p-3 rounded-2xl transition-all active:scale-95 border shadow-md cursor-pointer ${
                  isDeviceBlocked
                    ? 'bg-purple-600 text-white border-purple-500'
                    : 'bg-purple-500/10 hover:bg-purple-600 text-purple-400 hover:text-white border-purple-500/30'
                }`}
                title={isDeviceBlocked
                  ? pickLang(lang, { ru: 'Разблокировать устройство', en: 'Unblock Device', by: 'Разблакаваць прыладу', de: 'Gerät entsperren', fr: 'Débloquer l’appareil', zh: '解封设备' })
                  : pickLang(lang, { ru: 'Заблокировать устройство (Device ID)', en: 'Block Device ID', by: 'Заблакаваць прыладу (Device ID)', de: 'Geräte-ID sperren', fr: 'Bloquer l’ID appareil', zh: '封禁设备 ID' })}
              >
                <Smartphone className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}

            {user.uid !== currentUserId && (
              confirmDelete ? (
                <div className="flex items-center gap-1.5 bg-red-950/90 border border-red-500/50 p-1 rounded-2xl animate-fadeIn">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteUser(user.uid);
                      setConfirmDelete(false);
                    }}
                    className="bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase px-3 py-2 rounded-xl transition-all cursor-pointer shadow-md"
                  >
                    {pickLang(lang, { ru: 'Да, удалить', en: 'Confirm', by: 'Так, выдаліць', de: 'Bestätigen', fr: 'Confirmer', zh: '确认删除' })}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDelete(false);
                    }}
                    className="p-2 bg-white/10 hover:bg-white/20 text-white/80 rounded-xl cursor-pointer"
                    title={pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDelete(true);
                  }}
                  className="p-2.5 sm:p-3 bg-red-500/20 hover:bg-red-600 text-red-400 hover:text-white rounded-2xl transition-all active:scale-95 border border-red-500/40 shadow-md cursor-pointer"
                  title={pickLang(lang, { ru: 'Удалить пользователя', en: 'Delete User', by: 'Выдаліць карыстальніка', de: 'Benutzer löschen', fr: 'Supprimer l’utilisateur', zh: '删除用户' })}
                >
                  <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              )
            )}

            <RoleSelector
              user={user}
              updateUserRole={updateUserRole}
              t={t}
              lang={lang}
              isOpen={openDropdownId === user.uid}
              onToggle={() => setOpenDropdownId(openDropdownId === user.uid ? null : user.uid)}
              onClose={() => setOpenDropdownId(null)}
            />
          </>
        )}
      </div>
    </motion.div>
  );
});

export const UsersList: React.FC<UsersListProps> = ({ lang, onViewProfile }) => {
  const {
    users,
    blockedEmails,
    blockedDeviceIds = [],
    loading,
    refreshUsers,
    updateUserRole,
    updateUserVerification,
    deleteUser,
    toggleBlockUser,
    deleteAvatar,
    blockEmail,
    unblockEmail,
    blockDeviceId,
    unblockDeviceId
  } = useUsers();

  const { isAdmin, role: currentRole, user: currentUser } = useAuth();
  const isModeratorOrAdmin = isAdmin || currentRole === 'moderator';
  const t = translations[lang];
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [newBlockEmailInput, setNewBlockEmailInput] = useState('');
  const [newBlockDeviceIdInput, setNewBlockDeviceIdInput] = useState('');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceReason, setMaintenanceReason] = useState('');
  const [maintenanceReasonInput, setMaintenanceReasonInput] = useState('');
  const [isSavingReason, setIsSavingReason] = useState(false);
  const [reasonSavedMsg, setReasonSavedMsg] = useState(false);

  // Broadcast Notification State
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState<'info' | 'warning' | 'alert' | 'success'>('info');
  const [activeBroadcast, setActiveBroadcast] = useState<any>(null);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [broadcastStatusMsg, setBroadcastStatusMsg] = useState('');

  const [securityHidden, setSecurityHidden] = useState(false);
  const [protectedViewFeatureEnabled, setProtectedViewFeatureEnabled] = useState(true);

  useEffect(() => {
    const unsubGeneral = onSnapshot(doc(db, 'settings', 'general'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setMaintenanceMode(data.maintenanceMode || false);
        setSecurityHidden(data.securityHidden || false);
        setProtectedViewFeatureEnabled(data.protectedViewFeatureEnabled !== false);
        if (data.maintenanceReason !== undefined) {
          setMaintenanceReason(data.maintenanceReason || '');
          setMaintenanceReasonInput(data.maintenanceReason || '');
        }
      }
    });

    const unsubBroadcast = onSnapshot(doc(db, 'settings', 'broadcast'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setActiveBroadcast(data.activeBroadcast || null);
      } else {
        setActiveBroadcast(null);
      }
    });

    return () => {
      unsubGeneral();
      unsubBroadcast();
    };
  }, []);

  const handleSaveMaintenanceReason = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isAdmin) return;
    setIsSavingReason(true);
    const cleanReason = maintenanceReasonInput.trim();
    try {
      const docRef = doc(db, 'settings', 'general');
      const now = Date.now();
      await setDoc(docRef, {
        maintenanceReason: cleanReason,
        maintenanceUpdatedAt: now
      }, { merge: true });
      setReasonSavedMsg(true);
      setTimeout(() => setReasonSavedMsg(false), 2500);

      logTelemetryEvent(
        'maintenance_reason_updated',
        { reason: cleanReason, timestamp: now },
        'users',
        currentUser?.uid || 'admin',
        currentUser?.email || 'admin',
        currentUser?.displayName || 'Admin'
      );
    } catch (error) {
      console.error("Error saving maintenance reason:", error);
    } finally {
      setIsSavingReason(false);
    }
  };

  const toggleMaintenanceMode = async () => {
    if (!isAdmin) return;
    const nextMode = !maintenanceMode;
    const cleanReason = maintenanceReasonInput.trim();
    const now = Date.now();
    try {
      const docRef = doc(db, 'settings', 'general');
      await setDoc(docRef, {
        maintenanceMode: nextMode,
        maintenanceReason: cleanReason,
        maintenanceUpdatedAt: now
      }, { merge: true });

      logTelemetryEvent(
        'maintenance_mode_toggled',
        { mode: nextMode ? 'LOCKED' : 'OPEN', reason: cleanReason, timestamp: now },
        'users',
        currentUser?.uid || 'admin',
        currentUser?.email || 'admin',
        currentUser?.displayName || 'Admin'
      );
    } catch (error) {
      console.error("Error toggling maintenance mode:", error);
    }
  };

  const handleSendBroadcast = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isModeratorOrAdmin) return;
    if (!broadcastMessage.trim()) return;

    setIsSendingBroadcast(true);
    try {
      const broadcastObj = {
        id: `broadcast_${Date.now()}`,
        title: broadcastTitle.trim() || pickLang(lang, {
          ru: 'Системное оповещение',
          en: 'System Announcement',
          by: 'Сістэмнае апавяшчэнне',
          de: 'Systemankündigung',
          fr: 'Annonce système',
          zh: '系统公告',
        }),
        message: broadcastMessage.trim(),
        type: broadcastType,
        sender: currentUser?.displayName || pickLang(lang, {
          ru: 'Администрация',
          en: 'Admin Staff',
          by: 'Адміністрацыя',
          de: 'Verwaltung',
          fr: 'Administration',
          zh: '管理团队',
        }),
        timestamp: Date.now()
      };

      await setDoc(doc(db, 'settings', 'broadcast'), {
        activeBroadcast: broadcastObj,
        lastUpdated: Date.now()
      }, { merge: true });

      setBroadcastStatusMsg(pickLang(lang, {
        ru: '🚀 Уведомление мгновенно отправлено всем онлайн пользователям!',
        en: '🚀 Instant notification broadcasted to all users!',
        by: '🚀 Апавяшчэнне імгненна адпраўлена ўсім анлайн-карыстальнікам!',
        de: '🚀 Sofortbenachrichtigung an alle Benutzer gesendet!',
        fr: '🚀 Notification diffusée instantanément à tous les utilisateurs !',
        zh: '🚀 即时通知已广播给所有在线用户！',
      }));
      setBroadcastTitle('');
      setBroadcastMessage('');
      setTimeout(() => setBroadcastStatusMsg(''), 4000);
    } catch (err) {
      console.error("Error sending broadcast notification:", err);
      setBroadcastStatusMsg(pickLang(lang, {
        ru: 'Ошибка отправки уведомления',
        en: 'Error sending broadcast',
        by: 'Памылка адпраўкі апавяшчэння',
        de: 'Fehler beim Senden der Rundnachricht',
        fr: 'Erreur lors de la diffusion',
        zh: '广播通知发送失败',
      }));
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const handleClearBroadcast = async () => {
    if (!isModeratorOrAdmin) return;
    try {
      await setDoc(doc(db, 'settings', 'broadcast'), {
        activeBroadcast: null,
        lastUpdated: Date.now()
      }, { merge: true });
      setBroadcastStatusMsg(pickLang(lang, {
        ru: 'Активное вещание снято',
        en: 'Broadcast cleared',
        by: 'Актыўнае вяшчанне знята',
        de: 'Rundnachricht entfernt',
        fr: 'Diffusion effacée',
        zh: '已清除当前广播',
      }));
      setTimeout(() => setBroadcastStatusMsg(''), 2500);
    } catch (err) {
      console.error("Error clearing broadcast:", err);
    }
  };

  const toggleSecurityHidden = async () => {
    if (!isAdmin) return;
    try {
      const docRef = doc(db, 'settings', 'general');
      await setDoc(docRef, { securityHidden: !securityHidden }, { merge: true });
    } catch (error) {
      console.error("Error toggling security hidden:", error);
    }
  };

  const toggleProtectedViewFeature = async () => {
    if (!isAdmin) return;
    try {
      const docRef = doc(db, 'settings', 'general');
      await setDoc(docRef, { protectedViewFeatureEnabled: !protectedViewFeatureEnabled }, { merge: true });
    } catch (error) {
      console.error("Error toggling protected view feature:", error);
    }
  };

  const handleAddBlockEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (newBlockEmailInput.trim()) {
      blockEmail(newBlockEmailInput.trim());
      setNewBlockEmailInput('');
    }
  };

  const handleAddBlockDeviceId = (e: React.FormEvent) => {
    e.preventDefault();
    if (newBlockDeviceIdInput.trim()) {
      blockDeviceId(newBlockDeviceIdInput.trim());
      setNewBlockDeviceIdInput('');
    }
  };

  const deviceAudit = React.useMemo(() => {
    return auditDeviceDuplicates(users.map(u => u.deviceId));
  }, [users]);

  const filteredUsers = React.useMemo(() => {
    if (!searchQuery.trim()) return users;
    const query = searchQuery.toLowerCase();
    return users.filter(user =>
      user.displayName?.toLowerCase().includes(query) ||
      user.email?.toLowerCase().includes(query) ||
      user.deviceId?.toLowerCase().includes(query)
    );
  }, [users, searchQuery]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-8 h-8 border-4 border-[#ff4d4d] border-t-transparent rounded-full animate-spin shadow-[0_0_15px_rgba(255,77,77,0.3)]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-32">
      {isAdmin && (
        <div className="grid grid-cols-1 gap-4 mb-6">
          <div className="glass-panel border border-red-500/30 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/30">
                <Ban size={22} />
              </div>
              <div>
                <h3 className="font-black text-white uppercase tracking-wider text-sm">
                  {pickLang(lang, {
                    ru: 'Блокировка по Email',
                    en: 'Email Address Blocking',
                    by: 'Блакаванне па Email',
                    de: 'E-Mail-Adresse sperren',
                    fr: 'Blocage par e-mail',
                    zh: '邮箱地址封禁',
                  })}
                </h3>
                <p className="text-xs text-white/50">
                  {pickLang(lang, {
                    ru: 'Введите email для полной блокировки аккаунта пользователя',
                    en: 'Enter an email address to block/ban users',
                    by: 'Увядзіце email для поўнага блакавання акаўнта карыстальніка',
                    de: 'Geben Sie eine E-Mail-Adresse ein, um Benutzer zu sperren',
                    fr: 'Saisissez une adresse e-mail pour bloquer un utilisateur',
                    zh: '输入邮箱地址以封禁用户账号',
                  })}
                </p>
              </div>
            </div>

            <form onSubmit={handleAddBlockEmail} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Mail className="absolute left-4 top-3.5 h-4 w-4 text-white/40" />
                <input
                  type="email"
                  value={newBlockEmailInput}
                  onChange={(e) => setNewBlockEmailInput(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-11 pr-4 text-xs text-white placeholder-white/40 focus:outline-none focus:border-red-500/60 transition-all font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={!newBlockEmailInput.trim()}
                className="bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase tracking-wider px-5 py-3 rounded-2xl transition-all disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 shadow-md shrink-0"
              >
                <Plus size={16} />
                {pickLang(lang, { ru: 'Заблокировать Email', en: 'Block Email', by: 'Заблакаваць Email', de: 'E-Mail sperren', fr: 'Bloquer l’e-mail', zh: '封禁邮箱' })}
              </button>
            </form>

            {blockedEmails.length > 0 && (
              <div className="pt-2 border-t border-white/10">
                <p className="text-[11px] font-bold text-white/50 uppercase tracking-wider mb-2">
                  {pickLang(lang, { ru: 'Заблокированные адреса:', en: 'Blocked addresses:', by: 'Заблакаваныя адрасы:', de: 'Gesperrte Adressen:', fr: 'Adresses bloquées :', zh: '已封禁地址：' })} ({blockedEmails.length})
                </p>
                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto no-scrollbar">
                  {blockedEmails.map((email) => (
                    <span key={email} className="inline-flex items-center gap-2 bg-red-950/40 text-red-300 border border-red-500/30 px-3 py-1 rounded-xl text-xs font-mono">
                      {email}
                      <button
                        onClick={() => unblockEmail(email)}
                        className="text-white/40 hover:text-white transition-colors cursor-pointer"
                        title={pickLang(lang, { ru: 'Разблокировать email', en: 'Unblock email', by: 'Разблакаваць email', de: 'E-Mail entsperren', fr: 'Débloquer l’e-mail', zh: '解封邮箱' })}
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="glass-panel border border-purple-500/30 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
                <Smartphone size={22} />
              </div>
              <div>
                <h3 className="font-black text-white uppercase tracking-wider text-sm">
                  {pickLang(lang, {
                    ru: 'Блокировка по ID Устройства (Device ID)',
                    en: 'Device ID Blocking',
                    by: 'Блакаванне па ID Прылады (Device ID)',
                    de: 'Geräte-ID-Sperrung',
                    fr: 'Blocage par ID d’appareil',
                    zh: '按设备 ID 封禁',
                  })}
                </h3>
                <p className="text-xs text-white/50">
                  {pickLang(lang, {
                    ru: 'Блокировка доступа по уникальному идентификатору устройства с сохранением в Firestore',
                    en: 'Block access by unique device identifier with state saved in Firestore',
                    by: 'Блакаванне доступу па ўнікальным ідэнтыфікатары прылады з захаваннем у Firestore',
                    de: 'Zugriff über eindeutige Geräte-ID sperren (in Firestore gespeichert)',
                    fr: 'Bloquer l’accès par identifiant d’appareil unique enregistré dans Firestore',
                    zh: '按唯一设备标识符封禁访问并保存至 Firestore',
                  })}
                </p>
              </div>
            </div>

            <form onSubmit={handleAddBlockDeviceId} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Smartphone className="absolute left-4 top-3.5 h-4 w-4 text-white/40" />
                <input
                  type="text"
                  value={newBlockDeviceIdInput}
                  onChange={(e) => setNewBlockDeviceIdInput(e.target.value)}
                  placeholder="dev_1234abc..."
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-11 pr-4 text-xs text-white placeholder-white/40 font-mono focus:outline-none focus:border-purple-500/60 transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={!newBlockDeviceIdInput.trim()}
                className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase tracking-wider px-5 py-3 rounded-2xl transition-all disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5 shrink-0 active:scale-95 shadow-md"
              >
                <Plus size={16} />
                {pickLang(lang, { ru: 'Заблокировать ID', en: 'Block Device', by: 'Заблакаваць ID', de: 'Gerät sperren', fr: 'Bloquer l’appareil', zh: '封禁设备' })}
              </button>
            </form>

            {blockedDeviceIds.length > 0 && (
              <div className="pt-2 border-t border-white/10">
                <p className="text-[11px] font-bold text-purple-300 uppercase tracking-wider mb-2">
                  {pickLang(lang, { ru: 'Заблокированные устройства:', en: 'Blocked devices:', by: 'Заблакаваныя прылады:', de: 'Gesperrte Geräte:', fr: 'Appareils bloqués :', zh: '已封禁设备：' })} ({blockedDeviceIds.length})
                </p>
                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto no-scrollbar">
                  {blockedDeviceIds.map((devId) => (
                    <span key={devId} className="inline-flex items-center gap-2 bg-purple-950/50 text-purple-300 border border-purple-500/40 px-3 py-1 rounded-xl text-xs font-mono">
                      <Smartphone size={12} className="shrink-0 text-purple-400" />
                      <span className="truncate max-w-[180px]">{devId}</span>
                      <button
                        onClick={() => unblockDeviceId(devId)}
                        className="text-white/40 hover:text-white transition-colors cursor-pointer shrink-0"
                        title={pickLang(lang, { ru: 'Разблокировать ID устройства', en: 'Unblock device ID', by: 'Разблакаваць ID прылады', de: 'Geräte-ID entsperren', fr: 'Débloquer l’ID appareil', zh: '解封设备 ID' })}
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-white/50">
                  {pickLang(lang, {
                    ru: 'Аудит уникальности устройств:',
                    en: 'Device Uniqueness Audit:',
                    by: 'Аўдыт унікальнасці прылад:',
                    de: 'Geräte-Eindeutigkeitsprüfung:',
                    fr: 'Audit d’unicité des appareils :',
                    zh: '设备唯一性审计：',
                  })}
                </span>
                <span className="font-mono text-cyan-300 font-bold tabular-nums">
                  {deviceAudit.uniqueCount} {pickLang(lang, { ru: 'уник.', en: 'unique', by: 'унік.', de: 'eindeutig', fr: 'uniques', zh: '唯一' })} / {deviceAudit.total} {pickLang(lang, { ru: 'всего', en: 'total', by: 'усяго', de: 'gesamt', fr: 'total', zh: '总计' })}
                </span>
                {deviceAudit.duplicateCount > 0 ? (
                  <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 font-mono">
                    <AlertTriangle size={11} />
                    {deviceAudit.duplicateCount} {pickLang(lang, { ru: 'дубликатов', en: 'duplicates', by: 'дублікатаў', de: 'Duplikate', fr: 'doublons', zh: '个重复' })}
                  </span>
                ) : (
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 font-mono">
                    <Check size={11} />
                    {pickLang(lang, {
                      ru: '100% уникальность (коллизий нет)',
                      en: '100% unique (zero collisions)',
                      by: '100% унікальнасць (калізій няма)',
                      de: '100 % eindeutig (keine Kollisionen)',
                      fr: '100 % unique (zéro collision)',
                      zh: '100% 唯一（无冲突）',
                    })}
                  </span>
                )}
              </div>

              {Object.keys(deviceAudit.duplicateMap).length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] text-white/40 uppercase tracking-wider font-mono">
                    {pickLang(lang, { ru: 'Связанные группы:', en: 'Clustered IDs:', by: 'Звязаныя групы:', de: 'Verknüpfte IDs:', fr: 'IDs liés :', zh: '关联设备：' })}
                  </span>
                  {Object.entries(deviceAudit.duplicateMap).slice(0, 3).map(([dupId, count]) => (
                    <button
                      key={dupId}
                      type="button"
                      onClick={() => setSearchQuery(dupId)}
                      className="bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-lg text-[10px] font-mono transition-colors cursor-pointer"
                      title={pickLang(lang, {
                        ru: 'Показать все аккаунты с этим ID устройства',
                        en: 'Show all accounts with this device ID',
                        by: 'Паказаць усе акаўнты з гэтым ID прылады',
                        de: 'Alle Konten mit dieser Geräte-ID anzeigen',
                        fr: 'Afficher tous les comptes avec cet ID',
                        zh: '显示使用此设备 ID 的所有账号',
                      })}
                    >
                      {dupId.slice(0, 14)}... ({count} {pickLang(lang, { ru: 'акк.', en: 'accs', by: 'ак.', de: 'Konten', fr: 'comptes', zh: '账号' })})
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="glass-panel bg-gradient-to-br from-white/[0.07] via-white/[0.02] to-transparent border border-[#ff4d4d]/30 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 relative overflow-hidden backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-2xl bg-[#ff4d4d]/20 text-[#ff4d4d] border border-[#ff4d4d]/30 shadow-md shrink-0">
                  <Megaphone size={22} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-white uppercase tracking-wider text-base flex items-center gap-2 flex-wrap">
                    <span>
                      {pickLang(lang, {
                        ru: 'Системное Моментальное Вещание',
                        en: 'System Instant Broadcast',
                        by: 'Сістэмнае Імгненнае Вяшчанне',
                        de: 'Systemweite Sofort-Durchsage',
                        fr: 'Diffusion système instantanée',
                        zh: '系统即时广播',
                      })}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 font-mono">LIVE</span>
                  </h3>
                  <p className="text-xs text-white/50">
                    {pickLang(lang, {
                      ru: 'Отправляйте всплывающие уведомления всем онлайн-пользователям без задержек и лимитов.',
                      en: 'Send instant popup alerts to all online users without hourly limits.',
                      by: 'Адпраўляйце ўсплывальныя апавяшчэнні ўсім анлайн-карыстальнікам без затрымак і лімітаў.',
                      de: 'Senden Sie sofortige Popup-Benachrichtigungen an alle Online-Benutzer ohne Limits.',
                      fr: 'Envoyez des alertes instantanées à tous les utilisateurs en ligne sans limite.',
                      zh: '向所有在线用户无延迟、无限制发送即时弹窗通知。',
                    })}
                  </p>
                </div>
              </div>

              {activeBroadcast && (
                <button
                  type="button"
                  onClick={handleClearBroadcast}
                  className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                  title={pickLang(lang, { ru: 'Снять активное уведомление', en: 'Clear active notification', by: 'Зняць актыўнае апавяшчэнне', de: 'Aktive Durchsage entfernen', fr: 'Effacer la notification active', zh: '清除当前广播' })}
                >
                  <Trash2 size={13} />
                  <span>{pickLang(lang, { ru: 'Снять вещание', en: 'Clear Alert', by: 'Зняць вяшчанне', de: 'Löschen', fr: 'Effacer', zh: '清除广播' })}</span>
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-white/50 uppercase tracking-wider font-mono">
                {pickLang(lang, {
                  ru: 'Быстрые шаблоны уведомлений:',
                  en: 'Quick Notification Templates:',
                  by: 'Хуткія шаблоны апавяшчэнняў:',
                  de: 'Schnellvorlagen:',
                  fr: 'Modèles rapides :',
                  zh: '快捷通知模板：',
                })}
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {[
                  {
                    title: pickLang(lang, { ru: '🛠️ Технические работы', en: '🛠️ Scheduled Maintenance', by: '🛠️ Тэхнічныя работы', de: '🛠️ Geplante Wartung', fr: '🛠️ Maintenance prévue', zh: '🛠️ 计划维护' }),
                    msg: pickLang(lang, { ru: 'Ведутся профилактические работы на серверах. Сайт может перезагружаться.', en: 'Maintenance in progress. System might reload temporarily.', by: 'Вядуцца прафілактычныя работы на серверах. Сайт можа перазагружацца.', de: 'Wartungsarbeiten laufen. Die Seite kann vorübergehend neu laden.', fr: 'Maintenance en cours. Le système peut redémarrer temporairement.', zh: '服务器维护中，系统可能会短暂重新加载。' }),
                    type: 'warning',
                  },
                  {
                    title: pickLang(lang, { ru: '🚀 Глобальное Обновление 6.0', en: '🚀 Global Update 6.0 Released', by: '🚀 Глабальнае Абнаўленне 6.0', de: '🚀 Globales Update 6.0', fr: '🚀 Mise à jour 6.0 déployée', zh: '🚀 全局更新 6.0 已发布' }),
                    msg: pickLang(lang, { ru: 'Выпущено обновление! Обновите страницу для получения новых функций.', en: 'New update live! Refresh to access new features.', by: 'Выпушчана абнаўленне! Абнавіце старонку для атрымання новых функцый.', de: 'Neues Update verfügbar! Seite aktualisieren, um neue Funktionen zu nutzen.', fr: 'Nouvelle mise à jour en ligne ! Actualisez la page.', zh: '新版本已上线！刷新页面即可体验新功能。' }),
                    type: 'success',
                  },
                  {
                    title: pickLang(lang, { ru: '📢 Важное Объявление', en: '📢 Important Announcement', by: '📢 Важнае Аб’яўленне', de: '📢 Wichtige Ankündigung', fr: '📢 Annonce importante', zh: '📢 重要公告' }),
                    msg: pickLang(lang, { ru: 'Пожалуйста, ознакомьтесь с новыми правилами и материалами.', en: 'Please read the latest updates and announcements.', by: 'Калі ласка, азнаёмцеся з новымі правіламі і матэрыяламі.', de: 'Bitte lesen Sie die neuesten Regeln und Ankündigungen.', fr: 'Veuillez consulter les dernières annonces et règles.', zh: '请查看最新规则和公告内容。' }),
                    type: 'info',
                  },
                  {
                    title: pickLang(lang, { ru: '⚠️ Внимание всем пользователям', en: '⚠️ Attention All Users', by: '⚠️ Увага ўсім карыстальнікам', de: '⚠️ Achtung an alle Benutzer', fr: '⚠️ Attention à tous', zh: '⚠️ 全体用户注意' }),
                    msg: pickLang(lang, { ru: 'В связи с высокими нагрузками включен режим оптимизации.', en: 'High traffic optimization mode is currently active.', by: 'У сувязі з высокімі нагрузкамі ўключаны рэжым аптымізацыі.', de: 'Aufgrund hoher Auslastung ist der Optimierungsmodus aktiv.', fr: 'En raison d’une forte affluence, le mode d’optimisation est actif.', zh: '由于当前访问量较大，已开启性能优化模式。' }),
                    type: 'alert',
                  },
                ].map((tmpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setBroadcastTitle(tmpl.title);
                      setBroadcastMessage(tmpl.msg);
                      setBroadcastType(tmpl.type as any);
                    }}
                    className="px-2.5 py-1 rounded-xl glass-pill hover:bg-white/10 text-white/80 hover:text-white border border-white/10 hover:border-white/20 text-xs transition-all cursor-pointer"
                  >
                    {tmpl.title}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSendBroadcast} className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder={pickLang(lang, { ru: 'Заголовок уведомления (например: 🚀 Релиз 6.0)', en: 'Notification Title', by: 'Загаловак апавяшчэння', de: 'Benachrichtigungstitel', fr: 'Titre de la notification', zh: '通知标题' })}
                    className="w-full bg-white/5 border border-white/10 focus:border-[#ff4d4d]/60 text-white text-xs rounded-xl px-3.5 py-2.5 outline-none transition-all"
                  />
                </div>
                <div>
                  <CustomSelect
                    value={broadcastType}
                    onChange={(val) => setBroadcastType(val as 'info' | 'warning' | 'alert' | 'success')}
                    className="!glass-input !border-white/15 !text-xs !rounded-xl !px-3 !py-2.5 font-mono"
                    options={[
                      { value: 'info', label: pickLang(lang, { ru: 'Info / Информация', en: 'Info', by: 'Info / Інфармацыя', de: 'Info', fr: 'Info', zh: '信息' }) },
                      { value: 'warning', label: pickLang(lang, { ru: 'Warning / Предупреждение', en: 'Warning', by: 'Warning / Папярэджанне', de: 'Warnung', fr: 'Avertissement', zh: '警告' }) },
                      { value: 'alert', label: pickLang(lang, { ru: 'Alert / Важное', en: 'Alert', by: 'Alert / Важнае', de: 'Alarm', fr: 'Alerte', zh: '紧急警报' }) },
                      { value: 'success', label: pickLang(lang, { ru: 'Success / Успех', en: 'Success', by: 'Success / Поспех', de: 'Erfolg', fr: 'Succès', zh: '成功' }) },
                    ]}
                  />
                </div>
              </div>

              <textarea
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder={pickLang(lang, {
                  ru: 'Текст моментального системного уведомления...',
                  en: 'Instant system broadcast message...',
                  by: 'Тэкст імгненнага сістэмнага апавяшчэння...',
                  de: 'Text der Sofort-Systemnachricht...',
                  fr: 'Texte de la notification système...',
                  zh: '输入即时系统广播内容...',
                })}
                rows={2}
                className="w-full glass-input border border-white/15 focus:border-[#ff4d4d]/60 text-white text-xs rounded-xl p-3 outline-none transition-all leading-relaxed resize-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {broadcastStatusMsg ? (
                  <span className="text-xs font-bold text-emerald-400 font-mono">
                    {broadcastStatusMsg}
                  </span>
                ) : (
                  <span className="text-[11px] text-white/40">
                    {pickLang(lang, {
                      ru: 'Уведомление придет всем в реальном времени со звуком',
                      en: 'Broadcast triggers instantly with sound on all screens',
                      by: 'Апавяшчэнне прыйдзе ўсім у рэальным часе са гукам',
                      de: 'Benachrichtigung erscheint sofort mit Ton auf allen Bildschirmen',
                      fr: 'La diffusion apparaît instantanément avec son sur tous les écrans',
                      zh: '通知将伴随提示音实时推送至所有在线屏幕',
                    })}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={isSendingBroadcast || !broadcastMessage.trim()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-[#ff4d4d] hover:from-[#ff4d4d] hover:to-red-600 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider shadow-lg transition-all cursor-pointer flex items-center gap-2 active:scale-95 shrink-0"
                >
                  <Send size={14} />
                  <span>
                    {isSendingBroadcast
                      ? pickLang(lang, { ru: 'Отправка...', en: 'Sending...', by: 'Адпраўка...', de: 'Senden...', fr: 'Envoi...', zh: '发送中...' })
                      : pickLang(lang, { ru: 'Отправить всем моментально', en: 'Broadcast Now', by: 'Адправіць усім імгненна', de: 'Jetzt senden', fr: 'Diffuser maintenant', zh: '立即广播' })}
                  </span>
                </button>
              </div>
            </form>

            {activeBroadcast && (
              <div className="mt-3 p-3.5 rounded-2xl glass-panel border border-white/10 text-xs space-y-1">
                <div className="flex items-center justify-between text-[#ff4d4d] font-bold font-mono text-[10px] uppercase">
                  <span>{pickLang(lang, { ru: 'Активное системное вещание:', en: 'Currently Active Broadcast:', by: 'Актыўнае сістэмнае вяшчанне:', de: 'Aktuelle Durchsage:', fr: 'Diffusion active :', zh: '当前活跃广播：' })}</span>
                  <span>{activeBroadcast.sender} • {new Date(activeBroadcast.timestamp || Date.now()).toLocaleTimeString(getIntlLocale(lang))}</span>
                </div>
                <div className="font-bold text-white text-sm">{activeBroadcast.title}</div>
                <div className="text-white/80">{activeBroadcast.message}</div>
              </div>
            )}
          </div>

          <div className="glass-panel border border-white/10 rounded-3xl p-5 sm:p-6 shadow-lg space-y-4 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`p-2.5 rounded-2xl shrink-0 ${maintenanceMode ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-white/10 text-[#ff4d4d]'}`}>
                  <Settings size={22} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-white uppercase tracking-wider text-sm flex items-center gap-2 flex-wrap">
                    <span>{t.adminMaintenanceMode}</span>
                    {maintenanceMode && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 font-mono font-bold">
                        {pickLang(lang, { ru: 'САЙТ ЗАКРЫТ', en: 'SITE CLOSED', by: 'САЙТ ЗАКРЫТЫ', de: 'SEITE GESPERRT', fr: 'SITE FERMÉ', zh: '网站已关闭' })}
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-white/50">
                    {(t as any).adminMaintenanceDesc || pickLang(lang, {
                      ru: 'Блокирует доступ к сайту для всех пользователей, кроме администраторов.',
                      en: 'Locks site access for standard users.',
                      by: 'Блакуе доступ да сайта для ўсіх карыстальнікаў, акрамя адміністратараў.',
                      de: 'Sperrt den Website-Zugriff für reguläre Benutzer.',
                      fr: 'Verrouille l’accès au site pour les utilisateurs standard.',
                      zh: '对除管理员外的所有用户锁定网站访问。',
                    })}
                  </p>
                </div>
              </div>
              <button
                onClick={toggleMaintenanceMode}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none cursor-pointer p-0.5 ${
                  maintenanceMode ? 'bg-red-500' : 'bg-white/10 border border-white/15'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    maintenanceMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <form onSubmit={handleSaveMaintenanceReason} className="space-y-2 pt-2 border-t border-white/10">
              <label className="text-xs font-bold text-white/80 flex items-center gap-1.5">
                <AlertOctagon size={14} className="text-[#ff4d4d]" />
                <span>
                  {pickLang(lang, {
                    ru: 'Кастомная причина закрытия сайта (отображается на экране):',
                    en: 'Custom Site Closure Reason (Shown on Screen):',
                    by: 'Кастомная прычына закрыцця сайта (адлюстроўваецца на экране):',
                    de: 'Benutzerdefinierter Wartungsgrund (auf dem Bildschirm angezeigt):',
                    fr: 'Motif personnalisé de fermeture (affiché à l’écran) :',
                    zh: '自定义停机维护原因（显示在锁定屏幕上）：',
                  })}
                </span>
              </label>

              <textarea
                value={maintenanceReasonInput}
                onChange={(e) => setMaintenanceReasonInput(e.target.value)}
                placeholder={pickLang(lang, {
                  ru: 'Введите причину (например: Проводятся плановые технические работы до 18:00. Скоро вернемся!)...',
                  en: 'Type closure reason...',
                  by: 'Увядзіце прычыну закрыцця...',
                  de: 'Wartungsgrund eingeben...',
                  fr: 'Saisissez la raison...',
                  zh: '输入关闭或维护原因...',
                })}
                rows={3}
                className="w-full bg-white/5 border border-white/10 focus:border-[#ff4d4d]/60 text-white text-xs rounded-xl p-3 outline-none transition-all leading-relaxed resize-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {reasonSavedMsg ? (
                  <span className="text-xs font-bold text-emerald-400 font-mono flex items-center gap-1">
                    <CheckCircle2 size={14} />
                    {pickLang(lang, { ru: 'Причина сохранена!', en: 'Reason saved!', by: 'Прычына захавана!', de: 'Grund gespeichert!', fr: 'Motif enregistré !', zh: '原因已保存！' })}
                  </span>
                ) : (
                  <span className="text-[11px] text-white/40">
                    {pickLang(lang, {
                      ru: 'Эта причина будет крупно показана на заблокированном экране.',
                      en: 'Will be displayed prominently on locked maintenance screen.',
                      by: 'Гэтая прычына будзе буйна паказана на заблакаваным экране.',
                      de: 'Wird gut sichtbar auf dem Wartungsbildschirm angezeigt.',
                      fr: 'Sera affiché bien en vue sur l’écran de maintenance.',
                      zh: '该原因将在锁定维护页面上醒目显示。',
                    })}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={isSavingReason}
                  className="px-4 py-2 rounded-xl glass-pill hover:bg-[#ff4d4d] text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 border border-white/10"
                >
                  <Check size={14} />
                  <span>
                    {isSavingReason
                      ? pickLang(lang, { ru: 'Сохранение...', en: 'Saving...', by: 'Захаванне...', de: 'Speichern...', fr: 'Enregistrement...', zh: '保存中...' })
                      : pickLang(lang, { ru: 'Сохранить причину', en: 'Save Reason', by: 'Захаваць прычыну', de: 'Grund speichern', fr: 'Enregistrer le motif', zh: '保存原因' })}
                  </span>
                </button>
              </div>
            </form>
          </div>

          <div className="glass-panel border border-white/10 rounded-3xl p-5 flex items-center justify-between gap-3 shadow-lg backdrop-blur-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`p-2.5 rounded-2xl shrink-0 flex items-center justify-center ${securityHidden ? 'bg-white/10 text-white/40' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}`}>
                <Shield size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-white uppercase tracking-wider text-sm">
                  {pickLang(lang, {
                    ru: 'Скрыть Aha Security',
                    en: 'Hide Aha Security',
                    by: 'Схаваць Aha Security',
                    de: 'Aha Security ausblenden',
                    fr: 'Masquer Aha Security',
                    zh: '隐藏 Aha Security',
                  })}
                </h3>
                <p className="text-xs text-white/50">
                  {pickLang(lang, {
                    ru: 'Глобально скрывает значок Aha Security для всех пользователей',
                    en: 'Globally hide the Aha Security badge for all users',
                    by: 'Глабальна хавае значок Aha Security для ўсіх карыстальнікаў',
                    de: 'Blendet das Aha Security-Abzeichen global für alle Benutzer aus',
                    fr: 'Masquer globalement le badge Aha Security pour tous les utilisateurs',
                    zh: '为所有用户全局隐藏 Aha Security 徽章',
                  })}
                </p>
              </div>
            </div>
            <button
              onClick={toggleSecurityHidden}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none cursor-pointer p-0.5 ${
                securityHidden ? 'bg-red-500' : 'bg-white/10 border border-white/15'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  securityHidden ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="glass-panel border border-white/10 rounded-3xl p-5 flex items-center justify-between gap-3 shadow-lg backdrop-blur-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`p-2.5 rounded-2xl shrink-0 flex items-center justify-center ${protectedViewFeatureEnabled ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'}`}>
                <Lock size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-white uppercase tracking-wider text-sm">
                  {pickLang(lang, {
                    ru: 'Функция защищенного просмотра',
                    en: 'Protected View Feature',
                    by: 'Функцыя абароненага прагляду',
                    de: 'Geschützte Ansicht',
                    fr: 'Affichage protégé',
                    zh: '受保护视图功能',
                  })}
                </h3>
                <p className="text-xs text-white/50">
                  {pickLang(lang, {
                    ru: 'Включить/выключить функцию защищенного просмотра для холста',
                    en: 'Enable/disable protected viewing controls for canvas drawings',
                    by: 'Уключыць/выключыць функцыю абароненага прагляду для палатна',
                    de: 'Geschützte Ansicht für Leinwandzeichnungen aktivieren/deaktivieren',
                    fr: 'Activer/désactiver la protection d’affichage pour les dessins du canevas',
                    zh: '启用或禁用画布作品的受保护视图控制',
                  })}
                </p>
              </div>
            </div>
            <button
              onClick={toggleProtectedViewFeature}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none cursor-pointer p-0.5 ${
                protectedViewFeatureEnabled ? 'bg-emerald-500' : 'bg-white/10 border border-white/15'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  protectedViewFeatureEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      )}

      {users.length > 0 && (
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-white/40" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.adminSearchUsers}
            className="w-full glass-panel border border-white/10 rounded-2xl py-3 pl-11 pr-10 text-sm text-white placeholder-white/40 focus:outline-none focus:border-[#ff4d4d]/60 transition-all backdrop-blur-xl"
          />
          <AnimatePresence>
            {searchQuery && (
              <motion.button
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      )}

      <PullToRefresh
        onRefresh={refreshUsers}
        lang={lang}
        id="users-list-pull-to-refresh"
      >
        <div className="space-y-3">
          {filteredUsers.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-12 text-white/40 glass-panel rounded-3xl border border-white/10"
            >
              <Search className="mx-auto mb-4 opacity-20" size={32} />
              <p className="text-sm font-bold uppercase tracking-wider">
                {(t as any).adminNoUsersFound || t.adminNoUsers}
              </p>
            </motion.div>
          ) : (
            filteredUsers.map((user) => (
              <UserListItem
                key={user.uid}
                user={user}
                isAdmin={isAdmin}
                isModeratorOrAdmin={isModeratorOrAdmin}
                t={t}
                lang={lang}
                openDropdownId={openDropdownId}
                setOpenDropdownId={setOpenDropdownId}
                onViewProfile={onViewProfile}
                updateUserRole={updateUserRole}
                updateUserVerification={updateUserVerification}
                deleteUser={deleteUser}
                toggleBlockUser={toggleBlockUser}
                deleteAvatar={deleteAvatar}
                currentUserId={currentUser?.uid}
                blockedDeviceIds={blockedDeviceIds}
                blockDeviceId={blockDeviceId}
                unblockDeviceId={unblockDeviceId}
                deviceDuplicatesMap={deviceAudit.duplicateMap}
                onFilterByDeviceId={(devId) => setSearchQuery(devId)}
              />
            ))
          )}
        </div>
      </PullToRefresh>
    </div>
  );
};
