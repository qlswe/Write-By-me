import { Language } from '../data/translations';

export type DailyMissionCategory = 
  | 'knowledge_base'
  | 'blog_engagement'
  | 'ministry_dispatch'
  | 'archive_study'
  | 'community_pulse';

export type DailyMissionActionType = 
  | 'read_theory'
  | 'read_blog'
  | 'leave_comment'
  | 'bookmark_favorite'
  | 'export_pdf'
  | 'search_knowledge'
  | 'share_dispatch'
  | 'inspect_diagram'
  | 'study_lore_quiz';

export interface LocalizedDailyText {
  ru: string;
  en: string;
  by?: string;
  de?: string;
  fr?: string;
  zh?: string;
}

export interface DailyMission {
  id: string;
  templateId: string;
  title: LocalizedDailyText;
  description: LocalizedDailyText;
  category: DailyMissionCategory;
  actionType: DailyMissionActionType;
  target: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  rewardPoints: number; // Stellar Jades
  rewardXp: number;
  icon: string;
  targetSection: 'theories' | 'blog' | 'forum' | 'warp';
  targetParam?: string; // e.g. specific article ID or search tag
  dayKey: string; // YYYY-MM-DD
  expiresAt: number;
  isRerolled?: boolean;
}

export interface DailyStreakData {
  currentStreak: number;
  lastActiveDay: string | null;
  highestStreak: number;
  bonusMultiplier: number;
  bonusChestClaimed: boolean;
}

export interface DailyMissionsState {
  dayKey: string;
  missions: DailyMission[];
  streak: DailyStreakData;
  allCompleted: boolean;
  grandRewardClaimed: boolean;
  rerollsLeft: number;
  lastGeneratedAt: number;
}
