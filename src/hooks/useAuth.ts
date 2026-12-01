import { useEffect, useState, useMemo } from 'react';
import { auth, db, googleProvider } from '../firebase';
import { User, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, GoogleAuthProvider, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { getDeviceId, syncDeviceRegionFromServer } from '../utils/deviceId';
import { PresenceManager } from '../utils/presenceManager';
import {
  validateEmailFormat,
  isDisposableEmail,
  recordFailedLoginAttempt,
  resetLoginAttempts,
  checkRateLimitStatus,
  isCurrentDeviceTrusted,
  trustCurrentDevice as markDeviceTrusted,
  evaluateAccountSecurity,
  AccountSecurityReport
} from '../utils/accountSecurity';
import { pickLang } from '../utils/i18nHelpers';

const getCurrentLang = (): string => {
  try {
    return localStorage.getItem('aha_lang') || 'ru';
  } catch {
    return 'ru';
  }
};

let globalUser: User | null = null;
let globalLoading = true;
let globalIsAdmin = false;
let globalRole: 'admin' | 'moderator' | 'user' | 'beta-tester' = 'user';
let globalIsPremium = false;
let globalIsVerified = false;
let globalIsBlocked = false;
let globalPhotoURL: string | null = null;
let authInitialized = false;
let userDocUnsubscribe: (() => void) | null = null;
let blockedDevicesList: string[] = [];
let blockedEmailsList: string[] = [];
let globalAuthError: string | null = null;
let userIsBlockedDoc = false;

const checkBlockingState = () => {
  const currentDevId = getDeviceId();
  const userEmail = globalUser?.email?.toLowerCase() || '';
  const isDevBlocked = currentDevId ? blockedDevicesList.includes(currentDevId) : false;
  const isEmailBlocked = userEmail ? blockedEmailsList.includes(userEmail) : false;

  const newBlockedState = userIsBlockedDoc || isDevBlocked || isEmailBlocked;
  if (globalIsBlocked !== newBlockedState) {
    globalIsBlocked = newBlockedState;
    notifySubscribers();
  }
};

let cachedProxiedUser: User | null = null;
let lastGlobalPhotoURL: string | null = null;
let lastGlobalUser: User | null = null;

const ADMIN_EMAILS = ['semegladysev527@gmail.com'];

const isSuperAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
};

const getProxiedUser = (): User | null => {
  if (!globalUser) {
    cachedProxiedUser = null;
    lastGlobalUser = null;
    lastGlobalPhotoURL = null;
    return null;
  }
  if (cachedProxiedUser && lastGlobalUser === globalUser && lastGlobalPhotoURL === globalPhotoURL) {
    return cachedProxiedUser;
  }

  lastGlobalUser = globalUser;
  lastGlobalPhotoURL = globalPhotoURL;

  cachedProxiedUser = new Proxy(globalUser, {
    get(target, prop, receiver) {
      if (prop === 'photoURL') {
        return globalPhotoURL || target.photoURL;
      }
      const val = Reflect.get(target, prop, receiver);
      if (typeof val === 'function') {
        return val.bind(target);
      }
      return val;
    }
  }) as User;

  return cachedProxiedUser;
};

const subscribers = new Set<() => void>();

let notifyScheduled = false;
const notifySubscribers = () => {
  if (notifyScheduled) return;
  notifyScheduled = true;
  queueMicrotask(() => {
    notifyScheduled = false;
    subscribers.forEach(fn => fn());
  });
};

