/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Flame,
  Trophy,
  Award,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Calendar,
  RefreshCw,
  Sparkles,
  Lock,
  Activity,
  Crown,
  Target,
  ShieldCheck,
} from 'lucide-react';
import { auth, db } from '../../config/firebase';
import { collection, query, where, limit, getDocs } from 'firebase/firestore';
import { getWeekId, getTimeUntilMondayReset } from '../../utils/week';
import { isRealFirebaseUser, readDemoSandbox } from '../../utils/demoStore';
import { getModuleVisual } from '../../utils/moduleVisuals';
import { PageHeader } from '../layout/PageHeader';
import { ErrorStateCard, EmptyStateCard, LoadingListSkeleton } from '../common/StateFeedback';
import type { UserProfileData } from '../../types/user';

interface DashboardProps {
  user: any;
  userStats: { xp: number; streak: number; longestStreak?: number; category: string };
  userProfile?: UserProfileData | null;
  modules: any[];
  modulesLoading?: boolean;
  userProgress: any[];
  todayChallenge: any;
  onNavigate: (view: string) => void;
  onSelectModule: (mod: any) => void;
}

interface WeeklyEntry {
  id: string;
  userId: string;
  displayName: string;
  category: 'student' | 'senior';
  points: number;
  lessons: number;
  avgScore: number;
  streak: number;
}

interface ActivityEntry {
  id: string;
  type: 'lesson' | 'moduleScenario' | 'daily' | 'weekly';
  title: string;
  score?: number;
  xp: number;
  timestamp: string;
}

