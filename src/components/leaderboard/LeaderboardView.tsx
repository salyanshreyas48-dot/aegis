/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Trophy,
  Flame,
  Crown,
  RefreshCw,
  BookOpen,
  Award,
  Clock,
  Sparkles,
  Users,
  ChevronRight,
} from 'lucide-react';
import { auth, db, OperationType } from '../../config/firebase';
import { collection, query, where, limit, getDocs } from 'firebase/firestore';
import {
  getWeekId,
  getPreviousWeekId,
  getWeekDateRange,
  getTimeUntilMondayReset,
} from '../../utils/week';
import type { UserProfileData } from '../../types/user';
import { PageHeader } from '../layout/PageHeader';
import {
  ToastBanner,
  ErrorStateCard,
  EmptyStateCard,
  LoadingListSkeleton,
} from '../common/StateFeedback';

interface WeeklyStatEntry {
  id: string;
  weekId: string;
  userId: string;
  displayName: string;
  category: 'student' | 'senior';
  points: number;
  lessons: number;
  avgScore: number;
  streak: number;
}

interface LeaderboardViewProps {
  user: any;
  userStats: { xp: number; streak: number; longestStreak?: number; category: string };
  userProfile?: UserProfileData | null;
  onNavigate?: (view: string) => void;
}

type LeaderboardFilter = 'all' | 'student' | 'senior';

const FILTER_TABS: { id: LeaderboardFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'student', label: 'Students' },
  { id: 'senior', label: 'Seniors' },
];

function sortLeaderboardEntries(entries: WeeklyStatEntry[]): WeeklyStatEntry[] {
  return [...entries].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
    if (b.lessons !== a.lessons) return b.lessons - a.lessons;
    return b.streak - a.streak;
  });
}

