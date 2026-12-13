/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ShieldAlert,
  Home,
  ArrowLeft,
  BookOpen,
  Calendar,
  Trophy,
  Activity,
  Settings,
} from 'lucide-react';

interface NotFoundViewProps {
  attemptedPath: string;
  userCategory?: string;
  onGoDashboard: () => void;
  onGoBack: () => void;
  onNavigate: (view: string) => void;
}

const QUICK_ROUTES = [
  { id: 'modules', label: 'Learning Modules', icon: BookOpen },
  { id: 'challenges', label: 'Challenges', icon: Calendar },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'progress', label: 'Progress Insights', icon: Activity },
  { id: 'profile', label: 'Profile & Settings', icon: Settings },
] as const;

export const NotFoundView: React.FC<NotFoundViewProps> = ({
  attemptedPath,
  userCategory = 'student',
  onGoDashboard,
  onGoBack,
  onNavigate,
}) => {
  const isSenior = userCategory === 'senior';
  const touchTarget = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  return (
    <section
      aria-labelledby="not-found-heading"
      className="aegis-fade-in max-w-3xl mx-auto py-8 sm:py-12 px-2"
    >
      <div
        className={`aegis-card ${
          isSenior ? 'border-slate-300 dark:border-slate-700' : ''
        } p-6 sm:p-10 text-center space-y-6`}
      >
        <div className="w-14 h-14 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
            Error 404 · Page Not Found
          </p>
          <h1
            id="not-found-heading"
            className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100"
          >
            We couldn&apos;t find that page
          </h1>
          <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed`}>
            The address{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono">
              /{attemptedPath.replace(/^\/+/, '')}
            </code>{' '}
            does not match an Aegis section. Choose a safe destination below.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoDashboard}
            className={`w-full sm:w-auto ${touchTarget} px-6 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer`}
          >
            <Home className="w-4 h-4" />
            <span>Go to Dashboard</span>
          </button>

          <button
            type="button"
            onClick={onGoBack}
            className={`w-full sm:w-auto ${touchTarget} px-5 py-2.5 rounded-xl border border-[var(--aegis-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go Back</span>
          </button>
        </div>

        <div className="pt-6 border-t border-[var(--aegis-border)]">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">
            Or jump straight to a section
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {QUICK_ROUTES.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`${touchTarget} px-3.5 py-2 rounded-xl bg-[var(--aegis-surface-muted)] hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-[var(--aegis-border)] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap`}
                >
                  <Icon className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