function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getWeekendCountdown(now: Date = new Date()): {
  isWeekend: boolean;
  label: string;
  remainingText: string;
} {
  const day = now.getDay();
  const isWeekend = day === 0 || day === 6;

  if (isWeekend) {
    const daysLeft = day === 6 ? 1 : 0;
    const endSunday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + daysLeft,
      23,
      59,
      59,
      999
    );
    const diffMs = Math.max(0, endSunday.getTime() - now.getTime());
    const totalHours = Math.floor(diffMs / 3600000);
    const mins = Math.floor((diffMs % 3600000) / 60000);
    const d = Math.floor(totalHours / 24);
    const h = totalHours % 24;
    return {
      isWeekend: true,
      label: 'Active this weekend',
      remainingText: d > 0 ? `${d}d ${h}h left` : `${h}h ${mins}m left`,
    };
  }

  const daysUntilSat = 6 - day;
  const nextSat = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilSat,
    0,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextSat.getTime() - now.getTime());
  const totalHours = Math.floor(diffMs / 3600000);
  const d = Math.floor(totalHours / 24);
  const h = totalHours % 24;
  return {
    isWeekend: false,
    label: 'Unlocks Saturday',
    remainingText: `${d}d ${h}h`,
  };
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const diffDays = Math.floor(diffSec / 86400);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  userStats,
  userProfile,
  modules,
  modulesLoading = false,
  userProgress,
  todayChallenge,
  onNavigate,
  onSelectModule,
}) => {
  const [now, setNow] = useState(() => new Date());

  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [leaderboardEntries, setLeaderboardEntries] = useState<WeeklyEntry[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityEntry[]>([]);
  const [dailyChallengeRecord, setDailyChallengeRecord] = useState<any>(null);
  const [weeklyChallengeRecord, setWeeklyChallengeRecord] = useState<any>(null);

  const currentWeekId = getWeekId(now);
  const todayStr = now.toISOString().slice(0, 10);
  const isSenior = userStats.category === 'senior';

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const loadDashboardFeeds = useCallback(async () => {
    if (!user?.uid) return;
    setFeedLoading(true);
    setFeedError(null);

    try {
      let lbList: WeeklyEntry[] = [];
      if (auth.currentUser) {
        const lbQ = query(
          collection(db, 'weeklyStats'),
          where('weekId', '==', currentWeekId),
          limit(30)
        );
        const lbSnap = await getDocs(lbQ);
        lbSnap.forEach((docSnap) => {
          const d = docSnap.data();
          lbList.push({
            id: docSnap.id,
            userId: d.userId,
            displayName: d.displayName || 'Defender',
            category: d.category === 'senior' ? 'senior' : 'student',
            points: Number(d.points || 0),
            lessons: Number(d.lessons || 0),
            avgScore: Number(d.avgScore || 0),
            streak: Number(d.streak || 0),
          });
        });
      } else {
        try {
          const localStore = JSON.parse(localStorage.getItem('aegis_demo_weekly_stats') || '{}');
          Object.values(localStore).forEach((entry: any) => {
            if (entry.weekId === currentWeekId) lbList.push(entry);
          });
        } catch {
          lbList = [];
        }
      }

      lbList.sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
        if (b.lessons !== a.lessons) return b.lessons - a.lessons;
        return b.streak - a.streak;
      });
      setLeaderboardEntries(lbList);

      if (isRealFirebaseUser(user.uid)) {
        const [actSnap, chalSnap] = await Promise.all([
          getDocs(query(collection(db, 'activityLog'), where('userId', '==', user.uid), limit(25))),
          getDocs(query(collection(db, 'challenges'), where('userId', '==', user.uid), limit(20))),
        ]);

        const activities: ActivityEntry[] = actSnap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              type: data.type || 'lesson',
              title: data.title || (data.moduleId ? `Module ${data.moduleId}` : 'Training Activity'),
              score: typeof data.score === 'number' ? data.score : undefined,
              xp: Number(data.xp || 0),
              timestamp: data.timestamp || '',
            };
          })
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 5);
        setRecentActivity(activities);

        const challengeDocs = chalSnap.docs.map((d) => ({ id: d.id, ...d.data() } as any));
        const foundDaily = challengeDocs.find((c) => c.type === 'daily' && c.date === todayStr) || null;
        const foundWeekly =
          challengeDocs.find((c) => c.type === 'weekly' && c.weekId === currentWeekId) || null;
        setDailyChallengeRecord(foundDaily);
        setWeeklyChallengeRecord(foundWeekly);
      } else {
        const sandbox = readDemoSandbox();
        const activities: ActivityEntry[] = sandbox.activityLog
          .map((data: any, idx: number) => ({
            id: data.id || `demo-${idx}`,
            type: data.type || 'lesson',
            title: data.title || 'Training Activity',
            score: typeof data.score === 'number' ? data.score : undefined,
            xp: Number(data.xp || 0),
            timestamp: data.timestamp || '',
          }))
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 5);
        setRecentActivity(activities);

        const foundDaily = sandbox.challenges.find((c: any) => c.type === 'daily' && c.date === todayStr) || null;
        const foundWeekly =
          sandbox.challenges.find((c: any) => c.type === 'weekly' && c.weekId === currentWeekId) || null;
        setDailyChallengeRecord(foundDaily);
        setWeeklyChallengeRecord(foundWeekly);
      }
    } catch (err: any) {
      console.error('Dashboard feed load error:', err);
      setFeedError('Could not load live dashboard feeds. Check your connection and retry.');
    } finally {
      setFeedLoading(false);
    }
  }, [user?.uid, currentWeekId, todayStr]);

  useEffect(() => {
    loadDashboardFeeds();
  }, [loadDashboardFeeds]);

  const totalModules = modules.length || 15;
  const completedModulesCount = userProgress.filter((p) => p.status === 'completed').length;
  const masteryPercent = totalModules > 0 ? Math.round((completedModulesCount / totalModules) * 100) : 0;

  const totalLessonsCompleted = userProgress.reduce(
    (sum, p) => sum + (Array.isArray(p.completedLessons) ? p.completedLessons.length : 0),
    0
  );
  const totalCatalogLessons = modules.reduce((sum, m) => sum + (m.lessonsCount || 0), 0);

  const scenarioScores = userProgress
    .map((p) => p.scenarioScore)
    .filter((s): s is number => typeof s === 'number' && !Number.isNaN(s));
  const avgScenarioScore =
    scenarioScores.length > 0
      ? Math.round((scenarioScores.reduce((a, b) => a + b, 0) / scenarioScores.length) * 10) / 10
      : null;

  const level = Math.floor((userStats.xp || 0) / 250) + 1;
  const xpIntoLevel = (userStats.xp || 0) % 250;
  const levelPercent = Math.round((xpIntoLevel / 250) * 100);
  const longestStreak = Math.max(
    userStats.longestStreak ?? userProfile?.longestStreak ?? 0,
    userStats.streak || 0
  );

  // SVG Circular Progress Ring geometry
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (masteryPercent / 100) * ringCircumference;

  const continueModule = useMemo(() => {
    if (modules.length === 0) return null;
    const inProgressMod = modules.find((m) =>
      userProgress.some(
        (p) => p.moduleId === m.id && p.status !== 'completed' && (p.completedLessons?.length || 0) > 0
      )
    );
    if (inProgressMod) return inProgressMod;

    const nextUncompleted = modules.find(
      (m) => !userProgress.some((p) => p.moduleId === m.id && p.status === 'completed')
    );
    return nextUncompleted || modules[0];
  }, [modules, userProgress]);

  const continueProgress = continueModule
    ? userProgress.find((p) => p.moduleId === continueModule.id)
    : null;
  const continueLessonsDone = continueProgress?.completedLessons?.length || 0;
  const continueTotalLessons = continueModule?.lessonsCount || continueModule?.lessons?.length || 3;
  const continueIsCompleted = continueProgress?.status === 'completed';
  const continuePercent = continueIsCompleted
    ? 100
    : Math.round((continueLessonsDone / (continueTotalLessons + 1)) * 100);

  const badges = useMemo(() => {
    const maxScore = scenarioScores.length > 0 ? Math.max(...scenarioScores) : 0;
    return [
      {
        id: 'first-lesson',
        title: 'First Defense',
        requirement: 'Complete 1 lesson',
        unlocked: totalLessonsCompleted >= 1,
      },
      {
        id: 'first-module',
        title: 'Scam Spotter',
        requirement: 'Complete 1 module',
        unlocked: completedModulesCount >= 1,
      },
      {
        id: 'three-modules',
        title: 'Rising Defender',
        requirement: 'Complete 3 modules',
        unlocked: completedModulesCount >= 3,
      },
      {
        id: 'five-modules',
        title: 'Cyber Guardian',
        requirement: 'Complete 5 modules',
        unlocked: completedModulesCount >= 5,
      },
      {
        id: 'streak-3',
        title: '3-Day Streak',
        requirement: 'Reach a 3-day streak',
        unlocked: longestStreak >= 3,
      },
      {
        id: 'streak-7',
        title: 'Week Warrior',
        requirement: 'Reach a 7-day streak',
        unlocked: longestStreak >= 7,
      },
      {
        id: 'sharpshooter',
        title: 'Sharpshooter',
        requirement: 'Score 85%+ on a scenario',
        unlocked: maxScore >= 85,
      },
      {
        id: 'xp-1000',
        title: 'XP Sentinel',
        requirement: 'Earn 1,000 total XP',
        unlocked: (userStats.xp || 0) >= 1000,
      },
    ];
  }, [totalLessonsCompleted, completedModulesCount, longestStreak, scenarioScores, userStats.xp]);

  const unlockedBadgesCount = badges.filter((b) => b.unlocked).length;

  const top3 = leaderboardEntries.slice(0, 3);
  const myLbIndex = leaderboardEntries.findIndex((e) => e.userId === user?.uid);
  const myLbRank = myLbIndex >= 0 ? myLbIndex + 1 : null;

  const weekendCountdown = getWeekendCountdown(now);
  const mondayResetCountdown = getTimeUntilMondayReset(now);
  const allModulesDone = modules.length > 0 && completedModulesCount >= modules.length;
  const activeVisual = continueModule
    ? getModuleVisual(continueModule.scamType || continueModule.id)
    : null;

  // Weekly 7-day streak cadence indicator
  const cadenceDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const activeCadenceCount = Math.min(7, userStats.streak || 0);

  return (
    <div className="aegis-fade-in space-y-6">
      {/* Consistent Page Header */}
      <PageHeader
        patterned
        isSenior={isSenior}
        icon={<ShieldCheck className="w-5 h-5" />}
        eyebrow={`Level ${level} · ${isSenior ? 'Senior Citizen Track' : 'Student Track'} · Daily Goal: ${userProfile?.dailyGoal ?? 2} lessons`}
        title={`${getGreeting(now)}, ${user?.displayName || 'Defender'}`}
        description={
          userStats.streak > 0
            ? `You are on a ${userStats.streak}-day streak with ${userStats.xp.toLocaleString()} XP earned. Keep sharpening your scam detection skills.`
            : 'Complete a lesson or daily challenge today to kick off a streak and earn XP.'
        }
        actions={
          <>
            {continueModule && (
              <button
                type="button"
                onClick={() => onSelectModule(continueModule)}
                className="min-h-[44px] px-4 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>{allModulesDone ? 'Review Modules' : continueLessonsDone > 0 ? 'Continue Learning' : 'Start Learning'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="min-h-[44px] px-4 py-2.5 bg-[var(--aegis-surface-muted)] hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[var(--aegis-border)] font-semibold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Flame className="w-4 h-4 text-amber-500" />
              <span>Today&apos;s Challenge</span>
            </button>
          </>
        }
      />

      {feedError && (
        <ErrorStateCard
          compact
          message={feedError}
          onRetry={loadDashboardFeeds}
          retrying={feedLoading}
          isSenior={isSenior}
        />
      )}

      {/* BENTO GRID */}
      <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-5 items-stretch">
        {/* 1. Progress Ring & Mastery Card */}
        <section
          aria-label="Curriculum Progress Ring"
          className="aegis-card p-6 md:col-span-3 lg:col-span-4 flex flex-col justify-between gap-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Defense Mastery</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">Overall curriculum progress</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Insights</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-5">
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-slate-200 dark:text-slate-800"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#aegis-ring-grad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-500 ease-out"
                />
                <defs>
                  <linearGradient id="aegis-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3730A3" />
                    <stop offset="100%" stopColor="#0D9488" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 leading-none">
                  {masteryPercent}%
                </span>
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-1">
                  {completedModulesCount}/{totalModules} mod
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-2.5 tabular-nums">
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">Total XP</p>
                <p className="text-lg font-extrabold text-indigo-700 dark:text-indigo-300">
                  {userStats.xp.toLocaleString()} XP
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--aegis-border)]">
                <div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">Lessons</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {totalLessonsCompleted}/{totalCatalogLessons || 45}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">Avg Score</p>
                  <p className="text-sm font-bold text-teal-700 dark:text-teal-300">
                    {avgScenarioScore !== null ? `${avgScenarioScore}%` : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--aegis-border)] tabular-nums">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-300">Level {level} Progress</span>
              <span className="text-indigo-700 dark:text-indigo-300">{xpIntoLevel} / 250 XP</span>
            </div>
            <div
              role="progressbar"
              aria-label="Level XP progress"
              aria-valuenow={levelPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-gradient-to-r from-indigo-700 to-teal-600 transition-all duration-300"
                style={{ width: `${levelPercent}%` }}
              />
            </div>
          </div>
        </section>

        {/* 2. Continue Learning Module Spotlight */}
        <section
          aria-label="Active Module"
          className="aegis-card p-6 md:col-span-3 lg:col-span-5 flex flex-col justify-between gap-4"
        >
          {modulesLoading && modules.length === 0 ? (
            <LoadingListSkeleton rows={3} label="Loading recommended module" />
          ) : !continueModule ? (
            <EmptyStateCard
              icon={<BookOpen className="w-6 h-6" />}
              title="No modules available right now"
              description="Open the Modules catalog to reload your scam defense curriculum."
              isSenior={isSenior}
              actions={[{ label: 'Open Modules', onClick: () => onNavigate('modules') }]}
            />
          ) : (
            <>
              <div className="space-y-4">
                {activeVisual && (
                  <div
                    className={`relative rounded-xl bg-gradient-to-r ${activeVisual.gradientClass} p-4 text-white overflow-hidden`}
                  >
                    <div className="aegis-pattern-dots absolute inset-0 opacity-35 pointer-events-none" aria-hidden="true" />
                    <div className="relative z-10 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
                          <activeVisual.icon className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                          <p className={`text-[11px] font-bold uppercase tracking-wider ${activeVisual.accentColor}`}>
                            {activeVisual.categoryTheme}
                          </p>
                          <p className="text-xs text-white/90 tabular-nums">
                            {allModulesDone
                              ? 'All Modules Completed'
                              : continueLessonsDone > 0
                              ? 'Resume Active Module'
                              : 'Next Recommended'} · Module {continueModule.id.replace('mod-', '')}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold tabular-nums shrink-0">{continuePercent}%</span>
                    </div>
                  </div>
                )}

                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                    {continueModule.title}
                  </h2>
                  <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5 line-clamp-2`}>
                    {continueModule.description}
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300">
                      {continueLessonsDone} of {continueTotalLessons} lessons complete
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      ~{Math.max(4, (continueTotalLessons - continueLessonsDone) * 3)}m left
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Active module progress"
                    aria-valuenow={continuePercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
                  >
                    <div
                      className={`h-full transition-all duration-300 ${
                        continueIsCompleted ? 'bg-emerald-600' : 'bg-indigo-700 dark:bg-indigo-400'
                      }`}
                      style={{ width: `${continuePercent}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--aegis-border)]">
                  <button
                    type="button"
                    onClick={() => onNavigate('modules')}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer"
                  >
                    Browse all modules
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectModule(continueModule)}
                    className="min-h-[44px] px-4 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>
                      {continueIsCompleted
                        ? 'Review Module'
                        : continueLessonsDone >= continueTotalLessons
                        ? 'Complete Scenario'
                        : continueLessonsDone > 0
                        ? 'Resume Module'
                        : 'Start Module'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {/* 3. Streak Cadence Card */}
        <section
          aria-label="Defense Streak"
          className="aegis-card p-6 md:col-span-6 lg:col-span-3 flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Daily Streak</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">Consistent daily practice</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 fill-amber-500" />
            </div>
          </div>

          <div className="tabular-nums">
            <p className="text-4xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              {userStats.streak}{' '}
              <span className="text-base font-semibold text-slate-600 dark:text-slate-400">
                {userStats.streak === 1 ? 'day' : 'days'}
              </span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Personal best: <strong className="text-slate-900 dark:text-slate-100">{longestStreak} days</strong>
            </p>
          </div>

          <div className="pt-3 border-t border-[var(--aegis-border)] space-y-2">
            <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
              {cadenceDays.map((dayChar, idx) => {
                const filled = idx < activeCadenceCount;
                return (
                  <div key={`${dayChar}-${idx}`} className="flex flex-col items-center gap-1">
                    <div
                      className={`w-full h-2.5 rounded-sm transition-colors ${
                        filled
                          ? 'bg-gradient-to-r from-amber-500 to-teal-500'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {dayChar}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {userStats.streak > 0
                ? 'Complete any lesson or challenge today to keep your streak active.'
                : 'Finish 1 lesson today to start your streak.'}
            </p>
          </div>
        </section>

        {/* 4. Today's Challenge Card */}
        <section
          aria-label="Today's Challenge"
          className="aegis-card p-6 md:col-span-3 lg:col-span-4 flex flex-col justify-between gap-4"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Target className="w-4 h-4" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Today&apos;s Challenge</h2>
              </div>
              {feedLoading ? (
                <span className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              ) : dailyChallengeRecord ? (
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Completed
                </span>
              ) : (
                <span className="text-xs font-semibold text-teal-700 dark:text-teal-300 tabular-nums">
                  +150 XP ready
                </span>
              )}
            </div>

            {dailyChallengeRecord ? (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Cleared <strong className="text-slate-900 dark:text-slate-100">{dailyChallengeRecord.title}</strong> with{' '}
                <strong className="tabular-nums text-emerald-700 dark:text-emerald-300">{dailyChallengeRecord.score}/100</strong> (+
                {dailyChallengeRecord.xpAwarded} XP).
              </p>
            ) : todayChallenge ? (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Ready: <strong className="text-slate-900 dark:text-slate-100">{todayChallenge.title}</strong>. Submit your defense response to earn XP.
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Fresh daily scam defense scenario tailored to the modules you&apos;ve studied.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('challenges')}
            className="w-full min-h-[44px] py-2.5 px-4 bg-[var(--aegis-surface-muted)] hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[var(--aegis-border)] font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{dailyChallengeRecord ? 'View Daily Challenge' : 'Open Daily Challenge'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* 5. Weekend Challenge Status Card */}
        <section
          aria-label="Weekend Challenge Status"
          className="aegis-card p-6 md:col-span-3 lg:col-span-4 flex flex-col justify-between gap-4"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-500/12 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Weekend Challenge</h2>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  weeklyChallengeRecord
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : weekendCountdown.isWeekend
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {weeklyChallengeRecord ? 'Completed' : weekendCountdown.remainingText}
              </span>
            </div>

            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
              <p className="leading-relaxed">
                {weeklyChallengeRecord
                  ? `Week ${currentWeekId} multi-stage challenge cleared (+${weeklyChallengeRecord.xpAwarded || 150} XP).`
                  : weekendCountdown.isWeekend
                  ? `Multi-step weekend challenge is live right now (${weekendCountdown.remainingText}).`
                  : `Weekend 3-stage bonus challenge unlocks Saturday (${weekendCountdown.remainingText}).`}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Week {currentWeekId} resets Monday in {mondayResetCountdown}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('challenges')}
            className="w-full min-h-[44px] py-2.5 px-4 bg-[var(--aegis-surface-muted)] hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[var(--aegis-border)] font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Check Weekend Challenge</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* 6. Leaderboard Preview Card */}
        <section
          aria-label="Leaderboard Preview"
          className="aegis-card p-6 md:col-span-6 lg:col-span-4 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-amber-500 shrink-0" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Leaderboard ({currentWeekId})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Full Board</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {feedLoading ? (
            <LoadingListSkeleton rows={3} label="Loading leaderboard preview" />
          ) : feedError && top3.length === 0 ? (
            <ErrorStateCard
              compact
              message="Could not load weekly leaderboard standings."
              onRetry={loadDashboardFeeds}
              retrying={feedLoading}
              isSenior={isSenior}
            />
          ) : top3.length === 0 ? (
            <EmptyStateCard
              icon={<Trophy className="w-6 h-6" />}
              title={`No scores yet for ${currentWeekId}`}
              description="Complete a lesson or challenge to claim #1 this week."
              isSenior={isSenior}
            />
          ) : (
            <div className="divide-y divide-[var(--aegis-border)]">
              {top3.map((entry, idx) => {
                const isMe = entry.userId === user?.uid;
                return (
                  <div
                    key={entry.id}
                    className={`py-2.5 flex items-center justify-between gap-3 ${
                      isMe ? 'bg-indigo-50/75 dark:bg-indigo-950/35 -mx-2.5 px-2.5 rounded-xl' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 tabular-nums border ${
                          idx === 0
                            ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40'
                            : idx === 1
                            ? 'bg-slate-200 text-slate-900 border-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600'
                            : 'bg-orange-100 text-orange-900 border-orange-300 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/40'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {entry.displayName} {isMe ? '(You)' : ''}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {entry.category === 'senior' ? 'Senior' : 'Student'} · {entry.lessons} lessons
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                      {entry.points} XP
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--aegis-border)] flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              Your Rank:{' '}
              <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                {myLbRank ? `#${myLbRank} of ${leaderboardEntries.length}` : 'Unranked yet'}
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">Resets in {mondayResetCountdown}</span>
          </div>
        </section>

        {/* 7. Recent Activity Feed */}
        <section
          aria-label="Recent Activity"
          className="aegis-card p-6 md:col-span-3 lg:col-span-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Recent Activity</h2>
            </div>
            <button
              type="button"
              onClick={loadDashboardFeeds}
              disabled={feedLoading}
              aria-label="Refresh recent activity"
              className="min-h-[40px] min-w-[40px] p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 flex items-center justify-center transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${feedLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {feedLoading ? (
            <LoadingListSkeleton rows={3} label="Loading recent activity" />
          ) : feedError && recentActivity.length === 0 ? (
            <ErrorStateCard
              compact
              message="Could not load your recent training activity."
              onRetry={loadDashboardFeeds}
              retrying={feedLoading}
              isSenior={isSenior}
            />
          ) : recentActivity.length === 0 ? (
            <EmptyStateCard
              icon={<Target className="w-6 h-6" />}
              title="No activity recorded yet"
              description="Complete a lesson or challenge to see your training history here."
              isSenior={isSenior}
              actions={[{ label: 'Explore Modules', onClick: () => onNavigate('modules') }]}
            />
          ) : (
            <ul className="divide-y divide-[var(--aegis-border)]">
              {recentActivity.map((act) => {
                const typeLabel =
                  act.type === 'moduleScenario'
                    ? 'Scenario Passed'
                    : act.type === 'daily'
                    ? 'Daily Challenge'
                    : act.type === 'weekly'
                    ? 'Weekly Challenge'
                    : 'Lesson Completed';
                return (
                  <li key={act.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {act.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {typeLabel}
                        {typeof act.score === 'number' ? ` · Score ${act.score}/100` : ''}
                        {' · '}
                        {formatRelativeTime(act.timestamp)}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-teal-700 dark:text-teal-300 tabular-nums shrink-0">
                      +{act.xp} XP
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 8. Badges & Milestones */}
        <section
          aria-label="Badges and Milestones"
          className="aegis-card p-6 md:col-span-3 lg:col-span-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-indigo-700 dark:text-indigo-300" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Badges &amp; Milestones</h2>
            </div>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
              {unlockedBadgesCount} of {badges.length} unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={`p-3.5 rounded-2xl border flex items-center gap-3 transition-colors ${
                  badge.unlocked
                    ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800/70'
                    : 'bg-[var(--aegis-surface-muted)] border-[var(--aegis-border)]'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    badge.unlocked
                      ? 'bg-gradient-to-br from-indigo-700 to-teal-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {badge.unlocked ? <Award className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {badge.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {badge.unlocked ? `Unlocked · ${badge.requirement}` : badge.requirement}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