const initAuth = () => {
  if (authInitialized) return;
  authInitialized = true;

  syncDeviceRegionFromServer().then(() => {
    checkBlockingState();
  }).catch(() => {});

  queueMicrotask(() => {
    getRedirectResult(auth).then((result) => {
      if (result?.user) {
        localStorage.setItem('auth_session_start_time', Date.now().toString());
      }
    }).catch((error) => {
      if (error.code === 'auth/unauthorized-domain') {
        const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
        globalAuthError = `UNAUTHORIZED_DOMAIN:${currentHost}`;
        notifySubscribers();
      }
    });
  });

  // Listen to blocked_devices and blocked_emails settings in real-time
  onSnapshot(doc(db, 'settings', 'blocked_devices'), (docSnap) => {
    if (docSnap.exists()) {
      blockedDevicesList = docSnap.data().deviceIds || [];
      checkBlockingState();
    }
  });

  onSnapshot(doc(db, 'settings', 'blocked_emails'), (docSnap) => {
    if (docSnap.exists()) {
      blockedEmailsList = docSnap.data().emails || [];
      checkBlockingState();
    }
  });

  onAuthStateChanged(auth, async (user) => {
    // Unsubscribe from previous listener to avoid leaks
    if (userDocUnsubscribe) {
      userDocUnsubscribe();
      userDocUnsubscribe = null;
    }

    globalUser = user;

    if (user) {
      // Check 30 days session limit
      const sessionStart = localStorage.getItem('auth_session_start_time');
      const now = Date.now();
      if (sessionStart) {
        const elapsed = now - parseInt(sessionStart, 10);
        if (elapsed > 30 * 24 * 60 * 60 * 1000) { // 30 days
          localStorage.removeItem('auth_session_start_time');
          await signOut(auth);
          globalUser = null;
          globalIsAdmin = false;
          globalRole = 'user';
          globalIsPremium = false;
          globalIsVerified = false;
          globalPhotoURL = null;
          globalLoading = false;
          notifySubscribers();
          return;
        }
      } else {
        localStorage.setItem('auth_session_start_time', now.toString());
      }

      try {
        const userDocRef = doc(db, 'users', user.uid);

        const fallbackName = user.displayName || user.email?.split('@')[0] || 'User';
        const fallbackPhoto = user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(fallbackName)}`;

        const isSuperAdmin = isSuperAdminEmail(user.email);
        const userDoc = await getDoc(userDocRef);

        const currentDeviceId = getDeviceId();

        if (!userDoc.exists()) {
          const initialRole = isSuperAdmin ? 'admin' : 'user';
          const initialVerified = isSuperAdmin ? true : (user.emailVerified || false);
          const initialPremium = isSuperAdmin ? true : false;
          const userData = {
            uid: user.uid,
            displayName: fallbackName,
            email: user.email || '',
            photoURL: fallbackPhoto,
            role: initialRole,
            isVerified: initialVerified,
            isPremium: initialPremium,
            deviceId: currentDeviceId,
            createdAt: new Date().toISOString(),
            lastLogin: new Date().toISOString()
          };
          await setDoc(userDocRef, userData);

          await setDoc(doc(db, 'public_profiles', user.uid), {
            uid: user.uid,
            displayName: fallbackName,
            photoURL: fallbackPhoto,
            role: initialRole,
            isVerified: initialVerified,
            isPremium: initialPremium,
            deviceId: currentDeviceId,
            createdAt: new Date().toISOString(),
          });

          globalRole = initialRole;
          globalIsPremium = initialPremium;
          globalIsAdmin = isSuperAdmin;
          globalIsVerified = initialVerified;
          globalPhotoURL = fallbackPhoto;
          globalLoading = false;
          notifySubscribers();
        } else {

          const userData = userDoc.data();

          if (userData.deviceId !== currentDeviceId) {
            try {
              await setDoc(userDocRef, { deviceId: currentDeviceId, lastLogin: new Date().toISOString() }, { merge: true });
              await setDoc(doc(db, 'public_profiles', user.uid), { deviceId: currentDeviceId }, { merge: true });
            } catch {}
          }

          if (isSuperAdmin && (userData.role !== 'admin' || !userData.isVerified || !userData.isPremium)) {
            userData.role = 'admin';
            userData.isVerified = true;
            userData.isPremium = true;
            try {
              await setDoc(userDocRef, { role: 'admin', isVerified: true, isPremium: true }, { merge: true });
              await setDoc(doc(db, 'public_profiles', user.uid), { role: 'admin', isVerified: true, isPremium: true }, { merge: true });
            } catch (err) {
              console.error("Error auto-granting super admin rights:", err);
            }
          }
          globalRole = isSuperAdmin ? 'admin' : (userData.role || 'user');
          globalIsPremium = isSuperAdmin ? true : (userData.isPremium || false);
          globalIsAdmin = globalRole === 'admin';
          globalIsVerified = isSuperAdmin ? true : (userData.isVerified || globalRole === 'admin' || globalRole === 'moderator' || globalRole === 'beta-tester' || user.emailVerified || false);
          globalPhotoURL = userData.photoURL || fallbackPhoto;
          globalLoading = false;
          notifySubscribers();
        }

        userDocUnsubscribe = onSnapshot(userDocRef, async (snapshot) => {
          if (snapshot.exists()) {
            const userData = snapshot.data();
            globalRole = isSuperAdmin ? 'admin' : (userData.role || 'user');
            globalIsPremium = isSuperAdmin ? true : (userData.isPremium || false);
            globalIsAdmin = globalRole === 'admin';
            globalIsVerified = isSuperAdmin ? true : (userData.isVerified || globalRole === 'admin' || globalRole === 'moderator' || globalRole === 'beta-tester' || user.emailVerified || false);
            globalPhotoURL = userData.photoURL || fallbackPhoto;
            userIsBlockedDoc = !!userData.isBlocked;
            checkBlockingState();

            if (user.emailVerified && !userData.isVerified) {
              try {
                await setDoc(userDocRef, { isVerified: true }, { merge: true });
                await setDoc(doc(db, 'public_profiles', user.uid), { isVerified: true }, { merge: true });
              } catch (err) {
                console.error("Error auto-verifying user in snapshot:", err);
              }
            }
          }
          globalLoading = false;
          notifySubscribers();
        }, (err) => {
          console.error("User document subscription error:", err);
          globalLoading = false;
          notifySubscribers();
        });

      } catch (e) {
        console.error("Error fetching user role:", e);
        globalIsAdmin = false;
        globalRole = 'user';
        globalIsPremium = false;
        globalIsVerified = user.emailVerified || false;
        globalPhotoURL = user.photoURL || null;
        globalLoading = false;
        notifySubscribers();
      }

      PresenceManager.init(user);
    } else {
      globalIsAdmin = false;
      globalRole = 'user';
      globalIsPremium = false;
      globalIsVerified = false;
      globalPhotoURL = null;
      globalLoading = false;
      notifySubscribers();
      PresenceManager.cleanup();
    }
  });
};

initAuth();

export function useAuth() {
  const [stamp, setStamp] = useState(0);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const update = () => setStamp(prev => prev + 1);
    subscribers.add(update);
    return () => {
      subscribers.delete(update);
    };
  }, []);

  const loginWithGoogleRedirect = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err: any) {
      if (err.code === 'auth/unauthorized-domain') {
        const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
        setError(`UNAUTHORIZED_DOMAIN:${currentHost}`);
      } else {
        setError(err.code || err.message || "Error signing in with Google via redirect");
      }
      setIsLoggingIn(false);
    }
  };

  const loginWithGoogle = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setError(null);

    const isIframe = typeof window !== 'undefined' && window.self !== window.top;

    if (isIframe) {
      try {
        await signInWithPopup(auth, googleProvider);
        localStorage.setItem('auth_session_start_time', Date.now().toString());
      } catch (err: any) {
        if (err.code === 'auth/popup-closed-by-user') {
          setIsLoggingIn(false);
          return;
        }
        if (err.code === 'auth/unauthorized-domain') {
          const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
          setError(`UNAUTHORIZED_DOMAIN:${currentHost}`);
        } else {
          setError("IFRAME_AUTH_RESTRICTED");
        }
      } finally {
        setIsLoggingIn(false);
      }
      return;
    }

    try {
      // Primary call: signInWithPopup executed synchronously from click gesture
      await signInWithPopup(auth, googleProvider);
      localStorage.setItem('auth_session_start_time', Date.now().toString());
    } catch (popupErr: any) {
      if (popupErr.code === 'auth/popup-closed-by-user') {
        setIsLoggingIn(false);
        return;
      }
      if (popupErr.code === 'auth/unauthorized-domain') {
        const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
        setError(`UNAUTHORIZED_DOMAIN:${currentHost}`);
        setIsLoggingIn(false);
        return;
      }
      if (popupErr.code === 'auth/operation-not-allowed') {
        setError("OPERATION_NOT_ALLOWED");
        setIsLoggingIn(false);
        return;
      }

      // If popup is blocked by mobile browser or adblocker, fall back to signInWithRedirect
      try {
        await signInWithRedirect(auth, googleProvider);
      } catch (redirectErr: any) {
        if (redirectErr.code === 'auth/unauthorized-domain') {
          const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
          setError(`UNAUTHORIZED_DOMAIN:${currentHost}`);
        } else {
          setError("POPUP_BLOCKED");
        }
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const loginWithEmail = async (email: string, password?: string) => {
    setError(null);
    const curLang = getCurrentLang();
    if (!password) {
      setError(
        pickLang(curLang, {
          ru: 'Пожалуйста, введите пароль.',
          en: 'Please provide a password.',
          by: 'Калі ласка, увядзіце пароль.',
          de: 'Bitte geben Sie ein Passwort ein.',
          fr: 'Veuillez saisir un mot de passe.',
          zh: '请输入密码。',
        })
      );
      return;
    }

    const emailValidation = validateEmailFormat(email, curLang);
    if (!emailValidation.valid) {
      const errText =
        emailValidation.localizedError ||
        emailValidation.error ||
        pickLang(curLang, {
          ru: 'Некорректный email.',
          en: 'Invalid email.',
          by: 'Некарэктны email.',
          de: 'Ungültige E-Mail.',
          fr: 'E-mail invalide.',
          zh: '电子邮箱无效。',
        });
      setError(errText);
      throw new Error(errText);
    }

    // Brute-force rate limiting check
    const rateStatus = checkRateLimitStatus(email);
    if (rateStatus.isLocked) {
      const sec = rateStatus.remainingSeconds;
      const lockMsg = pickLang(curLang, {
        ru: `Слишком много неудачных попыток входа! Аккаунт временно заблокирован на ${sec} сек. в целях безопасности.`,
        en: `Too many failed login attempts! Account temporarily locked for ${sec}s for security.`,
        by: `Занадта шмат няўдалых спроб уваходу! Акаўнт часова заблакаваны на ${sec} сек. у мэтах бяспекі.`,
        de: `Zu viele fehlgeschlagene Anmeldeversuche! Konto aus Sicherheitsgründen für ${sec} Sek. gesperrt.`,
        fr: `Trop de tentatives de connexion échouées ! Compte temporairement verrouillé pendant ${sec} s pour des raisons de sécurité.`,
        zh: `登录失败次数过多！出于安全考虑，账户已临时锁定 ${sec} 秒。`,
      });
      setError(lockMsg);
      throw new Error(lockMsg);
    }

    setIsLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      localStorage.setItem('auth_session_start_time', Date.now().toString());
      resetLoginAttempts(email);
    } catch (error: any) {
      const attemptRes = recordFailedLoginAttempt(email);
      if (attemptRes.isLocked) {
        const sec = attemptRes.remainingSeconds;
        const lockMsg = pickLang(curLang, {
          ru: `Превышен лимит попыток! Вход заблокирован на ${sec} сек.`,
          en: `Attempt limit exceeded! Login locked for ${sec}s.`,
          by: `Перавышаны ліміт спроб! Уваход заблакаваны на ${sec} сек.`,
          de: `Versuchslimit überschritten! Anmeldung für ${sec} Sek. gesperrt.`,
          fr: `Limite de tentatives dépassée ! Connexion bloquée pendant ${sec} s.`,
          zh: `已超出尝试次数上限！登录已被锁定 ${sec} 秒。`,
        });
        setError(lockMsg);
        throw new Error(lockMsg);
      }
      setError(error.message);
      throw error;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const registerWithEmail = async (
    email: string,
    password?: string,
    profile?: {
      displayName?: string;
      photoURL?: string;
      bio?: string;
      tagColor?: string;
      statusMessage?: string;
      signature?: string;
    }
  ) => {
    setError(null);
    const curLang = getCurrentLang();
    if (!password) {
      setError(
        pickLang(curLang, {
          ru: 'Пожалуйста, введите пароль.',
          en: 'Please provide a password.',
          by: 'Калі ласка, увядзіце пароль.',
          de: 'Bitte geben Sie ein Passwort ein.',
          fr: 'Veuillez saisir un mot de passe.',
          zh: '请输入密码。',
        })
      );
      return;
    }

    // Security validation of email (rejects disposable email domains)
    const emailValidation = validateEmailFormat(email, curLang);
    if (!emailValidation.valid) {
      const errText =
        emailValidation.localizedError ||
        emailValidation.error ||
        pickLang(curLang, {
          ru: 'Некорректный email.',
          en: 'Invalid email.',
          by: 'Некарэктны email.',
          de: 'Ungültige E-Mail.',
          fr: 'E-mail invalide.',
          zh: '电子邮箱无效。',
        });
      setError(errText);
      throw new Error(errText);
    }

    if (password.length < 6) {
      const passMsg = pickLang(curLang, {
        ru: 'Пароль должен содержать как минимум 6 символов.',
        en: 'Password must be at least 6 characters long.',
        by: 'Пароль павінен змяшчаць мінімум 6 сімвалаў.',
        de: 'Das Passwort muss mindestens 6 Zeichen lang sein.',
        fr: 'Le mot de passe doit contenir au moins 6 caractères.',
        zh: '密码长度至少为 6 个字符。',
      });
      setError(passMsg);
      throw new Error(passMsg);
    }

    setIsLoggingIn(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      localStorage.setItem('auth_session_start_time', Date.now().toString());
      resetLoginAttempts(email);
      if (profile && cred.user) {
        const dName = profile.displayName || email.split('@')[0];
        const pUrl = profile.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(dName)}`;
        await updateProfile(cred.user, { displayName: dName, photoURL: pUrl }).catch(e => console.warn('updateProfile:', e));
        await setDoc(doc(db, 'public_profiles', cred.user.uid), {
          displayName: dName,
          photoURL: pUrl,
          bio: profile.bio || '',
          tagColor: profile.tagColor || '#ff4d4d',
          statusMessage: profile.statusMessage || '',
          signature: profile.signature || '',
          xp: 100,
          reputation: 25,
          email: email,
          isVerified: false,
          isPremium: false,
          createdAt: Date.now()
        }, { merge: true }).catch(e => console.warn('save profile:', e));
      }
    } catch (error: any) {
      setError(error.message);
      throw error;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const logout = async () => {
    setError(null);
    try {
      localStorage.removeItem('auth_session_start_time');
      await signOut(auth);
    } catch (error: any) {
      setError(error.message);
    }
  };

  const proxiedUser = getProxiedUser();

  const securityReport: AccountSecurityReport = useMemo(() => {
    return evaluateAccountSecurity(
      proxiedUser,
      { role: globalRole, isVerified: globalIsVerified, isBlocked: globalIsBlocked },
      blockedDevicesList,
      blockedEmailsList
    );
  }, [proxiedUser, globalRole, globalIsVerified, globalIsBlocked, stamp]);

  return {
    user: proxiedUser,
    loading: globalLoading,
    isAdmin: globalIsAdmin,
    role: globalRole,
    isPremium: globalIsPremium,
    isVerified: globalIsVerified,
    isBlocked: globalIsBlocked,
    deviceId: getDeviceId(),
    securityReport,
    isDeviceTrusted: proxiedUser ? isCurrentDeviceTrusted(proxiedUser.uid) : false,
    trustDevice: () => {
      if (proxiedUser) markDeviceTrusted(proxiedUser.uid, 30);
    },
    error: error || globalAuthError,
    loginWithGoogle,
    loginWithGoogleRedirect,
    loginWithEmail,
    registerWithEmail,
    logout,
    isLoggingIn,
    sendPasswordReset: async (email: string) => {
      setError(null);
      try {
        await sendPasswordResetEmail(auth, email);
      } catch (error: any) {
        setError(error.message);
        throw error;
      }
    },
    sendVerificationEmail: async () => {
      if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
      }
    },
    reloadUser: async () => {
      if (auth.currentUser) {
        await auth.currentUser.reload();
        if (auth.currentUser.emailVerified) {
          globalIsVerified = true;
          await setDoc(doc(db, 'users', auth.currentUser.uid), { isVerified: true }, { merge: true });
          await setDoc(doc(db, 'public_profiles', auth.currentUser.uid), { isVerified: true }, { merge: true });
          notifySubscribers();
        }
      }
    },
    updateGlobalPhoto: (url: string) => {
      globalPhotoURL = url;
      notifySubscribers();
    }
  };
}
