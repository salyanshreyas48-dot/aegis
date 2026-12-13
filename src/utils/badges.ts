/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const ALLOWED_BADGE_IDS = [
  'first-lesson',
  'first-module',
  'three-modules',
  'five-modules',
  'streak-3',
  'streak-7',
  'sharpshooter',
  'xp-1000',
] as const;

export type BadgeId = (typeof ALLOWED_BADGE_IDS)[number];

export interface BadgeDefinition {
  id: BadgeId;
  title: string;
  requirement: string;
}

export interface ComputedBadge extends BadgeDefinition {
  unlocked: boolean;
}

export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  {
    id: 'first-lesson',
    title: 'First Defense',
    requirement: 'Complete 1 lesson',
  },
  {
    id: 'first-module',
    title: 'Scam Spotter',
    requirement: 'Complete 1 module',
  },
  {
    id: 'three-modules',
    title: 'Rising Defender',
    requirement: 'Complete 3 modules',
  },
  {
    id: 'five-modules',
    title: 'Cyber Guardian',
    requirement: 'Complete 5 modules',
  },
  {
    id: 'streak-3',
    title: '3-Day Streak',
    requirement: 'Reach a 3-day streak',
  },
  {
    id: 'streak-7',
    title: 'Week Warrior',
    requirement: 'Reach a 7-day streak',
  },
  {
    id: 'sharpshooter',
    title: 'Sharpshooter',
    requirement: 'Score 85%+ on a scenario',
  },
  {
    id: 'xp-1000',
    title: 'XP Sentinel',
    requirement: 'Earn 1,000 total XP',
  },
];

export interface BadgeMetrics {
  totalLessonsCompleted: number;
  completedModulesCount: number;
  longestStreak: number;
  maxScenarioScore: number;
  xp: number;
}

export function computeUserBadges(metrics: BadgeMetrics): ComputedBadge[] {
  const { totalLessonsCompleted, completedModulesCount, longestStreak, maxScenarioScore, xp } = metrics;
  const unlockedMap: Record<BadgeId, boolean> = {
    'first-lesson': totalLessonsCompleted >= 1,
    'first-module': completedModulesCount >= 1,
    'three-modules': completedModulesCount >= 3,
    'five-modules': completedModulesCount >= 5,
    'streak-3': longestStreak >= 3,
    'streak-7': longestStreak >= 7,
    'sharpshooter': maxScenarioScore >= 85,
    'xp-1000': (xp || 0) >= 1000,
  };

  return BADGE_DEFINITIONS.map((def) => ({
    ...def,
    unlocked: unlockedMap[def.id],
  }));
}

export function computeUserBadgesFromProgress(
  progressList: any[],
  stats: { xp?: number; streak?: number; longestStreak?: number }
): ComputedBadge[] {
  const list = Array.isArray(progressList) ? progressList : [];
  const completedModulesCount = list.filter((p) => p?.status === 'completed').length;
  const totalLessonsCompleted = list.reduce(
    (sum, p) => sum + (Array.isArray(p?.completedLessons) ? p.completedLessons.length : 0),
    0
  );
  const scenarioScores = list
    .map((p) => p?.scenarioScore)
    .filter((s): s is number => typeof s === 'number' && !Number.isNaN(s));
  const maxScenarioScore = scenarioScores.length > 0 ? Math.max(...scenarioScores) : 0;
  const longestStreak = Math.max(stats?.longestStreak ?? 0, stats?.streak ?? 0);

  return computeUserBadges({
    totalLessonsCompleted,
    completedModulesCount,
    longestStreak,
    maxScenarioScore,
    xp: stats?.xp || 0,
  });
}

export function derivePublicProfileBadges(profile: {
  xp?: number;
  streak?: number;
  longestStreak?: number;
  modulesCompleted?: number;
  badgeIds?: unknown;
  badges?: unknown;
}): {
  badges: ComputedBadge[];
  unlockedBadges: ComputedBadge[];
  unlockedCount: number;
  totalCount: number;
} {
  const allowedSet = new Set<string>(ALLOWED_BADGE_IDS);
  const storedIds = new Set<string>();

  if (Array.isArray(profile?.badgeIds)) {
    for (const id of profile.badgeIds) {
      if (typeof id === 'string' && allowedSet.has(id)) {
        storedIds.add(id);
      }
    }
  }

  if (Array.isArray(profile?.badges)) {
    for (const b of profile.badges) {
      const id = b && typeof b === 'object' ? (b as any).badgeId || (b as any).id : b;
      if (typeof id === 'string' && allowedSet.has(id)) {
        storedIds.add(id);
      }
    }
  }

  const longestStreak = Math.max(profile?.longestStreak ?? 0, profile?.streak ?? 0);
  const statDerived = computeUserBadges({
    totalLessonsCompleted: 0,
    completedModulesCount: Number(profile?.modulesCompleted || 0),
    longestStreak,
    maxScenarioScore: 0,
    xp: Number(profile?.xp || 0),
  });

  const badges = statDerived.map((b) => ({
    ...b,
    unlocked: b.unlocked || storedIds.has(b.id),
  }));
  const unlockedBadges = badges.filter((b) => b.unlocked);

  return {
    badges,
    unlockedBadges,
    unlockedCount: unlockedBadges.length,
    totalCount: badges.length,
  };
}
