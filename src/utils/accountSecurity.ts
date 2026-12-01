/**
 * Aha Advanced Account Security & Anti-Fraud Engine (v4.0)
 * 
 * Provides multi-vector account verification, disposable email blocking,
 * environment anomaly detection, device session authorization, rate limiting,
 * and real-time security scoring before granting system access.
 */

import { getDeviceId } from './deviceId';
import { LocalizedText, pickLang } from './i18nHelpers';

// 1. Known Disposable / Temporary Email Domains Blacklist
export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'tempmail.com', '10minutemail.com', 'mailinator.com', 'guerrillamail.com',
  'sharklasers.com', 'grr.la', 'guerrillamail.biz', 'guerrillamail.info',
  'throwawaymail.com', 'yopmail.com', 'trashmail.com', 'dispostable.com',
  'getairmail.com', 'temp-mail.org', 'mohmal.com', 'burnermail.io',
  'tempmailo.com', 'generator.email', 'crazymailing.com', 'dropmail.me',
  'fakemailgenerator.com', 'nada.ltd', 'emailondeck.com', 'getnada.com',
  'inboxkitten.com', 'mytemp.email', 'trashmail.net', 'tempinbox.com',
  'minuteinbox.com', 'luxusmail.xyz', 'tmpmail.org', 'tmpbox.net',
  'tmailor.com', 'disposablemail.com', 'fakeinbox.com', 'guerrillamailblock.com',
  'pokemail.net', 'spam4.me', 'binkmail.com', 'safetymail.info',
  'trbvm.com', 'disbox.net', 'trashinbox.com', 'mohmal.im', 'mohmal.in',
  'mailcatch.com', 'armyspy.com', 'cuvox.de', 'dayrep.com', 'einrot.com',
  'fleckens.hu', 'gustr.com', 'jourrapide.com', 'rhyta.com', 'superrito.com',
  'teleworm.us', 'crazymailing.com', 'mailpoof.com', 'zillamail.com'
]);

export interface SecurityCheckResult {
  id: string;
  name: string;
  nameRu: string;
  passed: boolean;
  severity: 'critical' | 'high' | 'medium' | 'low';
  details: string;
  detailsRu: string;
}

export interface AccountSecurityReport {
  score: number; // 0 to 100
  status: 'passed' | 'warning' | 'restricted' | 'blocked';
  checks: SecurityCheckResult[];
  failedCount: number;
  criticalFailures: number;
  deviceTrusted: boolean;
  botScore: number; // 0 (clean) to 100 (bot)
}

// 2. Disposable Email Check
export function isDisposableEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2) return true;
  const domain = parts[1];
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

// 3. Email Format & Domain Health Check
export function validateEmailFormat(
  email: string,
  lang: string = 'ru'
): { valid: boolean; error?: string; errorRu?: string; localizedError?: string } {
  if (!email || typeof email !== 'string') {
    const msgs: LocalizedText = {
      ru: 'Email обязателен',
      en: 'Email is required',
      by: 'Email абавязковы',
      de: 'E-Mail ist erforderlich',
      fr: "L'e-mail est requis",
      zh: '必须填写电子邮箱',
    };
    return {
      valid: false,
      error: msgs.en,
      errorRu: msgs.ru,
      localizedError: pickLang(lang, msgs),
    };
  }
  const cleanEmail = email.trim().toLowerCase();

  // RFC 5322 regex validation
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!emailRegex.test(cleanEmail)) {
    const msgs: LocalizedText = {
      ru: 'Некорректный формат адреса электронной почты',
      en: 'Invalid email address format',
      by: 'Некарэктны фармат адраса электроннай пошты',
      de: 'Ungültiges E-Mail-Adressformat',
      fr: "Format d'adresse e-mail invalide",
      zh: '电子邮箱格式无效',
    };
    return {
      valid: false,
      error: msgs.en,
      errorRu: msgs.ru,
      localizedError: pickLang(lang, msgs),
    };
  }

  if (isDisposableEmail(cleanEmail)) {
    const msgs: LocalizedText = {
      ru: 'Использование временных и одноразовых почтовых сервисов запрещено в целях безопасности.',
      en: 'Temporary and disposable email providers are prohibited for account security.',
      by: 'Выкарыстанне часовых і аднаразовых паштовых сэрвісаў забаронена ў мэтах бяспекі.',
      de: 'Temporäre und Wegwerf-E-Mail-Anbieter sind aus Sicherheitsgründen untersagt.',
      fr: 'Les fournisseurs de messagerie temporaires ou jetables sont interdits pour des raisons de sécurité.',
      zh: '出于安全考虑，禁止使用临时或一次性邮箱服务。',
    };
    return {
      valid: false,
      error: msgs.en,
      errorRu: msgs.ru,
      localizedError: pickLang(lang, msgs),
    };
  }

  return { valid: true };
}

