/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield,
  ArrowLeft,
  Flame,
  Award,
  Calendar,
  BookOpen,
  Lock,
  MessageSquareWarning,
  CheckCircle2,
} from 'lucide-react';
import { fetchPublicProfile, type PublicProfileData } from '../../services/publicProfileService';
import { EmptyStateCard, ErrorStateCard } from '../common/StateFeedback';
import { getScamTypeLabel } from '../../types/community';
import { derivePublicProfileBadges } from '../../utils/badges';

interface PublicProfileViewProps {
  targetUid: string;
  currentUser: any;
  userCategory: 'student' | 'senior';
  onNavigate: (view: string) => void;
  onBack?: () => void;
  backTarget?: string;
  onSelectScamModule?: (scamType: string) => void;
}

function formatProfileError(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Sign in with a Google or Email account to view other defenders’ public profiles.';
        }
        return parsed.error;
      }
    } catch {
      // plain text error message
    }
    return err.message || 'Could not load public profile.';
  }
  return 'Could not load public profile.';
}

function formatReportDate(iso: unknown): string {
  try {
    const date = typeof iso === 'object' && iso && 'toDate' in iso ? (iso as any).toDate() : new Date(String(iso));
    if (Number.isNaN(date.getTime())) return 'Recently';
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

export const PublicProfileView: React.FC<PublicProfileViewProps> = ({
  targetUid,
  currentUser,
  userCategory,
  onNavigate,
  onBack,
  backTarget = 'leaderboard',
  onSelectScamModule,
}) => {
  const isSenior = userCategory === 'senior';
  const touchTarget = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';
  const bodyText = isSenior ? 'text-base leading-relaxed' : 'text-sm leading-relaxed';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'found' | 'private' | 'not-found'>('found');
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [reports, setReports] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!targetUid) {
        setStatus('not-found');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const result = await fetchPublicProfile(targetUid);
        if (!active) return;
        setStatus(result.status);
        setProfile(result.profile);
        setReports(result.reports);
      } catch (err) {
        if (!active) return;
        setError(formatProfileError(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [targetUid]);

  const isMe = currentUser?.uid === targetUid;

  const { badges: derivedBadges, unlockedCount, totalCount } = useMemo(() => {
    if (!profile) {
      return { badges: [], unlockedCount: 0, totalCount: 0 };
    }
    return derivePublicProfileBadges(profile);
  }, [profile]);

  const backButtonLabel =
    backTarget === 'leaderboard'
      ? 'Back to Leaderboard'
      : backTarget === 'community'
      ? 'Back to Community'
      : 'Back';

  const handleBackClick = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== 'undefined' && window.history.state?.fromView && window.history.length > 1) {
      window.history.back();
    } else {
      onNavigate(backTarget || 'leaderboard');
    }
  };

  return (
    <div className="aegis-fade-in max-w-4xl mx-auto space-y-6 pb-16">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={handleBackClick}
          className={`aegis-card ${touchTarget} px-4 py-2 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 active:bg-slate-100 dark:active:bg-slate-800/80 transition-colors cursor-pointer touch-manipulation`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>{backButtonLabel}</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading profile">
          <div className="aegis-card h-48 p-8 flex items-center gap-6">
            <div className="w-24 h-24 rounded-2xl bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="space-y-3 flex-1">
              <div className="h-6 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-32 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-4 w-2/3 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="aegis-card h-28" />
            ))}
          </div>
        </div>
      ) : error ? (
        <ErrorStateCard
          title="Could not load profile"
          message={error}
          onRetry={() => {
            setLoading(true);
            fetchPublicProfile(targetUid)
              .then((res) => {
                setStatus(res.status);
                setProfile(res.profile);
                setReports(res.reports);
              })
              .catch((e) => setError(formatProfileError(e)))
              .finally(() => setLoading(false));
          }}
          isSenior={isSenior}
        />
      ) : status === 'not-found' ? (
        <EmptyStateCard
          icon={<Shield className="w-6 h-6" />}
          title="Profile not found"
          description="The defender profile you are looking for does not exist or has been removed."
          isSenior={isSenior}
          actions={[
            {
              label: 'Go to Dashboard',
              onClick: () => onNavigate('dashboard'),
            },
          ]}
        />
      ) : status === 'private' ? (
        <div className="aegis-card p-10 sm:p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {profile?.displayName || 'This profile is private'}
            </h1>
            <p className={`${bodyText} text-slate-600 dark:text-slate-400 max-w-md mx-auto`}>
              This user has chosen to keep their profile private. Only public profile details are visible when enabled in settings.
            </p>
          </div>
          {isMe && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className={`${touchTarget} px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs transition-colors cursor-pointer`}
              >
                Change Profile Visibility in Settings
              </button>
            </div>
          )}
        </div>
      ) : profile ? (
        <div className="space-y-6">
          {/* Profile Hero Card */}
          <div className="aegis-card p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
              {profile.avatarUrl && profile.avatarUrl.startsWith('data:image/') ? (
                <img
                  src={profile.avatarUrl}
                  alt={`${profile.displayName} avatar`}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-slate-200 dark:border-slate-700 shadow-xs shrink-0"
                />
              ) : (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-sky-600 text-white flex items-center justify-center text-3xl font-extrabold shadow-xs shrink-0" aria-hidden="true">
                  {(profile.displayName || 'D').trim().charAt(0).toUpperCase()}
                </div>
              )}

              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-semibold tabular-nums">
                  <span className="text-sky-600 dark:text-sky-400">
                    {profile.category === 'senior' ? 'Senior Citizen Track' : 'Student Track'}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-300">
                    Level {profile.level}
                  </span>
                  {isMe && (
                    <>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="text-emerald-700 dark:text-emerald-300">
                        Your Profile
                      </span>
                    </>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                  {profile.displayName}
                </h1>

                {profile.bio && (
                  <p className={`${bodyText} text-slate-600 dark:text-slate-300 max-w-xl`}>
                    {profile.bio}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-medium text-slate-600 dark:text-slate-400 pt-1 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    Joined {formatReportDate(profile.joinDate)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Key Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="aegis-card p-5 space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Total XP</span>
              <p className="text-xl sm:text-2xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums">
                {profile.xp.toLocaleString()} XP
              </p>
            </div>

            <div className="aegis-card p-5 space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Active Streak</span>
              <p className="text-xl sm:text-2xl font-extrabold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1.5 tabular-nums">
                <Flame className="w-5 h-5 fill-amber-500" />
                <span>{profile.streak} days</span>
              </p>
            </div>

            <div className="aegis-card p-5 space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Modules Completed</span>
              <p className="text-xl sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {profile.modulesCompleted} / 15
              </p>
            </div>

            <div className="aegis-card p-5 space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Badges Unlocked</span>
              <p className="text-xl sm:text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums">
                {unlockedCount}
              </p>
            </div>
          </div>

          {/* Badges Section */}
          <div className="aegis-card p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Badges &amp; Milestones
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                {unlockedCount} of {totalCount} unlocked
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {derivedBadges.map((badge) => (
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
          </div>

          {/* Recent Public Community Reports by this user */}
          <div className="aegis-card p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5">
              <MessageSquareWarning className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Community Scam Reports by {profile.displayName} ({reports.length})
              </h2>
            </div>

            {reports.length === 0 ? (
              <p className={`${bodyText} text-slate-600 dark:text-slate-400`}>
                No public scam reports posted by this defender yet.
              </p>
            ) : (
              <div className="space-y-4">
                {reports.map((report) => (
                  <article
                    key={report.id}
                    className="aegis-panel-muted p-5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-sky-700 dark:text-sky-300">
                        {getScamTypeLabel(report.scamType)}
                      </span>
                      <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                        {formatReportDate(report.createdAt)}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                      {report.title}
                    </h3>
                    <p className={`${bodyText} text-slate-700 dark:text-slate-300 line-clamp-3`}>
                      {report.description}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{report.helpfulCount || 0} defenders found this helpful</span>
                      </div>
                      {onSelectScamModule && report.scamType && report.scamType !== 'unknown' && (
                        <button
                          type="button"
                          onClick={() => onSelectScamModule(report.scamType)}
                          className={`${touchTarget} px-3.5 py-1.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer`}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Learn about this scam</span>
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
