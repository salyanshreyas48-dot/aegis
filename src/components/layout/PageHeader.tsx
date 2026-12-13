/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  isSenior?: boolean;
  patterned?: boolean;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  icon,
  actions,
  isSenior = false,
  patterned = false,
}) => {
  return (
    <header
      className={`aegis-card relative overflow-hidden p-5 sm:p-7 ${
        patterned ? 'aegis-pattern-grid' : ''
      }`}
    >
      <div
        className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-indigo-500/8 dark:bg-indigo-400/10 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-16 left-1/3 w-40 h-40 rounded-full bg-teal-500/8 dark:bg-teal-400/10 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          {icon && (
            <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
              {icon}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            {eyebrow && (
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 tracking-wide tabular-nums">
                {eyebrow}
              </p>
            )}
            <h1
              className={`${
                isSenior ? 'text-2xl sm:text-3xl' : 'text-2xl sm:text-[1.75rem]'
              } font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-tight`}
            >
              {title}
            </h1>
            {description && (
              <p
                className={`${
                  isSenior ? 'text-base' : 'text-sm'
                } text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed`}
              >
                {description}
              </p>
            )}
          </div>
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </div>
    </header>
  );
};
