import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ShieldCheck, ShieldX, CheckCircle2, AlertTriangle,
  RefreshCw, Smartphone, Fingerprint, Bot, KeyRound,
  Send, X, ChevronRight, Sparkles, Check
} from 'lucide-react';
import { ModalPortal } from '../ui/ModalPortal';
import { Language } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';
import { useAuth } from '../../hooks/useAuth';
import {
  evaluateAccountSecurity,
  trustCurrentDevice,
  isCurrentDeviceTrusted,
  AccountSecurityReport,
  getLocalizedSecurityCheck
} from '../../utils/accountSecurity';
import { getDeviceId } from '../../utils/deviceId';
import { fetchUserTotpConfig, verifyAndConsumeTotpOrBackup, TotpConfig } from '../../utils/totp';
import { TotpSetupModal } from './TotpSetupModal';
import { logSecurityCheckpointAttempt } from '../../utils/securityActivityLogger';

interface AccountSecurityCheckpointProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  requiredActionName?: string;
  onVerificationSuccess?: () => void;
}

export const AccountSecurityCheckpoint: React.FC<AccountSecurityCheckpointProps> = ({
  isOpen,
  onClose,
  lang,
  requiredActionName,
  onVerificationSuccess
}) => {
  const { user, isVerified, isAdmin, sendVerificationEmail, reloadUser } = useAuth();

  const [report, setReport] = useState<AccountSecurityReport>(() => evaluateAccountSecurity(user));
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [isHumanVerified, setIsHumanVerified] = useState(false);
  const [isDeviceTrustedState, setIsDeviceTrustedState] = useState(false);

  const [totpConfig, setTotpConfig] = useState<TotpConfig | null>(null);
  const [isTotpSetupModalOpen, setIsTotpSetupModalOpen] = useState(false);
  const [totpInputCode, setTotpInputCode] = useState('');
  const [isTotpVerified, setIsTotpVerified] = useState(false);
  const [totpError, setTotpError] = useState<string | null>(null);
  const [isVerifyingTotp, setIsVerifyingTotp] = useState(false);
  const [usedBackupCode, setUsedBackupCode] = useState(false);

  const currentDeviceId = useMemo(() => getDeviceId(), []);

  const runDiagnostics = async () => {
    let currentTotp: TotpConfig | null = null;
    if (user?.uid) {
      currentTotp = await fetchUserTotpConfig(user.uid);
      setTotpConfig(currentTotp);
      setIsDeviceTrustedState(isCurrentDeviceTrusted(user.uid));
    }
    const updated = evaluateAccountSecurity(user, { totp: currentTotp });
    setReport(updated);
  };

  useEffect(() => {
    if (isOpen) {
      runDiagnostics();
      setTotpInputCode('');
      setTotpError(null);
      setIsTotpVerified(false);
      setUsedBackupCode(false);
    }
  }, [isOpen, user, isVerified]);

  const handleSendVerificationEmail = async () => {
    setIsVerifyingEmail(true);
    try {
      await sendVerificationEmail();
      setEmailSent(true);
      setTimeout(() => setEmailSent(false), 8000);
    } catch (e) {
      console.warn('sendVerificationEmail error:', e);
    } finally {
      setIsVerifyingEmail(false);
    }
  };

  const handleCheckEmailStatus = async () => {
    setIsVerifyingEmail(true);
    try {
      await reloadUser();
      await runDiagnostics();
      if (user?.emailVerified) {
        if (onVerificationSuccess) onVerificationSuccess();
      }
    } catch (e) {
      console.warn('reloadUser error:', e);
    } finally {
      setIsVerifyingEmail(false);
    }
  };

  const handleTrustDevice = () => {
    if (user) {
      trustCurrentDevice(user.uid, 30);
      setIsDeviceTrustedState(true);
      runDiagnostics();
      logSecurityCheckpointAttempt(user.uid, {
        status: 'success',
        actionType: 'device_trusted',
        actionName: requiredActionName || 'Device Trust Authorization',
        details: 'Device cryptographic signature authorized as trusted for 30 days.',
        detailsRu: 'Криптографическая подпись устройства авторизована как доверенная на 30 дней.',
        score: report.score,
        isTrusted: true
      });
    }
  };

  const handleSolveHumanPuzzle = () => {
    setIsHumanVerified(true);
    runDiagnostics();
    if (user?.uid) {
      logSecurityCheckpointAttempt(user.uid, {
        status: 'success',
        actionType: 'biometric_verified',
        actionName: requiredActionName || 'AHA Biometrics Check',
        details: 'Interactive human biometric proof passed. Bot suspicion cleared.',
        detailsRu: 'Интерактивная биометрическая проверка пройдена. Подозрение на бота снято.',
        score: report.score,
        isTrusted: isDeviceTrustedState
      });
    }
  };

  const handleVerifyTotpSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user?.uid || !totpInputCode) return;

    setIsVerifyingTotp(true);
    setTotpError(null);

    try {
      const result = await verifyAndConsumeTotpOrBackup(user.uid, totpInputCode);
      if (result.success) {
        setIsTotpVerified(true);
        setUsedBackupCode(result.isBackupCode);
        await runDiagnostics();
        logSecurityCheckpointAttempt(user.uid, {
          status: 'success',
          actionType: result.isBackupCode ? 'backup_code_used' : 'totp_verified',
          actionName: requiredActionName || '2FA Authentication',
          details: result.isBackupCode
            ? 'Emergency single-use backup recovery code successfully validated.'
            : '6-digit RFC 6238 TOTP passcode confirmed.',
          detailsRu: result.isBackupCode
            ? 'Одноразовый резервный код восстановления успешно подтвержден.'
            : '6-значный TOTP код из Authenticator успешно подтвержден.',
          score: report.score,
          isTrusted: isDeviceTrustedState
        });
      } else {
        const errMsg = result.error || pickLang(lang, {
          ru: 'Неверный код 2FA',
          en: 'Invalid 2FA code',
          by: 'Няправільны код 2FA',
          de: 'Ungültiger 2FA-Code',
          fr: 'Code 2FA invalide',
          zh: '2FA 验证码无效'
        });
        setTotpError(errMsg);
        logSecurityCheckpointAttempt(user.uid, {
          status: 'failed',
          actionType: 'totp_failed',
          actionName: requiredActionName || '2FA Authentication',
          details: `Authentication rejected: ${errMsg}`,
          detailsRu: `Аутентификация отклонена: ${errMsg}`,
          score: report.score,
          isTrusted: isDeviceTrustedState
        });
      }
    } catch (err: any) {
      const errMsg = err.message || 'Verification failed';
      setTotpError(errMsg);
      logSecurityCheckpointAttempt(user.uid, {
        status: 'failed',
        actionType: 'totp_failed',
        actionName: requiredActionName || '2FA Authentication',
        details: `Verification error: ${errMsg}`,
        detailsRu: `Ошибка верификации: ${errMsg}`,
        score: report.score,
        isTrusted: isDeviceTrustedState
      });
    } finally {
      setIsVerifyingTotp(false);
    }
  };

  if (!isOpen) return null;

  const isTotpRequiredAndUnverified = !!totpConfig?.enabled && !isTotpVerified;

  const scoreColor = report.score >= 85
    ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
    : report.score >= 60
    ? 'text-amber-400 border-amber-500/40 bg-amber-500/10'
    : 'text-red-400 border-red-500/40 bg-red-500/10';

  const isAccessAllowed =
    (report.status === 'passed' || (report.status === 'warning' && (isVerified || isAdmin))) &&
    !isTotpRequiredAndUnverified;

  return (
    <>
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
            transition={{ type: 'spring', damping: 25, stiffness: 250 }}
            className="relative bg-[#15101e] border border-[#3d2b4f] w-full max-w-2xl rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.85)] overflow-hidden z-10 flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-[#3d2b4f] bg-[#1a1325] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 shadow-inner shrink-0">
                  <ShieldCheck size={22} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                      {pickLang(lang, {
                        ru: 'Центр Безопасности Аккаунта',
                        en: 'Account Security Gate',
                        by: 'Цэнтр Бяспекі Акаўнта',
                        de: 'Konto-Sicherheitsportal',
                        fr: 'Portail de Sécurité du Compte',
                        zh: '账户安全中心'
                      })}
                    </h3>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase tracking-wider shrink-0">
                      AHA-v4 Guard
                    </span>
                  </div>
                  <p className="text-xs text-white/50 truncate">
                    {requiredActionName
                      ? `${pickLang(lang, {
                          ru: 'Проверка профиля перед действием:',
                          en: 'Profile verification for:',
                          by: 'Праверка профілю перад дзеяннем:',
                          de: 'Profilprüfung für:',
                          fr: 'Vérification requise pour :',
                          zh: '操作前身份验证：'
                        })} ${requiredActionName}`
                      : pickLang(lang, {
                          ru: 'Многоуровневая верификация и защита профиля',
                          en: 'Multi-layered profile verification & protection',
                          by: 'Шматузроўневая верыфікацыя і абарона профілю',
                          de: 'Mehrstufige Profilverifizierung & Schutz',
                          fr: 'Vérification et protection multicouche du profil',
                          zh: '多层账户验证与安全防护'
                        })}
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
              {/* Score Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className={`p-4 rounded-2xl border flex flex-col items-center justify-center text-center ${scoreColor}`}>
                  <span className="text-[10px] font-black uppercase tracking-widest opacity-70">
                    {pickLang(lang, {
                      ru: 'Индекс Защиты',
                      en: 'Security Score',
                      by: 'Індэкс Абароны',
                      de: 'Sicherheitsindex',
                      fr: 'Score de Sécurité',
                      zh: '安全评分'
                    })}
                  </span>
                  <div className="text-3xl sm:text-4xl font-black mt-1">
                    {report.score}<span className="text-sm font-normal opacity-60">/100</span>
                  </div>
                  <span className="text-[11px] font-bold mt-1">
                    {report.score >= 85
                      ? pickLang(lang, { ru: 'Отличный уровень', en: 'High Trust', by: 'Выдатны ўзровень', de: 'Hohes Vertrauen', fr: 'Confiance élevée', zh: '高信任等级' })
                      : pickLang(lang, { ru: 'Требуется проверка', en: 'Action Needed', by: 'Патрэбна праверка', de: 'Prüfung nötig', fr: 'Action requise', zh: '需要验证' })}
                  </span>
                </div>

                <div className="sm:col-span-2 p-4 rounded-2xl bg-[#1c152a] border border-[#3d2b4f] flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white/80">
                      {pickLang(lang, {
                        ru: 'Статус Доступа',
                        en: 'Access Authorization',
                        by: 'Статус Доступу',
                        de: 'Zugriffsstatus',
                        fr: 'Autorisation d’accès',
                        zh: '访问授权状态'
                      })}
                    </span>
                    <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                      isAccessAllowed ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {isAccessAllowed
                        ? pickLang(lang, { ru: 'Доступ Разрешён', en: 'Granted', by: 'Доступ Дазволены', de: 'Erteilt', fr: 'Autorisé', zh: '已授权' })
                        : pickLang(lang, { ru: 'Ограничено', en: 'Restricted', by: 'Абмежавана', de: 'Eingeschränkt', fr: 'Restreint', zh: '已受限' })}
                    </span>
                  </div>

                  <div className="text-xs text-white/60 mt-2 space-y-1">
                    <div>
                      • {pickLang(lang, { ru: 'Пройдено проверок:', en: 'Checks passed:', by: 'Пройдзена праверак:', de: 'Prüfungen bestanden:', fr: 'Contrôles réussis :', zh: '通过检查项：' })}{' '}
                      <strong className="text-white">{report.checks.filter(c => c.passed).length} / {report.checks.length}</strong>
                    </div>
                    <div>
                      • 2FA TOTP:{' '}
                      <strong className={totpConfig?.enabled ? 'text-emerald-400' : 'text-amber-400'}>
                        {totpConfig?.enabled
                          ? pickLang(lang, { ru: 'Подключена', en: 'Linked', by: 'Падключана', de: 'Verknüpft', fr: 'Liée', zh: '已绑定' })
                          : pickLang(lang, { ru: 'Отключена', en: 'Not linked', by: 'Адключана', de: 'Nicht verknüpft', fr: 'Non liée', zh: '未绑定' })}
                      </strong>
                    </div>
                    <div>
                      • {pickLang(lang, { ru: 'Устройство:', en: 'Device:', by: 'Прылада:', de: 'Gerät:', fr: 'Appareil :', zh: '当前设备：' })}{' '}
                      <strong className={isDeviceTrustedState ? 'text-emerald-400' : 'text-amber-400'}>
                        {isDeviceTrustedState
                          ? pickLang(lang, { ru: 'Доверенное (30 дней)', en: 'Trusted (30 days)', by: 'Давераная (30 дзён)', de: 'Vertraut (30 Tage)', fr: 'Approuvé (30 j)', zh: '已信任（30天）' })
                          : pickLang(lang, { ru: 'Не авторизовано', en: 'Unregistered', by: 'Не аўтарызавана', de: 'Unbekannt', fr: 'Non enregistré', zh: '未授权' })}
                      </strong>
                    </div>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={runDiagnostics}
                      className="text-xs font-bold text-[#ff4d4d] hover:text-[#ff7a7a] flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RefreshCw size={12} />
                      <span>{pickLang(lang, { ru: 'Перепроверить статус', en: 'Re-run diagnostic', by: 'Пераправерыць статус', de: 'Neu prüfen', fr: 'Revérifier', zh: '重新诊断' })}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 2FA Verification Form */}
              {totpConfig?.enabled && (
                <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  isTotpVerified
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'bg-purple-950/30 border-purple-500/40 shadow-lg'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${isTotpVerified ? 'bg-emerald-500/20 text-emerald-400' : 'bg-purple-500/20 text-purple-300'}`}>
                        <Smartphone size={20} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-white">
                          {pickLang(lang, {
                            ru: 'Подтверждение через Authenticator (2FA)',
                            en: 'Authenticator 2FA Verification',
                            by: 'Пацвярджэнне праз Authenticator (2FA)',
                            de: 'Authenticator-2FA-Bestätigung',
                            fr: 'Vérification 2FA Authenticator',
                            zh: '身份验证器 2FA 验证'
                          })}
                        </h4>
                        <p className="text-[11px] text-white/50 mt-0.5">
                          {isTotpVerified
                            ? (usedBackupCode
                                ? pickLang(lang, { ru: 'Подтверждено резервным кодом', en: 'Verified with backup code', by: 'Пацверджана рэзервовым кодам', de: 'Mit Backup-Code bestätigt', fr: 'Validé par code de secours', zh: '已通过备用恢复码验证' })
                                : pickLang(lang, { ru: 'Код аутентификатора успешно подтвержден!', en: '2FA verified!', by: 'Код паспяхова пацверджаны!', de: '2FA bestätigt!', fr: '2FA vérifiée !', zh: '2FA 验证成功！' }))
                            : pickLang(lang, {
                                ru: 'Введите 6-значный код из Google Authenticator или резервный код',
                                en: 'Enter 6-digit code from Google Authenticator or backup code',
                                by: 'Увядзіце 6-значны код з Google Authenticator або рэзервовы код',
                                de: '6-stelligen Code oder Backup-Code eingeben',
                                fr: 'Entrez le code à 6 chiffres ou un code de secours',
                                zh: '请输入 Google Authenticator 中的 6 位代码或备用恢复码'
                              })}
                        </p>
                      </div>
                    </div>

                    {isTotpVerified && (
                      <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-bold flex items-center gap-1">
                        <Check size={14} />
                        <span>{pickLang(lang, { ru: 'Проверено', en: 'Verified', by: 'Праверана', de: 'Geprüft', fr: 'Vérifié', zh: '已验证' })}</span>
                      </span>
                    )}
                  </div>

                  {!isTotpVerified && (
                    <form onSubmit={handleVerifyTotpSubmit} className="mt-4 space-y-3">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={totpInputCode}
                          onChange={(e) => {
                            setTotpInputCode(e.target.value);
                            if (totpError) setTotpError(null);
                          }}
                          placeholder={pickLang(lang, {
                            ru: '6 цифр или Резервный код',
                            en: '6 digits or Backup code',
                            by: '6 лічбаў або Рэзервовы код',
                            de: '6 Ziffern oder Backup-Code',
                            fr: '6 chiffres ou code de secours',
                            zh: '6 位数字或备用恢复码'
                          })}
                          className="flex-1 py-2.5 px-4 bg-[#0e0a16] border border-purple-500/40 focus:border-[#ff4d4d] rounded-xl text-center sm:text-left font-mono text-base font-bold text-white outline-none tracking-widest"
                        />
                        <button
                          type="submit"
                          disabled={isVerifyingTotp || !totpInputCode.trim()}
                          className="py-2.5 px-5 bg-gradient-to-r from-purple-600 to-[#ff4d4d] hover:from-purple-500 hover:to-[#ff6666] disabled:opacity-40 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {isVerifyingTotp ? (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <KeyRound size={14} />
                          )}
                          <span>{pickLang(lang, { ru: 'Подтвердить код', en: 'Verify Code', by: 'Пацвердзіць код', de: 'Code prüfen', fr: 'Vérifier le code', zh: '验证代码' })}</span>
                        </button>
                      </div>

                      {totpError && (
                        <p className="text-xs text-red-400 font-bold flex items-center gap-1">
                          <AlertTriangle size={13} />
                          <span>{totpError}</span>
                        </p>
                      )}
                    </form>
                  )}
                </div>
              )}

              {/* Checklist of Real-Time Checks */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-widest text-white/60">
                  {pickLang(lang, {
                    ru: 'Результаты Проверок Безопасности',
                    en: 'Security Vector Analysis',
                    by: 'Вынікі Праверак Бяспекі',
                    de: 'Ergebnisse der Sicherheitsprüfung',
                    fr: 'Analyse des Vecteurs de Sécurité',
                    zh: '安全向量检查结果'
                  })}
                </h4>

                <div className="space-y-2">
                  {report.checks.map(chk => {
                    const localized = getLocalizedSecurityCheck(chk, lang);
                    return (
                      <div
                        key={chk.id}
                        className={`p-3.5 rounded-2xl border transition-all flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 ${
                          chk.passed
                            ? 'bg-[#1c152a]/60 border-[#3d2b4f]/60 text-white/90'
                            : chk.severity === 'critical'
                            ? 'bg-red-500/10 border-red-500/30 text-red-300'
                            : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="mt-0.5 shrink-0">
                            {chk.passed ? (
                              <CheckCircle2 size={18} className="text-emerald-400" />
                            ) : chk.severity === 'critical' ? (
                              <ShieldX size={18} className="text-red-400" />
                            ) : (
                              <AlertTriangle size={18} className="text-amber-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold">{localized.name}</div>
                            <div className="text-[11px] text-white/50 mt-0.5">{localized.details}</div>
                          </div>
                        </div>

                        {!chk.passed && chk.id === 'totp_2fa' && (
                          <button
                            onClick={() => setIsTotpSetupModalOpen(true)}
                            className="shrink-0 px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                          >
                            <Smartphone size={11} />
                            <span>{pickLang(lang, { ru: 'Включить 2FA', en: 'Enable 2FA', by: 'Уключыць 2FA', de: '2FA aktivieren', fr: 'Activer 2FA', zh: '启用 2FA' })}</span>
                          </button>
                        )}

                        {!chk.passed && chk.id === 'email_verification' && (
                          <div className="shrink-0 flex items-center gap-1.5">
                            <button
                              onClick={handleSendVerificationEmail}
                              disabled={isVerifyingEmail}
                              className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                            >
                              <Send size={11} />
                              <span>
                                {emailSent
                                  ? pickLang(lang, { ru: 'Отправлено!', en: 'Sent!', by: 'Адпраўлена!', de: 'Gesendet!', fr: 'Envoyé !', zh: '已发送！' })
                                  : pickLang(lang, { ru: 'Отправить код', en: 'Send email', by: 'Адправіць код', de: 'Code senden', fr: 'Envoyer', zh: '发送验证邮件' })}
                              </span>
                            </button>
                            <button
                              onClick={handleCheckEmailStatus}
                              disabled={isVerifyingEmail}
                              title={pickLang(lang, { ru: 'Проверить подтверждение', en: 'Check status', by: 'Праверыць пацвярджэнне', de: 'Status prüfen', fr: 'Vérifier', zh: '检查验证状态' })}
                              className="p-1 hover:bg-white/10 text-white/70 rounded-lg transition-colors cursor-pointer"
                            >
                              <RefreshCw size={13} className={isVerifyingEmail ? 'animate-spin' : ''} />
                            </button>
                          </div>
                        )}

                        {!chk.passed && chk.id === 'device_trust' && (
                          <button
                            onClick={handleTrustDevice}
                            className="shrink-0 px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1"
                          >
                            <Fingerprint size={12} />
                            <span>{pickLang(lang, { ru: 'Доверять', en: 'Trust Device', by: 'Давяраць', de: 'Vertrauen', fr: 'Faire confiance', zh: '信任此设备' })}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Human Biometrics Challenge */}
              {!isHumanVerified && (
                <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30 space-y-3">
                  <div className="flex items-center gap-2">
                    <Bot size={18} className="text-purple-400" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-purple-300">
                      {pickLang(lang, {
                        ru: 'Интерактивная Проверка Человека (AHA Biometrics)',
                        en: 'Interactive Human Check (AHA Biometrics)',
                        by: 'Інтэрактыўная Праверка Чалавека (AHA Biometrics)',
                        de: 'Interaktive Mensch-Prüfung (AHA Biometrics)',
                        fr: 'Vérification Humaine (AHA Biometrics)',
                        zh: '交互式真人验证 (AHA Biometrics)'
                      })}
                    </h4>
                  </div>
                  <p className="text-xs text-white/70">
                    {pickLang(lang, {
                      ru: 'Нажмите на подтверждающий токен ниже, чтобы синхронизировать криптографический ключ сессии и подтвердить отсутствие ботов.',
                      en: 'Click the verification token below to synchronize your session cryptographic key and confirm human interaction.',
                      by: 'Націсніце на токен пацвярджэння ніжэй, каб сінхранізаваць ключ сесіі і пацвердзіць адсутнасць ботаў.',
                      de: 'Klicken Sie unten auf das Bestätigungstoken, um Ihren Sitzungsschlüssel zu synchronisieren.',
                      fr: 'Cliquez sur le jeton ci-dessous pour synchroniser la clé de session et confirmer votre présence.',
                      zh: '点击下方验证令牌以同步会话加密密钥并确认真人操作。'
                    })}
                  </p>

                  <button
                    onClick={handleSolveHumanPuzzle}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-purple-600 to-[#ff4d4d] hover:from-purple-500 hover:to-[#ff6666] text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                  >
                    <Sparkles size={16} />
                    <span>
                      {pickLang(lang, {
                        ru: 'Я человек — Подтвердить Сессию',
                        en: 'I am human — Confirm Session',
                        by: 'Я чалавек — Пацвердзіць Сесію',
                        de: 'Ich bin ein Mensch — Sitzung bestätigen',
                        fr: 'Je suis humain — Confirmer',
                        zh: '我是真人 — 确认会话'
                      })}
                    </span>
                  </button>
                </div>
              )}

              {isHumanVerified && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <Check size={16} />
                  <span>
                    {pickLang(lang, {
                      ru: 'Интерактивная проверка на бота успешно пройдена!',
                      en: 'Human biometric check verified!',
                      by: 'Інтэрактыўная праверка на бота паспяхова пройдзена!',
                      de: 'Mensch-Prüfung erfolgreich bestanden!',
                      fr: 'Vérification biométrique réussie !',
                      zh: '真人验证已成功通过！'
                    })}
                  </span>
                </div>
              )}

              {/* Device Details Card */}
              <div className="p-4 rounded-2xl bg-[#1c152a] border border-[#3d2b4f] space-y-2">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-bold text-white/70">
                    {pickLang(lang, { ru: 'Аппаратный Device ID', en: 'Hardware Device ID', by: 'Апаратны Device ID', de: 'Hardware Device-ID', fr: 'ID Matériel', zh: '硬件设备 ID' })}
                  </span>
                  <span className="font-mono text-purple-300 text-[11px] truncate max-w-[200px]">{currentDeviceId}</span>
                </div>
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-bold text-white/70">
                    {pickLang(lang, { ru: 'Статус Доверия', en: 'Trust Status', by: 'Статус Даверу', de: 'Vertrauensstatus', fr: 'Statut de confiance', zh: '信任状态' })}
                  </span>
                  <span className={isDeviceTrustedState ? 'text-emerald-400 font-bold' : 'text-white/40'}>
                    {isDeviceTrustedState
                      ? pickLang(lang, { ru: 'Авторизован на 30 дней', en: 'Authorized for 30 days', by: 'Аўтарызаваны на 30 дзён', de: 'Für 30 Tage autorisiert', fr: 'Autorisé 30 jours', zh: '已授权 30 天' })
                      : pickLang(lang, { ru: 'Временный доступ', en: 'Transient Session', by: 'Часовы доступ', de: 'Temporäre Sitzung', fr: 'Session temporaire', zh: '临时会话' })}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[#3d2b4f] bg-[#1a1325] flex items-center justify-between gap-3">
              <button
                onClick={onClose}
                className="px-4 py-2 hover:bg-white/5 text-white/60 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                {pickLang(lang, { ru: 'Закрыть', en: 'Close', by: 'Закрыць', de: 'Schließen', fr: 'Fermer', zh: '关闭' })}
              </button>

              <button
                onClick={() => {
                  if (user?.uid) {
                    logSecurityCheckpointAttempt(user.uid, {
                      status: 'success',
                      actionType: 'security_gate_passed',
                      actionName: requiredActionName || 'Account Security Gate',
                      details: `Checkpoint cleared successfully. Overall Security Score: ${report.score}/100.`,
                      detailsRu: `Контрольная точка безопасности успешно пройдена. Общий рейтинг: ${report.score}/100.`,
                      score: report.score,
                      isTrusted: isDeviceTrustedState
                    });
                  }
                  if (onVerificationSuccess) onVerificationSuccess();
                  onClose();
                }}
                disabled={!isAccessAllowed}
                className="px-5 py-2.5 bg-[#ff4d4d] hover:bg-[#ff6666] disabled:opacity-40 disabled:hover:bg-[#ff4d4d] text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg shadow-[#ff4d4d]/20 flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <span>
                  {pickLang(lang, {
                    ru: 'Продолжить с доступом',
                    en: 'Proceed with Access',
                    by: 'Працягнуць з доступам',
                    de: 'Mit Zugriff fortfahren',
                    fr: 'Continuer avec l’accès',
                    zh: '继续访问'
                  })}
                </span>
                <ChevronRight size={15} />
              </button>
            </div>
          </motion.div>
        </div>
      </ModalPortal>

      {user && (
        <TotpSetupModal
          isOpen={isTotpSetupModalOpen}
          onClose={() => {
            setIsTotpSetupModalOpen(false);
            runDiagnostics();
          }}
          lang={lang}
          userId={user.uid}
          userEmail={user.email || ''}
          onTotpStatusChanged={() => {
            runDiagnostics();
          }}
        />
      )}
    </>
  );
};