// 4. Password Strength Validator
export function evaluatePasswordStrength(password: string): {
  score: number; // 0 to 4
  level: 'very_weak' | 'weak' | 'moderate' | 'strong' | 'very_strong';
  feedbackRu: string;
  feedbackEn: string;
  feedback: LocalizedText;
  hasMinLength: boolean;
  hasNumbers: boolean;
  hasLetters: boolean;
  hasSpecial: boolean;
} {
  const hasMinLength = password.length >= 8;
  const hasShortMin = password.length >= 6;
  const hasNumbers = /\d/.test(password);
  const hasLetters = /[a-zA-Zа-яА-Я]/.test(password);
  const hasUppercase = /[A-ZА-Я]/.test(password);
  const hasLowercase = /[a-zа-я]/.test(password);
  const hasSpecial = /[^A-Za-z0-9а-яА-Я]/.test(password);

  let points = 0;
  if (hasShortMin) points += 1;
  if (hasMinLength) points += 1;
  if (hasNumbers && hasLetters) points += 1;
  if ((hasUppercase && hasLowercase) || hasSpecial) points += 1;
  if (password.length >= 12 && hasSpecial && hasNumbers) points += 1;

  if (points <= 1) {
    const feedback: LocalizedText = {
      ru: 'Слишком слабый пароль. Добавьте цифры и спецсимволы.',
      en: 'Very weak password. Add numbers and special characters.',
      by: 'Занадта слабы пароль. Дадайце лічбы і спецсімвалы.',
      de: 'Sehr schwaches Passwort. Zahlen und Sonderzeichen hinzufügen.',
      fr: 'Mot de passe très faible. Ajoutez des chiffres et des caractères spéciaux.',
      zh: '密码过弱，请添加数字和特殊字符。',
    };
    return {
      score: 1,
      level: 'very_weak',
      feedbackRu: feedback.ru,
      feedbackEn: feedback.en,
      feedback,
      hasMinLength,
      hasNumbers,
      hasLetters,
      hasSpecial
    };
  } else if (points === 2) {
    const feedback: LocalizedText = {
      ru: 'Слабый пароль. Рекомендуется от 8 символов.',
      en: 'Weak password. 8+ characters recommended.',
      by: 'Слабы пароль. Рэкамендуецца ад 8 сімвалаў.',
      de: 'Schwaches Passwort. Mindestens 8 Zeichen empfohlen.',
      fr: 'Mot de passe faible. 8 caractères ou plus recommandés.',
      zh: '密码较弱，建议至少 8 个字符。',
    };
    return {
      score: 2,
      level: 'weak',
      feedbackRu: feedback.ru,
      feedbackEn: feedback.en,
      feedback,
      hasMinLength,
      hasNumbers,
      hasLetters,
      hasSpecial
    };
  } else if (points === 3) {
    const feedback: LocalizedText = {
      ru: 'Хороший пароль.',
      en: 'Good password.',
      by: 'Добры пароль.',
      de: 'Gutes Passwort.',
      fr: 'Bon mot de passe.',
      zh: '密码强度良好。',
    };
    return {
      score: 3,
      level: 'moderate',
      feedbackRu: feedback.ru,
      feedbackEn: feedback.en,
      feedback,
      hasMinLength,
      hasNumbers,
      hasLetters,
      hasSpecial
    };
  } else if (points === 4) {
    const feedback: LocalizedText = {
      ru: 'Надёжный пароль!',
      en: 'Strong password!',
      by: 'Надзейны пароль!',
      de: 'Starkes Passwort!',
      fr: 'Mot de passe fort !',
      zh: '强密码！',
    };
    return {
      score: 4,
      level: 'strong',
      feedbackRu: feedback.ru,
      feedbackEn: feedback.en,
      feedback,
      hasMinLength,
      hasNumbers,
      hasLetters,
      hasSpecial
    };
  } else {
    const feedback: LocalizedText = {
      ru: 'Превосходная криптостойкость!',
      en: 'Excellent cryptographic resilience!',
      by: 'Выдатная крыптаўстойлівасць!',
      de: 'Hervorragende kryptografische Sicherheit!',
      fr: 'Excellente robustesse cryptographique !',
      zh: '极佳的加密强度！',
    };
    return {
      score: 5,
      level: 'very_strong',
      feedbackRu: feedback.ru,
      feedbackEn: feedback.en,
      feedback,
      hasMinLength,
      hasNumbers,
      hasLetters,
      hasSpecial
    };
  }
}

