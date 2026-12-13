/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GraduationCap, Users, ShieldCheck, ArrowRight, Loader2, LogOut, Check } from 'lucide-react';
import { ErrorStateCard } from './StateFeedback';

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
    <main className="relative min-h-[100dvh] w-full flex items-center justify-center p-4 sm:p-6 overflow-y-auto selection:bg-indigo-700 selection:text-white bg-[var(--aegis-canvas)]">
      {/* Bright Luminous CSS/SVG Atmospheric Backdrop */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-indigo-500/10 dark:bg-indigo-500/15 blur-3xl" />
        <div className="absolute -bottom-32 right-1/4 w-96 h-96 rounded-full bg-teal-500/10 dark:bg-teal-500/15 blur-3xl" />
        <div className="absolute inset-0 aegis-pattern-grid opacity-75" />
      </div>

      <div className="relative z-10 aegis-card aegis-scale-in w-full max-w-2xl p-6 sm:p-10 my-auto shadow-[var(--aegis-shadow-popover)]">
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-700 to-teal-600 text-white shadow-sm mb-4">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Choose Your Learning Profile
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-md mx-auto leading-relaxed">
            Aegis tailors explanations, examples, and accessibility settings to match your daily experience. This choice is set once for your account.
          </p>
        </div>

        {error && (
          <div className="mb-6">
            <ErrorStateCard compact message={error} onRetry={handleConfirm} retrying={submitting} />
          </div>
        )}

        <div
          role="radiogroup"
          aria-label="Learning profile track"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 mb-7"
        >
          {/* Student Track Card */}
          <button
            type="button"
            role="radio"
            aria-checked={selected === 'student'}
            disabled={submitting}
            onClick={() => setSelected('student')}
            className={`text-left cursor-pointer rounded-2xl border-2 p-5 transition-all flex flex-col justify-between disabled:opacity-60 ${
              selected === 'student'
                ? 'border-indigo-700 dark:border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/35 shadow-sm ring-2 ring-indigo-600/20'
                : 'border-[var(--aegis-border)] hover:border-indigo-300 dark:hover:border-indigo-700 bg-[var(--aegis-surface)]'
            }`}
          >
            <div>
              {/* Pure CSS/SVG Motif Header */}
              <div className="relative w-full h-24 rounded-xl overflow-hidden mb-4 bg-gradient-to-br from-indigo-800 via-indigo-700 to-teal-700 p-4 flex items-end justify-between text-white">
                <svg
                  viewBox="0 0 200 100"
                  className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <circle cx="160" cy="25" r="46" stroke="white" strokeWidth="1.5" fill="none" />
                  <circle cx="160" cy="25" r="28" stroke="white" strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
                  <path d="M0 80 Q 60 45 120 75 T 200 55" stroke="white" strokeWidth="1.5" fill="none" />
                </svg>
                <div className="relative z-10 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-xs flex items-center justify-center">
                    <GraduationCap className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-100">
                    Student Track
                  </span>
                </div>
                {selected === 'student' && (
                  <div className="relative z-10 w-6 h-6 rounded-full bg-white text-indigo-800 flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1.5">Student Mode</h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Fast-paced lessons, crypto &amp; social media scam scenarios, streak tracking, and weekly leaderboards.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-[var(--aegis-border)] flex items-center justify-between text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <span>{selected === 'student' ? 'Selected track' : 'Choose Student'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>

          {/* Senior Citizen Track Card */}
          <button
            type="button"
            role="radio"
            aria-checked={selected === 'senior'}
            disabled={submitting}
            onClick={() => setSelected('senior')}
            className={`text-left cursor-pointer rounded-2xl border-2 p-5 transition-all flex flex-col justify-between disabled:opacity-60 ${
              selected === 'senior'
                ? 'border-teal-600 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-950/35 shadow-sm ring-2 ring-teal-500/20'
                : 'border-[var(--aegis-border)] hover:border-teal-300 dark:hover:border-teal-700 bg-[var(--aegis-surface)]'
            }`}
          >
            <div>
              {/* Pure CSS/SVG Motif Header */}
              <div className="relative w-full h-24 rounded-xl overflow-hidden mb-4 bg-gradient-to-br from-teal-700 via-teal-800 to-indigo-900 p-4 flex items-end justify-between text-white">
                <svg
                  viewBox="0 0 200 100"
                  className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <circle cx="165" cy="70" r="44" stroke="white" strokeWidth="1.5" fill="none" />
                  <circle cx="165" cy="70" r="24" stroke="white" strokeWidth="1.5" fill="none" />
                  <path d="M0 30 Q 70 60 130 25 T 200 40" stroke="white" strokeWidth="1.5" fill="none" />
                </svg>
                <div className="relative z-10 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-xs flex items-center justify-center">
                    <Users className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-100">
                    Senior Track
                  </span>
                </div>
                {selected === 'senior' && (
                  <div className="relative z-10 w-6 h-6 rounded-full bg-white text-teal-800 flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1.5">Senior Citizen Mode</h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Larger typography, high-legibility contrast, bank &amp; UPI fraud defense, and calm step-by-step guidance.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-[var(--aegis-border)] flex items-center justify-between text-xs font-semibold text-teal-700 dark:text-teal-300">
              <span>{selected === 'senior' ? 'Selected track' : 'Choose Senior Mode'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="w-full min-h-[48px] py-3.5 px-6 bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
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
              className="w-full min-h-[44px] py-2 px-4 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
