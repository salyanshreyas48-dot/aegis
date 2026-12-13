/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface NotificationSettings {
  dailyChallenge: boolean;
  weeklyChallenge: boolean;
  leaderboardUpdates: boolean;
}

export interface AppearanceSettings {
  theme: 'light' | 'dark' | 'system';
  fontSize: number;
  highContrast: boolean;
  reduceMotion: boolean;
}

export interface UserProfileData {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  category: 'student' | 'senior';
  xp: number;
  streak: number;
  longestStreak: number;
  bio: string;
  ageGroup: string;
  language: string;
  country: string;
  timezone: string;
  theme: 'light' | 'dark' | 'system';
  fontSize: number;
  highContrast: boolean;
  reduceMotion: boolean;
  dailyGoal: number;
  preferredDifficulty: 'beginner' | 'intermediate' | 'adaptive';
  studyReminders: boolean;
  notifications: NotificationSettings;
  isPublic?: boolean;
  lastActivityLogId?: string | null;
  lastStreakDay?: number;
  createdAt: string;
  lastActiveDate: string;
}

export interface UserStats {
  xp: number;
  streak: number;
  longestStreak: number;
  category: 'student' | 'senior';
}

export const PROTECTED_VIEWS = [
  'dashboard',
  'modules',
  'challenges',
  'community',
  'leaderboard',
  'progress',
  'profile',
] as const;

export type ProtectedView = (typeof PROTECTED_VIEWS)[number];
export type AppView = ProtectedView | 'public-profile' | 'not-found';

export const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  modules: 'Learning Modules',
  challenges: 'Daily & Weekly Challenges',
  community: 'Community Reports',
  leaderboard: 'Weekly Leaderboard',
  progress: 'Progress Insights',
  profile: 'Profile & Settings',
  'public-profile': 'Defender Profile',
  'not-found': 'Page Not Found',
};

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  dailyChallenge: true,
  weeklyChallenge: true,
  leaderboardUpdates: true,
};

export interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

export interface AuthNotice {
  type: 'info' | 'success' | 'error';
  text: string;
}

export interface ReauthOptions {
  method: 'password' | 'google' | 'demo';
  password?: string;
}

export function isProtectedView(value: string): boolean {
  const normalized = value.toLowerCase();
  if ((PROTECTED_VIEWS as readonly string[]).includes(normalized)) return true;
  if (normalized.startsWith('profile/') && normalized.length > 8) return true;
  return false;
}

export function getPathSlug(): string {
  if (typeof window === 'undefined') return '';
  return window.location.pathname.replace(/^\/+|\/+$/g, '');
}

export function parseProfileUidFromPath(rawPath?: string): string | null {
  const p = (rawPath !== undefined ? rawPath : getPathSlug()).replace(/^\/+|\/+$/g, '');
  const match = p.match(/^profile\/([^/]+)$/i);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function getInitialViewFromUrl(): { view: AppView; profileUid: string | null } {
  const raw = getPathSlug();
  const slug = raw.toLowerCase();
  if (!slug || slug === 'login' || slug === 'onboarding') return { view: 'dashboard', profileUid: null };
  const uid = parseProfileUidFromPath(raw);
  if (uid) return { view: 'public-profile', profileUid: uid };
  if ((PROTECTED_VIEWS as readonly string[]).includes(slug)) return { view: slug as ProtectedView, profileUid: null };
  return { view: 'not-found', profileUid: null };
}

export function getInitialThemeMode(): 'light' | 'dark' | 'system' {
  const savedMode = localStorage.getItem('aegis_theme_mode');
  if (savedMode === 'light' || savedMode === 'dark' || savedMode === 'system') return savedMode;
  const legacy = localStorage.getItem('aegis_theme');
  if (legacy === 'dark') return 'dark';
  if (legacy === 'light') return 'light';
  return 'light';
}