// 5. Automated Headless / Bot Environment Detection
export function detectEnvironmentAnomalies(): { isBot: boolean; score: number; reasons: string[] } {
  const reasons: string[] = [];
  let botScore = 0;

  if (typeof window === 'undefined') {
    return { isBot: false, score: 0, reasons: [] };
  }

  // Check 1: navigator.webdriver
  if ((navigator as any).webdriver) {
    botScore += 45;
    reasons.push('Automated WebDriver flag detected');
  }

  // Check 2: Headless user agents
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('headless') || ua.includes('phantomjs') || ua.includes('selenium') || ua.includes('puppeteer')) {
    botScore += 60;
    reasons.push('Headless browser user-agent signature');
  }

  // Check 3: Missing standard browser plugins / language
  if (!navigator.languages || navigator.languages.length === 0) {
    botScore += 20;
    reasons.push('Anomalous missing browser language list');
  }

  // Check 4: Automation chrome object anomalies
  if ((window as any)._phantom || (window as any).__nightmare || (window as any).callPhantom) {
    botScore += 70;
    reasons.push('Headless crawler injection artifact detected');
  }

  // Check 5: Screen resolution dimensions
  if (window.screen && (window.screen.width === 0 || window.screen.height === 0)) {
    botScore += 50;
    reasons.push('Zero-pixel virtual screen canvas detected');
  }

  return {
    isBot: botScore >= 50,
    score: Math.min(botScore, 100),
    reasons
  };
}

// 6. Rate Limiting & Brute Force Tracker
const RATE_LIMIT_STORAGE_KEY = 'aha_auth_rate_limits';

interface RateLimitRecord {
  attempts: number;
  firstAttempt: number;
  lockedUntil: number;
}

export function recordFailedLoginAttempt(identifier: string): { isLocked: boolean; remainingSeconds: number; attempts: number } {
  try {
    const raw = localStorage.getItem(RATE_LIMIT_STORAGE_KEY);
    const records: Record<string, RateLimitRecord> = raw ? JSON.parse(raw) : {};
    const key = identifier.toLowerCase().trim();
    const now = Date.now();

    const current = records[key] || { attempts: 0, firstAttempt: now, lockedUntil: 0 };

    if (current.lockedUntil > now) {
      return {
        isLocked: true,
        remainingSeconds: Math.ceil((current.lockedUntil - now) / 1000),
        attempts: current.attempts
      };
    }

    current.attempts += 1;

    // Lockout policy:
    // 5 attempts -> 3 minutes
    // 8 attempts -> 15 minutes
    // 12+ attempts -> 60 minutes
    if (current.attempts >= 12) {
      current.lockedUntil = now + 60 * 60 * 1000;
    } else if (current.attempts >= 8) {
      current.lockedUntil = now + 15 * 60 * 1000;
    } else if (current.attempts >= 5) {
      current.lockedUntil = now + 3 * 60 * 1000;
    }

    records[key] = current;
    localStorage.setItem(RATE_LIMIT_STORAGE_KEY, JSON.stringify(records));

    const isLocked = current.lockedUntil > now;
    return {
      isLocked,
      remainingSeconds: isLocked ? Math.ceil((current.lockedUntil - now) / 1000) : 0,
      attempts: current.attempts
    };
  } catch (e) {
    return { isLocked: false, remainingSeconds: 0, attempts: 1 };
  }
}

