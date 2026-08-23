import { 
  DailyMission, 
  DailyMissionsState, 
  DailyMissionCategory, 
  DailyMissionActionType, 
  DailyStreakData 
} from '../types/dailyMissions';
import { safeStorage } from './securityStorage';
import { gamificationEngine } from './gamification';
import { soundEngine } from './audioSynth';
import { logger } from './logger';

export interface MissionTemplate {
  templateId: string;
  title: {
    ru: string;
    en: string;
    by: string;
    de: string;
    fr: string;
    zh: string;
  };
  description: {
    ru: string;
    en: string;
    by: string;
    de: string;
    fr: string;
    zh: string;
  };
  category: DailyMissionCategory;
  actionType: DailyMissionActionType;
  target: number;
  rewardPoints: number;
  rewardXp: number;
  icon: string;
  targetSection: 'theories' | 'blog' | 'forum' | 'warp';
  targetParam?: string;
}

const MISSION_TEMPLATES: MissionTemplate[] = [
  // --- KNOWLEDGE BASE MISSIONS ---
  {
    templateId: 'kb_study_protocol',
    title: {
      ru: 'Изучить Протокол AHA v6',
      en: 'Study AHA Protocol v6 Archive',
      by: 'Вывучыць Пратакол AHA v6',
      de: 'Studiere das AHA-Protokoll v6',
      fr: 'Étudier le protocole AHA v6',
      zh: '研读 AHA 协议 v6 架构档案'
    },
    description: {
      ru: 'Откройте и изучите архитектурный разбор IPv6-First протокола и P2P-соединений в Базе Знаний Министерства.',
      en: 'Open and inspect the IPv6-First protocol and P2P connection architecture in the Ministry Knowledge Base.',
      by: 'Адкрыйце і вывучыце архітэктурны разбор пратакола AHA v6 у Базе Ведаў Міністэрства.',
      de: 'Öffne und analysiere die IPv6-First-Architektur in der Wissensdatenbank des Ministeriums.',
      fr: 'Consultez l’analyse de l’architecture IPv6-First dans la base de connaissances du Ministère.',
      zh: '在内阁智库档案中查阅 IPv6 优先与 P2P 网络架构解析。'
    },
    category: 'knowledge_base',
    actionType: 'read_theory',
    target: 1,
    rewardPoints: 200,
    rewardXp: 80,
    icon: 'BookOpen',
    targetSection: 'theories',
    targetParam: 'theory-aha-protocol'
  },
  {
    templateId: 'kb_read_theories_trio',
    title: {
      ru: 'Исследовать 2 статьи Базы Знаний',
      en: 'Research 2 Knowledge Base Dossiers',
      by: 'Даследаваць 2 артыкулы Базы Ведаў',
      de: 'Erforsche 2 Dossiers der Wissensbasis',
      fr: 'Consulter 2 dossiers de connaissances',
      zh: '研读 2 篇智库机密文献'
    },
    description: {
      ru: 'Погрузитесь в хроники Недотёп в масках, лор Эона Радости и технические спецификации.',
      en: 'Delve into the Masked Fools chronicles, Aeon of Elation lore, and technical dossiers.',
      by: 'Пагрузіцеся ў хронікі Недарэк у масках і лор Эона Радасці.',
      de: 'Tauche in die Archive der Maskierten Narren und des Äons der Freude ein.',
      fr: 'Explorez les chroniques des Fous masqués et le lore de l’Éon de l’Allégresse.',
      zh: '探索假面愚者编年史与欢愉星神的宇宙哲学论述。'
    },
    category: 'archive_study',
    actionType: 'read_theory',
    target: 2,
    rewardPoints: 250,
    rewardXp: 100,
    icon: 'Layers',
    targetSection: 'theories'
  },
  {
    templateId: 'kb_bookmark_favorites',
    title: {
      ru: 'Сохранить статью в Избранное',
      en: 'Bookmark Knowledge Base Dossier',
      by: 'Захаваць артыкул у Выбранае',
      de: 'Füge Dossier zu den Favoriten hinzu',
      fr: 'Ajouter un dossier aux Favoris',
      zh: '将智库档案加入特别收藏'
    },
    description: {
      ru: 'Отметьте звездой важную теорию или технический документ для быстрого доступа.',
      en: 'Star a crucial theory or technical document for immediate access.',
      by: 'Адзначце зоркай важную тэорыю для хуткага доступу.',
      de: 'Markiere eine wichtige Theorie mit einem Stern für schnellen Zugriff.',
      fr: 'Ajoutez une étoile à un document clé pour un accès instantané.',
      zh: '将关键技术论述或星神文献点亮星标收藏。'
    },
    category: 'knowledge_base',
    actionType: 'bookmark_favorite',
    target: 1,
    rewardPoints: 180,
    rewardXp: 70,
    icon: 'Star',
    targetSection: 'theories'
  },
  {
    templateId: 'kb_export_pdf_dossier',
    title: {
      ru: 'Экспортировать Досье в PDF',
      en: 'Export Ministry Dossier to PDF',
      by: 'Экспартаваць Дасье ў PDF',
      de: 'Exportiere Dossier als PDF',
      fr: 'Exporter un dossier en PDF',
      zh: '将内阁文献导出为高清 PDF 报告'
    },
    description: {
      ru: 'Сгенерируйте оффлайн PDF-отчет любой статьи из архива знаний Министерства.',
      en: 'Generate an offline formatted PDF brief of any document from the Ministry archives.',
      by: 'Згенеруйце афлайн PDF-справаздачу любога артыкула з архіва Міністэрства.',
      de: 'Generiere ein formatiertes PDF-Dokument aus den Archiven des Ministeriums.',
      fr: 'Générez un rapport PDF hors ligne depuis les archives du Ministère.',
      zh: '从内阁机密档案中生成并下载一份排版严谨的 PDF 文献。'
    },
    category: 'archive_study',
    actionType: 'export_pdf',
    target: 1,
    rewardPoints: 260,
    rewardXp: 110,
    icon: 'FileDown',
    targetSection: 'theories'
  },
  {
    templateId: 'kb_search_archives',
    title: {
      ru: 'Поиск по Индексу Базы Знаний',
      en: 'Query the Knowledge Base Index',
      by: 'Пошук па Індэксе Базы Ведаў',
      de: 'Durchsuche den Wissensindex',
      fr: 'Rechercher dans l’index des connaissances',
      zh: '检索内阁智库全文数据库'
    },
    description: {
      ru: 'Воспользуйтесь поисковой строкой Базы Знаний для фильтрации данных по ключевым словам.',
      en: 'Utilize the Knowledge Base search engine to index topics by technical keywords.',
      by: 'Скарыстайцеся пошукавым радком Базы Ведаў для фільтрацыі даных.',
      de: 'Nutze die Suchfunktion, um Fachbegriffe in den Archiven zu filtern.',
      fr: 'Utilisez le moteur de recherche pour filtrer les archives par mots-clés.',
      zh: '在智库搜索栏中输入核心关键词进行文献深度筛选。'
    },
    category: 'knowledge_base',
    actionType: 'search_knowledge',
    target: 1,
    rewardPoints: 160,
    rewardXp: 60,
    icon: 'Search',
    targetSection: 'theories'
  },

  // --- BLOG ENGAGEMENT MISSIONS ---
  {
    templateId: 'blog_read_latest_dispatch',
    title: {
      ru: 'Прочесть Свежий Блог-Диспатч',
      en: 'Read Latest Ministry Blog Dispatch',
      by: 'Прачытаць Свежы Блог-Дыспатч',
      de: 'Lies die neueste Ministeriums-Depesche',
      fr: 'Lire la dernière dépêche du Blog',
      zh: '阅读内阁最新官方博客通报'
    },
    description: {
      ru: 'Ознакомьтесь с актуальными новостями, апдейтами протокола и хрониками сообщества.',
      en: 'Read current announcements, protocol performance updates, and community dispatches.',
      by: 'Азнаёмцеся з актуальнымі навінамі і апдэйтамі ў блогу Міністэрства.',
      de: 'Informiere dich über aktuelle Ankündigungen und Protokoll-Updates im Blog.',
      fr: 'Découvrez les actualités et les mises à jour du protocole dans le blog officiel.',
      zh: '查阅内阁博客最新的开发进度汇报与网络调优动态。'
    },
    category: 'blog_engagement',
    actionType: 'read_blog',
    target: 1,
    rewardPoints: 180,
    rewardXp: 75,
    icon: 'Newspaper',
    targetSection: 'blog'
  },
  {
    templateId: 'blog_leave_comment',
    title: {
      ru: 'Оставить Комментарий в Блоге/Архиве',
      en: 'Leave Feedback on a Dispatch',
      by: 'Пакінуць Каментар у Блогу',
      de: 'Hinterlasse einen Kommentar im Blog',
      fr: 'Publier un commentaire sur un article',
      zh: '在博客或档案下方发表学术见解'
    },
    description: {
      ru: 'Поделитесь мыслями или задайте вопрос исследователям в секции комментариев.',
      en: 'Share your insights or post an inquiry to researchers in the comments thread.',
      by: 'Падзяліцеся думкамі ў секцыі каментароў да артыкула.',
      de: 'Teile deine Gedanken oder stelle Fragen im Kommentarbereich.',
      fr: 'Partagez votre avis ou posez une question dans l’espace commentaires.',
      zh: '在文章底部评论区与其他学者交流互动，留下你的独到见解。'
    },
    category: 'blog_engagement',
    actionType: 'leave_comment',
    target: 1,
    rewardPoints: 300,
    rewardXp: 130,
    icon: 'MessageSquare',
    targetSection: 'blog'
  },
  {
    templateId: 'blog_share_dispatch',
    title: {
      ru: 'Поделиться Блог-Статьей',
      en: 'Transmit Ministry Dispatch Link',
      by: 'Падзяліцца Блог-Артыкулам',
      de: 'Teile den Link eines Blog-Artikels',
      fr: 'Partager le lien d’une dépêche',
      zh: '分享转发内阁博客专栏'
    },
    description: {
      ru: 'Скопируйте ссылку или отправьте статью союзникам через меню «Поделиться».',
      en: 'Copy link or transmit the dispatch to fellow explorers via the share drawer.',
      by: 'Скапіруйце спасылку ці адпраўце артыкул паплечнікам праз меню «Падзяліцца».',
      de: 'Kopiere den Link oder teile den Beitrag mit Verbündeten.',
      fr: 'Copiez le lien ou partagez la dépêche avec vos alliés.',
      zh: '点击分享按钮复制链接或将文章传递给同盟开拓者。'
    },
    category: 'ministry_dispatch',
    actionType: 'share_dispatch',
    target: 1,
    rewardPoints: 220,
    rewardXp: 85,
    icon: 'Share2',
    targetSection: 'blog'
  },
  {
    templateId: 'blog_explore_two_posts',
    title: {
      ru: 'Изучить 2 Записи Блога',
      en: 'Read 2 Ministry Blog Entries',
      by: 'Вывучыць 2 Запісы Блога',
      de: 'Lies 2 Blog-Beiträge des Ministeriums',
      fr: 'Explorer 2 articles du blog officiel',
      zh: '通读 2 篇内阁特刊文章'
    },
    description: {
      ru: 'Просмотрите две разные публикации в блоге Министерства и оцените их содержание.',
      en: 'Read through two distinct articles in the Ministry Blog channel.',
      by: 'Прагледзьце дзве розныя публікацыі ў блогу Міністэрства.',
      de: 'Lies zwei verschiedene Artikel im Ministeriums-Blog.',
      fr: 'Parcourez deux publications différentes du blog du Ministère.',
      zh: '完整浏览 2 篇不同的内阁专栏或社区精选长文。'
    },
    category: 'blog_engagement',
    actionType: 'read_blog',
    target: 2,
    rewardPoints: 280,
    rewardXp: 120,
    icon: 'BookOpen',
    targetSection: 'blog'
  }
];

