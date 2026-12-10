/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface StateCardAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export const ErrorStateCard: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  isSenior?: boolean;
  compact?: boolean;
}> = ({
  title = 'Something went wrong',
  message,
  onRetry,
  retrying = false,
  isSenior = false,
  compact = false,
}) => {
  const touchTarget = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  if (compact) {
    return (
      <div
        role="alert"
        className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-rose-800 dark:text-rose-200"
      >
        <div className="flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{message}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            disabled={retrying}
            onClick={onRetry}
            className={`${touchTarget} self-start sm:self-center px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            <span>{retrying ? 'Retrying...' : 'Retry'}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-3xl p-8 text-center space-y-4"
    >
      <AlertCircle className="w-9 h-9 text-rose-500 mx-auto" />
      <div className="space-y-1">
        <h2 className="text-base font-bold text-rose-900 dark:text-rose-200">{title}</h2>
        <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-rose-700 dark:text-rose-300 max-w-md mx-auto`}>
          {message}
        </p>
      </div>
      {onRetry && (
        <button
          type="button"
          disabled={retrying}
          onClick={onRetry}
          className={`${touchTarget} px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer`}
        >
          <RefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
          <span>{retrying ? 'Retrying...' : 'Retry'}</span>
        </button>
      )}
    </div>
  );
};

export const EmptyStateCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  actions?: StateCardAction[];
  isSenior?: boolean;
}> = ({ icon, title, description, actions = [], isSenior = false }) => {
  const touchTarget = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 sm:p-10 text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
        {icon}
      </div>
      <div className="space-y-1">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h2>
        <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed`}>
          {description}
        </p>
      </div>
      {actions.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {actions.map((act, idx) => (
            <button
              key={idx}
              type="button"
              onClick={act.onClick}
              className={`${touchTarget} px-5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                act.variant === 'secondary'
                  ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
              }`}
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
