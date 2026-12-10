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
  TrendingUp,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  Lock,
  Activity,
  Crown,
  Target,
} from 'lucide-react';
import { auth, db } from '../firebase';
import { collection, query, where, limit, getDocs } from 'firebase/firestore';
import { getWeekId, getTimeUntilMondayReset } from '../utils/week';
import { isRealFirebaseUser, readDemoSandbox } from '../utils/demoStore';
import { UserProfileData } from './ProfileView';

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
  const day = now.getDay(); // 0=Sun .. 6=Sat
  const isWeekend = day === 0 || day === 6;

  if (isWeekend) {
    // Remaining until Sunday 23:59:59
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

  // Days until Saturday 00:00:00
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

  // Real Firestore states for Leaderboard, Activity, and Today/Weekly Challenges
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [leaderboardEntries, setLeaderboardEntries] = useState<WeeklyEntry[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityEntry[]>([]);
  const [dailyChallengeRecord, setDailyChallengeRecord] = useState<any>(null);
  const [weeklyChallengeRecord, setWeeklyChallengeRecord] = useState<any>(null);

  const currentWeekId = getWeekId(now);
  const todayStr = now.toISOString().slice(0, 10);
  const isSenior = userStats.category === 'senior';

  // Live countdown tick every minute
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const loadDashboardFeeds = useCallback(async () => {
    if (!user?.uid) return;
    setFeedLoading(true);
    setFeedError(null);

    try {
      // 1. Load Leaderboard Preview (Firestore weeklyStats or Demo localStorage)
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

      // 2. Load Recent Activity + Today/Weekly Challenges (owner-scoped Firestore or local Demo Sandbox)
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

  // Derived Progress Metrics from Real Props
  const completedModulesCount = userProgress.filter((p) => p.status === 'completed').length;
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

  // Determine Best Continue-Learning Module (in-progress first, then next uncompleted unlocked)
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

  // Real Badges Calculation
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

  // Leaderboard Preview derivations
  const top3 = leaderboardEntries.slice(0, 3);
  const myLbIndex = leaderboardEntries.findIndex((e) => e.userId === user?.uid);
  const myLbRank = myLbIndex >= 0 ? myLbIndex + 1 : null;
  const myLbEntry = myLbIndex >= 0 ? leaderboardEntries[myLbIndex] : null;

  const weekendCountdown = getWeekendCountdown(now);
  const mondayResetCountdown = getTimeUntilMondayReset(now);
  const allModulesDone = modules.length > 0 && completedModulesCount >= modules.length;

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Greeting Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-sky-600 via-blue-700 to-indigo-800 text-white p-6 sm:p-8 lg:p-10 shadow-xl">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-sky-100">
              Level {level} · {isSenior ? 'Senior Citizen Track' : 'Student Track'} · Daily Goal:{' '}
              {userProfile?.dailyGoal ?? 2} lessons
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
              {getGreeting(now)}, {user?.displayName || 'Defender'}
            </h1>
            <p className="text-sky-100 text-sm sm:text-base leading-relaxed">
              {userStats.streak > 0 ? (
                <>
                  You&apos;re on a <strong className="text-amber-300">{userStats.streak}-day streak</strong> with{' '}
                  <strong className="text-white tabular-nums">{userStats.xp.toLocaleString()} XP</strong>. Keep sharpening your scam detection skills today.
                </>
              ) : (
                <>
                  Start your first lesson or daily challenge today to kick off a streak and earn XP.
                </>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {continueModule && (
                <button
                  type="button"
                  onClick={() => onSelectModule(continueModule)}
                  className="min-h-[44px] px-5 py-2.5 bg-white text-blue-900 font-bold text-sm rounded-2xl shadow-md hover:bg-sky-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-sky-600" />
                  <span>{allModulesDone ? 'Review Modules' : continueLessonsDone > 0 ? 'Continue Learning' : 'Start Learning'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('challenges')}
                className="min-h-[44px] px-5 py-2.5 bg-white/15 hover:bg-white/25 text-white font-semibold text-sm rounded-2xl border border-white/25 transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Flame className="w-4 h-4 text-amber-300" />
                <span>Today&apos;s Challenge</span>
              </button>
            </div>
          </div>

          {/* Level Progress Widget */}
          <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-4 sm:p-5 min-w-[220px] space-y-2 tabular-nums">
            <div className="flex items-center justify-between text-xs font-semibold text-sky-100">
              <span>Level {level} Progress</span>
              <span>{xpIntoLevel} / 250 XP</span>
            </div>
            <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full bg-amber-300 transition-all duration-300" style={{ width: `${levelPercent}%` }} />
            </div>
            <p className="text-[11px] text-sky-100/90">
              {250 - xpIntoLevel} XP to Level {level + 1}
            </p>
          </div>
        </div>
      </section>

      {/* Feed Error Banner */}
      {feedError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{feedError}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboardFeeds}
            className="self-start sm:self-center min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 2. Quick Stats Row (Streak, XP, Modules, Badges) */}
      <section aria-label="Account Key Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6 fill-amber-500" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Current Streak</p>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
              {userStats.streak} {userStats.streak === 1 ? 'Day' : 'Days'}
            </p>
            <p className="text-[11px] text-slate-400 tabular-nums">Best: {longestStreak}d</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total XP Earned</p>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
              {userStats.xp.toLocaleString()} XP
            </p>
            <p className="text-[11px] text-slate-400 tabular-nums">Level {level}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Modules Completed</p>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
              {completedModulesCount} / {modules.length || 15}
            </p>
            <p className="text-[11px] text-slate-400 tabular-nums">{totalLessonsCompleted} lessons done</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Badges Unlocked</p>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
              {unlockedBadgesCount} / {badges.length}
            </p>
            <p className="text-[11px] text-slate-400">Real milestones</p>
          </div>
        </div>
      </section>

      {/* 3. Continue Learning + Today's Challenge + Weekly Challenge Countdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Continue Learning Card */}
        <section className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm flex flex-col justify-between">
          {modulesLoading && modules.length === 0 ? (
            <div className="space-y-4 animate-pulse" aria-busy="true">
              <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-7 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-12 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full" />
            </div>
          ) : !continueModule ? (
            <div className="py-6 text-center space-y-3">
              <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No modules available right now. Open Modules to reload.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('modules')}
                className="min-h-[44px] px-4 py-2 bg-sky-600 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Open Modules
              </button>
            </div>
          ) : (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    {allModulesDone
                      ? 'All Modules Completed'
                      : continueLessonsDone > 0
                      ? 'Resume Active Module'
                      : 'Next Recommended Module'}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    Module {continueModule.id.replace('mod-', '')} · {continueTotalLessons} lessons + scenario
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                  {continueModule.title}
                </h2>
                <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-500 dark:text-slate-400 leading-relaxed mb-6`}>
                  {continueModule.description}
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300">
                      {continueLessonsDone} of {continueTotalLessons} lessons complete
                    </span>
                    <span className="text-sky-600 dark:text-sky-400">{continuePercent}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Active module progress"
                    aria-valuenow={continuePercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
                  >
                    <div
                      className={`h-full transition-all duration-300 ${
                        continueIsCompleted ? 'bg-emerald-500' : 'bg-sky-600'
                      }`}
                      style={{ width: `${continuePercent}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Clock className="w-4 h-4" />
                    <span>~{Math.max(4, (continueTotalLessons - continueLessonsDone) * 3)} mins remaining</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectModule(continueModule)}
                    className="min-h-[44px] px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm rounded-xl shadow-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>
                      {continueIsCompleted
                        ? 'Review Module'
                        : continueLessonsDone >= continueTotalLessons
                        ? 'Complete AI Scenario'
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

        {/* Daily & Weekly Challenge Status Cards */}
        <div className="space-y-5">
          {/* Today's Challenge */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Flame className="w-5 h-5 text-amber-500 shrink-0" />
                <h2 className="font-bold text-slate-900 dark:text-slate-100">Today&apos;s Challenge</h2>
              </div>
              {feedLoading ? (
                <span className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              ) : dailyChallengeRecord ? (
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Completed
                </span>
              ) : (
                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  +150 XP ready
                </span>
              )}
            </div>

            {dailyChallengeRecord ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Completed today ({dailyChallengeRecord.title}) with{' '}
                <strong className="tabular-nums">{dailyChallengeRecord.score}/100</strong> (+
                {dailyChallengeRecord.xpAwarded} XP).
              </p>
            ) : todayChallenge ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Generated: <strong className="text-slate-900 dark:text-slate-100">{todayChallenge.title}</strong>. Ready for your response.
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Fresh AI scam scenario tailored to the modules you&apos;ve studied.
              </p>
            )}

            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="w-full min-h-[44px] py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{dailyChallengeRecord ? 'View Daily Challenge' : 'Open Daily Challenge'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>

          {/* Weekly Challenge Status & Countdown */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                <h2 className="font-bold text-slate-900 dark:text-slate-100">Weekly Challenge</h2>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  weeklyChallengeRecord
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : weekendCountdown.isWeekend
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {weeklyChallengeRecord ? 'Completed' : weekendCountdown.remainingText}
              </span>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
              <p>
                {weeklyChallengeRecord
                  ? `Week ${currentWeekId} weekend challenge cleared (+${weeklyChallengeRecord.xpAwarded || 500} XP).`
                  : weekendCountdown.isWeekend
                  ? `Multi-step weekend challenge is unlocked now (${weekendCountdown.remainingText}).`
                  : `Weekend bonus scenario unlocks Saturday (${weekendCountdown.remainingText}).`}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                Week {currentWeekId} resets Monday in {mondayResetCountdown}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="w-full min-h-[44px] py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Check Weekly Challenge</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        </div>
      </div>

      {/* 4. Progress Snapshot & Leaderboard Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Progress Snapshot */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Progress Snapshot</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Full Insights</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 tabular-nums">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">Lessons Done</span>
              <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
                {totalLessonsCompleted}
                <span className="text-xs font-medium text-slate-400">
                  {' '}
                  / {totalCatalogLessons || 34}
                </span>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">Avg Scenario Score</span>
              <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                {avgScenarioScore !== null ? `${avgScenarioScore}%` : '—'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">This Week XP</span>
              <p className="text-xl font-extrabold text-sky-600 dark:text-sky-400 mt-1">
                {myLbEntry ? `${myLbEntry.points} XP` : '0 XP'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">This Week Lessons</span>
              <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
                {myLbEntry ? myLbEntry.lessons : 0}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">Overall Curriculum Mastery</span>
              <span className="text-slate-800 dark:text-slate-200">
                {modules.length > 0 ? Math.round((completedModulesCount / modules.length) * 100) : 0}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{
                  width: `${modules.length > 0 ? Math.round((completedModulesCount / modules.length) * 100) : 0}%`,
                }}
              />
            </div>
          </div>
        </section>

        {/* Leaderboard Preview */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-amber-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Leaderboard Preview ({currentWeekId})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Full Board</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {feedLoading ? (
            <div className="space-y-3 animate-pulse" aria-busy="true">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
              ))}
            </div>
          ) : feedError && top3.length === 0 ? (
            <div role="alert" className="py-8 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
              <p className="text-xs text-rose-700 dark:text-rose-300">
                Could not load weekly leaderboard standings.
              </p>
              <button
                type="button"
                onClick={loadDashboardFeeds}
                className="min-h-[44px] px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : top3.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <Trophy className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No weekly scores yet for {currentWeekId}. Complete a lesson or challenge to rank #1!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {top3.map((entry, idx) => {
                const isMe = entry.userId === user?.uid;
                return (
                  <div
                    key={entry.id}
                    className={`py-3 flex items-center justify-between gap-3 ${
                      isMe ? 'bg-sky-50/60 dark:bg-sky-950/30 -mx-3 px-3 rounded-xl' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                          idx === 0
                            ? 'bg-amber-500 text-white'
                            : idx === 1
                            ? 'bg-slate-300 text-slate-900'
                            : 'bg-amber-700 text-white'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {entry.displayName} {isMe ? '(You)' : ''}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.category === 'senior' ? 'Senior Citizen' : 'Student'} · {entry.lessons} lessons
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-sky-600 dark:text-sky-400 tabular-nums shrink-0">
                      {entry.points} XP
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Your Rank:{' '}
              <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                {myLbRank ? `#${myLbRank} of ${leaderboardEntries.length}` : 'Unranked yet'}
              </strong>
            </span>
            <span className="text-slate-400 tabular-nums">Resets in {mondayResetCountdown}</span>
          </div>
        </section>
      </div>

      {/* 5. Recent Activity & Badges Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Recent Activity</h2>
            </div>
            <button
              type="button"
              onClick={loadDashboardFeeds}
              disabled={feedLoading}
              aria-label="Refresh recent activity"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${feedLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {feedLoading ? (
            <div className="space-y-3 animate-pulse" aria-busy="true">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
              ))}
            </div>
          ) : feedError && recentActivity.length === 0 ? (
            <div role="alert" className="py-8 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
              <p className="text-xs text-rose-700 dark:text-rose-300">
                Could not load your recent training activity.
              </p>
              <button
                type="button"
                onClick={loadDashboardFeeds}
                className="min-h-[44px] px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : recentActivity.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <Target className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No training activity recorded yet. Complete a lesson or challenge to see your history here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('modules')}
                className="min-h-[40px] px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Explore Modules
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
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
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {typeLabel}
                        {typeof act.score === 'number' ? ` · Score ${act.score}/100` : ''}
                        {' · '}
                        {formatRelativeTime(act.timestamp)}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                      +{act.xp} XP
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Badges Showcase */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Badges &amp; Milestones</h2>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              {unlockedBadgesCount} of {badges.length} unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={`p-3.5 rounded-2xl border flex items-center gap-3 transition-colors ${
                  badge.unlocked
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                    : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 opacity-75'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    badge.unlocked
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  {badge.unlocked ? <Award className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {badge.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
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
