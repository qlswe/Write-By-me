import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Mail, Lock, LogIn, UserPlus, User, Sparkles, Palette, MessageSquare, RefreshCw, ShieldAlert, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Language, translations } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';
import { getHumanFriendlyError } from '../../utils/authErrors';
import { ModalPortal } from './ModalPortal';
import { isDisposableEmail, evaluatePasswordStrength, checkRateLimitStatus } from '../../utils/accountSecurity';

interface EmailLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

const AVATAR_SEEDS = ['Cyber-AHI', 'Neon-Bot', 'Kuru-Fan', 'Radio-DJ', 'Tokyo-Drift', 'Synth-Wave', 'Pixel-Cat', 'Vibe-Lord'];
const TAG_COLORS = [
  { name: 'Red', color: '#ff4d4d' },
  { name: 'Purple', color: '#a855f7' },
  { name: 'Blue', color: '#3b82f6' },
  { name: 'Green', color: '#22c55e' },
  { name: 'Gold', color: '#eab308' },
  { name: 'Pink', color: '#ec4899' },
  { name: 'Cyan', color: '#06b6d4' }
];

export const EmailLoginModal: React.FC<EmailLoginModalProps> = ({ isOpen, onClose, lang }) => {
  const t = translations[lang] as any;
  const { loginWithEmail, registerWithEmail, isLoggingIn, sendPasswordReset } = useAuth();

  const [isRegistering, setIsRegistering] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatarSeed, setAvatarSeed] = useState('Cyber-AHI');
  const [tagColor, setTagColor] = useState('#ff4d4d');
  const [statusMessage, setStatusMessage] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const photoURL = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(avatarSeed)}`;

  const isEmailDisposable = useMemo(() => {
    return isDisposableEmail(email);
  }, [email]);

  const passwordStrength = useMemo(() => {
    if (!password) return null;
    return evaluatePasswordStrength(password);
  }, [password]);

  const rateLimitState = useMemo(() => {
    if (!email) return null;
    return checkRateLimitStatus(email);
  }, [email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (isResetting) {
      if (!email) {
        setError(pickLang(lang, {
          ru: 'Пожалуйста, введите ваш email.',
          en: 'Please enter your email.',
          by: 'Калі ласка, увядзіце ваш email.',
          de: 'Bitte geben Sie Ihre E-Mail-Adresse ein.',
          fr: 'Veuillez saisir votre e-mail.',
          zh: '请输入您的电子邮箱。',
        }));
        return;
      }
      try {
        await sendPasswordReset(email);
        setSuccessMessage(pickLang(lang, {
          ru: 'Инструкции по восстановлению отправлены на вашу почту!',
          en: 'Reset instructions sent to your email!',
          by: 'Інструкцыі па аднаўленні адпраўлены на вашу пошту!',
          de: 'Anweisungen zum Zurücksetzen wurden gesendet!',
          fr: 'Instructions de réinitialisation envoyées par e-mail !',
          zh: '重置说明已发送至您的邮箱！',
        }));
        setTimeout(() => {
          setIsResetting(false);
          setSuccessMessage(null);
        }, 5000);
      } catch (err: any) {
        setError(getHumanFriendlyError(err, lang));
      }
      return;
    }

    if (!email || !password) {
      setError(t.errorMissingFields || 'Please fill in all fields.');
      return;
    }

    try {
      if (isRegistering) {
        await registerWithEmail(email, password, {
          displayName: displayName.trim() || email.split('@')[0],
          photoURL,
          tagColor,
          statusMessage: statusMessage.trim() || pickLang(lang, {
            ru: 'Слушаю AHI Radio 📻',
            en: 'Listening to AHI Radio 📻',
            by: 'Слухаю AHI Radio 📻',
            de: 'Hört AHI Radio 📻',
            fr: 'Écoute AHI Radio 📻',
            zh: '正在收听 AHI Radio 📻',
          }),
          bio: bio.trim()
        });
      } else {
        await loginWithEmail(email, password);
      }
      onClose();
      // Reset state on close
      setEmail('');
      setPassword('');
      setDisplayName('');
      setBio('');
      setStatusMessage('');
      setIsRegistering(false);
      setIsResetting(false);
    } catch (err: any) {
      setError(getHumanFriendlyError(err, lang));
    }
  };

  const toggleMode = () => {
    setIsRegistering(!isRegistering);
    setIsResetting(false);
    setError(null);
    setSuccessMessage(null);
  };

  const randomizeAvatar = () => {
    const randomSeed = `AHI-${Math.floor(Math.random() * 99999)}`;
    setAvatarSeed(randomSeed);
  };

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <AnimatePresence>
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="glass-modal border border-white/15 w-full max-w-lg rounded-3xl shadow-[0_0_60px_rgba(0,0,0,0.75)] relative z-10 max-h-[90vh] flex flex-col overflow-hidden"
          >
          {/* Header */}
          <div className="p-6 border-b border-white/10 flex justify-between items-center glass-panel shrink-0">
            <h2 className="text-xl font-black uppercase tracking-widest text-[#ff4d4d] flex items-center gap-2">
              {isRegistering ? <UserPlus size={24} /> : <Mail size={24} />}
              {isResetting
                ? pickLang(lang, { ru: 'Сброс пароля', en: 'Reset Password', by: 'Скід пароля', de: 'Passwort zurücksetzen', fr: 'Réinitialiser le mot de passe', zh: '重置密码' })
                : isRegistering
                  ? pickLang(lang, { ru: 'РЕГИСТРАЦИЯ И КАСТОМИЗАЦИЯ', en: 'SIGN UP & CUSTOMIZE', by: 'РЭГІСТРАЦЫЯ І КАСТАМІЗАЦЫЯ', de: 'REGISTRIERUNG & ANPASSUNG', fr: 'INSCRIPTION & PERSONNALISATION', zh: '注册与个性化' })
                  : (t.headerLoginEmail || 'Login with Email')
              }
            </h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-[#3d2b4f] rounded-lg transition-colors text-gray-400 hover:text-white cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
            {error && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-xl text-sm font-semibold">
                {error}
              </div>
            )}

            {successMessage && (
              <div className="bg-green-500/10 border border-green-500/50 text-green-400 p-3 rounded-xl text-sm font-semibold">
                {successMessage}
              </div>
            )}

            {/* EMAIL & PASSWORD FIELDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center justify-between">
                  <span>Email <span className="text-red-400">*</span></span>
                  {email && !isEmailDisposable && (
                    <span className="text-[10px] text-emerald-400 font-normal flex items-center gap-1">
                      <ShieldCheck size={11} /> {pickLang(lang, { ru: 'Корректный', en: 'Valid', by: 'Карэктны', de: 'Gültig', fr: 'Valide', zh: '有效' })}
                    </span>
                  )}
                </label>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
                    <Mail size={18} />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoggingIn}
                    className={`w-full bg-[#0d0b14] border rounded-xl py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none transition-colors ${
                      isEmailDisposable ? 'border-red-500/80 focus:border-red-400' : 'border-[#3d2b4f] focus:border-[#ff4d4d]'
                    }`}
                    placeholder="name@example.com"
                    required
                  />
                </div>
                {isEmailDisposable && (
                  <p className="text-[11px] text-red-400 flex items-center gap-1 mt-1 leading-tight font-medium">
                    <ShieldAlert size={12} className="shrink-0" />
                    <span>
                      {pickLang(lang, {
                        ru: 'Временные / одноразовые email запрещены!',
                        en: 'Disposable email domains are blocked!',
                        by: 'Часовыя / аднаразовыя email забаронены!',
                        de: 'Wegwerf-E-Mail-Domains sind gesperrt!',
                        fr: 'Les e-mails jetables sont bloqués !',
                        zh: '禁止使用临时/一次性邮箱！',
                      })}
                    </span>
                  </p>
                )}
                {rateLimitState?.isLocked && (
                  <p className="text-[11px] text-amber-400 flex items-center gap-1 mt-1 leading-tight font-medium">
                    <AlertCircle size={12} className="shrink-0" />
                    <span>
                      {pickLang(lang, {
                        ru: `Вход временно заблокирован (${rateLimitState.remainingSeconds}с)`,
                        en: `Rate limited (${rateLimitState.remainingSeconds}s)`,
                        by: `Уваход часова заблакаваны (${rateLimitState.remainingSeconds}с)`,
                        de: `Anmeldung vorübergehend gesperrt (${rateLimitState.remainingSeconds}s)`,
                        fr: `Connexion temporairement limitée (${rateLimitState.remainingSeconds}s)`,
                        zh: `登录请求过于频繁 (${rateLimitState.remainingSeconds}秒)`,
                      })}
                    </span>
                  </p>
                )}
              </div>

              {!isResetting && (
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                      {t.password || "Password"} <span className="text-red-400">*</span>
                    </label>
                    {!isRegistering && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsResetting(true);
                          setError(null);
                          setSuccessMessage(null);
                        }}
                        className="text-[11px] font-bold text-[#ff4d4d] hover:text-white transition-colors uppercase tracking-widest cursor-pointer"
                      >
                        {pickLang(lang, { ru: 'Забыли?', en: 'Forgot?', by: 'Забыліся?', de: 'Vergessen?', fr: 'Oublié ?', zh: '忘记密码？' })}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
                      <Lock size={18} />
                    </div>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isLoggingIn}
                      className="w-full bg-[#0d0b14] border border-[#3d2b4f] rounded-xl py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#ff4d4d] transition-colors"
                      placeholder="••••••••"
                      required={!isResetting}
                      minLength={6}
                    />
                  </div>

                  {/* Password Strength Meter when Registering */}
                  {isRegistering && password && passwordStrength && (
                    <div className="space-y-1 mt-1.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-white/60">
                          {pickLang(lang, passwordStrength.feedback)}
                        </span>
                        <span className={`font-black uppercase ${
                          passwordStrength.score >= 4 ? 'text-emerald-400' : passwordStrength.score >= 3 ? 'text-amber-400' : 'text-red-400'
                        }`}>
                          {passwordStrength.score >= 4
                            ? pickLang(lang, { ru: 'Надёжный', en: 'Strong', by: 'Надзейны', de: 'Stark', fr: 'Fort', zh: '强' })
                            : passwordStrength.score >= 3
                              ? pickLang(lang, { ru: 'Средний', en: 'Medium', by: 'Сярэдні', de: 'Mittel', fr: 'Moyen', zh: '中' })
                              : pickLang(lang, { ru: 'Слабый', en: 'Weak', by: 'Слабы', de: 'Schwach', fr: 'Faible', zh: '弱' })}
                        </span>
                      </div>
                      <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden flex gap-1">
                        {[1, 2, 3, 4, 5].map((lvl) => (
                          <div
                            key={lvl}
                            className={`h-full flex-1 rounded-full transition-all ${
                              lvl <= passwordStrength.score
                                ? (passwordStrength.score >= 4 ? 'bg-emerald-400' : passwordStrength.score >= 3 ? 'bg-amber-400' : 'bg-red-400')
                                : 'bg-transparent'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* FULL CUSTOMIZATION WHEN REGISTERING */}
            {isRegistering && (
              <div className="space-y-4 pt-3 border-t border-[#3d2b4f]/60">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                    <Sparkles size={16} className="text-[#ff4d4d]" />
                    {pickLang(lang, { ru: 'Кастомизация профиля', en: 'Profile Customization', by: 'Кастамізацыя профілю', de: 'Profilanpassung', fr: 'Personnalisation du profil', zh: '个人资料定制' })}
                  </span>
                  <span className="text-[10px] text-gray-500">
                    {pickLang(lang, { ru: 'Можно изменить позже', en: 'Can be changed anytime', by: 'Можна змяніць пазней', de: 'Jederzeit änderbar', fr: 'Modifiable à tout moment', zh: '随时可修改' })}
                  </span>
                </div>

                {/* Avatar Preview & Seed Selection */}
                <div className="flex items-center gap-4 bg-[#0d0b14] p-3 rounded-xl border border-[#3d2b4f]">
                  <img
                    src={photoURL}
                    alt="Avatar preview"
                    className="w-14 h-14 rounded-full bg-[#1c132c] border-2 shrink-0 object-cover"
                    style={{ borderColor: tagColor }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-gray-300 uppercase">
                        {pickLang(lang, { ru: 'Аватар (Кибер-Стиль)', en: 'Avatar (Cyber Style)', by: 'Аватар (Кібер-Стыль)', de: 'Avatar (Cyber-Stil)', fr: 'Avatar (Style Cyber)', zh: '头像（赛博风格）' })}
                      </label>
                      <button
                        type="button"
                        onClick={randomizeAvatar}
                        className="text-[11px] font-bold text-[#ff4d4d] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <RefreshCw size={13} /> {pickLang(lang, { ru: 'Случайный', en: 'Random', by: 'Выпадковы', de: 'Zufällig', fr: 'Aléatoire', zh: '随机' })}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {AVATAR_SEEDS.map((seed) => (
                        <button
                          key={seed}
                          type="button"
                          onClick={() => setAvatarSeed(seed)}
                          className={`text-[10px] px-2 py-1 rounded-md font-bold transition-all cursor-pointer ${
                            avatarSeed === seed
                              ? 'bg-[#ff4d4d] text-white shadow-md scale-105'
                              : 'bg-[#251c35] text-gray-300 hover:text-white'
                          }`}
                        >
                          {seed}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Display Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                    <User size={15} /> {pickLang(lang, { ru: 'Никнейм (Имя на сайте)', en: 'Display Name', by: 'Нікнэйм (Імя на сайце)', de: 'Anzeigename', fr: 'Nom affiché', zh: '昵称' })}
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={isLoggingIn}
                    maxLength={30}
                    className="w-full bg-[#0d0b14] border border-[#3d2b4f] rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#ff4d4d] transition-colors"
                    placeholder={pickLang(lang, { ru: 'Например: CyberDJ_99', en: 'e.g., CyberDJ_99', by: 'Напрыклад: CyberDJ_99', de: 'z. B. CyberDJ_99', fr: 'ex. : CyberDJ_99', zh: '例如：CyberDJ_99' })}
                  />
                </div>

                {/* Tag Color Swatches */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Palette size={15} /> {pickLang(lang, { ru: 'Цвет тега и обводки', en: 'Tag & Accent Color', by: 'Колер тэга і абводкі', de: 'Tag- & Akzentfarbe', fr: 'Couleur de badge', zh: '标签与边框颜色' })}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {TAG_COLORS.map((item) => (
                      <button
                        key={item.color}
                        type="button"
                        onClick={() => setTagColor(item.color)}
                        className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                          tagColor === item.color ? 'scale-125 border-white shadow-lg' : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: item.color }}
                        title={item.name}
                      />
                    ))}
                  </div>
                </div>

                {/* Status Message */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                    <MessageSquare size={15} /> {pickLang(lang, { ru: 'Статус (надпись в профиле)', en: 'Status Message', by: 'Статус (надпіс у профілі)', de: 'Statusnachricht', fr: 'Message de statut', zh: '状态签名' })}
                  </label>
                  <input
                    type="text"
                    value={statusMessage}
                    onChange={(e) => setStatusMessage(e.target.value)}
                    disabled={isLoggingIn}
                    maxLength={50}
                    className="w-full bg-[#0d0b14] border border-[#3d2b4f] rounded-xl py-2 px-4 text-white text-sm focus:outline-none focus:border-[#ff4d4d] transition-colors"
                    placeholder={pickLang(lang, { ru: 'Слушаю AHI Radio 📻', en: 'Listening to AHI Radio 📻', by: 'Слухаю AHI Radio 📻', de: 'Hört AHI Radio 📻', fr: 'Écoute AHI Radio 📻', zh: '正在收听 AHI Radio 📻' })}
                  />
                </div>

                {/* Bio */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                    {pickLang(lang, { ru: 'О себе (Био)', en: 'About Me (Bio)', by: 'Пра сябе (Бія)', de: 'Über mich (Bio)', fr: 'À propos de moi (Bio)', zh: '个人简介' })}
                  </label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    disabled={isLoggingIn}
                    rows={2}
                    maxLength={150}
                    className="w-full bg-[#0d0b14] border border-[#3d2b4f] rounded-xl py-2 px-4 text-white text-sm focus:outline-none focus:border-[#ff4d4d] transition-colors resize-none"
                    placeholder={pickLang(lang, { ru: 'Расскажите немного о себе или своих интересах...', en: 'Tell something about yourself...', by: 'Раскажыце крыху пра сябе ці свае інтарэсы...', de: 'Erzählen Sie etwas über sich...', fr: 'Parlez un peu de vous...', zh: '简单介绍一下自己或兴趣...' })}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-gradient-to-r from-[#ff4d4d] to-[#e04343] hover:from-[#ff6b6b] hover:to-[#ff4d4d] text-white font-black tracking-widest uppercase py-3.5 rounded-2xl shadow-[0_12px_28px_rgba(255,77,77,0.4),inset_0_1px_1px_rgba(255,255,255,0.4)] border border-white/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 mt-4 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              {isLoggingIn ? "..." : isResetting ? (
                pickLang(lang, { ru: 'Сбросить пароль', en: 'Send Reset Link', by: 'Скінуць пароль', de: 'Reset-Link senden', fr: 'Envoyer le lien', zh: '发送重置链接' })
              ) : isRegistering ? (
                <><UserPlus size={18} /> {pickLang(lang, { ru: 'Создать аккаунт и профиль', en: 'Create Account & Profile', by: 'Стварыць акаўнт і профіль', de: 'Konto & Profil erstellen', fr: 'Créer un compte & profil', zh: '创建账号与资料' })}</>
              ) : (
                <><LogIn size={18} /> {t.loginAction || "Sign In"}</>
              )}
            </button>

            <div className="pt-3 text-center flex flex-col gap-2">
              <button
                type="button"
                onClick={toggleMode}
                className="text-sm text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                {isRegistering
                  ? (t.alreadyHaveAccount || "Already have an account? Sign in")
                  : (t.needAccount || "Don't have an account? Sign up")}
              </button>

              {isResetting && (
                <button
                  type="button"
                  onClick={() => {
                    setIsResetting(false);
                    setError(null);
                    setSuccessMessage(null);
                  }}
                  className="text-sm text-[#ff4d4d] hover:text-white transition-colors font-semibold cursor-pointer"
                >
                  {pickLang(lang, { ru: 'Назад к входу', en: 'Back to login', by: 'Назад да ўваходу', de: 'Zurück zum Login', fr: 'Retour à la connexion', zh: '返回登录' })}
                </button>
              )}
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
    </ModalPortal>
  );
};
