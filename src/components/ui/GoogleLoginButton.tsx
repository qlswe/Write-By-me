import React from 'react';
import { useAuth } from '../../hooks/useAuth';
import { Language, translations } from '../../data/translations';

interface GoogleLoginButtonProps {
  lang: Language;
  onClick?: () => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const GoogleLoginButton: React.FC<GoogleLoginButtonProps> = ({
  lang,
  onClick,
  className = '',
  size = 'md'
}) => {
  const { loginWithGoogle, loginWithGoogleRedirect, isLoggingIn, error } = useAuth();
  const t = translations[lang] as any;

  const loc = (ru: string, en: string, by: string, de: string, fr: string, zh: string) => {
    switch (lang) {
      case 'en': return en;
      case 'by': return by;
      case 'de': return de;
      case 'fr': return fr;
      case 'zh': return zh;
      default: return ru;
    }
  };

  const handleClick = async () => {
    await loginWithGoogle();
    if (onClick) onClick();
  };

  const handleRedirectClick = async () => {
    await loginWithGoogleRedirect();
    if (onClick) onClick();
  };

  const isIframe = typeof window !== 'undefined' && window.self !== window.top;

  const baseClasses = "inline-flex items-center justify-center max-w-full glass-pill hover:bg-white/20 text-white font-black transition-all shadow-[0_8px_24px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)] border border-white/25 hover:border-white/50 hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none backdrop-blur-md";

  const sizeClasses = {
    sm: "gap-2 px-3.5 py-2 rounded-2xl text-xs whitespace-nowrap",
    md: "gap-2.5 px-5 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm whitespace-nowrap",
    lg: "gap-3.5 px-7 py-3.5 rounded-2xl text-sm sm:text-base uppercase tracking-widest whitespace-nowrap"
  };

  const iconSizes = {
    sm: "w-4 h-4 shrink-0",
    md: "w-4 h-4 sm:w-5 sm:h-5 shrink-0",
    lg: "w-5 h-5 sm:w-6 sm:h-6 shrink-0"
  };

  const isUnauthorizedDomain = typeof error === 'string' && error.startsWith('UNAUTHORIZED_DOMAIN');
  const unauthorizedHost = isUnauthorizedDomain ? error.split(':')[1] || window.location.hostname : '';

  const isPopupBlocked = error === 'POPUP_BLOCKED' || (typeof error === 'string' && error.includes('popup-blocked'));
  const isIframeBlocked = error === 'IFRAME_AUTH_RESTRICTED' || error === 'POPUP_BLOCKED_IFRAME';

  return (
    <div className="flex flex-col items-center gap-2 max-w-full">
      <button
        onClick={handleClick}
        disabled={isLoggingIn}
        className={`${baseClasses} ${sizeClasses[size]} ${className}`}
      >
        <div className="p-1 rounded-full bg-white/10 flex items-center justify-center shrink-0 border border-white/20 shadow-inner">
          <svg className={iconSizes[size]} viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
        </div>
        <span className="tracking-tight text-white">{isLoggingIn ? '...' : (t.loginWithGoogle || "Login with Google")}</span>
      </button>

      {error && (
        <div className="text-[11px] text-red-300 font-medium text-center bg-[#1c132c]/95 border border-[#ff4d4d]/40 px-3.5 py-3 rounded-xl max-w-sm shadow-xl space-y-2.5">
          {isUnauthorizedDomain ? (
            <div className="space-y-2 text-left">
              <div className="flex items-center gap-1.5 text-amber-400 font-bold text-xs uppercase tracking-wider">
                ⚠️ {loc('Домен не авторизован', 'Domain Not Authorized', 'Дамен не аўтарызаваны', 'Domain nicht autorisiert', 'Domaine non autorisé', '域名未授权')}
              </div>
              <p className="text-gray-200 text-[11px] leading-relaxed">
                {loc(
                  `Сайт ${unauthorizedHost} не добавлен в список Authorized Domains в Firebase Console.`,
                  `Domain ${unauthorizedHost} is not in Firebase Auth Authorized Domains.`,
                  `Сайт ${unauthorizedHost} не дададзены ў Authorized Domains Firebase.`,
                  `Domain ${unauthorizedHost} ist nicht in den autorisierten Firebase-Domänen.`,
                  `Le domaine ${unauthorizedHost} n'est pas autorisé dans Firebase Auth.`,
                  `域名 ${unauthorizedHost} 未添加到 Firebase 授权域名列表中。`
                )}
              </p>
              <div className="p-2 bg-[#0d0b14] rounded-lg border border-amber-500/30 text-[10px] font-mono text-amber-200 break-all">
                Firebase Console ➔ Authentication ➔ Settings ➔ Authorized Domains ➔ Add "{unauthorizedHost}"
              </div>
              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('openEmailLogin'))}
                  className="w-full py-2 px-3 bg-[#ff4d4d] text-white hover:bg-white hover:text-[#15101e] font-black rounded-lg transition-all shadow-md cursor-pointer block text-xs"
                >
                  {loc(
                    '✉️ Войти по Email / Паролю',
                    '✉️ Sign in with Email / Password',
                    '✉️ Ўвайсці па Email / Паролі',
                    '✉️ Mit E-Mail / Passwort anmelden',
                    '✉️ Connexion par e-mail / mot de passe',
                    '✉️ 使用电子邮箱 / 密码登录'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.open(window.location.href, '_blank')}
                  className="w-full py-1.5 px-3 bg-[#3d2b4f]/80 hover:bg-[#3d2b4f] text-gray-200 font-bold rounded-lg transition-all cursor-pointer block text-[11px] text-center"
                >
                  {loc('🌐 Открыть в новой вкладке', '🌐 Open in new tab', '🌐 Адкрыць у новай укладцы', '🌐 In neuem Tab öffnen', '🌐 Ouvrir dans un nouvel onglet', '🌐 在新标签页中打开')}
                </button>
              </div>
            </div>
          ) : isIframeBlocked ? (
            <div className="space-y-2">
              <p className="text-gray-200 text-[11px] leading-snug">
                {loc(
                  'Встроенный фрейм превью блокирует всплывающее окно авторизации Google.',
                  'Embedded preview frame blocks Google sign-in popups.',
                  'Убудаваны фрэйм прэв\'ю блакуе ўсплывальнае акно аўтарызацыі.',
                  'Eingebetteter Vorschauframe blockiert Google-Anmeldefenster.',
                  'Le cadre d\'aperçu intégré bloque la fenêtre de connexion Google.',
                  '嵌入式预览框架阻止 Google 登录弹窗。'
                )}
              </p>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => window.open(window.location.href, '_blank')}
                  className="w-full py-2 px-3 bg-[#ff4d4d] text-white hover:bg-[#ff6666] font-black rounded-lg transition-all shadow-md cursor-pointer block text-xs"
                >
                  {loc(
                    '🚀 Открыть в новой вкладке для входа',
                    '🚀 Open in new tab to sign in',
                    '🚀 Адкрыць у новай укладцы',
                    '🚀 In neuem Tab öffnen',
                    '🚀 Ouvrir dans un nouvel onglet',
                    '🚀 在新标签页中打开登录'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('openEmailLogin'))}
                  className="w-full py-1.5 px-3 bg-[#3d2b4f]/80 hover:bg-[#3d2b4f] text-gray-200 font-bold rounded-lg transition-all cursor-pointer block text-[11px]"
                >
                  {loc('✉️ Войти по Email', '✉️ Sign in with Email', '✉️ Ўвайсці па Email', '✉️ Mit E-Mail anmelden', '✉️ Connexion par e-mail', '✉️ 使用电子邮箱登录')}
                </button>
              </div>
            </div>
          ) : isPopupBlocked ? (
            <div className="space-y-2">
              <p className="text-gray-200 text-[11px] leading-snug">
                {loc(
                  'Всплывающее окно заблокировано браузером. Используйте перенаправление или воспользуйтесь входом по Email.',
                  'Popup was blocked by browser. Use redirect sign-in or Email sign-in.',
                  'Усплывальнае акно заблакавана браўзерам.',
                  'Pop-up wurde vom Browser blockiert.',
                  'La fenêtre contextuelle a été bloquée par le navigateur.',
                  '弹窗已被浏览器拦截。'
                )}
              </p>
              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleRedirectClick}
                  className="w-full py-2 px-3 bg-[#ff4d4d] text-white hover:bg-[#ff6666] font-black rounded-lg transition-all shadow-md cursor-pointer block text-xs"
                >
                  {loc(
                    '🔑 Войти через перенаправление',
                    '🔑 Sign in with Redirect',
                    '🔑 Ўвайсці праз перанакіраванне',
                    '🔑 Mit Weiterleitung anmelden',
                    '🔑 Connexion avec redirection',
                    '🔑 通过重定向登录'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('openEmailLogin'))}
                  className="w-full py-1.5 px-3 bg-[#3d2b4f]/80 hover:bg-[#3d2b4f] text-gray-200 font-bold rounded-lg transition-all cursor-pointer block text-[11px]"
                >
                  {loc('✉️ Войти по Email / Паролю', '✉️ Sign in with Email / Password', '✉️ Ўвайсці па Email', '✉️ Mit E-Mail anmelden', '✉️ Connexion par e-mail', '✉️ 使用电子邮箱登录')}
                </button>
                <button
                  type="button"
                  onClick={() => window.open(window.location.href, '_blank')}
                  className="w-full py-1.5 px-3 bg-black/40 hover:bg-black/60 text-gray-400 hover:text-white font-medium rounded-lg transition-all cursor-pointer block text-[10px]"
                >
                  {loc('🌐 Открыть в новой вкладке', '🌐 Open in new tab', '🌐 Адкрыць у новай укладцы', '🌐 In neuem Tab öffnen', '🌐 Ouvrir dans un nouvel onglet', '🌐 在新标签页中打开')}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <span className="block text-gray-200 text-xs font-semibold">{error}</span>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('openEmailLogin'))}
                className="w-full py-2 px-3 bg-[#ff4d4d] text-white hover:bg-white hover:text-[#15101e] font-black rounded-lg transition-all shadow-md cursor-pointer block text-xs"
              >
                {loc('✉️ Войти по Email / Паролю', '✉️ Sign in with Email / Password', '✉️ Ўвайсці па Email', '✉️ Mit E-Mail anmelden', '✉️ Connexion par e-mail', '✉️ 使用电子邮箱登录')}
              </button>
            </div>
          )}
        </div>
      )}

      {isIframe && !error && (
        <button
          type="button"
          onClick={() => window.open(window.location.href, '_blank')}
          className="text-[10px] text-gray-400 hover:text-white underline transition-colors cursor-pointer"
        >
          {loc(
            'Не входит? Откройте в новой вкладке',
            'Login blocked? Open in new tab',
            'Не ўваходзіць? Адкрыйце ў новай укладцы',
            'Anmeldung blockiert? In neuem Tab öffnen',
            'Blocage ? Ouvrir dans un nouvel onglet',
            '无法登录？在新标签页中打开'
          )}
        </button>
      )}
    </div>
  );
};