function getInitials(name: string): string {
  const parts = String(name || 'D')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'D';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  user,
  userStats,
  userProfile,
  onNavigate,
}) => {
  const isSenior = userStats.category === 'senior';
  const touchTarget = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  const [now, setNow] = useState(() => new Date());
  const [filter, setFilter] = useState<LeaderboardFilter>('all');
  const [currentEntries, setCurrentEntries] = useState<WeeklyStatEntry[]>([]);
  const [previousEntries, setPreviousEntries] = useState<WeeklyStatEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Update Monday countdown every 60 seconds
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const currentWeekId = getWeekId(now);
  const prevWeekId = getPreviousWeekId(now);
  const weekDateRange = getWeekDateRange(now);
  const resetCountdown = getTimeUntilMondayReset(now);

  const loadLeaderboard = useCallback(
    async (manualRefresh = false) => {
      if (manualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        let currentList: WeeklyStatEntry[] = [];
        let prevList: WeeklyStatEntry[] = [];

        if (auth.currentUser) {
          const currentQ = query(
            collection(db, 'weeklyStats'),
            where('weekId', '==', currentWeekId),
            limit(150)
          );
          const prevQ = query(
            collection(db, 'weeklyStats'),
            where('weekId', '==', prevWeekId),
            limit(100)
          );

          const [currentSnap, prevSnap] = await Promise.all([getDocs(currentQ), getDocs(prevQ)]);

          currentSnap.forEach((docSnap) => {
            const data = docSnap.data();
            currentList.push({
              id: docSnap.id,
              weekId: data.weekId,
              userId: data.userId,
              displayName: data.displayName || 'Defender',
              category: data.category === 'senior' ? 'senior' : 'student',
              points: Number(data.points || 0),
              lessons: Number(data.lessons || 0),
              avgScore: Number(data.avgScore || 0),
              streak: Number(data.streak || 0),
            });
          });

          prevSnap.forEach((docSnap) => {
            const data = docSnap.data();
            prevList.push({
              id: docSnap.id,
              weekId: data.weekId,
              userId: data.userId,
              displayName: data.displayName || 'Defender',
              category: data.category === 'senior' ? 'senior' : 'student',
              points: Number(data.points || 0),
              lessons: Number(data.lessons || 0),
              avgScore: Number(data.avgScore || 0),
              streak: Number(data.streak || 0),
            });
          });
        } else {
          // Demo Guest localStorage standings fallback
          const localStore = JSON.parse(localStorage.getItem('aegis_demo_weekly_stats') || '{}');
          Object.values(localStore).forEach((entry: any) => {
            if (!entry || !entry.weekId) return;
            const normalized: WeeklyStatEntry = {
              id: entry.id || `${entry.weekId}_${entry.userId}`,
              weekId: entry.weekId,
              userId: entry.userId,
              displayName: entry.displayName || 'Defender',
              category: entry.category === 'senior' ? 'senior' : 'student',
              points: Number(entry.points || 0),
              lessons: Number(entry.lessons || 0),
              avgScore: Number(entry.avgScore || 0),
              streak: Number(entry.streak || 0),
            };
            if (entry.weekId === currentWeekId) {
              currentList.push(normalized);
            } else if (entry.weekId === prevWeekId) {
              prevList.push(normalized);
            }
          });
        }

        setCurrentEntries(sortLeaderboardEntries(currentList));
        setPreviousEntries(sortLeaderboardEntries(prevList));

        if (manualRefresh) {
          showToast('success', `Leaderboard updated for ${currentWeekId}.`);
        }
      } catch (err: any) {
        console.error(
          'Firestore Error:',
          JSON.stringify({
            error: err instanceof Error ? err.message : String(err),
            operationType: OperationType.LIST,
            path: 'weeklyStats',
            userId: auth.currentUser?.uid || user?.uid || null,
          })
        );
        const msg = 'Unable to load weekly leaderboard right now. Please check your connection and retry.';
        setError(msg);
        if (manualRefresh) {
          showToast('error', 'Failed to refresh standings.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [currentWeekId, prevWeekId, showToast, user?.uid]
  );

  useEffect(() => {
    loadLeaderboard(false);
  }, [loadLeaderboard]);

  const filteredRanked = useMemo(
    () => currentEntries.filter((entry) => filter === 'all' || entry.category === filter),
    [currentEntries, filter]
  );

  const top10 = useMemo(() => filteredRanked.slice(0, 10), [filteredRanked]);

  const previousWinners = useMemo(
    () =>
      previousEntries
        .filter((entry) => filter === 'all' || entry.category === filter)
        .slice(0, 3),
    [previousEntries, filter]
  );

  const myIndex = filteredRanked.findIndex((entry) => entry.userId === user?.uid);
  const myEntry = myIndex >= 0 ? filteredRanked[myIndex] : null;
  const myRank = myIndex >= 0 ? myIndex + 1 : null;

  const rankInsight = useMemo(() => {
    if (filter !== 'all' && userStats.category !== filter) {
      return `Showing ${filter === 'student' ? 'Students' : 'Seniors'} track standings for ${currentWeekId}.`;
    }
    if (!myEntry || !myRank) {
      return 'Earn XP from a lesson, scenario, or challenge to claim your rank this week.';
    }
    if (myRank === 1) {
      return `You lead the ${filter === 'all' ? 'overall' : filter} standings for ${currentWeekId}.`;
    }
    if (myRank <= 10) {
      const above = filteredRanked[myRank - 2];
      const gap = Math.max(1, (above?.points || 0) - myEntry.points + 1);
      return `Ranked #${myRank} of ${filteredRanked.length} — ${gap} XP behind #${myRank - 1}.`;
    }
    const tenth = filteredRanked[9];
    const gapToTop10 = Math.max(1, (tenth?.points || 0) - myEntry.points + 1);
    return `Ranked #${myRank} of ${filteredRanked.length} — earn ${gapToTop10} XP to enter the Top 10.`;
  }, [filter, userStats.category, currentWeekId, myEntry, myRank, filteredRanked]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % FILTER_TABS.length;
      setFilter(FILTER_TABS[next].id);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + FILTER_TABS.length) % FILTER_TABS.length;
      setFilter(FILTER_TABS[prev].id);
      tabRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setFilter(FILTER_TABS[0].id);
      tabRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = FILTER_TABS.length - 1;
      setFilter(FILTER_TABS[last].id);
      tabRefs.current[last]?.focus();
    }
  };

  const displayName = userProfile?.displayName || user?.displayName || 'Defender';
  const myAvatar = userProfile?.avatarUrl || '';

  return (
    <div className="aegis-fade-in max-w-5xl mx-auto space-y-6 pb-16">
      {/* Toast Notification */}
      {toast && (
        <ToastBanner
          type={toast.type}
          message={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      <PageHeader
        patterned
        isSenior={isSenior}
        icon={<Trophy className="w-5 h-5" />}
        eyebrow={`Week ${currentWeekId} · ${weekDateRange} (Mon–Sun) · Resets Monday in ${resetCountdown}`}
        title="Weekly Leaderboard"
        description="Top 10 defenders ranked by weekly XP, average score, lessons completed, and active streak."
        actions={
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              role="tablist"
              aria-label="Filter leaderboard by track"
              className="flex items-center gap-1 bg-[var(--aegis-surface-muted)] p-1 rounded-xl border border-[var(--aegis-border)]"
            >
              {FILTER_TABS.map((tab, idx) => {
                const selected = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setFilter(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`${touchTarget} px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? 'bg-[var(--aegis-surface)] text-indigo-700 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => loadLeaderboard(true)}
              disabled={loading || refreshing}
              className={`${touchTarget} px-3.5 py-2 rounded-xl bg-[var(--aegis-surface)] border border-[var(--aegis-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0`}
              aria-label="Refresh leaderboard"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing || loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Updating...' : 'Refresh'}</span>
            </button>
          </div>
        }
      />

      {/* Error State Banner with Retry */}
      {error && (
        <ErrorStateCard
          compact
          message={error}
          onRetry={() => loadLeaderboard(true)}
          retrying={refreshing || loading}
          isSenior={isSenior}
        />
      )}

      {/* User's Own Rank Summary */}
      <section
        aria-label="Your weekly rank summary"
        className="aegis-card p-6"
      >
        {loading ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-pulse" aria-busy="true">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-2">
                <div className="h-3 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-5 w-44 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-64 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-4 w-full sm:w-72">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-xl" />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-indigo-700 text-white flex items-center justify-center font-extrabold text-xl tabular-nums shadow-sm shrink-0">
                {myRank ? `#${myRank}` : '—'}
              </div>

              {myAvatar && myAvatar.startsWith('data:image/') ? (
                <img
                  src={myAvatar}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 hidden sm:block shrink-0"
                />
              ) : null}

              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
                  <span>
                    Your Standings ({filter === 'all' ? 'Overall' : filter === 'student' ? 'Students' : 'Seniors'})
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {userStats.category === 'senior' ? 'Senior Citizen Track' : 'Student Track'}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                  {displayName}
                </h2>
                <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-500 dark:text-slate-400`}>
                  {rankInsight}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800 tabular-nums shrink-0">
              <div>
                <span className="block text-xs text-slate-500 dark:text-slate-400">Weekly XP</span>
                <span className="text-lg font-extrabold text-sky-600 dark:text-sky-400">
                  {myEntry ? myEntry.points : 0} XP
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500 dark:text-slate-400">Lessons</span>
                <span className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {myEntry ? myEntry.lessons : 0}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500 dark:text-slate-400">Avg Score</span>
                <span className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {myEntry && myEntry.avgScore > 0 ? `${myEntry.avgScore}%` : '—'}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-600 dark:text-slate-400">Streak</span>
                <span className="text-lg font-extrabold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                  <Flame className="w-4 h-4 fill-amber-500" />
                  <span>{myEntry ? myEntry.streak : userStats.streak}d</span>
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Last Week's Winners */}
      <section
        aria-label="Last week's winners"
        className="aegis-card p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Crown className="w-5 h-5 text-amber-500 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              Last Week&apos;s Winners ({prevWeekId})
            </h2>
          </div>
          <span className="text-xs text-slate-600 dark:text-slate-400">
            Top 3 · {filter === 'all' ? 'All Tracks' : filter === 'student' ? 'Students' : 'Seniors'}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-pulse" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : previousWinners.length === 0 ? (
          <div className="aegis-panel-muted p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-600 dark:text-slate-400`}>
              No completed standings were recorded for {prevWeekId}
              {filter !== 'all' ? ` in the ${filter === 'student' ? 'Students' : 'Seniors'} track` : ''}. Earn XP this week to claim next week&apos;s podium!
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('challenges')}
                className={`${touchTarget} px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer whitespace-nowrap transition-colors`}
              >
                Try Today&apos;s Challenge
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {previousWinners.map((winner, idx) => {
              const rankLabel = idx === 0 ? '1st Place' : idx === 1 ? '2nd Place' : '3rd Place';
              const medalBadge =
                idx === 0
                  ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                  : idx === 1
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600'
                  : 'bg-orange-100 dark:bg-orange-950/60 text-orange-900 dark:text-orange-200 border border-orange-300 dark:border-orange-800';

              return (
                <a
                  key={winner.id}
                  href={`/profile/${encodeURIComponent(winner.userId)}`}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate?.(`profile/${winner.userId}`);
                    }
                  }}
                  aria-label={`View ${winner.displayName}'s public profile (${rankLabel})`}
                  className={`aegis-panel-muted p-4 ${isSenior ? 'min-h-[72px]' : 'min-h-[64px]'} w-full text-left flex items-center justify-between gap-3 hover:border-sky-400 dark:hover:border-sky-600 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 active:bg-slate-200/70 dark:active:bg-slate-800 transition-colors cursor-pointer touch-manipulation group`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl font-extrabold text-xs flex items-center justify-center shrink-0 tabular-nums ${medalBadge}`}
                    >
                      #{idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold truncate">
                        {rankLabel} · {winner.category === 'senior' ? 'Senior' : 'Student'}
                      </div>
                      <div className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                        {winner.displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                        {winner.lessons} lessons · {winner.avgScore}% avg · {winner.streak}d
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                    <span className="text-sm font-extrabold text-sky-600 dark:text-sky-400">
                      {winner.points} XP
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0" aria-hidden="true" />
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </section>

      {/* Top 10 Standings */}
      <section
        aria-label="Top 10 weekly standings"
        className="aegis-card overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              Top 10 Standings
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <Users className="w-3.5 h-3.5" />
            <span>
              {filteredRanked.length} {filteredRanked.length === 1 ? 'defender' : 'defenders'} this week
            </span>
          </div>
        </div>

        {loading ? (
          <div className="p-4 sm:p-6">
            <LoadingListSkeleton rows={5} label="Loading top 10 standings" />
          </div>
        ) : top10.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              icon={<Award className="w-6 h-6" />}
              title={`No rankings yet for Week ${currentWeekId}`}
              description="Complete a learning module, scenario assessment, or daily challenge to earn weekly XP and claim #1."
              isSenior={isSenior}
              actions={
                onNavigate
                  ? [
                      {
                        label: 'Start Modules',
                        variant: 'primary',
                        icon: <BookOpen className="w-4 h-4" />,
                        onClick: () => onNavigate('modules'),
                      },
                      {
                        label: 'Open Challenges',
                        variant: 'secondary',
                        icon: <Sparkles className="w-4 h-4 text-amber-500" />,
                        onClick: () => onNavigate('challenges'),
                      },
                    ]
                  : []
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {top10.map((entry, index) => {
              const rank = index + 1;
              const isMe = entry.userId === user?.uid;
              return (
                <a
                  key={entry.id}
                  href={`/profile/${encodeURIComponent(entry.userId)}`}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate?.(`profile/${entry.userId}`);
                    }
                  }}
                  aria-label={`View ${entry.displayName}'s public profile, rank #${rank}`}
                  className={`w-full text-left flex items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-6 py-3.5 sm:py-4 ${
                    isSenior ? 'min-h-[64px]' : 'min-h-[56px]'
                  } transition-colors cursor-pointer touch-manipulation focus-visible:-outline-offset-2 group ${
                    isMe
                      ? 'bg-sky-50/80 dark:bg-sky-950/35 hover:bg-sky-100/70 dark:hover:bg-sky-950/55 active:bg-sky-100 dark:active:bg-sky-950/70'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50 active:bg-slate-100 dark:active:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-1">
                    <div
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 tabular-nums ${
                        rank === 1
                          ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                          : rank === 2
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600'
                          : rank === 3
                          ? 'bg-orange-100 dark:bg-orange-950/60 text-orange-900 dark:text-orange-200 border border-orange-300 dark:border-orange-800'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {rank}
                    </div>

                    <div
                      aria-hidden="true"
                      className="flex w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs items-center justify-center shrink-0 ring-1 ring-slate-200/80 dark:ring-slate-700 group-hover:ring-2 group-hover:ring-sky-500 transition-all"
                    >
                      {getInitials(entry.displayName)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`font-bold text-slate-900 dark:text-slate-100 ${
                            isSenior ? 'text-base' : 'text-sm'
                          } truncate group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors`}
                        >
                          {entry.displayName}
                        </span>
                        {isMe && (
                          <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                            (You)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums truncate">
                        {entry.category === 'senior' ? 'Senior' : 'Student'} · {entry.lessons}{' '}
                        {entry.lessons === 1 ? 'lesson' : 'lessons'} ·{' '}
                        {entry.avgScore > 0 ? `${entry.avgScore}% avg` : 'No scores yet'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-5 shrink-0 tabular-nums">
                    <div className="hidden md:flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                      <Flame className="w-4 h-4 fill-amber-500" />
                      <span>{entry.streak}d</span>
                    </div>
                    <div className="text-right">
                      <span className={`font-extrabold text-sky-600 dark:text-sky-400 ${isSenior ? 'text-base' : 'text-sm'}`}>
                        {entry.points} XP
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0" aria-hidden="true" />
                  </div>
                </a>
              );
            })}

            {/* Pinned User Row if Ranked Outside Top 10 */}
            {myEntry && myRank && myRank > 10 && (
              <a
                href={`/profile/${encodeURIComponent(myEntry.userId)}`}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigate?.(`profile/${myEntry.userId}`);
                  }
                }}
                aria-label={`View your public profile, rank #${myRank}`}
                className={`w-full text-left flex items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-6 py-3.5 sm:py-4 ${
                  isSenior ? 'min-h-[64px]' : 'min-h-[56px]'
                } bg-sky-50/80 dark:bg-sky-950/35 hover:bg-sky-100/70 dark:hover:bg-sky-950/55 active:bg-sky-100 dark:active:bg-sky-950/70 border-t-2 border-sky-200 dark:border-sky-900 transition-colors cursor-pointer touch-manipulation focus-visible:-outline-offset-2 group`}
              >
                <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-1">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 tabular-nums bg-sky-600 text-white">
                    {myRank}
                  </div>
                  <div
                    aria-hidden="true"
                    className="flex w-9 h-9 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs items-center justify-center shrink-0 ring-1 ring-sky-200 dark:ring-sky-800 group-hover:ring-2 group-hover:ring-sky-500 transition-all"
                  >
                    {getInitials(myEntry.displayName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`font-bold text-slate-900 dark:text-slate-100 ${
                          isSenior ? 'text-base' : 'text-sm'
                        } truncate group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors`}
                      >
                        {myEntry.displayName}
                      </span>
                      <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                        (You)
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums truncate">
                      {myEntry.category === 'senior' ? 'Senior' : 'Student'} · {myEntry.lessons}{' '}
                      {myEntry.lessons === 1 ? 'lesson' : 'lessons'} ·{' '}
                      {myEntry.avgScore > 0 ? `${myEntry.avgScore}% avg` : 'No scores yet'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-5 shrink-0 tabular-nums">
                  <div className="hidden md:flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    <Flame className="w-4 h-4 fill-amber-500" />
                    <span>{myEntry.streak}d</span>
                  </div>
                  <div className="text-right">
                    <span className={`font-extrabold text-sky-600 dark:text-sky-400 ${isSenior ? 'text-base' : 'text-sm'}`}>
                      {myEntry.points} XP
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0" aria-hidden="true" />
                </div>
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
