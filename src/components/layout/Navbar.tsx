/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Shield,
  Flame,
  Trophy,
  Sun,
  Moon,
  User as UserIcon,
  BookOpen,
  Activity,
  Calendar,
  LogOut,
  LayoutDashboard,
  Menu,
  X,
  ChevronDown,
  Settings,
  Loader2,
  MessageSquareWarning,
} from 'lucide-react';

export interface NavItem {
  id: 'dashboard' | 'modules' | 'challenges' | 'community' | 'leaderboard' | 'progress' | 'profile';
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'modules', label: 'Learning Modules', icon: BookOpen },
  { id: 'challenges', label: 'Challenges', icon: Calendar },
  { id: 'community', label: 'Community', icon: MessageSquareWarning },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'progress', label: 'Progress Insights', icon: Activity },
  { id: 'profile', label: 'Profile & Settings', icon: Settings },
];

const PAGE_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  modules: 'Learning Modules',
  challenges: 'Daily & Weekly Challenges',
  community: 'Community Reports',
  leaderboard: 'Weekly Leaderboard',
  progress: 'Progress Insights',
  profile: 'Profile & Settings',
  'public-profile': 'Defender Profile',
  'not-found': 'Page Not Found',
};

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  user: { uid: string; email?: string | null; displayName?: string | null };
  avatarUrl?: string;
  userStats: { xp: number; streak: number; category: string };
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSignOut: () => Promise<void> | void;
}

const NavAvatar: React.FC<{ avatarUrl?: string; displayName: string }> = ({ avatarUrl, displayName }) => {
  if (avatarUrl && avatarUrl.startsWith('data:image/')) {
    return (
      <img
        src={avatarUrl}
        alt={`${displayName} avatar`}
        className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
      />
    );
  }

  const presetColors: Record<string, string> = {
    'preset:shield': 'from-sky-500 to-blue-700',
    'preset:owl': 'from-emerald-500 to-teal-700',
    'preset:fox': 'from-amber-500 to-orange-600',
    'preset:compass': 'from-cyan-500 to-sky-700',
    'preset:vault': 'from-slate-600 to-slate-800',
    'preset:star': 'from-indigo-500 to-blue-700',
  };

  if (avatarUrl && presetColors[avatarUrl]) {
    return (
      <div
        className={`w-8 h-8 rounded-lg bg-gradient-to-br ${presetColors[avatarUrl]} text-white flex items-center justify-center text-xs font-bold shrink-0`}
        aria-hidden="true"
      >
        {(displayName || 'D').trim().charAt(0).toUpperCase()}
      </div>
    );
  }

  return (
    <div
      className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center text-xs font-bold shrink-0"
      aria-hidden="true"
    >
      {(displayName || 'D').trim().charAt(0).toUpperCase() || 'D'}
    </div>
  );
};

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  user,
  avatarUrl,
  userStats,
  darkMode,
  onToggleDarkMode,
  onSignOut,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const userMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);

  const displayName = user?.displayName || 'Defender';
  const email = user?.email || 'Guest Explorer';
  const level = Math.floor((userStats.xp || 0) / 250) + 1;
  const trackLabel = userStats.category === 'senior' ? 'Senior Citizen' : 'Student';

  // Close menus on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuOpen && userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (userMenuOpen) {
          setUserMenuOpen(false);
          userMenuBtnRef.current?.focus();
        }
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          mobileMenuBtnRef.current?.focus();
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen, mobileMenuOpen]);

  const handleNavClick = (viewId: string) => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    onNavigate(viewId);
  };

  const handleLogoutClick = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Primary Sidebar Navigation"
        className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-40 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-colors"
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center border-b border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-3 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xl p-1 -ml-1"
          >
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Aegis
            </span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Main Sections" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(item.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isActive
                    ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold border border-sky-200/80 dark:border-sky-800/80'
                    : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer Summary */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Level {level}</span>
              <span className="text-slate-500 dark:text-slate-400">{trackLabel}</span>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold tabular-nums pt-1 border-t border-slate-200/80 dark:border-slate-700/80">
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5 fill-amber-500" />
                {userStats.streak}d streak
              </span>
              <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                <Trophy className="w-3.5 h-3.5" />
                {userStats.xp.toLocaleString()} XP
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 lg:pl-64 transition-colors">
        <div className="h-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Zone 1: Mobile Menu Trigger + Wordmark / Desktop Page Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="lg:hidden flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0 rounded-xl p-1"
            >
              <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shadow-xs">
                <Shield className="w-4 h-4" />
              </div>
              <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                Aegis
              </span>
            </button>

            <h2 className="hidden lg:block text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">
              {PAGE_TITLES[currentView] || 'Dashboard'}
            </h2>
          </div>

          {/* Zone 2: Compact Metrics + Theme Toggle + User Menu */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-3 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums">
              <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5 fill-amber-500" />
                <span>{userStats.streak}d</span>
              </div>
              <div className="w-px h-3 bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
              <div className="flex items-center gap-1 text-sky-600 dark:text-sky-400">
                <Trophy className="w-3.5 h-3.5" />
                <span>{userStats.xp.toLocaleString()} XP</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700 transition-colors flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-sky-600" />}
            </button>

            {/* User Menu Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                ref={userMenuBtnRef}
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                aria-label="Open user account menu"
                className="min-h-[44px] pl-1.5 pr-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700 transition-colors flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <NavAvatar avatarUrl={avatarUrl} displayName={displayName} />
                <span className="hidden md:block text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-[120px] truncate">
                  {displayName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 transition-transform ${
                    userMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  aria-label="User Menu"
                  className="aegis-scale-in origin-top-right absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-50"
                >
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{displayName}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{email}</p>
                    <p className="text-xs font-semibold text-sky-600 dark:text-sky-400 mt-1">
                      {trackLabel} · Level {level}
                    </p>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNavClick('profile')}
                      className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <UserIcon className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Profile &amp; Settings</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNavClick('progress')}
                      className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Activity className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Progress Insights</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleDarkMode();
                        setUserMenuOpen(false);
                      }}
                      className="w-full min-h-[44px] px-4 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      {darkMode ? (
                        <Sun className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Moon className="w-4 h-4 text-sky-500" />
                      )}
                      <span>{darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                    </button>
                  </div>

                  <div className="pt-1 mt-1 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      role="menuitem"
                      disabled={signingOut}
                      onClick={handleLogoutClick}
                      className="w-full min-h-[44px] px-4 py-2 text-left text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 cursor-pointer disabled:opacity-60"
                    >
                      {signingOut ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <LogOut className="w-4 h-4" />
                      )}
                      <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-nav-drawer"
            className="aegis-fade-in relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl z-10"
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <span className="text-base font-extrabold text-slate-900 dark:text-slate-100">Aegis</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  mobileMenuBtnRef.current?.focus();
                }}
                aria-label="Close navigation menu"
                className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav aria-label="Mobile Sections" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold border border-sky-200/80 dark:border-sky-800/80'
                        : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-3 px-2 py-1">
                <NavAvatar avatarUrl={avatarUrl} displayName={displayName} />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{displayName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {trackLabel} · {userStats.xp.toLocaleString()} XP
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={signingOut}
                onClick={handleLogoutClick}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {signingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
