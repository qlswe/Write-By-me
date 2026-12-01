import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  ShieldCheck, Smartphone, KeyRound, Copy, Check,
  Download, ArrowRight, ArrowLeft, AlertTriangle, X, RefreshCw, Trash2, Sparkles
} from 'lucide-react';
import { ModalPortal } from '../ui/ModalPortal';
import { Language } from '../../data/translations';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';
import {
  generateTotpSecret,
  generateBackupCodes,
  getOtpAuthUri,
  generateQrCodeDataUrl,
  verifyTotpCode,
  saveUserTotpConfig,
  fetchUserTotpConfig,
  disableUserTotp,
  TotpConfig
} from '../../utils/totp';

interface TotpSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  userId: string;
  userEmail: string;
  onTotpStatusChanged?: (enabled: boolean) => void;
}

export const TotpSetupModal: React.FC<TotpSetupModalProps> = ({
  isOpen,
  onClose,
  lang,
  userId,
  userEmail,
  onTotpStatusChanged
}) => {
  const [step, setStep] = useState<'status' | 'setup_qr' | 'setup_backup' | 'setup_verify' | 'view_backups'>('status');
  const [loading, setLoading] = useState(true);
  const [currentConfig, setCurrentConfig] = useState<TotpConfig | null>(null);

  const [draftSecret, setDraftSecret] = useState('');
  const [draftQrUrl, setDraftQrUrl] = useState('');
  const [draftBackupCodes, setDraftBackupCodes] = useState<string[]>([]);
  const [verificationCode, setVerificationCode] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isCopiedSecret, setIsCopiedSecret] = useState(false);
  const [isCopiedBackups, setIsCopiedBackups] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(30);

  useEffect(() => {
    const updateCountdown = () => {
      const sec = 30 - (Math.floor(Date.now() / 1000) % 30);
      setSecondsRemaining(sec);
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isOpen || !userId) return;

    let mounted = true;
    setLoading(true);

    fetchUserTotpConfig(userId).then(cfg => {
      if (!mounted) return;
      setCurrentConfig(cfg);
      if (cfg && cfg.enabled) {
        setStep('status');
      } else {
        initiateNewSetup();
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [isOpen, userId, userEmail]);

  const initiateNewSetup = async () => {
    const secret = generateTotpSecret(20);
    const backups = generateBackupCodes(8);
    const otpUri = getOtpAuthUri(secret, userEmail || 'user@aha.vault', 'AHA Vault');
    const qrDataUrl = await generateQrCodeDataUrl(otpUri);

    setDraftSecret(secret);
    setDraftBackupCodes(backups);
    setDraftQrUrl(qrDataUrl);
    setVerificationCode('');
    setVerifyError(null);
    setStep('setup_qr');
  };

  const handleCopySecret = () => {
    if (!draftSecret) return;
    navigator.clipboard.writeText(draftSecret);
    setIsCopiedSecret(true);
    setTimeout(() => setIsCopiedSecret(false), 3000);
  };

  const handleCopyBackupCodes = () => {
    const codes = currentConfig?.enabled ? currentConfig.backupCodes : draftBackupCodes;
    if (!codes || codes.length === 0) return;
    const text = codes.join('\n');
    navigator.clipboard.writeText(text);
    setIsCopiedBackups(true);
    setTimeout(() => setIsCopiedBackups(false), 3000);
  };

  const handleDownloadBackupCodes = () => {
    const codes = currentConfig?.enabled ? currentConfig.backupCodes : draftBackupCodes;
    if (!codes || codes.length === 0) return;

    const content = `=========================================\n` +
      `AHA THEORY VAULT - 2FA BACKUP CODES\n` +
      `Account: ${userEmail || userId}\n` +
      `Generated: ${new Date().toLocaleString(getIntlLocale(lang))}\n` +
      `=========================================\n\n` +
      codes.map((c, i) => `${i + 1}. ${c}`).join('\n') +
      `\n\n* Each backup code can be used ONCE to authenticate in case you lose access to your Authenticator app.\n` +
      `* Store this file securely and never share it.`;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `aha_2fa_backup_codes_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleConfirmAndActivate = async () => {
    if (!verificationCode || verificationCode.trim().length !== 6) {
      setVerifyError(pickLang(lang, {
        ru: 'Введите 6-значный код из приложения',
        en: 'Enter 6-digit code from authenticator app',
        by: 'Увядзіце 6-значны код з праграмы',
        de: '6-stelligen Code aus der Authenticator-App eingeben',
        fr: 'Entrez le code à 6 chiffres de l’application',
        zh: '请输入身份验证器中的 6 位验证码'
      }));
      return;
    }

    setIsSubmitting(true);
    setVerifyError(null);

    const isValid = verifyTotpCode(draftSecret, verificationCode.trim(), 1);
    if (!isValid) {
      setIsSubmitting(false);
      setVerifyError(pickLang(lang, {
        ru: 'Неверный код. Проверьте время на устройстве и попробуйте следующий 6-значный код.',
        en: 'Invalid code. Verify device time sync and try the next code.',
        by: 'Няправільны код. Праверце час на прыладзе і паспрабуйце наступны код.',
        de: 'Ungültiger Code. Prüfen Sie die Gerätezeit und versuchen Sie den nächsten Code.',
        fr: 'Code invalide. Vérifiez l’heure et essayez le code suivant.',
        zh: '验证码无效。请检查设备时间同步并尝试下一个 6 位代码。'
      }));
      return;
    }

    const newConfig: TotpConfig = {
      enabled: true,
      secret: draftSecret,
      backupCodes: draftBackupCodes,
      createdAt: new Date().toISOString(),
      lastUsedTimestamp: Date.now()
    };

    await saveUserTotpConfig(userId, newConfig);
    setCurrentConfig(newConfig);
    setIsSubmitting(false);
    setStep('status');

    if (onTotpStatusChanged) {
      onTotpStatusChanged(true);
    }
  };

  const handleDisableTotp = async () => {
    const confirm = window.confirm(pickLang(lang, {
      ru: 'Вы уверены, что хотите отключить двухфакторную аутентификацию (2FA)? Уровень безопасности аккаунта снизится.',
      en: 'Are you sure you want to disable Two-Factor Authentication (2FA)? Your security level will decrease.',
      by: 'Вы ўпэўнены, што хочаце адключыць двухфактарную аўтэнтыфікацыю (2FA)? Узровень бяспекі знізіцца.',
      de: 'Möchten Sie die Zwei-Faktor-Authentifizierung (2FA) wirklich deaktivieren?',
      fr: 'Voulez-vous vraiment désactiver la 2FA ? Votre niveau de sécurité diminuera.',
      zh: '确定要禁用双因素认证 (2FA) 吗？您的账户安全级别将会下降。'
    }));
    if (!confirm) return;

    setIsSubmitting(true);
    await disableUserTotp(userId);
    setCurrentConfig(null);
    setIsSubmitting(false);

    if (onTotpStatusChanged) {
      onTotpStatusChanged(false);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[999999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/85 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative bg-[#15101e] border border-[#3d2b4f] w-full max-w-lg rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.85)] overflow-hidden z-10 flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-[#3d2b4f] bg-[#1a1325] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-purple-500/20 to-[#ff4d4d]/20 border border-purple-500/40 flex items-center justify-center text-purple-300 shadow-inner shrink-0">
                <Smartphone size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                    {pickLang(lang, {
                      ru: 'Двухфакторная Аутентификация (TOTP)',
                      en: 'Two-Factor Authentication (TOTP)',
                      by: 'Двухфактарная Аўтэнтыфікацыя (TOTP)',
                      de: 'Zwei-Faktor-Authentifizierung (TOTP)',
                      fr: 'Authentification à deux facteurs (TOTP)',
                      zh: '双因素身份认证 (TOTP)'
                    })}
                  </h3>
                  <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase tracking-wider shrink-0">
                    RFC 6238
                  </span>
                </div>
                <p className="text-xs text-white/50 truncate">
                  Google Authenticator, Apple Passwords, Authy, Microsoft Authenticator
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 hover:bg-white/5 text-white/50 hover:text-white rounded-xl transition-colors cursor-pointer shrink-0"
            >
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <div className="w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-white/50 uppercase tracking-widest font-bold">
                  {pickLang(lang, {
                    ru: 'Загрузка конфигурации 2FA...',
                    en: 'Loading 2FA status...',
                    by: 'Загрузка канфігурацыі 2FA...',
                    de: '2FA-Konfiguration wird geladen...',
                    fr: 'Chargement de la configuration 2FA...',
                    zh: '正在加载 2FA 配置...'
                  })}
                </p>
              </div>
            ) : step === 'status' && currentConfig?.enabled ? (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-4">
                  <div className="p-3 bg-emerald-500/20 rounded-xl text-emerald-400 shrink-0">
                    <ShieldCheck size={28} />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-emerald-300 uppercase tracking-wider">
                      {pickLang(lang, {
                        ru: '2FA Активна и Защищает Аккаунт',
                        en: '2FA is Active & Protecting Account',
                        by: '2FA Актыўна і Абараняе Акаўнт',
                        de: '2FA ist aktiv & schützt das Konto',
                        fr: '2FA active et compte protégé',
                        zh: '2FA 已开启并保护您的账户'
                      })}
                    </h4>
                    <p className="text-xs text-white/70 mt-1 leading-relaxed">
                      {pickLang(lang, {
                        ru: 'При выполнении критических действий и подтверждении в Центре Безопасности будет запрашиваться 6-значный одноразовый код из вашего приложения.',
                        en: 'Your account requires a 6-digit one-time passcode from your authenticator app for sensitive actions and security checkpoints.',
                        by: 'Пры выкананні крытычных дзеянняў у Цэнтры Бяспекі будзе запытвацца 6-значны аднаразовы код.',
                        de: 'Für sensible Aktionen wird ein 6-stelliger Einmalcode aus Ihrer Authenticator-App angefordert.',
                        fr: 'Un code à 6 chiffres est requis pour les actions sensibles et vérifications.',
                        zh: '执行关键操作及安全核查时，将需要验证器提供的 6 位动态密码。'
                      })}
                    </p>
                    <div className="text-[11px] text-white/40 mt-3 font-mono">
                      {pickLang(lang, {
                        ru: 'Подключено:',
                        en: 'Activated:',
                        by: 'Падключана:',
                        de: 'Aktiviert:',
                        fr: 'Activée :',
                        zh: '激活时间：'
                      })} {new Date(currentConfig.createdAt).toLocaleDateString(getIntlLocale(lang))}
                    </div>
                  </div>
                </div>

                {/* Backup Codes Info */}
                <div className="p-4 rounded-2xl bg-[#1c152a] border border-[#3d2b4f] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <KeyRound size={16} className="text-amber-400" />
                      <span className="text-xs font-bold text-white">
                        {pickLang(lang, {
                          ru: 'Резервные коды восстановления',
                          en: 'Backup Recovery Codes',
                          by: 'Рэзервовыя коды аднаўлення',
                          de: 'Backup-Wiederherstellungscodes',
                          fr: 'Codes de secours',
                          zh: '备用恢复码'
                        })}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-amber-400">
                      {currentConfig.backupCodes.length} {pickLang(lang, {
                        ru: 'осталось',
                        en: 'remaining',
                        by: 'засталося',
                        de: 'übrig',
                        fr: 'restants',
                        zh: '剩余'
                      })}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/50">
                    {pickLang(lang, {
                      ru: 'Резервные коды можно использовать в случае утери доступа к телефону или приложению аутентификатора.',
                      en: 'Backup recovery codes allow you to sign in or perform sensitive actions if you lose access to your phone.',
                      by: 'Рэзервовыя коды можна выкарыстоўваць пры страце доступу да тэлефона або праграмы.',
                      de: 'Backup-Codes ermöglichen den Zugriff bei Verlust Ihres Smartphones.',
                      fr: 'Les codes de secours vous permettent de vous connecter si vous perdez votre appareil.',
                      zh: '如丢失手机或无法使用验证器，可使用备用恢复码登录。'
                    })}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => setStep('view_backups')}
                      className="px-3.5 py-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <KeyRound size={13} />
                      <span>{pickLang(lang, { ru: 'Показать коды', en: 'View Codes', by: 'Паказаць коды', de: 'Codes anzeigen', fr: 'Voir les codes', zh: '查看恢复码' })}</span>
                    </button>
                    <button
                      onClick={handleDownloadBackupCodes}
                      className="px-3.5 py-2 bg-white/5 hover:bg-white/10 text-white/80 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Download size={13} />
                      <span>{pickLang(lang, { ru: 'Скачать .txt', en: 'Download .txt', by: 'Спампаваць .txt', de: '.txt laden', fr: 'Télécharger .txt', zh: '下载 .txt' })}</span>
                    </button>
                  </div>
                </div>

                {/* Disable / Reconfigure Actions */}
                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={initiateNewSetup}
                    className="flex-1 py-3 bg-[#15101e] hover:bg-[#251c35] text-purple-300 border border-purple-500/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <RefreshCw size={14} />
                    <span>{pickLang(lang, {
                      ru: 'Перепривязать Authenticator',
                      en: 'Re-link Authenticator',
                      by: 'Перапрывязаць Authenticator',
                      de: 'Authenticator neu verbinden',
                      fr: 'Réassocier Authenticator',
                      zh: '重新绑定验证器'
                    })}</span>
                  </button>

                  <button
                    onClick={handleDisableTotp}
                    disabled={isSubmitting}
                    className="py-3 px-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Trash2 size={14} />
                    <span>{pickLang(lang, { ru: 'Отключить 2FA', en: 'Disable 2FA', by: 'Адключыць 2FA', de: '2FA deaktivieren', fr: 'Désactiver 2FA', zh: '关闭 2FA' })}</span>
                  </button>
                </div>
              </div>
            ) : step === 'view_backups' && currentConfig?.enabled ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-2">
                    <KeyRound size={16} />
                    {pickLang(lang, {
                      ru: 'Ваши Резервные Коды (Одноразовые)',
                      en: 'Your Backup Recovery Codes (Single-Use)',
                      by: 'Вашы Рэзервовыя Коды (Аднаразовыя)',
                      de: 'Ihre Backup-Codes (Einmalig)',
                      fr: 'Vos codes de secours (usage unique)',
                      zh: '您的备用恢复码（一次性）'
                    })}
                  </h4>
                  <button
                    onClick={() => setStep('status')}
                    className="text-xs text-white/50 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft size={13} />
                    <span>{pickLang(lang, { ru: 'Назад', en: 'Back', by: 'Назад', de: 'Zurück', fr: 'Retour', zh: '返回' })}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-[#0e0a16] p-4 rounded-2xl border border-[#3d2b4f]">
                  {currentConfig.backupCodes.length > 0 ? (
                    currentConfig.backupCodes.map((code, idx) => (
                      <div key={idx} className="p-2 bg-[#1c152a] border border-[#3d2b4f]/60 rounded-xl font-mono text-center text-xs font-bold text-amber-300">
                        {code}
                      </div>
                    ))
                  ) : (
                    <div className="col-span-2 text-center text-xs text-white/40 py-4">
                      {pickLang(lang, {
                        ru: 'Все резервные коды были использованы.',
                        en: 'All backup codes have been used.',
                        by: 'Усе рэзервовыя коды выкарыстаны.',
                        de: 'Alle Backup-Codes wurden verwendet.',
                        fr: 'Tous les codes de secours ont été utilisés.',
                        zh: '所有备用恢复码均已使用。'
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleCopyBackupCodes}
                    className="flex-1 py-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isCopiedBackups ? <Check size={14} /> : <Copy size={14} />}
                    <span>
                      {isCopiedBackups
                        ? pickLang(lang, { ru: 'Скопировано!', en: 'Copied!', by: 'Скапіравана!', de: 'Kopiert!', fr: 'Copié !', zh: '已复制！' })
                        : pickLang(lang, { ru: 'Скопировать все', en: 'Copy All', by: 'Скапіраваць усе', de: 'Alle kopieren', fr: 'Tout copier', zh: '全部复制' })}
                    </span>
                  </button>
                  <button
                    onClick={handleDownloadBackupCodes}
                    className="flex-1 py-2.5 bg-white/10 hover:bg-white/15 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Download size={14} />
                    <span>{pickLang(lang, { ru: 'Скачать файл .txt', en: 'Download .txt', by: 'Спампаваць .txt', de: '.txt laden', fr: 'Télécharger .txt', zh: '下载 .txt' })}</span>
                  </button>
                </div>
              </div>
            ) : step === 'setup_qr' ? (
              <div className="space-y-6">
                <div className="space-y-2 text-center">
                  <span className="text-[10px] font-black text-purple-400 uppercase tracking-widest">
                    {pickLang(lang, {
                      ru: 'Шаг 1 из 3 • Сканирование',
                      en: 'Step 1 of 3 • Scan QR',
                      by: 'Крок 1 з 3 • Сканіраванне',
                      de: 'Schritt 1 von 3 • QR scannen',
                      fr: 'Étape 1 sur 3 • Scanner QR',
                      zh: '第 1 步（共 3 步）• 扫描二维码'
                    })}
                  </span>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider">
                    {pickLang(lang, {
                      ru: 'Отсканируйте QR-код в приложении',
                      en: 'Scan QR in Authenticator App',
                      by: 'Адсканіруйце QR-код у праграме',
                      de: 'QR-Code in der App scannen',
                      fr: 'Scannez le QR dans l’application',
                      zh: '在验证器应用中扫描二维码'
                    })}
                  </h4>
                  <p className="text-xs text-white/60 max-w-sm mx-auto">
                    {pickLang(lang, {
                      ru: 'Откройте Google Authenticator, Microsoft Authenticator или Apple Passwords и добавьте аккаунт через камеру.',
                      en: 'Open Google Authenticator, Microsoft Authenticator, or Apple Passwords and add account via camera.',
                      by: 'Адкрыйце Google Authenticator, Microsoft Authenticator або Apple Passwords і дадайце акаўнт праз камеру.',
                      de: 'Öffnen Sie Google Authenticator, Microsoft Authenticator oder Apple Passwords und scannen Sie den Code.',
                      fr: 'Ouvrez Google Authenticator, Microsoft Authenticator ou Apple Passwords et scannez le code.',
                      zh: '打开 Google Authenticator、Microsoft Authenticator 或 Apple Passwords 并使用相机添加账户。'
                    })}
                  </p>
                </div>

                <div className="flex flex-col items-center justify-center p-5 bg-white rounded-3xl w-fit mx-auto shadow-2xl border-4 border-[#ff4d4d]/30">
                  {draftQrUrl ? (
                    <img src={draftQrUrl} alt="TOTP QR Code" className="w-48 h-48 sm:w-56 sm:h-56 block rounded-xl" />
                  ) : (
                    <div className="w-48 h-48 bg-gray-100 flex items-center justify-center text-black font-bold">QR...</div>
                  )}
                </div>

                <div className="p-3.5 bg-[#1c152a] rounded-2xl border border-[#3d2b4f] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/60">
                      {pickLang(lang, {
                        ru: 'Или введите ключ вручную:',
                        en: 'Or enter secret manually:',
                        by: 'Або ўвядзіце ключ уручную:',
                        de: 'Oder Schlüssel manuell eingeben:',
                        fr: 'Ou saisissez la clé manuellement :',
                        zh: '或手动输入密钥：'
                      })}
                    </span>
                    <button
                      onClick={handleCopySecret}
                      className="text-purple-400 hover:text-purple-300 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {isCopiedSecret ? <Check size={12} /> : <Copy size={12} />}
                      <span>
                        {isCopiedSecret
                          ? pickLang(lang, { ru: 'Скопировано', en: 'Copied', by: 'Скапіравана', de: 'Kopiert', fr: 'Copié', zh: '已复制' })
                          : pickLang(lang, { ru: 'Скопировать', en: 'Copy', by: 'Скапіраваць', de: 'Kopieren', fr: 'Copier', zh: '复制' })}
                      </span>
                    </button>
                  </div>
                  <div className="p-2.5 bg-[#0e0a16] rounded-xl font-mono text-center text-sm font-black text-purple-300 tracking-widest break-all select-all">
                    {draftSecret}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => setStep('setup_backup')}
                    className="w-full py-3 bg-[#ff4d4d] hover:bg-[#ff6666] text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <span>
                      {pickLang(lang, {
                        ru: 'Далее: Резервные коды',
                        en: 'Next: Backup Codes',
                        by: 'Далей: Рэзервовыя коды',
                        de: 'Weiter: Backup-Codes',
                        fr: 'Suivant : Codes de secours',
                        zh: '下一步：备用恢复码'
                      })}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            ) : step === 'setup_backup' ? (
              <div className="space-y-6">
                <div className="space-y-2 text-center">
                  <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">
                    {pickLang(lang, {
                      ru: 'Шаг 2 из 3 • Сохранение Кодов',
                      en: 'Step 2 of 3 • Save Codes',
                      by: 'Крок 2 з 3 • Захаванне Кодаў',
                      de: 'Schritt 2 von 3 • Codes sichern',
                      fr: 'Étape 2 sur 3 • Sauvegarder',
                      zh: '第 2 步（共 3 步）• 保存恢复码'
                    })}
                  </span>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider">
                    {pickLang(lang, {
                      ru: 'Сохраните Резервные Коды Восстановления',
                      en: 'Save Backup Recovery Codes',
                      by: 'Захавайце Рэзервовыя Коды Аднаўлення',
                      de: 'Backup-Wiederherstellungscodes sichern',
                      fr: 'Enregistrez vos codes de secours',
                      zh: '保存备用恢复码'
                    })}
                  </h4>
                  <p className="text-xs text-white/60 max-w-sm mx-auto">
                    {pickLang(lang, {
                      ru: 'Каждый код может быть использован один раз для входа при потере доступа к приложению аутентификатора.',
                      en: 'Each single-use code allows account access if you lose your phone or authenticator.',
                      by: 'Кожны код можна выкарыстоўваць адзін раз пры страце доступу да праграмы аўтэнтыфікатара.',
                      de: 'Jeder Einmal-Code ermöglicht den Zugang bei Geräteverlust.',
                      fr: 'Chaque code à usage unique permet de récupérer l’accès.',
                      zh: '如丢失验证器，每个恢复码可一次性用于账户验证。'
                    })}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-[#0e0a16] p-4 rounded-2xl border border-[#3d2b4f]">
                  {draftBackupCodes.map((code, idx) => (
                    <div key={idx} className="p-2.5 bg-[#1c152a] border border-[#3d2b4f]/60 rounded-xl font-mono text-center text-xs font-bold text-amber-300">
                      {code}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleCopyBackupCodes}
                    className="flex-1 py-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isCopiedBackups ? <Check size={14} /> : <Copy size={14} />}
                    <span>
                      {isCopiedBackups
                        ? pickLang(lang, { ru: 'Скопировано!', en: 'Copied!', by: 'Скапіравана!', de: 'Kopiert!', fr: 'Copié !', zh: '已复制！' })
                        : pickLang(lang, { ru: 'Скопировать все', en: 'Copy All', by: 'Скапіраваць усе', de: 'Alle kopieren', fr: 'Tout copier', zh: '全部复制' })}
                    </span>
                  </button>
                  <button
                    onClick={handleDownloadBackupCodes}
                    className="flex-1 py-2.5 bg-white/10 hover:bg-white/15 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Download size={14} />
                    <span>{pickLang(lang, { ru: 'Скачать .txt', en: 'Download .txt', by: 'Спампаваць .txt', de: '.txt laden', fr: 'Télécharger .txt', zh: '下载 .txt' })}</span>
                  </button>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setStep('setup_qr')}
                    className="py-3 px-4 bg-white/5 hover:bg-white/10 text-white/70 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <ArrowLeft size={14} />
                    <span>{pickLang(lang, { ru: 'Назад', en: 'Back', by: 'Назад', de: 'Zurück', fr: 'Retour', zh: '返回' })}</span>
                  </button>

                  <button
                    onClick={() => setStep('setup_verify')}
                    className="flex-1 py-3 bg-[#ff4d4d] hover:bg-[#ff6666] text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <span>
                      {pickLang(lang, {
                        ru: 'Далее: Проверка Кода',
                        en: 'Next: Verify & Activate',
                        by: 'Далей: Праверка Кода',
                        de: 'Weiter: Prüfen & Aktivieren',
                        fr: 'Suivant : Vérifier et activer',
                        zh: '下一步：验证并启用'
                      })}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="space-y-2 text-center">
                  <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
                    {pickLang(lang, {
                      ru: 'Шаг 3 из 3 • Активация',
                      en: 'Step 3 of 3 • Activate',
                      by: 'Крок 3 з 3 • Актывацыя',
                      de: 'Schritt 3 von 3 • Aktivieren',
                      fr: 'Étape 3 sur 3 • Activer',
                      zh: '第 3 步（共 3 步）• 激活'
                    })}
                  </span>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider">
                    {pickLang(lang, {
                      ru: 'Подтвердите 6-значный код',
                      en: 'Enter 6-digit Code',
                      by: 'Пацвердзіце 6-значны код',
                      de: '6-stelligen Code bestätigen',
                      fr: 'Confirmez le code à 6 chiffres',
                      zh: '确认 6 位验证码'
                    })}
                  </h4>
                  <p className="text-xs text-white/60 max-w-sm mx-auto">
                    {pickLang(lang, {
                      ru: 'Введите текущий 6-значный код из вашего приложения-аутентификатора для завершения привязки.',
                      en: 'Enter current 6-digit code from your authenticator app to finalize setup.',
                      by: 'Увядзіце бягучы 6-значны код з праграмы-аўтэнтыфікатара для завяршэння.',
                      de: 'Geben Sie den aktuellen 6-stelligen Code ein, um die Einrichtung abzuschließen.',
                      fr: 'Saisissez le code à 6 chiffres actuel pour finaliser la configuration.',
                      zh: '请输入身份验证器中的当前 6 位验证码以完成绑定。'
                    })}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-center">
                    <input
                      type="text"
                      maxLength={6}
                      value={verificationCode}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setVerificationCode(val);
                        if (verifyError) setVerifyError(null);
                      }}
                      placeholder="000000"
                      autoFocus
                      className="w-52 py-3 px-4 bg-[#0e0a16] border-2 border-purple-500/50 focus:border-[#ff4d4d] rounded-2xl text-2xl font-mono text-center font-black tracking-[0.3em] text-white outline-none shadow-inner transition-colors"
                    />
                  </div>

                  <div className="flex items-center justify-center gap-2 text-[11px] text-white/40">
                    <RefreshCw size={11} className="animate-spin" />
                    <span>
                      {pickLang(lang, {
                        ru: `Код обновится через ${secondsRemaining} сек`,
                        en: `Code rotates in ${secondsRemaining}s`,
                        by: `Код абновіцца праз ${secondsRemaining} сек`,
                        de: `Code wechselt in ${secondsRemaining}s`,
                        fr: `Renouvellement dans ${secondsRemaining}s`,
                        zh: `验证码将在 ${secondsRemaining} 秒后更新`
                      })}
                    </span>
                  </div>

                  {verifyError && (
                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300 text-xs font-bold text-center flex items-center justify-center gap-1.5">
                      <AlertTriangle size={14} className="shrink-0" />
                      <span>{verifyError}</span>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setStep('setup_backup')}
                    className="py-3 px-4 bg-white/5 hover:bg-white/10 text-white/70 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <ArrowLeft size={14} />
                    <span>{pickLang(lang, { ru: 'Назад', en: 'Back', by: 'Назад', de: 'Zurück', fr: 'Retour', zh: '返回' })}</span>
                  </button>

                  <button
                    onClick={handleConfirmAndActivate}
                    disabled={isSubmitting || verificationCode.length !== 6}
                    className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    {isSubmitting ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>{pickLang(lang, { ru: 'Активировать 2FA', en: 'Activate 2FA', by: 'Актываваць 2FA', de: '2FA aktivieren', fr: 'Activer 2FA', zh: '启用 2FA' })}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </ModalPortal>
  );
};