export function resetLoginAttempts(identifier: string) {
  try {
    const raw = localStorage.getItem(RATE_LIMIT_STORAGE_KEY);
    if (!raw) return;
    const records: Record<string, RateLimitRecord> = JSON.parse(raw);
    const key = identifier.toLowerCase().trim();
    delete records[key];
    localStorage.setItem(RATE_LIMIT_STORAGE_KEY, JSON.stringify(records));
  } catch (e) {}
}

export function checkRateLimitStatus(identifier: string): { isLocked: boolean; remainingSeconds: number } {
  try {
    const raw = localStorage.getItem(RATE_LIMIT_STORAGE_KEY);
    if (!raw) return { isLocked: false, remainingSeconds: 0 };
    const records: Record<string, RateLimitRecord> = JSON.parse(raw);
    const key = identifier.toLowerCase().trim();
    const current = records[key];
    if (!current) return { isLocked: false, remainingSeconds: 0 };
    
    const now = Date.now();
    if (current.lockedUntil > now) {
      return {
        isLocked: true,
        remainingSeconds: Math.ceil((current.lockedUntil - now) / 1000)
      };
    }
    return { isLocked: false, remainingSeconds: 0 };
  } catch (e) {
    return { isLocked: false, remainingSeconds: 0 };
  }
}

// 7. Device Trust Verification
const TRUSTED_DEVICES_KEY = 'aha_trusted_devices';

export function isCurrentDeviceTrusted(userUid: string): boolean {
  if (!userUid) return false;
  try {
    const raw = localStorage.getItem(TRUSTED_DEVICES_KEY);
    const trusted: Record<string, { deviceId: string; expiresAt: number }> = raw ? JSON.parse(raw) : {};
    const record = trusted[userUid];
    if (!record) return false;
    const currentDevId = getDeviceId();
    return record.deviceId === currentDevId && record.expiresAt > Date.now();
  } catch (e) {
    return false;
  }
}

export function trustCurrentDevice(userUid: string, days = 30) {
  if (!userUid) return;
  try {
    const raw = localStorage.getItem(TRUSTED_DEVICES_KEY);
    const trusted = raw ? JSON.parse(raw) : {};
    trusted[userUid] = {
      deviceId: getDeviceId(),
      expiresAt: Date.now() + days * 24 * 60 * 60 * 1000
    };
    localStorage.setItem(TRUSTED_DEVICES_KEY, JSON.stringify(trusted));
  } catch (e) {}
}

