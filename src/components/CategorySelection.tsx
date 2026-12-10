/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GraduationCap, Users, Shield, ArrowRight, Loader2, AlertCircle, LogOut } from 'lucide-react';

interface CategorySelectionProps {
  onSelectCategory: (category: 'student' | 'senior') => Promise<void> | void;
  onSignOut?: () => Promise<void> | void;
}

export const CategorySelection: React.FC<CategorySelectionProps> = ({ onSelectCategory, onSignOut }) => {
  const [selected, setSelected] = useState<'student' | 'senior'>('student');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onSelectCategory(selected);
    } catch (err: any) {
      setError(err?.message || 'Could not save your learning profile. Please retry.');
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10 transition-all">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-sky-500/10 text-sky-600 dark:text-sky-400 mb-4">
            <Shield className="w-9 h-9" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Choose Your Learning Profile
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-md mx-auto">
            Aegis tailors explanations, examples, and accessibility settings to match your daily experience. This choice is set once for your account.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <div
          role="radiogroup"
          aria-label="Learning profile track"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 mb-8"
        >
          <button
            type="button"
            role="radio"
            aria-checked={selected === 'student'}
            disabled={submitting}
            onClick={() => setSelected('student')}
            className={`text-left cursor-pointer rounded-2xl border-2 p-6 transition-all flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-60 ${
              selected === 'student'
                ? 'border-sky-600 bg-sky-50/60 dark:bg-sky-950/30 shadow-md ring-2 ring-sky-500/20'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
            }`}
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-4">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-2">Student Mode</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Gamified interface, fast-paced lessons, crypto &amp; social media scam focus, streak tracking, and weekly leaderboards.
              </p>
            </div>
            <div className="mt-6 flex items-center text-xs font-semibold text-sky-600 dark:text-sky-400">
              <span>{selected === 'student' ? 'Selected' : 'Select Student'}</span>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={selected === 'senior'}
            disabled={submitting}
            onClick={() => setSelected('senior')}
            className={`text-left cursor-pointer rounded-2xl border-2 p-6 transition-all flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-60 ${
              selected === 'senior'
                ? 'border-sky-600 bg-sky-50/60 dark:bg-sky-950/30 shadow-md ring-2 ring-sky-500/20'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
            }`}
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <Users className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-2">Senior Citizen Mode</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Larger fonts, high contrast, gentle pace, bank/UPI fraud focus, simplified navigation, and clear step-by-step guidance.
              </p>
            </div>
            <div className="mt-6 flex items-center text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <span>{selected === 'senior' ? 'Selected' : 'Select Senior Mode'}</span>
            </div>
          </button>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="w-full min-h-[48px] py-3.5 px-6 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm rounded-2xl shadow-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Your Profile...</span>
              </>
            ) : (
              <>
                <span>Get Started with Aegis</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {onSignOut && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => onSignOut()}
              className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Use a different account</span>
            </button>
          )}
        </div>
      </div>
    </main>
  );
};
