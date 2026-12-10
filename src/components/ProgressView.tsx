/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Activity,
  Sparkles,
  TrendingUp,
  Flame,
  Calendar,
  Award,
  Clock,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  ArrowRight,
  Target,
  ShieldCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import { db, OperationType } from '../firebase';
import { collection, query, where, limit, getDocs, getDoc, setDoc, doc } from 'firebase/firestore';
import { getWeekId } from '../utils/week';
import { isRealFirebaseUser, readDemoSandbox, updateDemoProfile } from '../utils/demoStore';

interface ActivityEntry {
  id: string;
  userId: string;
  type: 'lesson' | 'moduleScenario' | 'daily' | 'weekly';
  moduleId?: string;
  scamType?: string;
  title: string;
  score?: number;
  xp: number;
  durationSec?: number;
  timestamp: string;
}

interface RecommendedModule {
  moduleId: string;
  title: string;
  reason: string;
}

interface CachedInsights {
  signature: string;
  generatedAt: string;
  insights: string[];
  strengthsSummary: string;
  focusSummary: string;
  recommendedModule: string;
  recommendedModules: RecommendedModule[];
}

interface ProgressViewProps {
  user: any;
  userStats: { xp: number; streak: number; longestStreak?: number; category: string };
  userProgress: any[];
  modules: any[];
  authorizedFetch: (url: string, activeUser: any, options?: RequestInit) => Promise<Response>;
  onSelectModule: (mod: any) => void;
  onNavigate: (view: string) => void;
  userCategory: string;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDurationSeconds(entry: ActivityEntry): number {
  if (typeof entry.durationSec === 'number' && entry.durationSec > 0) return entry.durationSec;
  if (entry.type === 'weekly') return 420;
  if (entry.type === 'moduleScenario') return 240;
  if (entry.type === 'daily') return 210;
  return 180;
}

function formatDuration(totalSeconds: number): string {
  const totalMins = Math.round(totalSeconds / 60);
  if (totalMins < 60) return `${totalMins}m`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  user,
  userStats,
  userProgress,
  modules,
  authorizedFetch,
  onSelectModule,
  onNavigate,
  userCategory,
}) => {
  const isSenior = userCategory === 'senior';
  const touchTarget = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [cachedInsights, setCachedInsights] = useState<CachedInsights | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [logsError, setLogsError] = useState<string | null>(null);

  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [usingCache, setUsingCache] = useState(false);

  const [activityChartMode, setActivityChartMode] = useState<'daily' | 'weekly'>('daily');
  const [dailyRange, setDailyRange] = useState<7 | 14>(14);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const fetchedSignatureRef = useRef<string | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setToast({ type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load real activityLog + cached AI insights from Firestore
  const loadAnalyticsData = useCallback(async () => {
    if (!user?.uid) return;
    setLoadingLogs(true);
    setLogsError(null);

    try {
      let rawEntries: any[] = [];
      let foundCache: CachedInsights | null = null;

      if (isRealFirebaseUser(user.uid)) {
        const [actSnap, userSnap] = await Promise.all([
          getDocs(query(collection(db, 'activityLog'), where('userId', '==', user.uid), limit(250))),
          getDoc(doc(db, 'users', user.uid)),
        ]);

        rawEntries = actSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (userSnap.exists() && userSnap.data()?.aiInsightsCache) {
          foundCache = userSnap.data().aiInsightsCache as CachedInsights;
        }
      } else {
        const sandbox = readDemoSandbox();
        rawEntries = sandbox.activityLog || [];
        if (sandbox.profile?.aiInsightsCache) {
          foundCache = sandbox.profile.aiInsightsCache as CachedInsights;
        }
      }

      const list: ActivityEntry[] = rawEntries
        .map((data, idx) => ({
          id: data.id || `act-${idx}`,
          userId: data.userId || user.uid,
          type: data.type || 'lesson',
          moduleId: data.moduleId || '',
          scamType: data.scamType || '',
          title: data.title || 'Learning Activity',
          score: typeof data.score === 'number' ? data.score : undefined,
          xp: Number(data.xp || 0),
          durationSec: typeof data.durationSec === 'number' ? data.durationSec : undefined,
          timestamp: data.timestamp || '',
        }))
        .filter((a) => Boolean(a.timestamp))
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      setActivities(list);

      if (!foundCache) {
        try {
          const localStr = localStorage.getItem(`aegis_insights_cache_${user.uid}`);
          if (localStr) foundCache = JSON.parse(localStr);
        } catch {
          // ignore local cache parse errors
        }
      }
      setCachedInsights(foundCache);
    } catch (err: any) {
      console.error(
        'Firestore Error:',
        JSON.stringify({
          error: err instanceof Error ? err.message : String(err),
          operationType: OperationType.LIST,
          path: 'activityLog',
          userId: user?.uid || null,
        })
      );
      setLogsError('Could not load your activity log from Firestore. Check your connection and retry.');
    } finally {
      setLoadingLogs(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  // Derived Analytics directly from activityLog + userProgress + modules
  const analytics = useMemo(() => {
    const now = new Date();
    const totalSeconds = activities.reduce((sum, a) => sum + getDurationSeconds(a), 0);
    const totalMinutes = Math.round(totalSeconds / 60);

    // Average Scenario Score from activityLog + userProgress fallback
    const scoredLogs = activities.filter((a) => typeof a.score === 'number');
    let avgScore: number | null = null;
    let totalScoredCount = scoredLogs.length;

    if (scoredLogs.length > 0) {
      avgScore = Math.round(
        (scoredLogs.reduce((sum, a) => sum + (a.score || 0), 0) / scoredLogs.length) * 10
      ) / 10;
    } else {
      const progressScores = userProgress
        .map((p) => p.scenarioScore)
        .filter((s): s is number => typeof s === 'number' && !Number.isNaN(s));
      if (progressScores.length > 0) {
        totalScoredCount = progressScores.length;
        avgScore =
          Math.round((progressScores.reduce((a, b) => a + b, 0) / progressScores.length) * 10) / 10;
      }
    }

    // Group activities by local YYYY-MM-DD
    const byDate = new Map<string, { xp: number; count: number; minutes: number }>();
    activities.forEach((a) => {
      const dt = new Date(a.timestamp);
      if (Number.isNaN(dt.getTime())) return;
      const key = toLocalDateKey(dt);
      const prev = byDate.get(key) || { xp: 0, count: 0, minutes: 0 };
      byDate.set(key, {
        xp: prev.xp + a.xp,
        count: prev.count + 1,
        minutes: prev.minutes + Math.round(getDurationSeconds(a) / 60),
      });
    });

    // Daily buckets (14 days)
    const daily14: Array<{
      dateKey: string;
      shortLabel: string;
      fullLabel: string;
      xp: number;
      count: number;
      minutes: number;
    }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toLocalDateKey(d);
      const bucket = byDate.get(key) || { xp: 0, count: 0, minutes: 0 };
      daily14.push({
        dateKey: key,
        shortLabel: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2),
        fullLabel: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        ...bucket,
      });
    }

    // Weekly buckets (last 6 ISO weeks starting Monday)
    const byWeek = new Map<string, { xp: number; count: number; minutes: number }>();
    activities.forEach((a) => {
      const dt = new Date(a.timestamp);
      if (Number.isNaN(dt.getTime())) return;
      const wId = getWeekId(dt);
      const prev = byWeek.get(wId) || { xp: 0, count: 0, minutes: 0 };
      byWeek.set(wId, {
        xp: prev.xp + a.xp,
        count: prev.count + 1,
        minutes: prev.minutes + Math.round(getDurationSeconds(a) / 60),
      });
    });

    const weekly6: Array<{ weekId: string; shortLabel: string; xp: number; count: number; minutes: number }> = [];
    for (let w = 5; w >= 0; w--) {
      const refDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - w * 7);
      const wId = getWeekId(refDate);
      const bucket = byWeek.get(wId) || { xp: 0, count: 0, minutes: 0 };
      weekly6.push({
        weekId: wId,
        shortLabel: wId.split('-')[1] || wId,
        ...bucket,
      });
    }

    // 28-Day Streak Calendar aligned to Monday–Sunday columns (4 complete weeks ending this Sunday)
    const dayNum = now.getDay() || 7; // Mon=1..Sun=7
    const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (dayNum - 1));
    const calendarStart = new Date(
      thisMonday.getFullYear(),
      thisMonday.getMonth(),
      thisMonday.getDate() - 21
    );
    const todayKey = toLocalDateKey(now);

    const streakCalendar = Array.from({ length: 28 }, (_, idx) => {
      const d = new Date(
        calendarStart.getFullYear(),
        calendarStart.getMonth(),
        calendarStart.getDate() + idx
      );
      const key = toLocalDateKey(d);
      const bucket = byDate.get(key) || { xp: 0, count: 0, minutes: 0 };
      return {
        dateKey: key,
        dayOfMonth: d.getDate(),
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        isToday: key === todayKey,
        isFuture: key > todayKey,
        xp: bucket.xp,
        count: bucket.count,
      };
    });

    const activeDaysLast28 = streakCalendar.filter((c) => !c.isFuture && c.count > 0).length;

    // XP Growth Series (cumulative across daily14 or activity history)
    const xpBeforeWindow = activities
      .filter((a) => {
        const dt = new Date(a.timestamp);
        return !Number.isNaN(dt.getTime()) && toLocalDateKey(dt) < daily14[0].dateKey;
      })
      .reduce((sum, a) => sum + a.xp, 0);

    let runningXp = xpBeforeWindow;
    const xpGrowthSeries = daily14.map((d) => {
      runningXp += d.xp;
      return {
        label: d.fullLabel,
        dailyXp: d.xp,
        cumulativeXp: runningXp,
      };
    });

    // Strong & Weak Topics analysis
    interface TopicMetric {
      moduleId: string;
      title: string;
      scamType: string;
      avgScore: number | null;
      lessonsDone: number;
      totalLessons: number;
      status: string;
      moduleObj: any;
    }

    const topicMetrics: TopicMetric[] = modules.map((mod) => {
      const prog = userProgress.find((p) => p.moduleId === mod.id);
      const modScores: number[] = [];
      if (typeof prog?.scenarioScore === 'number') modScores.push(prog.scenarioScore);

      activities.forEach((a) => {
        if (
          typeof a.score === 'number' &&
          (a.moduleId === mod.id || (a.scamType && a.scamType === mod.scamType))
        ) {
          modScores.push(a.score);
        }
      });

      const topicAvg =
        modScores.length > 0
          ? Math.round((modScores.reduce((s, v) => s + v, 0) / modScores.length) * 10) / 10
          : null;

      return {
        moduleId: mod.id,
        title: mod.title,
        scamType: mod.scamType,
        avgScore: topicAvg,
        lessonsDone: prog?.completedLessons?.length || 0,
        totalLessons: mod.lessonsCount || mod.lessons?.length || 2,
        status: prog?.status || 'not_started',
        moduleObj: mod,
      };
    });

    const strongTopics = topicMetrics
      .filter((t) => (t.avgScore !== null && t.avgScore >= 80) || (t.status === 'completed' && t.avgScore === null))
      .sort((a, b) => (b.avgScore ?? 85) - (a.avgScore ?? 85));

    const weakTopics = topicMetrics
      .filter(
        (t) =>
          (t.avgScore !== null && t.avgScore < 80) ||
          (t.status === 'in_progress' && t.avgScore === null)
      )
      .sort((a, b) => (a.avgScore ?? 50) - (b.avgScore ?? 50));

    const candidateModules = topicMetrics
      .filter((t) => t.status !== 'completed')
      .map((t) => ({ id: t.moduleId, title: t.title, scamType: t.scamType }));

    const latestTimestamp = activities.length > 0 ? activities[activities.length - 1].timestamp : '';
    const completedModCount = userProgress.filter((p) => p.status === 'completed').length;
    const activitySignature = `${activities.length}:${latestTimestamp}:${completedModCount}:${userStats.xp}:${userCategory}`;

    return {
      totalSeconds,
      totalMinutes,
      avgScore,
      totalScoredCount,
      daily14,
      weekly6,
      streakCalendar,
      activeDaysLast28,
      xpGrowthSeries,
      strongTopics,
      weakTopics,
      candidateModules:
        candidateModules.length > 0
          ? candidateModules
          : modules.slice(0, 3).map((m) => ({ id: m.id, title: m.title, scamType: m.scamType })),
      activitySignature,
      completedModCount,
    };
  }, [activities, userProgress, modules, userStats.xp, userCategory]);

  const hasNewActivity =
    !cachedInsights || cachedInsights.signature !== analytics.activitySignature;

  // Fetch & Cache AI Insights ONLY when new activity exists
  const refreshAiInsights = useCallback(
    async (isManualTrigger = false) => {
      if (!user?.uid) return;
      if (isManualTrigger && !hasNewActivity && !insightsError) {
        showToast(
          'info',
          'Insights are already up to date — complete a new lesson or challenge to refresh.'
        );
        return;
      }

      setInsightsLoading(true);
      setInsightsError(null);
      setUsingCache(false);

      try {
        const res = await authorizedFetch('/api/ai/insights', user, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userStats,
            userCategory,
            analyticsSummary: {
              activityCount: activities.length,
              totalMinutes: analytics.totalMinutes,
              avgScore: analytics.avgScore,
              strongTopics: analytics.strongTopics.map((t) => `${t.title} (${t.avgScore ?? 'Completed'}%)`),
              weakTopics: analytics.weakTopics.map((t) => `${t.title} (${t.avgScore ?? 'In progress'})`),
              recentTitles: activities.slice(-5).map((a) => a.title),
            },
            candidateModules: analytics.candidateModules,
          }),
        });

        if (!res.ok) {
          throw new Error(`Unable to generate insights (${res.status}).`);
        }

        const data = await res.json();
        const nextCache: CachedInsights = {
          signature: analytics.activitySignature,
          generatedAt: new Date().toISOString(),
          insights: Array.isArray(data.insights) ? data.insights : [],
          strengthsSummary: data.strengthsSummary || '',
          focusSummary: data.focusSummary || '',
          recommendedModule: data.recommendedModule || analytics.candidateModules[0]?.title || '',
          recommendedModules: Array.isArray(data.recommendedModules) ? data.recommendedModules : [],
        };

        setCachedInsights(nextCache);
        fetchedSignatureRef.current = analytics.activitySignature;

        // Persist cache to Firestore (real users) or local Demo Sandbox
        try {
          localStorage.setItem(`aegis_insights_cache_${user.uid}`, JSON.stringify(nextCache));
          if (isRealFirebaseUser(user.uid)) {
            await setDoc(doc(db, 'users', user.uid), { aiInsightsCache: nextCache }, { merge: true });
          } else {
            updateDemoProfile({ aiInsightsCache: nextCache });
          }
        } catch (cacheErr) {
          console.warn('Could not persist AI insights cache:', cacheErr);
        }

        if (isManualTrigger) {
          showToast('success', 'Progress insights updated from your latest activity.');
        }
      } catch (err: any) {
        console.error('AI Insights fetch error:', err);
        setInsightsError(err?.message || 'Unable to generate AI insights right now.');
        if (isManualTrigger) {
          showToast('error', 'Could not refresh insights. Please retry.');
        }
      } finally {
        setInsightsLoading(false);
      }
    },
    [
      user,
      hasNewActivity,
      insightsError,
      authorizedFetch,
      userStats,
      userCategory,
      activities,
      analytics,
      showToast,
    ]
  );

  // Automatic cache check once activityLog finishes loading
  useEffect(() => {
    if (loadingLogs || !user?.uid) return;
    if (cachedInsights && cachedInsights.signature === analytics.activitySignature) {
      setUsingCache(true);
      fetchedSignatureRef.current = analytics.activitySignature;
      return;
    }
    if (fetchedSignatureRef.current === analytics.activitySignature) return;
    fetchedSignatureRef.current = analytics.activitySignature;
    refreshAiInsights(false);
  }, [loadingLogs, user?.uid, cachedInsights, analytics.activitySignature, refreshAiInsights]);

  const activeBars =
    activityChartMode === 'daily'
      ? analytics.daily14.slice(-dailyRange).map((d) => ({
          key: d.dateKey,
          label: dailyRange === 7 ? d.shortLabel : d.fullLabel.split(' ')[1] || d.shortLabel,
          fullLabel: d.fullLabel,
          xp: d.xp,
          count: d.count,
          minutes: d.minutes,
        }))
      : analytics.weekly6.map((w) => ({
          key: w.weekId,
          label: w.shortLabel,
          fullLabel: w.weekId,
          xp: w.xp,
          count: w.count,
          minutes: w.minutes,
        }));

  const maxBarXp = Math.max(50, ...activeBars.map((b) => b.xp));

  // SVG XP Growth chart math
  const xpChartPoints = useMemo(() => {
    const data = analytics.xpGrowthSeries;
    if (data.length === 0) return { polyline: '', area: '', dots: [], minXp: 0, maxXp: 100 };
    const width = 560;
    const height = 160;
    const padX = 12;
    const padY = 16;
    const values = data.map((d) => d.cumulativeXp);
    const minVal = Math.min(...values);
    const maxVal = Math.max(minVal + 50, ...values);

    const coords = data.map((d, idx) => {
      const x =
        data.length === 1
          ? width / 2
          : padX + (idx / (data.length - 1)) * (width - padX * 2);
      const ratio = (d.cumulativeXp - minVal) / (maxVal - minVal || 1);
      const y = height - padY - ratio * (height - padY * 2);
      return { x, y, ...d };
    });

    const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const area = `${padX},${height - padY} ${polyline} ${coords[coords.length - 1].x.toFixed(1)},${height - padY}`;
    return { polyline, area, dots: coords, minXp: minVal, maxXp: maxVal };
  }, [analytics.xpGrowthSeries]);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl border shadow-lg flex items-center gap-3 text-sm font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-sky-50 dark:bg-sky-950/90 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-sky-600 dark:text-sky-400" />
          )}
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{isSenior ? 'Senior Citizen Track' : 'Student Track'}</span>
            <span aria-hidden="true">·</span>
            <span>{activities.length} logged activities</span>
            <span aria-hidden="true">·</span>
            <span>{analytics.completedModCount} of {modules.length || 15} modules complete</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Progress Intelligence
          </h1>
          <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-500 dark:text-slate-400`}>
            Real-time analytics, topic accuracy, study time, and cached AI recommendations from your activity history.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAnalyticsData}
          disabled={loadingLogs}
          className={`${touchTarget} px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto disabled:opacity-50`}
        >
          <RefreshCw className={`w-4 h-4 ${loadingLogs ? 'animate-spin' : ''}`} />
          <span>Sync Activity Log</span>
        </button>
      </div>

      {/* Firestore Error State */}
      {logsError && (
        <div
          role="alert"
          className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 text-rose-700 dark:text-rose-300 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{logsError}</span>
          </div>
          <button
            type="button"
            onClick={loadAnalyticsData}
            className={`${touchTarget} px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-center`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 1. AI Progress Intelligence Hero (Cached until new activity exists) */}
      <section
        aria-label="AI Progress Intelligence"
        className={`bg-white dark:bg-slate-900 rounded-3xl border ${
          isSenior ? 'border-slate-300 dark:border-slate-700' : 'border-slate-200 dark:border-slate-800'
        } p-6 sm:p-8 shadow-sm space-y-5`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-sky-600 dark:text-sky-400">AI Progress Intelligence</span>
                <span aria-hidden="true">·</span>
                <span>
                  {insightsLoading
                    ? 'Analyzing latest activity...'
                    : usingCache && !hasNewActivity
                    ? 'Cached · Up to date'
                    : hasNewActivity
                    ? 'New activity detected'
                    : 'Synced'}
                </span>
                {cachedInsights?.generatedAt && !insightsLoading && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Updated {new Date(cachedInsights.generatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                  </>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                Personalized Guidance &amp; Next Modules
              </h2>
            </div>
          </div>

          <button
            type="button"
            disabled={insightsLoading || (!hasNewActivity && !insightsError)}
            onClick={() => refreshAiInsights(true)}
            className={`${touchTarget} px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 shrink-0 self-start sm:self-center transition-colors ${
              insightsLoading
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-wait'
                : hasNewActivity || insightsError
                ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
            }`}
            title={
              hasNewActivity
                ? 'Generate fresh AI insights from new activity'
                : 'Insights stay cached until you complete a new lesson, scenario, or challenge'
            }
          >
            <RefreshCw className={`w-3.5 h-3.5 ${insightsLoading ? 'animate-spin' : ''}`} />
            <span>
              {insightsLoading
                ? 'Updating...'
                : hasNewActivity || insightsError
                ? 'Refresh Insights'
                : 'Up to Date'}
            </span>
          </button>
        </div>

        {loadingLogs || insightsLoading ? (
          <div className="space-y-3 animate-pulse" aria-busy="true">
            <div className="h-4 w-5/6 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="h-24 bg-slate-100 dark:bg-slate-800/70 rounded-2xl" />
              <div className="h-24 bg-slate-100 dark:bg-slate-800/70 rounded-2xl" />
            </div>
          </div>
        ) : insightsError && !cachedInsights ? (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3"
          >
            <span>{insightsError}</span>
            <button
              type="button"
              onClick={() => refreshAiInsights(true)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        ) : cachedInsights ? (
          <div className="space-y-5">
            <ul className="space-y-2.5">
              {cachedInsights.insights.map((item, idx) => (
                <li
                  key={idx}
                  className={`flex items-start gap-2.5 ${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-200 leading-relaxed`}
                >
                  <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {(cachedInsights.strengthsSummary || cachedInsights.focusSummary) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 space-y-1">
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Strengths</p>
                  <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300`}>
                    {cachedInsights.strengthsSummary}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 space-y-1">
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-400">Focus Next</p>
                  <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300`}>
                    {cachedInsights.focusSummary}
                  </p>
                </div>
              </div>
            )}

            {cachedInsights.recommendedModules && cachedInsights.recommendedModules.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  Recommended Next Modules
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {cachedInsights.recommendedModules.map((rec) => {
                    const matchedMod = modules.find(
                      (m) => m.id === rec.moduleId || m.title === rec.title
                    );
                    return (
                      <button
                        key={rec.moduleId || rec.title}
                        type="button"
                        onClick={() => {
                          if (matchedMod) {
                            onSelectModule(matchedMod);
                          } else {
                            onNavigate('modules');
                          }
                        }}
                        className="text-left p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-sky-400 dark:hover:border-sky-600 transition-colors flex flex-col justify-between gap-2 cursor-pointer group"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                            {rec.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {rec.reason}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1 pt-1">
                          <span>Open Module</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* 2. Four Real KPI Cards */}
      <section aria-label="Key learning metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loadingLogs ? (
          [1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 h-28 animate-pulse"
            />
          ))
        ) : (
          <>
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div className="min-w-0 tabular-nums">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Average Scenario Score</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                  {analytics.avgScore !== null ? `${analytics.avgScore}%` : '—'}
                </p>
                <p className="text-xs text-slate-400">
                  {analytics.totalScoredCount > 0
                    ? `Across ${analytics.totalScoredCount} assessments`
                    : 'No scored scenarios yet'}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div className="min-w-0 tabular-nums">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Time Spent Learning</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                  {activities.length > 0 ? formatDuration(analytics.totalSeconds) : '0m'}
                </p>
                <p className="text-xs text-slate-400">
                  {activities.length} total sessions
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Flame className="w-6 h-6 fill-amber-500" />
              </div>
              <div className="min-w-0 tabular-nums">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Streak Consistency</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                  {userStats.streak} {userStats.streak === 1 ? 'Day' : 'Days'}
                </p>
                <p className="text-xs text-slate-400">
                  {analytics.activeDaysLast28} active days (last 28d)
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Award className="w-6 h-6" />
              </div>
              <div className="min-w-0 tabular-nums">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total XP Earned</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                  {userStats.xp} XP
                </p>
                <p className="text-xs text-slate-400">
                  Best streak: {Math.max(userStats.longestStreak || 0, userStats.streak)}d
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Empty State Banner if zero activity logged */}
      {!loadingLogs && activities.length === 0 && (
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-10 text-center space-y-4">
          <Activity className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              No activity recorded yet
            </h2>
            <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-500 dark:text-slate-400 max-w-md mx-auto`}>
              Complete your first lesson or challenge to populate your daily charts, XP growth curve, streak calendar, and topic accuracy breakdown.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('modules')}
              className={`${touchTarget} px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-sm`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Start First Module</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className={`${touchTarget} px-5 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer`}
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Try Daily Challenge</span>
            </button>
          </div>
        </section>
      )}

      {/* 3. Daily/Weekly Activity Chart + XP Growth Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily / Weekly Activity Bar Chart */}
        <section
          aria-label="Daily and weekly activity chart"
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {activityChartMode === 'daily' ? 'Daily Activity' : 'Weekly Activity'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                XP earned and sessions completed {activityChartMode === 'daily' ? `over last ${dailyRange} days` : 'over last 6 weeks (Mon–Sun)'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {activityChartMode === 'daily' && (
                <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  {([7, 14] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setDailyRange(r);
                        setHoveredBarIdx(null);
                      }}
                      className={`min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer tabular-nums ${
                        dailyRange === r
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {r}d
                    </button>
                  ))}
                </div>
              )}

              <div
                role="tablist"
                aria-label="Activity chart timeframe"
                className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700"
              >
                {(['daily', 'weekly'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={activityChartMode === mode}
                    onClick={() => {
                      setActivityChartMode(mode);
                      setHoveredBarIdx(null);
                    }}
                    className={`min-h-[36px] px-3 py-1 text-xs font-semibold rounded-lg capitalize cursor-pointer transition-colors ${
                      activityChartMode === mode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingLogs ? (
            <div className="h-48 bg-slate-100 dark:bg-slate-800/60 rounded-2xl animate-pulse" />
          ) : (
            <div className="space-y-3">
              {/* Bar Inspector Readout */}
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2 rounded-xl tabular-nums">
                {hoveredBarIdx !== null && activeBars[hoveredBarIdx] ? (
                  <>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {activeBars[hoveredBarIdx].fullLabel}
                    </span>
                    <span>
                      {activeBars[hoveredBarIdx].xp} XP · {activeBars[hoveredBarIdx].count}{' '}
                      {activeBars[hoveredBarIdx].count === 1 ? 'session' : 'sessions'} ·{' '}
                      {activeBars[hoveredBarIdx].minutes}m
                    </span>
                  </>
                ) : (
                  <>
                    <span>Select or hover a bar to inspect</span>
                    <span>
                      Peak: {Math.max(...activeBars.map((b) => b.xp))} XP
                    </span>
                  </>
                )}
              </div>

              {/* Responsive Bar Grid */}
              <div className="h-44 flex items-end gap-1.5 sm:gap-2 pt-4 px-1">
                {activeBars.map((bar, idx) => {
                  const pct = bar.xp > 0 ? Math.max(10, Math.round((bar.xp / maxBarXp) * 100)) : 4;
                  const isActive = hoveredBarIdx === idx;
                  return (
                    <button
                      key={bar.key}
                      type="button"
                      onMouseEnter={() => setHoveredBarIdx(idx)}
                      onFocus={() => setHoveredBarIdx(idx)}
                      onClick={() => setHoveredBarIdx(idx)}
                      aria-label={`${bar.fullLabel}: ${bar.xp} XP, ${bar.count} activities`}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                    >
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          className={`w-full max-w-[34px] rounded-t-lg transition-all duration-200 ${
                            bar.xp === 0
                              ? 'bg-slate-200 dark:bg-slate-800'
                              : isActive
                              ? 'bg-sky-500 ring-2 ring-sky-400/50'
                              : 'bg-sky-600 group-hover:bg-sky-500'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums truncate max-w-full">
                        {bar.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Cumulative XP Growth Curve */}
        <section
          aria-label="XP growth chart"
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">XP Growth</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cumulative XP progression over the past 14 days
              </p>
            </div>
            <div className="text-right tabular-nums">
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Current Total</span>
              <span className="text-lg font-extrabold text-sky-600 dark:text-sky-400">
                {userStats.xp} XP
              </span>
            </div>
          </div>

          {loadingLogs ? (
            <div className="h-52 bg-slate-100 dark:bg-slate-800/60 rounded-2xl animate-pulse" />
          ) : (
            <div className="space-y-3">
              <div className="bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 p-3">
                <svg
                  viewBox="0 0 560 160"
                  role="img"
                  aria-label="Cumulative XP growth line chart"
                  className="w-full h-40 overflow-visible"
                >
                  <defs>
                    <linearGradient id="aegisXpFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0284c7" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#0284c7" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Baseline grid lines */}
                  {[30, 80, 130].map((yPos) => (
                    <line
                      key={yPos}
                      x1="12"
                      y1={yPos}
                      x2="548"
                      y2={yPos}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-700"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  ))}

                  {xpChartPoints.area && (
                    <polygon points={xpChartPoints.area} fill="url(#aegisXpFill)" />
                  )}

                  {xpChartPoints.polyline && (
                    <polyline
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={xpChartPoints.polyline}
                    />
                  )}

                  {xpChartPoints.dots.map((dot, idx) => (
                    <circle
                      key={idx}
                      cx={dot.x}
                      cy={dot.y}
                      r={dot.dailyXp > 0 || idx === xpChartPoints.dots.length - 1 ? 4 : 2.5}
                      className={
                        dot.dailyXp > 0 || idx === xpChartPoints.dots.length - 1
                          ? 'fill-sky-600 dark:fill-sky-400 stroke-white dark:stroke-slate-900'
                          : 'fill-slate-400 dark:fill-slate-600'
                      }
                      strokeWidth="1.5"
                    >
                      <title>{`${dot.label}: ${dot.cumulativeXp} XP (+${dot.dailyXp} XP)`}</title>
                    </circle>
                  ))}
                </svg>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums px-1">
                <span>
                  14 days ago: {analytics.xpGrowthSeries[0]?.cumulativeXp ?? 0} XP
                </span>
                <span>
                  Today: {analytics.xpGrowthSeries[analytics.xpGrowthSeries.length - 1]?.cumulativeXp ?? userStats.xp} XP
                </span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 4. 28-Day Real Streak Calendar */}
      <section
        aria-label="28-day activity and streak calendar"
        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Streak Calendar (Last 4 Weeks)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Monday–Sunday activity grid · {analytics.activeDaysLast28} of 28 days active
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Rest</span>
            <span className="w-3.5 h-3.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" aria-hidden="true" />
            <span className="w-3.5 h-3.5 rounded bg-sky-200 dark:bg-sky-900" aria-hidden="true" />
            <span className="w-3.5 h-3.5 rounded bg-sky-500" aria-hidden="true" />
            <span className="w-3.5 h-3.5 rounded bg-sky-600" aria-hidden="true" />
            <span>High XP</span>
          </div>
        </div>

        {loadingLogs ? (
          <div className="h-44 bg-slate-100 dark:bg-slate-800/60 rounded-2xl animate-pulse" />
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2 tabular-nums">
              {analytics.streakCalendar.map((cell) => {
                const intensityClass = cell.isFuture
                  ? 'bg-slate-50 dark:bg-slate-900/40 border-dashed border-slate-200 dark:border-slate-800 text-slate-300 dark:text-slate-700'
                  : cell.xp >= 200
                  ? 'bg-sky-600 border-sky-600 text-white'
                  : cell.xp >= 100
                  ? 'bg-sky-500 border-sky-500 text-white'
                  : cell.count > 0
                  ? 'bg-sky-100 dark:bg-sky-950/60 border-sky-300 dark:border-sky-800 text-sky-900 dark:text-sky-200'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400';

                return (
                  <div
                    key={cell.dateKey}
                    title={`${cell.label}: ${cell.count} sessions · +${cell.xp} XP`}
                    className={`p-2 sm:p-3 rounded-xl border text-center transition-colors ${intensityClass} ${
                      cell.isToday ? 'ring-2 ring-amber-500 ring-offset-1 dark:ring-offset-slate-900' : ''
                    }`}
                  >
                    <span className="block text-xs font-bold">{cell.dayOfMonth}</span>
                    <span className="block text-[10px] mt-0.5 truncate">
                      {cell.isFuture
                        ? '—'
                        : cell.count > 0
                        ? `+${cell.xp} XP`
                        : 'Rest'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 5. Strong & Weak Topics Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Strong Topics */}
        <section
          aria-label="Strong topics"
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Strong Topics</h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {analytics.strongTopics.length} mastered
            </span>
          </div>

          {loadingLogs ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2].map((i) => (
                <div key={i} className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/70" />
              ))}
            </div>
          ) : analytics.strongTopics.length === 0 ? (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-2">
              <p>Score 80%+ on a module scenario or complete modules to build your Strong Topics list.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {analytics.strongTopics.slice(0, 5).map((topic) => (
                <div
                  key={topic.moduleId}
                  className="p-4 rounded-2xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {topic.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {topic.lessonsDone}/{topic.totalLessons} lessons · Strong performance
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                      {topic.avgScore !== null ? `${topic.avgScore}%` : 'Done'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectModule(topic.moduleObj)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer"
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Weak / Focus Topics */}
        <section
          aria-label="Weak and focus topics"
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Topics to Strengthen
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {analytics.weakTopics.length} priority areas
            </span>
          </div>

          {loadingLogs ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2].map((i) => (
                <div key={i} className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/70" />
              ))}
            </div>
          ) : analytics.weakTopics.length === 0 ? (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <AlertTriangle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <span>
                  No low-scoring topics right now. Continue exploring uncompleted modules to test new scam categories.
                </span>
              </div>
              {analytics.candidateModules[0] && (
                <button
                  type="button"
                  onClick={() => {
                    const m = modules.find((mod) => mod.id === analytics.candidateModules[0].id);
                    if (m) onSelectModule(m);
                  }}
                  className={`${touchTarget} px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
                >
                  <span>Start {analytics.candidateModules[0].title}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {analytics.weakTopics.slice(0, 5).map((topic) => (
                <div
                  key={topic.moduleId}
                  className="p-4 rounded-2xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {topic.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {topic.lessonsDone}/{topic.totalLessons} lessons ·{' '}
                      {topic.avgScore !== null ? 'Score below 80%' : 'In progress'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                      {topic.avgScore !== null ? `${topic.avgScore}%` : 'Resume'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectModule(topic.moduleObj)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Practice
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