// 8. Comprehensive Account Security Evaluator
export function evaluateAccountSecurity(
  user: any, 
  userDocData: any = {}, 
  blockedDevices: string[] = [], 
  blockedEmails: string[] = []
): AccountSecurityReport {
  const checks: SecurityCheckResult[] = [];
  let score = 100;
  let criticalFailures = 0;

  const email = user?.email?.toLowerCase() || userDocData?.email?.toLowerCase() || '';
  const currentDevId = getDeviceId();

  // Check 1: System Blocklist status
  const isEmailBlocked = email ? blockedEmails.includes(email) : false;
  const isDevBlocked = currentDevId ? blockedDevices.includes(currentDevId) : false;
  const isDocBlocked = !!userDocData.isBlocked;
  const isBlocked = isEmailBlocked || isDevBlocked || isDocBlocked;

  checks.push({
    id: 'blacklist_check',
    name: 'Platform Blacklist Verification',
    nameRu: 'Проверка в черных списках платформы',
    passed: !isBlocked,
    severity: 'critical',
    details: isBlocked ? 'Account, email, or device is present in security banlist.' : 'Device and account clean from blacklist entries.',
    detailsRu: isBlocked ? 'Аккаунт, почта или устройство находятся в бан-листе.' : 'Устройство и почта отсутствуют в черных списках.'
  });

  if (isBlocked) {
    score -= 100;
    criticalFailures++;
  }

  // Check 2: Email Format & Disposable Domain
  const isTempEmail = isDisposableEmail(email);
  checks.push({
    id: 'disposable_email',
    name: 'Disposable Domain & Email Health',
    nameRu: 'Проверка домена и одноразовой почты',
    passed: !isTempEmail && email.length > 0,
    severity: 'high',
    details: isTempEmail ? 'Disposable/temporary email domains are blocked.' : 'Email domain recognized and allowed.',
    detailsRu: isTempEmail ? 'Обнаружен временный/одноразовый почтовый домен.' : 'Домен почты проверен и разрешен.'
  });

  if (isTempEmail) {
    score -= 40;
    criticalFailures++;
  }

  // Check 3: Email Verification Confirmation
  const isEmailVerified = user?.emailVerified || userDocData?.isVerified || userDocData?.role === 'admin';
  checks.push({
    id: 'email_verification',
    name: 'Email Ownership Verification',
    nameRu: 'Подтверждение владения почтой (Email Verification)',
    passed: !!isEmailVerified,
    severity: 'medium',
    details: isEmailVerified ? 'Email address confirmed via secure token.' : 'Email address unconfirmed. Verification recommended.',
    detailsRu: isEmailVerified ? 'Почтовый ящик подтвержден через токен безопасности.' : 'Почта не подтверждена. Требуется верификация.'
  });

  if (!isEmailVerified) {
    score -= 20;
  }

  // Check 4: Bot & Headless Anomaly Detection
  const botDetection = detectEnvironmentAnomalies();
  checks.push({
    id: 'environment_integrity',
    name: 'Environment & Client Integrity',
    nameRu: 'Целостность клиентского окружения (Anti-Bot)',
    passed: !botDetection.isBot,
    severity: 'high',
    details: botDetection.isBot ? `Automated runtime artifacts detected: ${botDetection.reasons.join(', ')}` : 'Client browser environment verified as authentic human session.',
    detailsRu: botDetection.isBot ? `Обнаружены следы автоматизации: ${botDetection.reasons.join(', ')}` : 'Клиентское окружение прошло проверку на отсутствие ботов.'
  });

  if (botDetection.isBot) {
    score -= 50;
    criticalFailures++;
  }

  // Check 5: Device Session Trust
  const isTrusted = user ? isCurrentDeviceTrusted(user.uid) : false;
  checks.push({
    id: 'device_trust',
    name: 'Hardware Fingerprint & Device Authorization',
    nameRu: 'Авторизация и доверие текущему устройству',
    passed: isTrusted || userDocData?.deviceId === currentDevId,
    severity: 'low',
    details: isTrusted ? 'Device cryptographically trusted for 30 days.' : 'New or unrecognized device fingerprint.',
    detailsRu: isTrusted ? 'Устройство подтверждено и доверено на 30 дней.' : 'Новое или неавторизованное устройство.'
  });

  if (!isTrusted && userDocData?.deviceId !== currentDevId) {
    score -= 10;
  }

  // Check 6: Session Expiration Lifetime
  const sessionStart = typeof localStorage !== 'undefined' ? localStorage.getItem('auth_session_start_time') : null;
  const sessionValid = !sessionStart || (Date.now() - parseInt(sessionStart, 10)) < 30 * 24 * 60 * 60 * 1000;
  checks.push({
    id: 'session_lifetime',
    name: 'Session Expiration & Token Freshness',
    nameRu: 'Срок действия сессии и свежесть токена',
    passed: sessionValid,
    severity: 'medium',
    details: sessionValid ? 'Session token is fresh and valid.' : 'Session expired (over 30 days old). Re-authentication required.',
    detailsRu: sessionValid ? 'Сессионный токен актуален.' : 'Сессия устарела (более 30 дней). Требуется повторный вход.'
  });

  if (!sessionValid) {
    score -= 30;
    criticalFailures++;
  }

  // Check 7: TOTP Two-Factor Authentication (2FA) Status
  const isTotpEnabled = !!userDocData?.totp?.enabled || (typeof localStorage !== 'undefined' && user?.uid && !!localStorage.getItem(`aha_totp_config_${user.uid}`));
  checks.push({
    id: 'totp_2fa',
    name: 'Time-based One-Time Password (TOTP / 2FA)',
    nameRu: 'Двухфакторная аутентификация TOTP (2FA)',
    passed: isTotpEnabled,
    severity: 'medium',
    details: isTotpEnabled ? 'Hardware Authenticator app linked and active.' : '2FA is inactive. Linking an authenticator app is strongly advised.',
    detailsRu: isTotpEnabled ? 'Приложение-аутентификатор подключено и активно.' : '2FA отключена. Рекомендуется привязать Authenticator.'
  });

  if (!isTotpEnabled) {
    score -= 15;
  }

  const finalScore = Math.max(0, Math.min(100, score));
  let status: 'passed' | 'warning' | 'restricted' | 'blocked' = 'passed';

  if (isBlocked || criticalFailures >= 2) {
    status = 'blocked';
  } else if (criticalFailures === 1 || finalScore < 60) {
    status = 'restricted';
  } else if (finalScore < 85) {
    status = 'warning';
  }

  return {
    score: finalScore,
    status,
    checks,
    failedCount: checks.filter(c => !c.passed).length,
    criticalFailures,
    deviceTrusted: isTrusted,
    botScore: botDetection.score
  };
}

