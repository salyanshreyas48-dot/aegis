/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Shield,
  BookOpen,
  Calendar,
  Trophy,
  MessageSquareWarning,
  Lock,
  ArrowRight,
  Sun,
  Moon,
  Sparkles,
  PhoneCall,
  Type,
  Contrast,
} from 'lucide-react';
import { AuthModal } from '../components/common/AuthModal';

interface GuestDashboardViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSuccessAuth: (demoUser?: any) => void;
  initialAuthOpen?: boolean;
  initialAuthNotice?: { type: 'info' | 'success' | 'error'; text: string } | null;
  initialAuthMode?: 'login' | 'signup';
  fontSize?: number;
  onToggleFontSize?: () => void;
  highContrast?: boolean;
  onToggleHighContrast?: () => void;
}

export const GuestDashboardView: React.FC<GuestDashboardViewProps> = ({
  darkMode,
  onToggleDarkMode,
  onSuccessAuth,
  initialAuthOpen = false,
  initialAuthNotice = null,
  initialAuthMode = 'login',
  fontSize = 16,
  onToggleFontSize,
  highContrast = false,
  onToggleHighContrast,
}) => {
  const [modules, setModules] = useState<any[]>([]);
  const [loadingModules, setLoadingModules] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(Boolean(initialAuthOpen));
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(initialAuthMode);
  const [authNotice, setAuthNotice] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(
    initialAuthNotice || null
  );

  useEffect(() => {
    if (initialAuthOpen) {
      setAuthModalOpen(true);
    }
  }, [initialAuthOpen]);

  useEffect(() => {
    if (initialAuthNotice) {
      setAuthNotice(initialAuthNotice);
    }
  }, [initialAuthNotice]);

  useEffect(() => {
    let active = true;
    async function loadPublicModules() {
      try {
        const res = await fetch('/api/public/modules');
        if (!res.ok) throw new Error('Failed to load public modules');
        const data = await res.json();
        if (active && Array.isArray(data)) {
          setModules(data);
        }
      } catch (err) {
        console.warn('Could not fetch public modules catalog:', err);
      } finally {
        if (active) setLoadingModules(false);
      }
    }
    loadPublicModules();
    return () => {
      active = false;
    };
  }, []);

  const openAuth = (mode: 'login' | 'signup', noticeText?: string, intendedRoute?: string) => {
    if (intendedRoute) {
      sessionStorage.setItem('aegis_intended_route', intendedRoute);
    }
    setAuthMode(mode);
    if (noticeText) {
      setAuthNotice({ type: 'info', text: noticeText });
    } else {
      setAuthNotice(null);
    }
    setAuthModalOpen(true);
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.history.pushState(null, '', '/login');
    }
  };

  const closeAuth = () => {
    setAuthModalOpen(false);
    setAuthNotice(null);
    if (typeof window !== 'undefined' && window.location.pathname === '/login') {
      window.history.replaceState(null, '', '/');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--aegis-canvas)] text-[var(--aegis-text)] transition-colors">
      {/* Top Bar with Accessibility Controls */}
      <header className="sticky top-0 z-30 h-16 bg-[var(--aegis-surface)]/92 backdrop-blur-md border-b border-[var(--aegis-border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-700 to-teal-600 text-white flex items-center justify-center shadow-xs">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                Aegis
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Scam Defense
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {onToggleFontSize && (
              <button
                type="button"
                onClick={onToggleFontSize}
                title="Toggle Text Size"
                aria-label={`Toggle Text Size, current font size ${fontSize}px`}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[var(--aegis-surface-muted)] border border-[var(--aegis-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Type className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span className="hidden sm:inline text-xs font-bold">{fontSize > 16 ? 'Large A' : 'A'}</span>
              </button>
            )}

            {onToggleHighContrast && (
              <button
                type="button"
                onClick={onToggleHighContrast}
                title="Toggle High Contrast"
                aria-label={highContrast ? 'Disable high contrast' : 'Enable high contrast'}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  highContrast
                    ? 'bg-amber-100 border-amber-300 text-amber-950 dark:bg-amber-950 dark:border-amber-700 dark:text-amber-100'
                    : 'bg-[var(--aegis-surface-muted)] border-[var(--aegis-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
                }`}
              >
                <Contrast className="w-4 h-4 text-indigo-700 dark:text-teal-400" />
                <span className="hidden sm:inline">Contrast</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--aegis-surface-muted)] border border-[var(--aegis-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-700" />}
              <span className="hidden sm:inline">{darkMode ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => openAuth('login')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
        {/* Hero Section */}
        <section className="aegis-card p-6 sm:p-12 text-center relative overflow-hidden space-y-6">
          <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/10 via-transparent to-teal-500/10 pointer-events-none" aria-hidden="true" />
          <div className="relative z-10 max-w-2xl mx-auto space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-bold border border-teal-200 dark:border-teal-800">
              <Sparkles className="w-3.5 h-3.5" />
              India&apos;s Trusted Digital Safety Platform
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
              Protect Yourself and Your Family From Online Scams
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              Interactive simulations, expert lessons, and real-time community threat alerts tailored for students and senior citizens.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
              <button
                type="button"
                onClick={() => openAuth('login', 'Sign in to access your personal dashboard and resume training.')}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-sm shadow-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Sign In to Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[var(--aegis-surface)] border border-[var(--aegis-border)] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-sm transition-colors cursor-pointer"
              >
                Create Free Account
              </button>
            </div>
          </div>
        </section>

        {/* How It Works Strip */}
        <section aria-label="How Aegis Works" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="aegis-card p-6 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-sky-600/10 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold text-sm">
              01
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Browse Curriculum</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Learn red flags for UPI fraud, fake KYC, loan apps, deepfakes, and job scams with structured lessons.
            </p>
          </div>
          <div className="aegis-card p-6 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-sm">
              02
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Practice Scenarios</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Test your skills against realistic chat, SMS, and email scam mockups with instant AI feedback.
            </p>
          </div>
          <div className="aegis-card p-6 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-sm">
              03
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Protect the Community</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Report scam encounters, climb weekly leaderboards, and earn XP badges to become a certified cyber defender.
            </p>
          </div>
        </section>

        {/* Module Catalog (Browse-Only) */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                Explore Scam Defense Modules
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Preview our curriculum covering 15 critical cyber threat categories. Sign in to track progress and take quizzes.
              </p>
            </div>
          </div>

          {loadingModules ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="aegis-card h-44" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {modules.map((mod) => (
                <div
                  key={mod.id}
                  className="aegis-card p-6 flex flex-col justify-between gap-4 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                        {mod.lessonsCount || 3} lessons
                      </span>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                        {mod.scamType}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {mod.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {mod.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAuth('login', 'Sign in to access modules and start learning.', 'modules')}
                    className="min-h-[40px] w-full px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-indigo-700 hover:text-white dark:hover:bg-indigo-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Sign in to Explore Lessons</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Locked Feature Preview Cards */}
        <section className="space-y-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              Exclusive Defender Features
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Sign in to unlock daily challenges, weekly competitions, leaderboards, and the community threat feed.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                title: 'Daily Challenges',
                desc: 'Fresh AI-generated scam scenarios every day to sharpen your defense instincts.',
                icon: <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />,
                route: 'challenges',
              },
              {
                title: 'Weekly Standings',
                desc: 'Compete on the weekly leaderboard with students and senior citizens across India.',
                icon: <Trophy className="w-5 h-5 text-amber-500" />,
                route: 'leaderboard',
              },
              {
                title: 'Progress Insights',
                desc: 'Track accuracy charts, study time, streak calendars, and personalized AI coaching.',
                icon: <Sparkles className="w-5 h-5 text-teal-600 dark:text-teal-400" />,
                route: 'progress',
              },
              {
                title: 'Community Feed',
                desc: 'Read real-time scam encounters reported by fellow defenders and share warnings.',
                icon: <MessageSquareWarning className="w-5 h-5 text-sky-600 dark:text-sky-400" />,
                route: 'community',
              },
            ].map((card, i) => (
              <div key={i} className="aegis-card p-6 flex flex-col justify-between gap-4 relative overflow-hidden">
                <div className="absolute top-4 right-4 text-slate-400 dark:text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    {card.icon}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{card.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{card.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openAuth('login', `Sign in to unlock ${card.title.toLowerCase()}.`, card.route)}
                  className="min-h-[40px] w-full px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-700 hover:text-white dark:hover:bg-indigo-600 text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Sign in to Unlock</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--aegis-border)] bg-[var(--aegis-surface)] py-8 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-rose-600 shrink-0" />
            <span>National Cyber Crime Helpline: <strong className="text-slate-800 dark:text-slate-200">1930</strong> · <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="underline hover:text-indigo-600">cybercrime.gov.in</a></span>
          </div>
          <div>
            &copy; {new Date().getFullYear()} Aegis Scam Defense. All rights reserved.
          </div>
        </div>
      </footer>

      {/* Auth Modal Popup */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Sign In or Create Account">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            onClick={closeAuth}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-[420px]">
            <AuthModal
              isModal={true}
              onClose={closeAuth}
              darkMode={darkMode}
              onToggleDarkMode={onToggleDarkMode}
              notice={authNotice}
              initialMode={authMode}
              onSuccess={(user) => {
                setAuthModalOpen(false);
                onSuccessAuth(user);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
