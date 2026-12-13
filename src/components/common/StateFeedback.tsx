/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, CheckCircle2, Info, RefreshCw, X } from 'lucide-react';

interface StateCardAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
  icon?: React.ReactNode;
}

export const ToastBanner: React.FC<{
  type: 'success' | 'error' | 'info';
  message: string;
  onDismiss: () => void;
}> = ({ type, message, onDismiss }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`aegis-toast-in fixed bottom-20 lg:bottom-5 right-4 sm:right-5 left-4 sm:left-auto z-50 sm:max-w-sm px-4 py-3 rounded-xl border shadow-lg flex items-center gap-3 text-sm font-medium ${
        type === 'success'
          ? 'bg-emerald-50 dark:bg-emerald-950/95 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
          : type === 'error'
          ? 'bg-rose-50 dark:bg-rose-950/95 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
          : 'bg-indigo-50 dark:bg-indigo-950/95 border-indigo-200 dark:border-indigo-800 text-indigo-950 dark:text-indigo-100'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
      ) : type === 'error' ? (
        <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
      ) : (
        <Info className="w-5 h-5 shrink-0 text-indigo-700 dark:text-indigo-300" />
      )}
      <span className="flex-1 leading-snug">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="min-h-[36px] min-w-[36px] -mr-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export const ErrorStateCard: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  secondaryAction?: StateCardAction;
  isSenior?: boolean;
  compact?: boolean;
}> = ({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Retry',
  retrying = false,
  secondaryAction,
  isSenior = false,
  compact = false,
}) => {
  const touchTarget = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  if (compact) {
    return (
      <div
        role="alert"
        className="aegis-fade-in p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-rose-900 dark:text-rose-100"
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5 sm:mt-0" />
          <span className={`${isSenior ? 'text-base' : 'text-xs sm:text-sm'} leading-relaxed`}>{message}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            disabled={retrying}
            onClick={onRetry}
            className={`${touchTarget} self-start sm:self-center px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            <span>{retrying ? 'Retrying...' : retryLabel}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="aegis-fade-in bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/80 rounded-2xl p-8 text-center space-y-4"
    >
      <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
        <AlertCircle className="w-6 h-6" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-base sm:text-lg font-bold text-rose-950 dark:text-rose-100">{title}</h2>
        <p className={`${isSenior ? 'text-base' : 'text-sm'} text-rose-800 dark:text-rose-200 max-w-md mx-auto leading-relaxed`}>
          {message}
        </p>
      </div>
      {(onRetry || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className={`${touchTarget} px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors`}
            >
              {secondaryAction.icon}
              <span>{secondaryAction.label}</span>
            </button>
          )}
          {onRetry && (
            <button
              type="button"
              disabled={retrying}
              onClick={onRetry}
              className={`${touchTarget} px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors`}
            >
              <RefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
              <span>{retrying ? 'Retrying...' : retryLabel}</span>
            </button>
          )}
        </div>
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
    <div className="aegis-fade-in aegis-card p-8 sm:p-10 text-center space-y-4">
      <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
        {icon}
      </div>
      <div className="space-y-1.5">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h2>
        <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed`}>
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
              className={`${touchTarget} px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                act.variant === 'secondary'
                  ? 'border border-[var(--aegis-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  : 'bg-indigo-700 hover:bg-indigo-800 text-white shadow-xs'
              }`}
            >
              {act.icon}
              <span>{act.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const LoadingListSkeleton: React.FC<{
  rows?: number;
  label?: string;
}> = ({ rows = 3, label = 'Loading content' }) => (
  <div className="space-y-3 animate-pulse" aria-busy="true" aria-label={label}>
    {Array.from({ length: rows }).map((_, idx) => (
      <div
        key={idx}
        className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-800"
      />
    ))}
  </div>
);

export const LoadingCardGridSkeleton: React.FC<{
  count?: number;
  columns?: '1' | '2' | '3' | '4';
  label?: string;
}> = ({ count = 3, columns = '3', label = 'Loading cards' }) => {
  const gridClass =
    columns === '1'
      ? 'grid-cols-1'
      : columns === '4'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : columns === '2'
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <div className={`grid ${gridClass} gap-5 animate-pulse`} aria-busy="true" aria-label={label}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="aegis-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="h-4 w-20 rounded-md bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-24 rounded-md bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="h-5 w-3/4 rounded-md bg-slate-200 dark:bg-slate-800" />
          <div className="space-y-2">
            <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3.5 w-4/5 rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
};