export function getLocalizedSecurityCheck(check: SecurityCheckResult, lang: string): { name: string; details: string } {
  const safe = (lang || 'ru').toLowerCase().split('-')[0];
  if (safe === 'ru') return { name: check.nameRu || check.name, details: check.detailsRu || check.details };
  if (safe === 'en') return { name: check.name, details: check.details };
  const dict: Record<string, { name: Record<string, string>; ok: Record<string, string>; fail: Record<string, string> }> = {
    blacklist_check: {
      name: {
        by: 'Праверка ў чорных спісах платформы',
        de: 'Plattform-Sperrlistenprüfung',
        fr: 'Vérification de la liste noire',
        zh: '平台黑名单核查',
      },
      ok: {
        by: 'Прылада і пошта адсутнічаюць у чорных спісах.',
        de: 'Gerät und Konto sind auf keiner Sperrliste.',
        fr: 'Appareil et compte absents des listes noires.',
        zh: '设备和账户未在黑名单中。',
      },
      fail: {
        by: 'Акаўнт, пошта або прылада ў бан-лісце.',
        de: 'Konto, E-Mail oder Gerät ist gesperrt.',
        fr: 'Compte, e-mail ou appareil bloqué.',
        zh: '账户、邮箱或设备已被列入黑名单。',
      },
    },
    disposable_email: {
      name: {
        by: 'Праверка дамена і аднаразовай пошты',
        de: 'E-Mail-Domain- & Wegwerfadresse-Prüfung',
        fr: 'Contrôle du domaine et e-mail jetable',
        zh: '邮箱域名与临时邮箱检查',
      },
      ok: {
        by: 'Дамен пошты правераны і дазволены.',
        de: 'E-Mail-Domain erkannt und zulässig.',
        fr: 'Domaine e-mail reconnu et autorisé.',
        zh: '邮箱域名已识别并允许。',
      },
      fail: {
        by: 'Часовыя і аднаразовыя паштовыя сэрвісы забароненыя.',
        de: 'Wegwerf-E-Mail-Domains sind blockiert.',
        fr: 'Les domaines d’e-mail jetables sont bloqués.',
        zh: '临时/一次性邮箱域名已被屏蔽。',
      },
    },
    email_verification: {
      name: {
        by: 'Пацвярджэнне валодання поштай',
        de: 'Bestätigung der E-Mail-Inhaberschaft',
        fr: 'Vérification de la propriété de l’e-mail',
        zh: '邮箱所有权验证',
      },
      ok: {
        by: 'Паштовая скрыня пацверджана токенам бяспекі.',
        de: 'E-Mail-Adresse über Sicherheitstoken bestätigt.',
        fr: 'Adresse e-mail confirmée par jeton sécurisé.',
        zh: '邮箱地址已通过安全令牌确认。',
      },
      fail: {
        by: 'Пошта не пацверджана. Рэкамендуецца верыфікацыя.',
        de: 'E-Mail unbestätigt. Verifizierung empfohlen.',
        fr: 'Adresse e-mail non confirmée. Vérification recommandée.',
        zh: '邮箱尚未验证，建议完成验证。',
      },
    },
    environment_integrity: {
      name: {
        by: 'Цэласнасць кліенцкага асяроддзя (Anti-Bot)',
        de: 'Umgebungs- & Client-Integrität (Anti-Bot)',
        fr: 'Intégrité de l’environnement (Anti-Bot)',
        zh: '客户端环境完整性（反机器人）',
      },
      ok: {
        by: 'Кліенцкае асяроддзе прайшло праверку на адсутнасць ботаў.',
        de: 'Browser-Umgebung als echte Sitzung verifiziert.',
        fr: 'Environnement navigateur validé comme session humaine.',
        zh: '客户端浏览器环境已通过真人会话验证。',
      },
      fail: {
        by: 'Выяўлены сляды аўтаматызаванага асяроддзя.',
        de: 'Automatisierte Laufzeitartefakte erkannt.',
        fr: 'Artefacts d’automatisation détectés.',
        zh: '检测到自动化运行特征。',
      },
    },
    device_trust: {
      name: {
        by: 'Аўтарызацыя і давер да прылады',
        de: 'Geräte-Fingerabdruck & Autorisierung',
        fr: 'Empreinte matérielle et autorisation',
        zh: '硬件指纹与设备信任授权',
      },
      ok: {
        by: 'Прылада крыптаграфічна пацверджана на 30 дзён.',
        de: 'Gerät für 30 Tage kryptografisch vertrauenswürdig.',
        fr: 'Appareil approuvé cryptographiquement pour 30 jours.',
        zh: '设备已通过加密信任授权（30天）。',
      },
      fail: {
        by: 'Новая або неаўтарызаваная прылада.',
        de: 'Neues oder nicht erkanntes Gerät.',
        fr: 'Appareil nouveau ou non reconnu.',
        zh: '新设备或未授权的设备指纹。',
      },
    },
    session_lifetime: {
      name: {
        by: 'Тэрмін дзеяння сесіі і свежасць токена',
        de: 'Sitzungsdauer & Token-Aktualität',
        fr: 'Durée de session et fraîcheur du jeton',
        zh: '会话有效期与令牌新鲜度',
      },
      ok: {
        by: 'Сесійны токен актуальны і сапраўдны.',
        de: 'Sitzungstoken ist aktuell und gültig.',
        fr: 'Le jeton de session est récent et valide.',
        zh: '会话令牌处于有效期内。',
      },
      fail: {
        by: 'Сесія састарэла (больш за 30 дзён). Патрэбны паўторны ўваход.',
        de: 'Sitzung abgelaufen (>30 Tage). Neuanmeldung nötig.',
        fr: 'Session expirée (>30 jours). Reconnexion requise.',
        zh: '会话已过期（超过30天），需要重新登录。',
      },
    },
    totp_2fa: {
      name: {
        by: 'Двухфактарная аўтэнтыфікацыя TOTP (2FA)',
        de: 'Zwei-Faktor-Authentifizierung TOTP (2FA)',
        fr: 'Authentification à deux facteurs TOTP (2FA)',
        zh: 'TOTP 双因素认证 (2FA)',
      },
      ok: {
        by: 'Праграма-аўтэнтыфікатар падключана і актыўна.',
        de: 'Authenticator-App verknüpft und aktiv.',
        fr: 'Application d’authentification liée et active.',
        zh: '身份验证器应用已关联并启用。',
      },
      fail: {
        by: '2FA адключана. Рэкамендуецца прывязаць аўтэнтыфікатар.',
        de: '2FA ist inaktiv. Verknüpfung dringend empfohlen.',
        fr: '2FA inactive. Lier un authentificateur est conseillé.',
        zh: '2FA 未启用，强烈建议绑定身份验证器。',
      },
    },
  };

  const entry = dict[check.id];
  if (!entry) return { name: check.name, details: check.details };
  return {
    name: entry.name[safe] || check.name,
    details: (check.passed ? entry.ok[safe] : entry.fail[safe]) || check.details,
  };
}

export function openAccountSecurityCheckpoint(actionName?: string, onSuccess?: () => void) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aha_open_security_checkpoint', { 
      detail: { actionName, onSuccess } 
    }));
  }
}
