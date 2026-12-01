import { Language } from '../data/translations';
import { pickLang } from './i18nHelpers';

/**
 * Translates technical Firebase/Google auth error codes into detailed,
 * human-friendly explanation messages across all 6 supported languages.
 */
export function getHumanFriendlyError(error: any, lang: Language): string {
  const code = error?.code || '';
  const message = error?.message || '';
  const lowerMsg = message.toLowerCase();

  switch (code) {
    case 'auth/email-already-in-use':
      return pickLang(lang, {
        ru: 'Этот адрес почты уже занят другим аккаунтом. Попробуйте восстановить пароль или войдите через эту почту.',
        en: 'This email address is already registered. Please sign in or use password recovery.',
        by: 'Гэты адрас пошты ўжо заняты іншым акаўнтам. Паспрабуйце аднавіць пароль або ўвайдзіце праз гэтую пошту.',
        de: 'Diese E-Mail-Adresse ist bereits registriert. Bitte melden Sie sich an oder setzen Sie Ihr Passwort zurück.',
        fr: 'Cette adresse e-mail est déjà utilisée. Veuillez vous connecter ou réinitialiser votre mot de passe.',
        zh: '该邮箱地址已被注册。请直接登录或使用密码找回功能。',
      });
    case 'auth/invalid-email':
      return pickLang(lang, {
        ru: 'Неверный формат адреса электронной почты. Проверьте наличие @, домена и отсутствие пробелов.',
        en: 'Invalid email address format. Please check for typos, missing "@" symbol, domain, or spaces.',
        by: 'Няправільны фармат электроннай пошты. Праверце наяўнасць @, дамена і адсутнасць прабелаў.',
        de: 'Ungültiges E-Mail-Format. Bitte prüfen Sie auf Tippfehler, fehlendes "@", Domain oder Leerzeichen.',
        fr: 'Format d’adresse e-mail invalide. Vérifiez la présence du « @ », du domaine et l’absence d’espaces.',
        zh: '邮箱格式无效。请检查是否包含“@”、域名及多余空格。',
      });
    case 'auth/weak-password':
      return pickLang(lang, {
        ru: 'Слишком простой или короткий пароль! Пароль должен содержать минимум 6 символов.',
        en: 'Your password is too weak! Please create a password with at least 6 characters.',
        by: 'Занадта просты або кароткі пароль! Пароль павінен змяшчаць мінімум 6 сімвалаў.',
        de: 'Ihr Passwort ist zu schwach! Bitte wählen Sie ein Passwort mit mindestens 6 Zeichen.',
        fr: 'Votre mot de passe est trop faible ! Veuillez choisir un mot de passe d’au moins 6 caractères.',
        zh: '密码强度不足！为了账号安全，请设置至少 6 位字符的密码。',
      });
    case 'auth/user-not-found':
      return pickLang(lang, {
        ru: 'Пользователь с такой электронной почтой не найден. Проверьте адрес или перейдите на вкладку регистрации.',
        en: 'No user found with this email. Please verify spelling or switch to the sign-up tab.',
        by: 'Карыстальнік з такой поштай не знойдзены. Праверце адрас або перайдзіце да рэгістрацыі.',
        de: 'Kein Benutzer mit dieser E-Mail gefunden. Bitte prüfen Sie die Schreibweise oder registrieren Sie sich.',
        fr: 'Aucun utilisateur trouvé avec cet e-mail. Vérifiez l’adresse ou passez à l’inscription.',
        zh: '未找到使用该邮箱的用户。请检查拼写或切换至注册标签页。',
      });
    case 'auth/wrong-password':
      return pickLang(lang, {
        ru: 'Неверно указан пароль. Проверьте раскладку клавиатуры и отключите Caps Lock.',
        en: 'Incorrect password. Please verify Caps Lock and your keyboard layout.',
        by: 'Няправільна ўказаны пароль. Праверце раскладку клавіятуры і Caps Lock.',
        de: 'Falsches Passwort. Bitte überprüfen Sie Feststelltaste und Tastaturlayout.',
        fr: 'Mot de passe incorrect. Vérifiez le verrouillage majuscule et la disposition du clavier.',
        zh: '密码错误。请检查输入法及大写锁定 (Caps Lock) 状态。',
      });
    case 'auth/invalid-credential':
      return pickLang(lang, {
        ru: 'Неверный логин или пароль. Проверьте почту, пароль, раскладку клавиатуры и Caps Lock.',
        en: 'Invalid email or password. Please double-check your credentials, layout, and Caps Lock.',
        by: 'Няправільны лагін або пароль. Праверце пошту, пароль, раскладку і Caps Lock.',
        de: 'Ungültige E-Mail oder ungültiges Passwort. Bitte prüfen Sie Ihre Zugangsdaten.',
        fr: 'E-mail ou mot de passe invalide. Veuillez vérifier vos identifiants.',
        zh: '邮箱或密码无效。请仔细检查账号、密码及大小写状态。',
      });
    case 'auth/too-many-requests':
      return pickLang(lang, {
        ru: 'Слишком много неудачных попыток входа! Доступ временно ограничен на 2–3 минуты для вашей защиты.',
        en: 'Too many failed login attempts! Access is temporarily limited for 2–3 minutes for your protection.',
        by: 'Занадта шмат няўдалых спроб уваходу! Доступ часова абмежаваны на 2–3 хвіліны.',
        de: 'Zu viele fehlgeschlagene Anmeldeversuche! Zugriff vorübergehend für 2–3 Minuten gesperrt.',
        fr: 'Trop de tentatives infructueuses ! Accès temporairement bloqué pendant 2 à 3 minutes.',
        zh: '失败尝试次数过多！为保护您的账号，访问已暂时限制 2-3 分钟。',
      });
    case 'auth/user-disabled':
      return pickLang(lang, {
        ru: 'Этот аккаунт заблокирован или деактивирован администрацией проекта.',
        en: 'This user account has been suspended or disabled by project administration.',
        by: 'Гэты акаўнт заблакіраваны або дэактываваны адміністрацыяй праекта.',
        de: 'Dieses Benutzerkonto wurde von der Projektadministration deaktiviert.',
        fr: 'Ce compte utilisateur a été désactivé par l’administration du projet.',
        zh: '该用户账号已被项目管理员停用或封禁。',
      });
    case 'auth/network-request-failed':
      return pickLang(lang, {
        ru: 'Проблема с интернет-соединением. Проверьте сеть и попробуйте снова.',
        en: 'Network issue. Failed to connect to authorization servers. Check your connection and try again.',
        by: 'Праблема з інтэрнэт-злучэннем. Праверце сетку і паспрабуйце зноў.',
        de: 'Netzwerkfehler. Verbindung zu den Auth-Servern fehlgeschlagen. Bitte erneut versuchen.',
        fr: 'Problème réseau. Impossible de joindre les serveurs d’authentification.',
        zh: '网络连接失败。无法连接身份验证服务器，请检查网络后重试。',
      });
    case 'auth/operation-not-allowed':
      return pickLang(lang, {
        ru: 'Вход по связке почта/пароль временно отключён администратором.',
        en: 'Email/password sign-in is temporarily disabled by an administrator.',
        by: 'Уваход па пошце/паролі часова адключаны адміністратарам.',
        de: 'Die Anmeldung per E-Mail/Passwort ist derzeit vom Administrator deaktiviert.',
        fr: 'La connexion par e-mail/mot de passe est temporairement désactivée.',
        zh: '管理员已暂时禁用邮箱/密码登录方式。',
      });
    default:
      if (lowerMsg.includes('already-in-use') || lowerMsg.includes('already registered') || lowerMsg.includes('email-already-in-use')) {
        return pickLang(lang, {
          ru: 'Этот E-mail уже используется другим пользователем.',
          en: 'This email address is already in use by another user.',
          by: 'Гэты E-mail ужо выкарыстоўваецца іншым карыстальнікам.',
          de: 'Diese E-Mail wird bereits von einem anderen Benutzer verwendet.',
          fr: 'Cet e-mail est déjà utilisé par un autre compte.',
          zh: '该邮箱已被其他用户使用。',
        });
      }
      if (lowerMsg.includes('wrong-password') || lowerMsg.includes('invalid-credential') || lowerMsg.includes('wrong password')) {
        return pickLang(lang, {
          ru: 'Неверные данные входа. Проверьте почту, пароль, раскладку и Caps Lock.',
          en: 'Invalid credentials. Please check your email, password, keyboard layout, and Caps Lock.',
          by: 'Няправільныя дадзеныя ўваходу. Праверце пошту, пароль і Caps Lock.',
          de: 'Ungültige Anmeldedaten. Bitte prüfen Sie E-Mail und Passwort.',
          fr: 'Identifiants invalides. Vérifiez votre e-mail et votre mot de passe.',
          zh: '登录凭据无效，请检查邮箱、密码及大小写设置。',
        });
      }
      if (lowerMsg.includes('weak-password') || lowerMsg.includes('weak password')) {
        return pickLang(lang, {
          ru: 'Указан слишком слабый пароль. Сделайте его длиннее 6 символов.',
          en: 'Password is too weak. Use more than 6 characters.',
          by: 'Указаны занадта слабый пароль. Зрабіце яго даўжэйшым за 6 сімвалаў.',
          de: 'Das Passwort ist zu schwach. Verwenden Sie mindestens 6 Zeichen.',
          fr: 'Mot de passe trop faible. Utilisez au moins 6 caractères.',
          zh: '密码过于简单，请至少输入 6 个字符。',
        });
      }
      if (lowerMsg.includes('too-many-requests') || lowerMsg.includes('too many requests')) {
        return pickLang(lang, {
          ru: 'Превышен лимит попыток. Подождите несколько минут перед следующей попыткой.',
          en: 'Attempt limit exceeded. Please wait a few minutes before trying again.',
          by: 'Перавышаны ліміт спроб. Пачакайце некалькі хвілін перад наступнай спробай.',
          de: 'Versuchslimit überschritten. Bitte warten Sie einige Minuten.',
          fr: 'Limite de tentatives dépassée. Patientez quelques minutes.',
          zh: '尝试次数过多，请等待几分钟后再试。',
        });
      }
      return pickLang(lang, {
        ru: `Ошибка авторизации: ${message || 'Неизвестная ошибка'}. Проверьте поля и попробуйте снова.`,
        en: `Authentication error: ${message || 'Unknown error'}. Please verify fields and try again.`,
        by: `Памылка аўтарызацыі: ${message || 'Невядомая памылка'}. Праверце палі і паспрабуйце зноў.`,
        de: `Authentifizierungsfehler: ${message || 'Unbekannter Fehler'}. Bitte Felder prüfen.`,
        fr: `Erreur d’authentification : ${message || 'Erreur inconnue'}. Vérifiez les champs.`,
        zh: `认证出错：${message || '未知错误'}。请检查输入并重试。`,
      });
  }
}
