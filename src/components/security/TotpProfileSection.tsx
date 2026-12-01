import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldCheck, Smartphone, KeyRound, Copy, Check, QrCode,
  Download, ArrowRight, ArrowLeft, AlertTriangle, RefreshCw,
  Trash2, Sparkles, CheckCircle2, Eye
} from 'lucide-react';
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
import { logSecurityCheckpointAttempt } from '../../utils/securityActivityLogger';

interface TotpProfileSectionProps {
  userId: string;
  userEmail: string;
  lang: Language;
  onTotpStatusChanged?: (enabled: boolean) => void;
  onToast?: (message: string) => void;
}

export const TotpProfileSection: React.FC<TotpProfileSectionProps> = ({
  userId,
  userEmail,
  lang,
  onTotpStatusChanged,
  onToast
}) => {
  const [loading, setLoading] = useState(true);
  const [currentConfig, setCurrentConfig] = useState<TotpConfig | null>(null);
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [setupStep, setSetupStep] = useState<'qr_and_secret' | 'backup_codes' | 'verify'>('qr_and_secret');

  const [draftSecret, setDraftSecret] = useState('');
  const [draftQrUrl, setDraftQrUrl] = useState('');
  const [draftBackupCodes, setDraftBackupCodes] = useState<string[]>([]);
  const [verificationCode, setVerificationCode] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isCopiedSecret, setIsCopiedSecret] = useState(false);
  const [isCopiedBackups, setIsCopiedBackups] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(30);

  const [showBackupCodes, setShowBackupCodes] = useState(false);
  const [testCodeInput, setTestCodeInput] = useState('');
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    const updateCountdown = () => {
      const sec = 30 - (Math.floor(Date.now() / 1000) % 30);
      setSecondsRemaining(sec);
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  const loadTotpConfig = async () => {
    if (!userId) return;
    setLoading(true);
    const cfg = await fetchUserTotpConfig(userId);
    setCurrentConfig(cfg);
    setLoading(false);
  };

  useEffect(() => {
    loadTotpConfig();
  }, [userId]);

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
    setSetupStep('qr_and_secret');
    setIsSettingUp(true);
  };

  const handleCopySecret = () => {
    if (!draftSecret) return;
    navigator.clipboard.writeText(draftSecret);
    setIsCopiedSecret(true);
    if (onToast) {
      onToast(pickLang(lang, {
        ru: 'Секретный ключ скопирован!',
        en: 'Secret key copied!',
        by: 'Сакрэтны ключ скапіраваны!',
        de: 'Geheimschlüssel kopiert!',
        fr: 'Clé secrète copiée !',
        zh: '密钥已复制！'
      }));
    }
    setTimeout(() => setIsCopiedSecret(false), 3000);
  };

  const handleCopyBackupCodes = () => {
    const codes = currentConfig?.enabled ? currentConfig.backupCodes : draftBackupCodes;
    if (!codes || codes.length === 0) return;
    const text = codes.join('\n');
    navigator.clipboard.writeText(text);
    setIsCopiedBackups(true);
    if (onToast) {
      onToast(pickLang(lang, {
        ru: 'Резервные коды скопированы!',
        en: 'Backup codes copied!',
        by: 'Рэзервовыя коды скапіраваны!',
        de: 'Backup-Codes kopiert!',
        fr: 'Codes de secours copiés !',
        zh: '备用恢复码已复制！'
      }));
    }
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
    if (onToast) {
      onToast(pickLang(lang, {
        ru: 'Файл с кодами скачан!',
        en: 'Backup codes file downloaded!',
        by: 'Файл з кодамі спампаваны!',
        de: 'Backup-Code-Datei heruntergeladen!',
        fr: 'Fichier des codes téléchargé !',
        zh: '恢复码文件已下载！'
      }));
    }
  };

  const handleConfirmAndActivate = async () => {
    if (!verificationCode || verificationCode.trim().length !== 6) {
      setVerifyError(pickLang(lang, {
        ru: 'Введите 6-значный код из приложения',
        en: 'Enter 6-digit code from authenticator app',
        by: 'Увядзіце 6-значны код з праграмы',
        de: 'Geben Sie den 6-stelligen Code aus der App ein',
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
        ru: 'Неверный проверочный код. Проверьте время на телефоне и введите текущий код из приложения.',
        en: 'Invalid code. Check device time synchronization and enter current code from app.',
        by: 'Няправільны код. Праверце час на прыладзе і ўвядзіце актуальны код.',
        de: 'Ungültiger Code. Prüfen Sie die Gerätezeit und geben Sie den aktuellen Code ein.',
        fr: 'Code invalide. Vérifiez l’heure de l’appareil et saisissez le code actuel.',
        zh: '验证码无效。请检查设备时间同步并输入当前验证码。'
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
    setIsSettingUp(false);
    setVerificationCode('');

    logSecurityCheckpointAttempt(userId, {
      status: 'success',
      actionType: 'totp_activated',
      actionName: '2FA TOTP Activation',
      details: 'Two-Factor Authentication RFC 6238 successfully configured and activated.',
      detailsRu: 'Двухфакторная аутентификация RFC 6238 успешно настроена и включена.',
      score: 95,
      isTrusted: true
    });

    if (onTotpStatusChanged) {
      onTotpStatusChanged(true);
    }
    if (onToast) {
      onToast(pickLang(lang, {
        ru: '2FA успешно подключена и активирована!',
        en: '2FA activated successfully!',
        by: '2FA паспяхова падключана і актывавана!',
        de: '2FA erfolgreich aktiviert!',
        fr: '2FA activée avec succès !',
        zh: '2FA 已成功配置并启用！'
      }));
    }
  };

  const handleDisableTotp = async () => {
    const confirm = window.confirm(pickLang(lang, {
      ru: 'Вы уверены, что хотите отключить двухфакторную аутентификацию (2FA)? Уровень безопасности вашего аккаунта будет снижен.',
      en: 'Are you sure you want to disable Two-Factor Authentication (2FA)? Your account security score will decrease.',
      by: 'Вы ўпэўнены, што хочаце адключыць двухфактарную аўтэнтыфікацыю (2FA)? Узровень бяспекі знізіцца.',
      de: 'Möchten Sie die Zwei-Faktor-Authentifizierung (2FA) wirklich deaktivieren? Die Kontosicherheit sinkt.',
      fr: 'Voulez-vous vraiment désactiver la 2FA ? Le niveau de sécurité du compte diminuera.',
      zh: '确定要关闭双因素认证（2FA）吗？您的账户安全评分将会降低。'
    }));
    if (!confirm) return;

    setIsSubmitting(true);
    await disableUserTotp(userId);
    setCurrentConfig(null);
    setIsSubmitting(false);
    setShowBackupCodes(false);
    setTestResult(null);

    logSecurityCheckpointAttempt(userId, {
      status: 'warning',
      actionType: 'totp_disabled',
      actionName: '2FA Protection Disabled',
      details: 'User manually deactivated Two-Factor Authentication.',
      detailsRu: 'Пользователь вручную отключил двухфакторную защиту аккаунта.',
      score: 65,
      isTrusted: false
    });

    if (onTotpStatusChanged) {
      onTotpStatusChanged(false);
    }
    if (onToast) {
      onToast(pickLang(lang, {
        ru: '2FA отключена',
        en: '2FA disabled',
        by: '2FA адключана',
        de: '2FA deaktiviert',
        fr: '2FA désactivée',
        zh: '2FA 已关闭'
      }));
    }
  };

  const handleTestActiveCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentConfig?.secret || !testCodeInput.trim()) return;

    const isValid = verifyTotpCode(currentConfig.secret, testCodeInput.trim(), 1);
    if (isValid) {
      setTestResult({
        success: true,
        message: pickLang(lang, {
          ru: 'Код верный! Приложение синхронизировано.',
          en: 'Code is valid! Authenticator synchronized.',
          by: 'Код правільны! Праграма сінхранізавана.',
          de: 'Code gültig! Authenticator synchronisiert.',
          fr: 'Code valide ! Application synchronisée.',
          zh: '验证码正确！身份验证器已同步。'
        })
      });
      logSecurityCheckpointAttempt(userId, {
        status: 'success',
        actionType: 'totp_verified',
        actionName: '2FA Sync Test',
        details: 'Self-test diagnostic: TOTP token synchronization validated.',
        detailsRu: 'Самодиагностика: Синхронизация TOTP токена подтверждена.',
        score: 95,
        isTrusted: true
      });
    } else {
      setTestResult({
        success: false,
        message: pickLang(lang, {
          ru: 'Неверный код. Проверьте время на устройстве.',
          en: 'Invalid code. Check device time.',
          by: 'Няправільны код. Праверце час на прыладзе.',
          de: 'Ungültiger Code. Gerätezeit prüfen.',
          fr: 'Code invalide. Vérifiez l’heure de l’appareil.',
          zh: '验证码无效，请检查设备时间。'
        })
      });
      logSecurityCheckpointAttempt(userId, {
        status: 'failed',
        actionType: 'totp_failed',
        actionName: '2FA Sync Test',
        details: 'Self-test diagnostic failed: Incorrect TOTP token entered.',
        detailsRu: 'Сбой самодиагностики: Введен неверный TOTP токен.',
        score: 75,
        isTrusted: false
      });
    }
  };

  if (loading) {
    return (
      <div className="p-8 rounded-2xl bg-[#1c152a]/60 border border-[#3d2b4f]/40 flex flex-col items-center justify-center gap-3">
        <div className="w-7 h-7 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-bold text-white/50 uppercase tracking-wider">
          {pickLang(lang, {
            ru: 'Проверка статуса 2FA...',
            en: 'Checking 2FA status...',
            by: 'Праверка статусу 2FA...',
            de: '2FA-Status wird geprüft...',
            fr: 'Vérification du statut 2FA...',
            zh: '正在检查 2FA 状态...'
          })}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 2FA Status Card */}
      <div className={`p-5 sm:p-6 rounded-2xl border transition-all ${
        currentConfig?.enabled
          ? 'bg-emerald-500/10 border-emerald-500/30'
          : 'bg-[#1c152a] border-[#3d2b4f]'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className={`p-3 rounded-2xl shrink-0 ${
              currentConfig?.enabled
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-lg shadow-emerald-500/10'
                : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
            }`}>
              <Smartphone size={24} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-black text-white uppercase tracking-wider">
                  {pickLang(lang, {
                    ru: '2FA Защита (TOTP)',
                    en: '2FA Protection (TOTP)',
                    by: '2FA Абарона (TOTP)',
                    de: '2FA-Schutz (TOTP)',
                    fr: 'Protection 2FA (TOTP)',
                    zh: '2FA 安全保护 (TOTP)'
                  })}
                </h4>
                <span className={`text-[9px] font-black px-2.5 py-0.5 rounded-full border uppercase tracking-wider shrink-0 ${
                  currentConfig?.enabled
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-white/10 text-white/50 border-white/20'
                }`}>
                  {currentConfig?.enabled
                    ? pickLang(lang, { ru: 'АКТИВНА', en: 'ACTIVE', by: 'АКТЫЎНА', de: 'AKTIV', fr: 'ACTIVE', zh: '已启用' })
                    : pickLang(lang, { ru: 'ОТКЛЮЧЕНА', en: 'OFF', by: 'АДКЛЮЧАНА', de: 'AUS', fr: 'INACTIVE', zh: '已关闭' })}
                </span>
              </div>
              <p className="text-xs text-white/60 mt-1 leading-relaxed">
                {currentConfig?.enabled
                  ? pickLang(lang, {
                      ru: 'Ваш аккаунт надежно защищен стандартом RFC 6238. При подтверждении критических операций в Центре Безопасности запрашивается 6-значный код.',
                      en: 'Account is protected by RFC 6238 TOTP. 6-digit codes will be required for critical actions.',
                      by: 'Ваш акаўнт абаронены стандартам RFC 6238. Пры пацвярджэнні крытычных дзеянняў запытваецца 6-значны код.',
                      de: 'Ihr Konto ist nach RFC 6238 geschützt. Für kritische Aktionen wird ein 6-stelliger Code benötigt.',
                      fr: 'Compte protégé par RFC 6238. Un code à 6 chiffres est requis pour les actions sensibles.',
                      zh: '您的账户受 RFC 6238 标准保护，关键操作将需要 6 位动态验证码。'
                    })
                  : pickLang(lang, {
                      ru: 'Подключите Google Authenticator, Apple Passwords или Authy для максимальной защиты аккаунта.',
                      en: 'Link Google Authenticator, Apple Passwords, or Authy to protect your account.',
                      by: 'Падключыце Google Authenticator, Apple Passwords або Authy для максімальнай абароны акаўнта.',
                      de: 'Verbinden Sie Google Authenticator, Apple Passwords oder Authy zum Schutz Ihres Kontos.',
                      fr: 'Associez Google Authenticator, Apple Passwords ou Authy pour sécuriser votre compte.',
                      zh: '关联 Google Authenticator、Apple Passwords 或 Authy 以最大限度保护账户。'
                    })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-stretch md:self-center">
            {!currentConfig?.enabled && !isSettingUp && (
              <button
                onClick={initiateNewSetup}
                className="w-full md:w-auto px-4 py-2.5 bg-gradient-to-r from-purple-600 to-[#ff4d4d] hover:from-purple-500 hover:to-[#ff6666] text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <KeyRound size={14} className="shrink-0" />
                <span>{pickLang(lang, { ru: 'Подключить 2FA', en: 'Setup 2FA', by: 'Падключыць 2FA', de: '2FA einrichten', fr: 'Configurer 2FA', zh: '开启 2FA' })}</span>
              </button>
            )}

            {currentConfig?.enabled && !isSettingUp && (
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <button
                  onClick={initiateNewSetup}
                  className="flex-1 md:flex-none px-3 py-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RefreshCw size={13} />
                  <span>{pickLang(lang, { ru: 'Перепривязать', en: 'Re-link', by: 'Перапрывязаць', de: 'Neu verknüpfen', fr: 'Réassocier', zh: '重新绑定' })}</span>
                </button>
                <button
                  onClick={handleDisableTotp}
                  disabled={isSubmitting}
                  className="flex-1 md:flex-none px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 size={13} />
                  <span>{pickLang(lang, { ru: 'Отключить', en: 'Disable', by: 'Адключыць', de: 'Deaktivieren', fr: 'Désactiver', zh: '停用' })}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SETUP WIZARD SECTION */}
      <AnimatePresence>
        {isSettingUp && (
          <motion.div
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="p-6 rounded-3xl bg-[#15101e] border-2 border-purple-500/40 shadow-2xl space-y-6 relative overflow-hidden"
          >
            {/* Header / Step Tracker */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3d2b4f] pb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-300 flex items-center justify-center font-black text-sm shrink-0">
                  {setupStep === 'qr_and_secret' ? '1' : setupStep === 'backup_codes' ? '2' : '3'}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-black text-white uppercase tracking-wider">
                    {setupStep === 'qr_and_secret'
                      ? pickLang(lang, {
                          ru: 'Шаг 1: Сканирование QR-кода и Ключа',
                          en: 'Step 1: Scan QR & Secret Key',
                          by: 'Крок 1: Сканіраванне QR-кода і Ключа',
                          de: 'Schritt 1: QR-Code & Schlüssel scannen',
                          fr: 'Étape 1 : Scanner QR et Clé secrète',
                          zh: '第 1 步：扫描二维码与密钥'
                        })
                      : setupStep === 'backup_codes'
                      ? pickLang(lang, {
                          ru: 'Шаг 2: Резервные Коды Восстановления',
                          en: 'Step 2: Backup Recovery Codes',
                          by: 'Крок 2: Рэзервовыя Коды Аднаўлення',
                          de: 'Schritt 2: Backup-Wiederherstellungscodes',
                          fr: 'Étape 2 : Codes de récupération',
                          zh: '第 2 步：保存备用恢复码'
                        })
                      : pickLang(lang, {
                          ru: 'Шаг 3: Проверка и Активация 2FA',
                          en: 'Step 3: Verify & Activate 2FA',
                          by: 'Крок 3: Праверка і Актывацыя 2FA',
                          de: 'Schritt 3: 2FA prüfen & aktivieren',
                          fr: 'Étape 3 : Vérifier et activer 2FA',
                          zh: '第 3 步：验证并启用 2FA'
                        })}
                  </h4>
                  <p className="text-[11px] text-white/50">
                    {pickLang(lang, {
                      ru: 'Проверьте генерацию кода перед требованием 2FA в Центре Безопасности',
                      en: 'Verify your code generation before requiring 2FA in Account Security Gate',
                      by: 'Праверце генерацыю кода перад патрабаваннем 2FA ў Цэнтры Бяспекі',
                      de: 'Prüfen Sie die Code-Generierung vor Aktivierung von 2FA',
                      fr: 'Vérifiez la génération du code avant d’activer la protection 2FA',
                      zh: '启用前请确认验证器已正确生成验证码'
                    })}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsSettingUp(false)}
                className="text-xs text-white/40 hover:text-white px-2.5 py-1 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
              >
                {pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
              </button>
            </div>

            {/* STEP 1: QR CODE & SECRET KEY */}
            {setupStep === 'qr_and_secret' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="flex flex-col items-center justify-center p-5 bg-white rounded-2xl border-4 border-purple-500/30 shadow-xl max-w-[240px] mx-auto">
                    {draftQrUrl ? (
                      <img src={draftQrUrl} alt="TOTP QR Code" className="w-44 h-44 block rounded-lg select-none" />
                    ) : (
                      <div className="w-44 h-44 flex items-center justify-center text-black font-bold text-xs">QR...</div>
                    )}
                    <span className="text-[10px] font-black text-black/60 uppercase tracking-widest mt-2 flex items-center gap-1">
                      <QrCode size={12} />
                      {pickLang(lang, {
                        ru: 'Отсканируйте камерой',
                        en: 'Scan with Authenticator',
                        by: 'Адсканіруйце камерай',
                        de: 'Mit Authenticator scannen',
                        fr: 'Scanner avec l’app',
                        zh: '使用验证器扫码'
                      })}
                    </span>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                        {pickLang(lang, {
                          ru: 'Инструкция по подключению:',
                          en: 'Quick Instructions:',
                          by: 'Інструкцыя па падключэнні:',
                          de: 'Kurzanleitung:',
                          fr: 'Instructions rapides :',
                          zh: '绑定说明：'
                        })}
                      </h5>
                      <ol className="text-xs text-white/70 space-y-1 list-decimal list-inside leading-relaxed">
                        <li>{pickLang(lang, {
                          ru: 'Откройте Google Authenticator, Microsoft Authenticator или Apple Passwords.',
                          en: 'Open Google Authenticator, Microsoft Authenticator or Apple Passwords.',
                          by: 'Адкрыйце Google Authenticator, Microsoft Authenticator або Apple Passwords.',
                          de: 'Öffnen Sie Google Authenticator, Microsoft Authenticator oder Apple Passwords.',
                          fr: 'Ouvrez Google Authenticator, Microsoft Authenticator ou Apple Passwords.',
                          zh: '打开 Google Authenticator、Microsoft Authenticator 或 Apple Passwords。'
                        })}</li>
                        <li>{pickLang(lang, {
                          ru: 'Нажмите «+» и выберите «Сканировать QR-код».',
                          en: 'Tap «+» and choose «Scan QR Code».',
                          by: 'Націсніце «+» і выберыце «Сканіраваць QR-код».',
                          de: 'Tippen Sie auf «+» und wählen Sie «QR-Code scannen».',
                          fr: 'Appuyez sur «+» puis choisissez «Scanner un QR code».',
                          zh: '点击 «+» 并选择“扫描二维码”。'
                        })}</li>
                        <li>{pickLang(lang, {
                          ru: 'Либо вручную введите секретный ключ ниже.',
                          en: 'Or manually enter the secret key below.',
                          by: 'Або ўвядзіце сакрэтны ключ уручную ніжэй.',
                          de: 'Oder geben Sie den geheimen Schlüssel unten manuell ein.',
                          fr: 'Ou saisissez manuellement la clé secrète ci-dessous.',
                          zh: '或者在下方手动输入密钥。'
                        })}</li>
                      </ol>
                    </div>

                    <div className="p-3.5 bg-[#0e0a16] border border-[#3d2b4f] rounded-2xl space-y-2">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-white/60 font-bold">
                          {pickLang(lang, {
                            ru: 'Секретный ключ (Base32):',
                            en: 'Secret Key (Base32):',
                            by: 'Сакрэтны ключ (Base32):',
                            de: 'Geheimer Schlüssel (Base32):',
                            fr: 'Clé secrète (Base32) :',
                            zh: '密钥 (Base32)：'
                          })}
                        </span>
                        <button
                          onClick={handleCopySecret}
                          className="text-purple-400 hover:text-purple-300 font-bold flex items-center gap-1 text-xs cursor-pointer transition-colors"
                        >
                          {isCopiedSecret ? <Check size={13} /> : <Copy size={13} />}
                          <span>
                            {isCopiedSecret
                              ? pickLang(lang, { ru: 'Скопировано!', en: 'Copied!', by: 'Скапіравана!', de: 'Kopiert!', fr: 'Copié !', zh: '已复制！' })
                              : pickLang(lang, { ru: 'Скопировать', en: 'Copy', by: 'Скапіраваць', de: 'Kopieren', fr: 'Copier', zh: '复制' })}
                          </span>
                        </button>
                      </div>
                      <div className="p-2.5 bg-[#1c152a] rounded-xl font-mono text-center text-sm font-black text-purple-300 tracking-widest break-all select-all border border-purple-500/20">
                        {draftSecret}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => setSetupStep('backup_codes')}
                    className="px-6 py-3 bg-[#ff4d4d] hover:bg-[#ff6666] text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg flex items-center gap-2 cursor-pointer active:scale-95"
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
            )}

            {/* STEP 2: BACKUP CODES */}
            {setupStep === 'backup_codes' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center gap-3">
                    <AlertTriangle size={20} className="text-amber-400 shrink-0" />
                    <p className="text-xs text-amber-200 leading-relaxed">
                      {pickLang(lang, {
                        ru: 'Сохраните эти 8 одноразовых резервных кодов. Если вы потеряете телефон или доступ к приложению, вы сможете войти с помощью любого из этих кодов.',
                        en: 'Save these 8 single-use recovery codes. If you lose access to your phone or authenticator, any of these codes can be used to authenticate.',
                        by: 'Захавайце гэтыя 8 аднаразовых рэзервовых кодаў. Калі вы страціце тэлефон або доступ да праграмы, вы зможаце ўвайсці з дапамогай любога з іх.',
                        de: 'Speichern Sie diese 8 Einmal-Wiederherstellungscodes. Bei Verlust Ihres Geräts ermöglichen sie den Zugriff.',
                        fr: 'Enregistrez ces 8 codes à usage unique pour retrouver l’accès en cas de perte de votre appareil.',
                        zh: '请妥善保存这 8 个一次性备用恢复码，以便在丢失验证器设备时恢复登录。'
                      })}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#0e0a16] p-4 rounded-2xl border border-[#3d2b4f]">
                  {draftBackupCodes.map((code, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-[#1c152a] border border-[#3d2b4f]/70 rounded-xl font-mono text-center text-xs font-bold text-amber-300 select-all"
                    >
                      {code}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleCopyBackupCodes}
                    className="flex-1 py-2.5 px-4 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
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
                    className="flex-1 py-2.5 px-4 bg-white/10 hover:bg-white/15 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Download size={14} />
                    <span>{pickLang(lang, { ru: 'Скачать файл .txt', en: 'Download .txt', by: 'Спампаваць .txt', de: '.txt herunterladen', fr: 'Télécharger .txt', zh: '下载 .txt 文件' })}</span>
                  </button>
                </div>

                <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
                  <button
                    onClick={() => setSetupStep('qr_and_secret')}
                    className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-white/70 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <ArrowLeft size={14} />
                    <span>{pickLang(lang, { ru: 'Назад к QR', en: 'Back to QR', by: 'Назад да QR', de: 'Zurück zum QR', fr: 'Retour au QR', zh: '返回二维码' })}</span>
                  </button>

                  <button
                    onClick={() => setSetupStep('verify')}
                    className="px-6 py-3 bg-[#ff4d4d] hover:bg-[#ff6666] text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <span>
                      {pickLang(lang, {
                        ru: 'Далее: Проверка Кода',
                        en: 'Next: Verify Code',
                        by: 'Далей: Праверка Кода',
                        de: 'Weiter: Code prüfen',
                        fr: 'Suivant : Vérifier le code',
                        zh: '下一步：验证代码'
                      })}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: VERIFY BEFORE ACTIVATING */}
            {setupStep === 'verify' && (
              <div className="space-y-6">
                <div className="text-center space-y-1.5">
                  <h5 className="text-sm font-black text-white uppercase tracking-wider">
                    {pickLang(lang, {
                      ru: 'Введите 6-значный код для проверки',
                      en: 'Enter 6-digit Code to Verify',
                      by: 'Увядзіце 6-значны код для праверкі',
                      de: '6-stelligen Code zur Bestätigung eingeben',
                      fr: 'Entrez le code à 6 chiffres pour vérifier',
                      zh: '输入 6 位验证码以确认'
                    })}
                  </h5>
                  <p className="text-xs text-white/60 max-w-md mx-auto">
                    {pickLang(lang, {
                      ru: 'Перед активацией убедитесь, что приложение генерирует правильные коды. Введите текущий код из Google Authenticator.',
                      en: 'Confirm that your authenticator generates matching codes before finalizing activation.',
                      by: 'Перад актывацыяй пераканайцеся, што праграма генеруе правільныя коды. Увядзіце бягучы код.',
                      de: 'Stellen Sie sicher, dass Ihre App gültige Codes erzeugt, bevor Sie 2FA aktivieren.',
                      fr: 'Confirmez que votre application génère des codes valides avant d’activer la 2FA.',
                      zh: '激活前请确保您的身份验证器生成正确的验证码。'
                    })}
                  </p>
                </div>

                <div className="max-w-xs mx-auto space-y-4">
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
                      className="w-56 py-3 px-4 bg-[#0e0a16] border-2 border-purple-500/60 focus:border-[#ff4d4d] rounded-2xl text-2xl font-mono text-center font-black tracking-[0.3em] text-white outline-none shadow-inner transition-colors"
                    />
                  </div>

                  <div className="flex items-center justify-center gap-2 text-xs text-white/40 font-mono">
                    <RefreshCw size={12} className="animate-spin text-purple-400" />
                    <span>
                      {pickLang(lang, {
                        ru: `Код обновится через: ${secondsRemaining}с`,
                        en: `Code rotates in: ${secondsRemaining}s`,
                        by: `Код абновіцца праз: ${secondsRemaining}с`,
                        de: `Code wechselt in: ${secondsRemaining}s`,
                        fr: `Renouvellement dans : ${secondsRemaining}s`,
                        zh: `验证码将在 ${secondsRemaining} 秒后刷新`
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

                <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
                  <button
                    onClick={() => setSetupStep('backup_codes')}
                    className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-white/70 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <ArrowLeft size={14} />
                    <span>{pickLang(lang, { ru: 'Назад', en: 'Back', by: 'Назад', de: 'Zurück', fr: 'Retour', zh: '返回' })}</span>
                  </button>

                  <button
                    onClick={handleConfirmAndActivate}
                    disabled={isSubmitting || verificationCode.length !== 6}
                    className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    {isSubmitting ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>
                      {pickLang(lang, {
                        ru: 'Подтвердить и Активировать 2FA',
                        en: 'Verify & Activate 2FA',
                        by: 'Пацвердзіць і Актываваць 2FA',
                        de: 'Bestätigen & 2FA aktivieren',
                        fr: 'Vérifier et activer 2FA',
                        zh: '验证并启用 2FA'
                      })}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ACTIVE MODE MANAGEMENT TOOLS */}
      {currentConfig?.enabled && !isSettingUp && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Backup Codes Card */}
          <div className="p-5 rounded-2xl bg-[#1c152a] border border-[#3d2b4f] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound size={16} className="text-amber-400" />
                <h5 className="text-xs font-black text-white uppercase tracking-wider">
                  {pickLang(lang, { ru: 'Резервные коды', en: 'Backup Codes', by: 'Рэзервовыя коды', de: 'Backup-Codes', fr: 'Codes de secours', zh: '备用恢复码' })}
                </h5>
              </div>
              <span className="text-xs font-mono font-bold text-amber-400">
                {currentConfig.backupCodes.length} {pickLang(lang, { ru: 'осталось', en: 'remaining', by: 'засталося', de: 'übrig', fr: 'restants', zh: '剩余' })}
              </span>
            </div>

            <p className="text-xs text-white/50">
              {pickLang(lang, {
                ru: 'Используйте при отсутствии доступа к телефону или приложению.',
                en: 'Single-use codes if you lose access to your authenticator.',
                by: 'Выкарыстоўвайце пры адсутнасці доступу да тэлефона або праграмы.',
                de: 'Einmal-Codes, falls Sie keinen Zugriff auf den Authenticator haben.',
                fr: 'Codes à usage unique en cas de perte d’accès à votre application.',
                zh: '无法访问手机或验证器时可用作一次性登录凭证。'
              })}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => setShowBackupCodes(!showBackupCodes)}
                className="px-3 py-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Eye size={13} />
                <span>
                  {showBackupCodes
                    ? pickLang(lang, { ru: 'Скрыть коды', en: 'Hide codes', by: 'Схаваць коды', de: 'Codes verbergen', fr: 'Masquer les codes', zh: '隐藏恢复码' })
                    : pickLang(lang, { ru: 'Показать коды', en: 'View codes', by: 'Паказаць коды', de: 'Codes anzeigen', fr: 'Voir les codes', zh: '查看恢复码' })}
                </span>
              </button>

              <button
                onClick={handleDownloadBackupCodes}
                className="px-3 py-2 bg-white/5 hover:bg-white/10 text-white/80 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Download size={13} />
                <span>{pickLang(lang, { ru: 'Скачать .txt', en: 'Download .txt', by: 'Спампаваць .txt', de: '.txt laden', fr: 'Télécharger .txt', zh: '下载 .txt' })}</span>
              </button>
            </div>

            {showBackupCodes && (
              <div className="mt-3 space-y-2 pt-2 border-t border-[#3d2b4f]/60">
                <div className="grid grid-cols-2 gap-1.5">
                  {currentConfig.backupCodes.map((c, i) => (
                    <div key={i} className="p-1.5 bg-[#0e0a16] border border-[#3d2b4f]/40 rounded-lg text-center font-mono text-xs font-bold text-amber-300">
                      {c}
                    </div>
                  ))}
                </div>
                <button
                  onClick={handleCopyBackupCodes}
                  className="w-full py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy size={12} />
                  <span>{pickLang(lang, { ru: 'Скопировать все', en: 'Copy All', by: 'Скапіраваць усе', de: 'Alle kopieren', fr: 'Tout copier', zh: '全部复制' })}</span>
                </button>
              </div>
            )}
          </div>

          {/* Test Authenticator Code Tool */}
          <div className="p-5 rounded-2xl bg-[#1c152a] border border-[#3d2b4f] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-400" />
                <h5 className="text-xs font-black text-white uppercase tracking-wider">
                  {pickLang(lang, {
                    ru: 'Тестирование Синхронизации',
                    en: 'Test Synchronicity',
                    by: 'Тэставанне Сінхранізацыі',
                    de: 'Synchronisierung testen',
                    fr: 'Tester la synchronisation',
                    zh: '测试同步状态'
                  })}
                </h5>
              </div>
              <span className="text-[10px] font-mono text-white/40">{secondsRemaining}s</span>
            </div>

            <p className="text-xs text-white/50">
              {pickLang(lang, {
                ru: 'Проверьте, совпадает ли код из приложения прямо сейчас.',
                en: 'Verify if your phone is currently generating valid codes.',
                by: 'Праверце, ці супадае код з праграмы прама зараз.',
                de: 'Prüfen Sie, ob Ihr Gerät aktuell gültige Codes generiert.',
                fr: 'Vérifiez si votre téléphone génère des codes valides.',
                zh: '验证您手机上的验证器当前是否生成有效代码。'
              })}
            </p>

            <form onSubmit={handleTestActiveCode} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={testCodeInput}
                  onChange={(e) => {
                    setTestCodeInput(e.target.value.replace(/\D/g, ''));
                    setTestResult(null);
                  }}
                  placeholder="000000"
                  className="w-28 py-2 px-3 bg-[#0e0a16] border border-purple-500/40 focus:border-[#ff4d4d] rounded-xl text-center font-mono text-sm font-bold text-white outline-none tracking-widest"
                />
                <button
                  type="submit"
                  disabled={testCodeInput.length !== 6}
                  className="flex-1 py-2 px-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 size={13} />
                  <span>{pickLang(lang, { ru: 'Проверить код', en: 'Test Code', by: 'Праверыць код', de: 'Code testen', fr: 'Tester le code', zh: '测试验证码' })}</span>
                </button>
              </div>

              {testResult && (
                <div className={`p-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                  testResult.success
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-red-500/20 text-red-300 border border-red-500/30'
                }`}>
                  {testResult.success ? <Check size={13} /> : <AlertTriangle size={13} />}
                  <span>{testResult.message}</span>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

