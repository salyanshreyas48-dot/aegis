/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export const RouteSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading section">
    <div className="h-32 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-36 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        />
      ))}
    </div>
  </div>
);

export const AuthLoadingShell: React.FC = () => (
  <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex transition-colors" aria-busy="true" aria-label="Loading Aegis">
    <div className="hidden lg:flex lg:w-64 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="h-9 w-28 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      <div className="space-y-2 pt-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
        ))}
      </div>
    </div>
    <div className="flex-1 flex flex-col">
      <div className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 flex items-center justify-between">
        <div className="h-5 w-36 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-9 w-40 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-36 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  </div>
);
