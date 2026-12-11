/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Isolated local-only storage for Demo Guest mode.
 * Demo Guest has no Firebase Auth token (request.auth == null) and therefore
 * cannot read or write any user-scoped Firestore collections (users, userProgress,
 * activityLog, challenges, badges). Only public read-only data (modules, lessons,
 * leaderboard public fields) is readable without authentication.
 */

import { auth } from '../config/firebase';

const DEMO_STORE_KEY = 'aegis_demo_sandbox_v1';

export interface DemoSandboxData {
  profile: Record<string, any> | null;
  progress: Record<string, any>[];
  challenges: Record<string, any>[];
  activityLog: Record<string, any>[];
}

export function isRealFirebaseUser(uid?: string | null): boolean {
  if (!auth.currentUser) return false;
  if (!uid) return true;
  return auth.currentUser.uid === uid && !uid.startsWith('demo-');
}

export function readDemoSandbox(): DemoSandboxData {
  try {
    const raw = localStorage.getItem(DEMO_STORE_KEY);
    if (!raw) {
      return { profile: null, progress: [], challenges: [], activityLog: [] };
    }
    const parsed = JSON.parse(raw);
    return {
      profile: parsed?.profile || null,
      progress: Array.isArray(parsed?.progress) ? parsed.progress : [],
      challenges: Array.isArray(parsed?.challenges) ? parsed.challenges : [],
      activityLog: Array.isArray(parsed?.activityLog) ? parsed.activityLog : [],
    };
  } catch {
    return { profile: null, progress: [], challenges: [], activityLog: [] };
  }
}

export function writeDemoSandbox(next: DemoSandboxData): void {
  try {
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors in demo mode
  }
}

export function updateDemoProfile(patch: Record<string, any>): void {
  const current = readDemoSandbox();
  writeDemoSandbox({
    ...current,
    profile: { ...(current.profile || {}), ...patch },
  });
}

export function upsertDemoProgress(entry: Record<string, any>): void {
  const current = readDemoSandbox();
  const filtered = current.progress.filter((p) => p.moduleId !== entry.moduleId);
  writeDemoSandbox({
    ...current,
    progress: [...filtered, entry],
  });
}

export function upsertDemoChallenge(entry: Record<string, any>): void {
  const current = readDemoSandbox();
  const filtered = current.challenges.filter((c) => c.id !== entry.id);
  writeDemoSandbox({
    ...current,
    challenges: [...filtered, entry],
  });
}

export function appendDemoActivity(entry: Record<string, any>): void {
  const current = readDemoSandbox();
  const nextLog = [...current.activityLog, { id: `demo-act-${Date.now()}`, ...entry }].slice(-250);
  writeDemoSandbox({
    ...current,
    activityLog: nextLog,
  });
}

export function clearDemoProgressOnly(): void {
  const current = readDemoSandbox();
  writeDemoSandbox({
    ...current,
    profile: current.profile
      ? {
          ...current.profile,
          xp: 0,
          streak: 0,
          longestStreak: 0,
          pendingDailyChallenge: null,
          pendingWeeklyChallenge: null,
          seenChallengeKeys: [],
          seenChallengeTitles: [],
          aiInsightsCache: null,
          lastActiveDate: new Date().toISOString(),
        }
      : null,
    progress: [],
    challenges: [],
    activityLog: [],
  });
}

export function clearAllDemoSandbox(): void {
  try {
    localStorage.removeItem(DEMO_STORE_KEY);
    localStorage.removeItem('aegis_demo_user');
    localStorage.removeItem('aegis_demo_weekly_stats');
    localStorage.removeItem(DEMO_COMMUNITY_KEY);
  } catch {
    // ignore
  }
}

const DEMO_COMMUNITY_KEY = 'aegis_demo_community_v1';

export interface DemoCommunityStore {
  reports: Record<string, any>[];
  votedIds: string[];
  flaggedIds: string[];
  dailyCounts: Record<string, number>;
}

export function readDemoCommunityStore(): DemoCommunityStore {
  try {
    const raw = localStorage.getItem(DEMO_COMMUNITY_KEY);
    if (!raw) {
      return { reports: [], votedIds: [], flaggedIds: [], dailyCounts: {} };
    }
    const parsed = JSON.parse(raw);
    return {
      reports: Array.isArray(parsed?.reports) ? parsed.reports : [],
      votedIds: Array.isArray(parsed?.votedIds) ? parsed.votedIds : [],
      flaggedIds: Array.isArray(parsed?.flaggedIds) ? parsed.flaggedIds : [],
      dailyCounts: parsed?.dailyCounts && typeof parsed.dailyCounts === 'object' ? parsed.dailyCounts : {},
    };
  } catch {
    return { reports: [], votedIds: [], flaggedIds: [], dailyCounts: {} };
  }
}

export function writeDemoCommunityStore(next: DemoCommunityStore): void {
  try {
    localStorage.setItem(DEMO_COMMUNITY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

