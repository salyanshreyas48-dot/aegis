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
      className="max-w-3xl mx-auto py-8 sm:py-12 px-2"
    >
      <div
        className={`bg-white dark:bg-slate-900 rounded-3xl border ${
          isSenior ? 'border-slate-300 dark:border-slate-700' : 'border-slate-200 dark:border-slate-800'
        } p-8 sm:p-10 shadow-sm text-center space-y-6`}
      >
        <div className="w-16 h-16 rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold tracking-wider uppercase text-sky-600 dark:text-sky-400 tabular-nums">
            Error 404 · Page Not Found
          </p>
          <h1
            id="not-found-heading"
            className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100"
          >
            We couldn&apos;t find that page
          </h1>
          <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed`}>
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
            className={`w-full sm:w-auto ${touchTarget} px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer`}
          >
            <Home className="w-4 h-4" />
            <span>Go to Dashboard</span>
          </button>

          <button
            type="button"
            onClick={onGoBack}
            className={`w-full sm:w-auto ${touchTarget} px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go Back</span>
          </button>
        </div>

        <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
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
                  className={`${touchTarget} px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap`}
                >
                  <Icon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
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