class DailyMissionsEngine {
  private state: DailyMissionsState | null = null;
  private listeners: Set<() => void> = new Set();
  private STORAGE_KEY = 'aha_daily_missions_state_v2';
  private STREAK_KEY = 'aha_daily_missions_streak_v2';

  constructor() {
    this.init();
    this.setupEventListeners();
  }

  /**
   * Generates a deterministic day key YYYY-MM-DD in UTC
   */
  public getTodayKey(): string {
    const d = new Date();
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Timestamp when today's missions expire (Midnight UTC)
   */
  public getMidnightExpiry(): number {
    const d = new Date();
    const tomorrow = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0));
    return tomorrow.getTime();
  }

  /**
   * Milliseconds remaining until daily reset
   */
  public getTimeUntilReset(): number {
    return Math.max(0, this.getMidnightExpiry() - Date.now());
  }

  /**
   * Formats remaining time as HH:MM:SS
   */
  public formatTimeRemaining(): string {
    const totalMs = this.getTimeUntilReset();
    const totalSecs = Math.floor(totalMs / 1000);
    const hours = Math.floor(totalSecs / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  /**
   * Simple deterministic hash from string to integer
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  /**
   * Loads or regenerates daily missions for current day
   */
  private init() {
    try {
      const todayKey = this.getTodayKey();
      const savedRaw = safeStorage.getItem(this.STORAGE_KEY);
      const streak = this.loadStreakData();

      if (savedRaw) {
        try {
          const parsed: DailyMissionsState = JSON.parse(savedRaw);
          if (parsed && parsed.dayKey === todayKey && Array.isArray(parsed.missions) && parsed.missions.length > 0) {
            this.state = {
              ...parsed,
              streak
            };
            return;
          }
        } catch (e) {
          logger.warn('Failed parsing saved daily missions, regenerating...');
        }
      }

      // Generate new missions for today
      this.state = this.generateMissionsForDay(todayKey, streak);
      this.saveState();
    } catch (err) {
      logger.error('Error initializing daily missions engine:', err);
    }
  }

  /**
   * Loads streak data with day-gap checks
   */
  private loadStreakData(): DailyStreakData {
    const todayKey = this.getTodayKey();
    const defaultStreak: DailyStreakData = {
      currentStreak: 1,
      lastActiveDay: null,
      highestStreak: 1,
      bonusMultiplier: 1.0,
      bonusChestClaimed: false
    };

    try {
      const saved = safeStorage.getItem(this.STREAK_KEY);
      if (!saved) return defaultStreak;

      const parsed: DailyStreakData = JSON.parse(saved);
      if (!parsed.lastActiveDay) return defaultStreak;

      // Calculate day difference between last active day and today
      const lastDate = new Date(parsed.lastActiveDay);
      const todayDate = new Date(todayKey);
      const diffTime = Math.abs(todayDate.getTime() - lastDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        // Same day
        return parsed;
      } else if (diffDays === 1) {
        // Consecutive day
        return {
          ...parsed,
          bonusChestClaimed: false
        };
      } else {
        // Missed a day -> reset streak to 1
        return {
          currentStreak: 1,
          lastActiveDay: null,
          highestStreak: parsed.highestStreak || 1,
          bonusMultiplier: 1.0,
          bonusChestClaimed: false
        };
      }
    } catch (e) {
      return defaultStreak;
    }
  }

  private saveStreakData(streak: DailyStreakData) {
    try {
      safeStorage.setItem(this.STREAK_KEY, JSON.stringify(streak));
    } catch (e) {}
  }

  /**
   * Generates a balanced set of 3 daily tasks (mix of knowledge base and blog engagement)
   */
  private generateMissionsForDay(dayKey: string, streak: DailyStreakData): DailyMissionsState {
    const seed = this.hashString(dayKey);
    const expiresAt = this.getMidnightExpiry();

    // Split templates by category
    const kbTemplates = MISSION_TEMPLATES.filter(t => t.category === 'knowledge_base' || t.category === 'archive_study');
    const blogTemplates = MISSION_TEMPLATES.filter(t => t.category === 'blog_engagement' || t.category === 'ministry_dispatch');

    // Pick 2 KB templates + 1 Blog template or vice versa deterministically
    const kbPick1 = kbTemplates[seed % kbTemplates.length];
    let kbPick2 = kbTemplates[(seed + 1) % kbTemplates.length];
    if (kbPick2.templateId === kbPick1.templateId) {
      kbPick2 = kbTemplates[(seed + 2) % kbTemplates.length];
    }

    const blogPick = blogTemplates[(seed + 3) % blogTemplates.length];

    const selectedTemplates = [kbPick1, blogPick, kbPick2];

    const missions: DailyMission[] = selectedTemplates.map((tmpl, idx) => ({
      id: `mission_${dayKey}_${tmpl.templateId}_${idx}`,
      templateId: tmpl.templateId,
      title: tmpl.title,
      description: tmpl.description,
      category: tmpl.category,
      actionType: tmpl.actionType,
      target: tmpl.target,
      progress: 0,
      completed: false,
      claimed: false,
      rewardPoints: Math.round(tmpl.rewardPoints * streak.bonusMultiplier),
      rewardXp: tmpl.rewardXp,
      icon: tmpl.icon,
      targetSection: tmpl.targetSection,
      targetParam: tmpl.targetParam,
      dayKey,
      expiresAt,
      isRerolled: false
    }));

    return {
      dayKey,
      missions,
      streak,
      allCompleted: false,
      grandRewardClaimed: false,
      rerollsLeft: 1,
      lastGeneratedAt: Date.now()
    };
  }

  private saveState() {
    if (!this.state) return;
    try {
      safeStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {}
  }

  private notify() {
    this.listeners.forEach(cb => {
      try {
        cb();
      } catch (err) {
        console.error('Error in daily missions listener:', err);
      }
    });
  }

  public subscribe(callback: () => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  public getState(): DailyMissionsState {
    const todayKey = this.getTodayKey();
    if (!this.state || this.state.dayKey !== todayKey) {
      this.init();
    }
    return this.state as DailyMissionsState;
  }

  /**
   * Records progress towards daily missions and checks for completions
   */
  public recordProgress(actionType: DailyMissionActionType, delta: number = 1, metadata?: { targetParam?: string; section?: string }) {
    const state = this.getState();
    let hasChanged = false;
    let newlyCompletedMission: DailyMission | null = null;

    const updatedMissions = state.missions.map(mission => {
      if (mission.completed) return mission;
      if (mission.actionType !== actionType) return mission;

      // Check parameter match if template requires specific article
      if (mission.targetParam && metadata?.targetParam && mission.targetParam !== metadata.targetParam) {
        return mission;
      }

      const newProgress = Math.min(mission.target, mission.progress + delta);
      const isCompleted = newProgress >= mission.target;

      if (newProgress !== mission.progress || isCompleted !== mission.completed) {
        hasChanged = true;
        const updated: DailyMission = {
          ...mission,
          progress: newProgress,
          completed: isCompleted
        };
        if (isCompleted && !mission.completed) {
          newlyCompletedMission = updated;
        }
        return updated;
      }
      return mission;
    });

    if (hasChanged) {
      const allCompleted = updatedMissions.every(m => m.completed);
      this.state = {
        ...state,
        missions: updatedMissions,
        allCompleted
      };
      this.saveState();
      this.notify();

      // Trigger celebratory event and sounds
      if (newlyCompletedMission) {
        soundEngine.playChallengeUnlocked();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('aha_daily_mission_completed', {
            detail: {
              missionId: (newlyCompletedMission as DailyMission).id,
              title: (newlyCompletedMission as DailyMission).title.ru,
              rewardPoints: (newlyCompletedMission as DailyMission).rewardPoints
            }
          }));

          // Trigger gamification floating alert
          window.dispatchEvent(new CustomEvent('aha_challenge_unlocked', {
            detail: {
              title: (newlyCompletedMission as DailyMission).title.ru,
              reward: (newlyCompletedMission as DailyMission).rewardPoints
            }
          }));
        }
      }
    }
  }

  /**
   * Claims rewards for a completed daily mission
   */
  public claimReward(missionId: string): boolean {
    const state = this.getState();
    const mission = state.missions.find(m => m.id === missionId);
    if (!mission || !mission.completed || mission.claimed) return false;

    mission.claimed = true;
    this.saveState();

    // Award points and XP via Gamification Engine (this triggers FloatingPointsOverlay directly!)
    gamificationEngine.awardPoints(
      mission.rewardPoints,
      `Ежедневная директива: ${mission.title.ru || mission.title.en}`,
      'jades'
    );

    soundEngine.playQuestClaim();

    // Check if all claimed -> update streak
    const allClaimed = state.missions.every(m => m.claimed);
    if (allClaimed) {
      this.advanceStreak();
    }

    this.notify();
    return true;
  }

  /**
   * Claim all completed daily missions in one single click
   */
  public claimAll(): number {
    const state = this.getState();
    let totalPoints = 0;

    state.missions.forEach(m => {
      if (m.completed && !m.claimed) {
        m.claimed = true;
        totalPoints += m.rewardPoints;
      }
    });

    if (totalPoints > 0) {
      this.saveState();
      gamificationEngine.awardPoints(
        totalPoints,
        'Сбор всех ежедневных директив Министерства',
        'jades'
      );
      soundEngine.playQuestClaim();

      const allClaimed = state.missions.every(m => m.claimed);
      if (allClaimed) {
        this.advanceStreak();
      }

      this.notify();
    }

    return totalPoints;
  }

  /**
   * Advances user daily streak counter and multiplier
   */
  private advanceStreak() {
    if (!this.state) return;
    const todayKey = this.getTodayKey();
    const currentStreak = this.state.streak.lastActiveDay === todayKey 
      ? this.state.streak.currentStreak 
      : this.state.streak.currentStreak + 1;

    const highestStreak = Math.max(this.state.streak.highestStreak, currentStreak);
    // Multiplier scales from 1.0x up to 1.5x max for 7-day streak
    const bonusMultiplier = Math.min(1.5, 1.0 + (Math.min(currentStreak, 7) * 0.07));

    const updatedStreak: DailyStreakData = {
      currentStreak,
      lastActiveDay: todayKey,
      highestStreak,
      bonusMultiplier: Number(bonusMultiplier.toFixed(2)),
      bonusChestClaimed: this.state.streak.bonusChestClaimed
    };

    this.state = {
      ...this.state,
      streak: updatedStreak
    };
    this.saveStreakData(updatedStreak);
    this.saveState();
  }

  /**
   * Claims the Grand Daily Completion Cache (All 3 missions completed)
   */
  public claimGrandDailyChest(): boolean {
    const state = this.getState();
    if (!state.allCompleted || state.grandRewardClaimed) return false;

    const grandPoints = Math.round(350 * state.streak.bonusMultiplier);
    this.state = {
      ...state,
      grandRewardClaimed: true
    };
    this.saveState();

    gamificationEngine.awardPoints(
      grandPoints,
      'Особый Тайник Министерства: Завершение всех директив дня!',
      'jades'
    );
    soundEngine.playQuestClaim();
    this.notify();
    return true;
  }

  /**
   * Reroll a single daily mission for a fresh random directive
   */
  public rerollMission(missionId: string): boolean {
    const state = this.getState();
    if (state.rerollsLeft <= 0) return false;

    const missionIndex = state.missions.findIndex(m => m.id === missionId);
    if (missionIndex === -1 || state.missions[missionIndex].claimed) return false;

    // Pick a template not currently active in today's missions
    const activeTemplateIds = state.missions.map(m => m.templateId);
    const availableTemplates = MISSION_TEMPLATES.filter(t => !activeTemplateIds.includes(t.templateId));
    
    if (availableTemplates.length === 0) return false;

    const randomTemplate = availableTemplates[Math.floor(Math.random() * availableTemplates.length)];
    const dayKey = state.dayKey;

    const newMission: DailyMission = {
      id: `mission_${dayKey}_${randomTemplate.templateId}_rerolled_${Date.now()}`,
      templateId: randomTemplate.templateId,
      title: randomTemplate.title,
      description: randomTemplate.description,
      category: randomTemplate.category,
      actionType: randomTemplate.actionType,
      target: randomTemplate.target,
      progress: 0,
      completed: false,
      claimed: false,
      rewardPoints: Math.round(randomTemplate.rewardPoints * state.streak.bonusMultiplier),
      rewardXp: randomTemplate.rewardXp,
      icon: randomTemplate.icon,
      targetSection: randomTemplate.targetSection,
      targetParam: randomTemplate.targetParam,
      dayKey,
      expiresAt: state.missions[missionIndex].expiresAt,
      isRerolled: true
    };

    const newMissions = [...state.missions];
    newMissions[missionIndex] = newMission;

    this.state = {
      ...state,
      missions: newMissions,
      rerollsLeft: state.rerollsLeft - 1,
      allCompleted: newMissions.every(m => m.completed)
    };

    this.saveState();
    soundEngine.playPointsAwarded();
    this.notify();
    return true;
  }

  /**
   * Global event listeners wired to app-wide actions
   */
  private setupEventListeners() {
    if (typeof window === 'undefined') return;

    window.addEventListener('aha_theory_read', (e: any) => {
      this.recordProgress('read_theory', 1, { targetParam: e.detail?.theoryId, section: 'theories' });
    });

    window.addEventListener('aha_blog_read', (e: any) => {
      this.recordProgress('read_blog', 1, { targetParam: e.detail?.postId, section: 'blog' });
    });

    window.addEventListener('aha_comment_added', () => {
      this.recordProgress('leave_comment', 1);
    });

    window.addEventListener('aha_favorite_added', () => {
      this.recordProgress('bookmark_favorite', 1);
    });

    window.addEventListener('aha_pdf_exported', () => {
      this.recordProgress('export_pdf', 1);
    });

    window.addEventListener('aha_search_performed', () => {
      this.recordProgress('search_knowledge', 1);
    });

    window.addEventListener('aha_content_shared', () => {
      this.recordProgress('share_dispatch', 1);
    });
  }
}

export const dailyMissionsEngine = new DailyMissionsEngine();
