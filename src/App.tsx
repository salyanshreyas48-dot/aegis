/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { auth, db, googleProvider, authPersistenceReady } from './firebase';
import {
  onAuthStateChanged,
  signOut,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  EmailAuthProvider,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, addDoc, deleteDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { getWeekId } from './utils/week';
import {
  isRealFirebaseUser,
  readDemoSandbox,
  updateDemoProfile,
  upsertDemoProgress,
  upsertDemoChallenge,
  appendDemoActivity,
  clearDemoProgressOnly,
  clearAllDemoSandbox,
} from './utils/demoStore';
import { AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';

import { AuthModal } from './components/AuthModal';
import { Navbar } from './components/Navbar';
import type { UserProfileData, AppearanceSettings } from './components/ProfileView';

const CategorySelection = lazy(() =>
  import('./components/CategorySelection').then((m) => ({ default: m.CategorySelection }))
);
const Dashboard = lazy(() =>
  import('./components/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const ModulesView = lazy(() =>
  import('./components/ModulesView').then((m) => ({ default: m.ModulesView }))
);
const ChallengesView = lazy(() =>
  import('./components/ChallengesView').then((m) => ({ default: m.ChallengesView }))
);
const LeaderboardView = lazy(() =>
  import('./components/LeaderboardView').then((m) => ({ default: m.LeaderboardView }))
);
const ProgressView = lazy(() =>
  import('./components/ProgressView').then((m) => ({ default: m.ProgressView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const NotFoundView = lazy(() =>
  import('./components/NotFoundView').then((m) => ({ default: m.NotFoundView }))
);

const RouteSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading section">
    <div className="h-32 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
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

const PROTECTED_VIEWS = ['dashboard', 'modules', 'challenges', 'leaderboard', 'progress', 'profile'] as const;
type ProtectedView = (typeof PROTECTED_VIEWS)[number];
type AppView = ProtectedView | 'not-found';

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  modules: 'Learning Modules',
  challenges: 'Daily & Weekly Challenges',
  leaderboard: 'Weekly Leaderboard',
  progress: 'Progress Insights',
  profile: 'Profile & Settings',
  'not-found': 'Page Not Found',
};

const DEFAULT_NOTIFICATIONS = {
  dailyChallenge: true,
  weeklyChallenge: true,
  leaderboardUpdates: true,
};

function isProtectedView(value: string): value is ProtectedView {
  return (PROTECTED_VIEWS as readonly string[]).includes(value);
}

function getPathSlug(): string {
  if (typeof window === 'undefined') return '';
  return window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
}

function getInitialViewFromUrl(): AppView {
  const slug = getPathSlug();
  if (!slug || slug === 'login' || slug === 'onboarding') return 'dashboard';
  if (isProtectedView(slug)) return slug;
  return 'not-found';
}

function getInitialThemeMode(): 'light' | 'dark' | 'system' {
  const savedMode = localStorage.getItem('aegis_theme_mode');
  if (savedMode === 'light' || savedMode === 'dark' || savedMode === 'system') return savedMode;
  const legacy = localStorage.getItem('aegis_theme');
  if (legacy === 'dark') return 'dark';
  if (legacy === 'light') return 'light';
  return 'light';
}

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [retryingSession, setRetryingSession] = useState(false);

  const [userStats, setUserStats] = useState<{
    xp: number;
    streak: number;
    longestStreak: number;
    category: 'student' | 'senior';
  }>({
    xp: 0,
    streak: 0,
    longestStreak: 0,
    category: 'student',
  });
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [needCategorySelection, setNeedCategorySelection] = useState(false);

  const [appearance, setAppearance] = useState<AppearanceSettings>(() => ({
    theme: getInitialThemeMode(),
    fontSize: 16,
    highContrast: false,
    reduceMotion: false,
  }));
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const [currentView, setCurrentView] = useState<AppView>(() => {
    const initialSlug = getPathSlug();
    if (isProtectedView(initialSlug)) {
      sessionStorage.setItem('aegis_intended_route', initialSlug);
    }
    return getInitialViewFromUrl();
  });
  const [notFoundPath, setNotFoundPath] = useState<string>(() => getPathSlug());

  const [modules, setModules] = useState<any[]>([]);
  const [modulesLoading, setModulesLoading] = useState(true);
  const [modulesError, setModulesError] = useState<string | null>(null);
  const [userProgress, setUserProgress] = useState<any[]>([]);
  const [selectedModule, setSelectedModule] = useState<any>(null);
  const [todayChallenge, setTodayChallenge] = useState<any>(null);

  const [profileDirty, setProfileDirty] = useState(false);
  const [pendingNavView, setPendingNavView] = useState<string | null>(null);

  const [globalToast, setGlobalToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showAppToast = useCallback((type: 'success' | 'error', text: string) => {
    setGlobalToast({ type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setGlobalToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Listen to OS color scheme changes for 'system' theme
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const darkMode =
    appearance.theme === 'dark' || (appearance.theme === 'system' && systemPrefersDark);

  // Apply theme, font size, high-contrast, and reduce-motion globally
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('aegis_theme_mode', appearance.theme);
    localStorage.setItem('aegis_theme', darkMode ? 'dark' : 'light');
  }, [darkMode, appearance.theme]);

  useEffect(() => {
    const isSenior = userStats.category === 'senior';
    if (isSenior) {
      document.documentElement.classList.add('senior-mode');
    } else {
      document.documentElement.classList.remove('senior-mode');
    }

    const effectiveFontSize =
      typeof appearance.fontSize === 'number' && !Number.isNaN(appearance.fontSize)
        ? Math.min(22, Math.max(14, appearance.fontSize))
        : isSenior
        ? 18
        : 16;
    document.documentElement.style.fontSize = `${effectiveFontSize}px`;

    if (appearance.highContrast) {
      document.documentElement.classList.add('high-contrast');
    } else {
      document.documentElement.classList.remove('high-contrast');
    }

    if (appearance.reduceMotion) {
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.classList.remove('reduce-motion');
    }
  }, [userStats.category, appearance.fontSize, appearance.highContrast, appearance.reduceMotion]);

  // Sync accessible document title per screen
  useEffect(() => {
    if (authLoading) {
      document.title = 'Loading · Aegis';
    } else if (!user) {
      document.title = 'Sign In · Aegis';
    } else if (needCategorySelection) {
      document.title = 'Choose Profile · Aegis';
    } else {
      const label = VIEW_TITLES[currentView] || 'Dashboard';
      document.title = `${label} · Aegis`;
    }
  }, [authLoading, user, needCategorySelection, currentView]);

  // Protected Route Synchronization + 404 & Browser History Support
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      const slug = getPathSlug();
      if (isProtectedView(slug)) {
        sessionStorage.setItem('aegis_intended_route', slug);
        setAuthNotice((prev) =>
          prev || { type: 'info', text: 'Please sign in to access that section.' }
        );
      }
      if (window.location.pathname !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
      return;
    }

    if (needCategorySelection) {
      if (window.location.pathname !== '/onboarding') {
        window.history.replaceState(null, '', '/onboarding');
      }
      return;
    }

    const slug = getPathSlug();
    const intended = sessionStorage.getItem('aegis_intended_route');
    if (intended && isProtectedView(intended)) {
      sessionStorage.removeItem('aegis_intended_route');
      setCurrentView(intended);
      window.history.replaceState({ view: intended }, '', `/${intended}`);
      return;
    }

    if (!slug || slug === 'login' || slug === 'onboarding') {
      const target = isProtectedView(currentView) ? currentView : 'dashboard';
      if (currentView !== target) setCurrentView(target);
      window.history.replaceState({ view: target }, '', `/${target}`);
    } else if (isProtectedView(slug)) {
      if (slug !== currentView) {
        setCurrentView(slug);
      }
    } else {
      setNotFoundPath(slug);
      if (currentView !== 'not-found') {
        setCurrentView('not-found');
      }
    }
  }, [authLoading, user, needCategorySelection, currentView]);

  useEffect(() => {
    const handlePopState = () => {
      if (authLoading || !user || needCategorySelection) return;
      const slug = getPathSlug();
      if (!slug) {
        setCurrentView('dashboard');
        return;
      }
      if (isProtectedView(slug)) {
        if (currentView === 'profile' && slug !== 'profile' && profileDirty) {
          setPendingNavView(slug);
          window.history.pushState({ view: 'profile' }, '', '/profile');
          return;
        }
        setCurrentView(slug);
      } else {
        setNotFoundPath(slug);
        setCurrentView('not-found');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [authLoading, user, needCategorySelection, currentView, profileDirty]);

  const buildProfileFromDoc = useCallback(
    (activeUser: any, data: any): UserProfileData => {
      const category = (data?.category === 'senior' ? 'senior' : 'student') as 'student' | 'senior';
      const defaultFontSize = category === 'senior' ? 18 : 16;
      const numericFontSize =
        typeof data?.fontSize === 'number'
          ? data.fontSize
          : data?.fontSize === 'xlarge'
          ? 20
          : data?.fontSize === 'large'
          ? 18
          : defaultFontSize;

      const theme =
        data?.theme === 'light' || data?.theme === 'dark' || data?.theme === 'system'
          ? data.theme
          : getInitialThemeMode();

      const highContrast =
        typeof data?.highContrast === 'boolean' ? data.highContrast : category === 'senior';
      const reduceMotion = typeof data?.reduceMotion === 'boolean' ? data.reduceMotion : false;

      const dailyNotif =
        data?.notifications?.dailyChallenge ?? data?.notificationPreferences ?? true;

      return {
        uid: activeUser.uid,
        email: data?.email || activeUser.email || '',
        displayName: data?.displayName || activeUser.displayName || 'Defender',
        avatarUrl: data?.avatarUrl || '',
        category,
        xp: data?.xp ?? 0,
        streak: data?.streak ?? 0,
        longestStreak: Math.max(data?.longestStreak ?? 0, data?.streak ?? 0),
        bio: data?.bio ?? 'Dedicated to staying secure against online scams.',
        ageGroup: data?.ageGroup ?? (category === 'senior' ? '65+' : '18-24'),
        language: data?.language ?? 'English',
        country: data?.country ?? 'United States',
        timezone:
          data?.timezone ||
          (typeof Intl !== 'undefined'
            ? Intl.DateTimeFormat().resolvedOptions().timeZone
            : 'UTC'),
        theme,
        fontSize: numericFontSize,
        highContrast,
        reduceMotion,
        dailyGoal: typeof data?.dailyGoal === 'number' ? data.dailyGoal : 2,
        preferredDifficulty:
          data?.preferredDifficulty === 'beginner' ||
          data?.preferredDifficulty === 'intermediate' ||
          data?.preferredDifficulty === 'adaptive'
            ? data.preferredDifficulty
            : category === 'senior'
            ? 'beginner'
            : 'adaptive',
        studyReminders: typeof data?.studyReminders === 'boolean' ? data.studyReminders : true,
        notifications: {
          dailyChallenge: dailyNotif,
          weeklyChallenge: data?.notifications?.weeklyChallenge ?? true,
          leaderboardUpdates: data?.notifications?.leaderboardUpdates ?? true,
        },
        createdAt:
          data?.createdAt ||
          activeUser?.metadata?.creationTime ||
          new Date().toISOString(),
        lastActiveDate: data?.lastActiveDate || new Date().toISOString(),
      };
    },
    []
  );

  const authorizedFetch = useCallback(async (url: string, activeUser: any, options: RequestInit = {}) => {
    const getToken = async (forceRefresh = false) =>
      activeUser.uid.startsWith('demo-') ? 'demo-token-123' : await activeUser.getIdToken(forceRefresh);

    let token = await getToken(false);
    let res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });

    if (res.status === 401 && !activeUser.uid.startsWith('demo-')) {
      token = await getToken(true);
      res = await fetch(url, {
        ...options,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
    }

    return res;
  }, []);

  const loadUserSessionData = useCallback(async (activeUser: any) => {
    setSessionError(null);
    setModulesLoading(true);
    setModulesError(null);
    try {
      if (isRealFirebaseUser(activeUser.uid)) {
        const userDocRef = doc(db, 'users', activeUser.uid);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists() && userSnap.data()?.category) {
          const data = userSnap.data();
          const profile = buildProfileFromDoc(activeUser, data);
          setUserProfile(profile);
          setUserStats({
            xp: profile.xp,
            streak: profile.streak,
            longestStreak: profile.longestStreak,
            category: profile.category,
          });
          setAppearance({
            theme: profile.theme,
            fontSize: profile.fontSize,
            highContrast: profile.highContrast,
            reduceMotion: profile.reduceMotion,
          });
          setNeedCategorySelection(false);
        } else {
          setNeedCategorySelection(true);
        }

        // Fetch owner-scoped user progress
        const progressQuery = query(collection(db, 'userProgress'), where('userId', '==', activeUser.uid));
        const progressSnap = await getDocs(progressQuery);
        const progressList: any[] = [];
        progressSnap.forEach((d) => progressList.push(d.data()));
        setUserProgress(progressList);
      } else {
        // Demo Guest uses isolated local sandbox only (never touches other users' Firestore data)
        const sandbox = readDemoSandbox();
        if (sandbox.profile?.category) {
          const profile = buildProfileFromDoc(activeUser, sandbox.profile);
          setUserProfile(profile);
          setUserStats({
            xp: profile.xp,
            streak: profile.streak,
            longestStreak: profile.longestStreak,
            category: profile.category,
          });
          setAppearance({
            theme: profile.theme,
            fontSize: profile.fontSize,
            highContrast: profile.highContrast,
            reduceMotion: profile.reduceMotion,
          });
          setNeedCategorySelection(false);
        } else {
          setNeedCategorySelection(true);
        }
        setUserProgress(sandbox.progress || []);
      }

      // Fetch read-only modules & lessons catalog from protected API
      const res = await authorizedFetch('/api/modules', activeUser);
      if (!res.ok) {
        throw new Error(`Unable to verify session with server (${res.status}).`);
      }
      const modData = await res.json();
      if (Array.isArray(modData)) {
        setModules(modData);
      }
    } catch (e: any) {
      console.error('Error loading user data:', e);
      const msg = e?.message || 'Could not load your account data.';
      setSessionError(msg);
      setModulesError(msg);
    } finally {
      setModulesLoading(false);
    }
  }, [authorizedFetch, buildProfileFromDoc]);

  const handleRetrySessionLoad = async () => {
    if (!user) return;
    setRetryingSession(true);
    await loadUserSessionData(user);
    setRetryingSession(false);
  };

  const handleSignOut = async () => {
    localStorage.removeItem('aegis_demo_user');
    sessionStorage.removeItem('aegis_intended_route');
    try {
      await signOut(auth);
    } catch (e) {
      console.error('Sign out error:', e);
    }
    setProfileDirty(false);
    setPendingNavView(null);
    setSessionError(null);
    setUser(null);
    setUserProfile(null);
    setUserStats({ xp: 0, streak: 0, longestStreak: 0, category: 'student' });
    setNeedCategorySelection(false);
    setUserProgress([]);
    setSelectedModule(null);
    setTodayChallenge(null);
    setCurrentView('dashboard');
    setAuthNotice({ type: 'success', text: 'You have been signed out safely.' });
    window.history.replaceState(null, '', '/login');
  };

  // Auth state listener with persistence readiness gate
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      await authPersistenceReady;
      if (!active) return;

      const demoUserStr = localStorage.getItem('aegis_demo_user');
      if (demoUserStr) {
        try {
          const demoUser = JSON.parse(demoUserStr);
          setUser(demoUser);
          await loadUserSessionData(demoUser);
        } catch {
          localStorage.removeItem('aegis_demo_user');
        } finally {
          if (active) setAuthLoading(false);
        }
      }

      unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        if (!active) return;
        if (firebaseUser) {
          localStorage.removeItem('aegis_demo_user');
          setAuthNotice(null);
          setUser(firebaseUser);
          await loadUserSessionData(firebaseUser);
          if (active) setAuthLoading(false);
        } else if (!localStorage.getItem('aegis_demo_user')) {
          setUser(null);
          setUserProfile(null);
          if (active) setAuthLoading(false);
        }
      });
    })();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [loadUserSessionData]);

  const updateWeeklyStats = async (opts: {
    xpDelta?: number;
    lessonsDelta?: number;
    score?: number;
    streakOverride?: number;
    displayNameOverride?: string;
    categoryOverride?: 'student' | 'senior';
  }) => {
    if (!user) return;
    const weekId = getWeekId(new Date());
    const statId = `${weekId}_${user.uid}`;
    const displayName = (
      opts.displayNameOverride ||
      userProfile?.displayName ||
      user.displayName ||
      'Defender'
    ).trim().slice(0, 100) || 'Defender';
    const category = (opts.categoryOverride || userStats.category || 'student') as 'student' | 'senior';
    const streak = opts.streakOverride ?? userStats.streak ?? 0;

    if (isRealFirebaseUser(user.uid)) {
      try {
        const statRef = doc(db, 'weeklyStats', statId);
        const snap = await getDoc(statRef);
        const existing = snap.exists() ? snap.data() : {};

        const points = Math.max(0, (existing.points || 0) + (opts.xpDelta || 0));
        const lessons = Math.max(0, (existing.lessons || 0) + (opts.lessonsDelta || 0));
        const prevScoreSum = existing.scoreSum || 0;
        const prevScoreCount = existing.scoreCount || 0;
        const hasScore = typeof opts.score === 'number' && !Number.isNaN(opts.score);
        const scoreSum = prevScoreSum + (hasScore ? Math.min(100, Math.max(0, opts.score!)) : 0);
        const scoreCount = prevScoreCount + (hasScore ? 1 : 0);
        const avgScore = scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : existing.avgScore || 0;

        await setDoc(statRef, {
          weekId,
          userId: user.uid,
          displayName,
          category,
          points,
          lessons,
          avgScore,
          scoreSum,
          scoreCount,
          streak,
          updatedAt: new Date().toISOString(),
        });
      } catch (e) {
        console.error('Error updating weeklyStats in Firestore:', e);
      }
      return;
    }

    try {
      const key = 'aegis_demo_weekly_stats';
      const store = JSON.parse(localStorage.getItem(key) || '{}');
      const existing = store[statId] || {};
      const points = Math.max(0, (existing.points || 0) + (opts.xpDelta || 0));
      const lessons = Math.max(0, (existing.lessons || 0) + (opts.lessonsDelta || 0));
      const prevScoreSum = existing.scoreSum || 0;
      const prevScoreCount = existing.scoreCount || 0;
      const hasScore = typeof opts.score === 'number' && !Number.isNaN(opts.score);
      const scoreSum = prevScoreSum + (hasScore ? Math.min(100, Math.max(0, opts.score!)) : 0);
      const scoreCount = prevScoreCount + (hasScore ? 1 : 0);
      const avgScore = scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : existing.avgScore || 0;

      store[statId] = {
        id: statId,
        weekId,
        userId: user.uid,
        displayName,
        category,
        points,
        lessons,
        avgScore,
        scoreSum,
        scoreCount,
        streak,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(key, JSON.stringify(store));
    } catch (e) {
      console.error('Error updating local demo weeklyStats:', e);
    }
  };

  const handleSelectCategory = async (category: 'student' | 'senior') => {
    if (!user) return;
    const defaultFontSize = category === 'senior' ? 18 : 16;
    const defaultHighContrast = category === 'senior';
    const payload = {
      uid: user.uid,
      email: user.email || '',
      displayName: (user.displayName || 'Defender').trim().slice(0, 100) || 'Defender',
      avatarUrl: '',
      category,
      xp: 0,
      streak: 0,
      longestStreak: 0,
      bio: 'Dedicated to staying secure against online scams.',
      ageGroup: category === 'senior' ? '65+' : '18-24',
      language: 'English',
      country: 'United States',
      timezone:
        typeof Intl !== 'undefined'
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : 'UTC',
      theme: appearance.theme,
      fontSize: defaultFontSize,
      highContrast: defaultHighContrast,
      reduceMotion: false,
      dailyGoal: 2,
      preferredDifficulty: category === 'senior' ? 'beginner' : 'adaptive',
      studyReminders: true,
      notifications: DEFAULT_NOTIFICATIONS,
      notificationPreferences: true,
      createdAt: new Date().toISOString(),
      lastActiveDate: new Date().toISOString(),
    };
    if (isRealFirebaseUser(user.uid)) {
      await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
    } else {
      updateDemoProfile(payload);
    }
    const profile = buildProfileFromDoc(user, payload);
    setUserProfile(profile);
    setUserStats({ xp: 0, streak: 0, longestStreak: 0, category });
    setAppearance({
      theme: profile.theme,
      fontSize: profile.fontSize,
      highContrast: profile.highContrast,
      reduceMotion: profile.reduceMotion,
    });
    setNeedCategorySelection(false);
    await updateWeeklyStats({ categoryOverride: category, streakOverride: 0 });
    showAppToast(
      'success',
      `Welcome! ${category === 'senior' ? 'Senior Citizen' : 'Student'} mode is ready.`
    );
  };

  const handleCompleteLesson = async (moduleId: string, lessonId: string) => {
    if (!user) return { xpEarned: 0, isNewLesson: false };
    const progressId = `${user.uid}_${moduleId}`;
    const existing = userProgress.find((p) => p.moduleId === moduleId);
    const completedLessons = [...(existing?.completedLessons || [])];
    const isNewLesson = !completedLessons.includes(lessonId);
    if (isNewLesson) {
      completedLessons.push(lessonId);
    }

    const payload = {
      ...(existing || {}),
      userId: user.uid,
      moduleId,
      completedLessons,
      status: existing?.status === 'completed' ? 'completed' : 'in_progress',
      completedAt: existing?.completedAt || new Date().toISOString(),
    };

    if (isRealFirebaseUser(user.uid)) {
      await setDoc(doc(db, 'userProgress', progressId), payload, { merge: true });
    } else {
      upsertDemoProgress(payload);
    }

    setUserProgress((prev) => {
      const filtered = prev.filter((p) => p.moduleId !== moduleId);
      return [...filtered, payload];
    });

    const xpEarned = isNewLesson ? 50 : 0;
    if (isNewLesson) {
      const newXp = userStats.xp + xpEarned;
      const newStreak = userStats.streak > 0 ? userStats.streak : 1;
      const newLongestStreak = Math.max(userStats.longestStreak ?? 0, newStreak);
      setUserStats((prev) => ({ ...prev, xp: newXp, streak: newStreak, longestStreak: newLongestStreak }));
      setUserProfile((prev) =>
        prev ? { ...prev, xp: newXp, streak: newStreak, longestStreak: newLongestStreak } : prev
      );
      const userPatch = {
        xp: newXp,
        streak: newStreak,
        longestStreak: newLongestStreak,
        lastActiveDate: new Date().toISOString(),
      };
      const mod = modules.find((m) => m.id === moduleId);
      const lessonTitle = mod?.lessons?.find((l: any) => l.id === lessonId)?.title || lessonId;
      const activityEntry = {
        userId: user.uid,
        type: 'lesson',
        moduleId,
        scamType: mod?.scamType || '',
        title: `${mod?.title || 'Module'}: ${lessonTitle}`,
        xp: xpEarned,
        durationSec: 180,
        timestamp: new Date().toISOString(),
      };

      if (isRealFirebaseUser(user.uid)) {
        await setDoc(doc(db, 'users', user.uid), userPatch, { merge: true });
        await addDoc(collection(db, 'activityLog'), activityEntry).catch((err) =>
          console.warn('Activity log skipped:', err)
        );
      } else {
        updateDemoProfile(userPatch);
        appendDemoActivity(activityEntry);
      }
      await updateWeeklyStats({ xpDelta: xpEarned, lessonsDelta: 1, streakOverride: newStreak });
    }
    return { xpEarned, isNewLesson };
  };

  const handleSubmitScenario = async (scamType: string, scenarioPrompt: string, userAnswer: string) => {
    const res = await authorizedFetch('/api/ai/evaluate-scenario', user, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scamType, scenarioPrompt, userAnswer, userCategory: userStats.category }),
    });
    if (!res.ok) {
      throw new Error(`AI evaluation failed (${res.status}). Please retry.`);
    }
    const evaluation = await res.json();

    const xpAwarded = evaluation.xpAwarded || 0;
    const newXp = userStats.xp + xpAwarded;
    const newStreak = userStats.streak > 0 ? userStats.streak : 1;
    const newLongestStreak = Math.max(userStats.longestStreak ?? 0, newStreak);
    setUserStats((prev) => ({ ...prev, xp: newXp, streak: newStreak, longestStreak: newLongestStreak }));
    setUserProfile((prev) =>
      prev ? { ...prev, xp: newXp, streak: newStreak, longestStreak: newLongestStreak } : prev
    );
    const userPatch = {
      xp: newXp,
      streak: newStreak,
      longestStreak: newLongestStreak,
      lastActiveDate: new Date().toISOString(),
    };

    if (isRealFirebaseUser(user.uid)) {
      await setDoc(doc(db, 'users', user.uid), userPatch, { merge: true });
    } else {
      updateDemoProfile(userPatch);
    }
    await updateWeeklyStats({
      xpDelta: xpAwarded,
      score: typeof evaluation.score === 'number' ? evaluation.score : undefined,
      streakOverride: newStreak,
    });

    if (selectedModule) {
      const progressId = `${user.uid}_${selectedModule.id}`;
      const existing = userProgress.find((p) => p.moduleId === selectedModule.id);
      const mergedLessons = Array.from(
        new Set([
          ...(existing?.completedLessons || []),
          ...((selectedModule.lessons || []).map((l: any) => l.id)),
        ])
      );
      const payload = {
        userId: user.uid,
        moduleId: selectedModule.id,
        completedLessons: mergedLessons,
        scenarioScore: evaluation.score,
        lastScenarioEvaluation: evaluation,
        status: 'completed',
        completedAt: new Date().toISOString(),
      };
      const activityEntry = {
        userId: user.uid,
        type: 'moduleScenario',
        moduleId: selectedModule.id,
        scamType: selectedModule.scamType || scamType || '',
        title: `${selectedModule.title} Scenario`,
        score: typeof evaluation.score === 'number' ? evaluation.score : 0,
        xp: xpAwarded,
        durationSec: 240,
        timestamp: new Date().toISOString(),
      };
      if (isRealFirebaseUser(user.uid)) {
        await setDoc(doc(db, 'userProgress', progressId), payload, { merge: true });
        await addDoc(collection(db, 'activityLog'), activityEntry).catch((err) =>
          console.warn('Activity log skipped:', err)
        );
      } else {
        upsertDemoProgress(payload);
        appendDemoActivity(activityEntry);
      }
      setUserProgress((prev) => {
        const filtered = prev.filter((p) => p.moduleId !== selectedModule.id);
        return [...filtered, payload];
      });
    }

    return evaluation;
  };

  const getStudiedTopics = useCallback(() => {
    const studiedModuleIds = new Set(
      userProgress
        .filter((p) => p.status === 'completed' || (p.completedLessons?.length || 0) > 0)
        .map((p) => p.moduleId)
    );
    const topics = modules
      .filter((m) => studiedModuleIds.has(m.id))
      .map((m) => `${m.title} (${m.scamType})`);
    return topics.length > 0 ? topics : ['phishing', 'upi_fraud'];
  }, [modules, userProgress]);

  const handleGenerateDailyChallenge = async (options?: {
    seenScenarioKeys?: string[];
    seenTitles?: string[];
  }) => {
    const res = await authorizedFetch('/api/ai/generate-daily-challenge', user, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        completedTopics: getStudiedTopics(),
        userCategory: userStats.category,
        seenScenarioKeys: options?.seenScenarioKeys || [],
        seenTitles: options?.seenTitles || [],
        preferredDifficulty: userProfile?.preferredDifficulty || 'adaptive',
      }),
    });
    if (!res.ok) {
      throw new Error(`Unable to generate daily challenge (${res.status}). Please retry.`);
    }
    const challenge = await res.json();
    setTodayChallenge(challenge);
    return challenge;
  };

  const handleGenerateWeeklyChallenge = async (options?: {
    seenScenarioKeys?: string[];
    seenTitles?: string[];
    weekId?: string;
  }) => {
    const res = await authorizedFetch('/api/ai/generate-weekly-challenge', user, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        completedTopics: getStudiedTopics(),
        userCategory: userStats.category,
        seenScenarioKeys: options?.seenScenarioKeys || [],
        seenTitles: options?.seenTitles || [],
        weekId: options?.weekId || getWeekId(new Date()),
      }),
    });
    if (!res.ok) {
      throw new Error(`Unable to generate weekly challenge (${res.status}). Please retry.`);
    }
    return await res.json();
  };

  const handleEvaluateChallenge = async (payload: {
    challengeType: 'daily' | 'weekly';
    scenarioTitle: string;
    scamType: string;
    scenarioPrompt: string;
    redFlags: string[];
    correctAction: string;
    userResponses: string[];
  }) => {
    const res = await authorizedFetch('/api/ai/evaluate-challenge', user, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        userCategory: userStats.category,
      }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.error || `Challenge evaluation failed (${res.status}). Please retry.`);
    }
    return await res.json();
  };

  const handleSubmitChallengeResult = async (
    challengeId: string,
    score: number,
    xp: number,
    details?: {
      type: 'daily' | 'weekly';
      title: string;
      scenarioKey?: string;
      scenario?: any;
      evaluation?: any;
      userResponses?: string[];
      topicsUsed?: string[];
    }
  ) => {
    const newXp = userStats.xp + xp;
    const newStreak = userStats.streak > 0 ? userStats.streak : 1;
    const newLongestStreak = Math.max(userStats.longestStreak ?? 0, newStreak);
    setUserStats((prev) => ({ ...prev, xp: newXp, streak: newStreak, longestStreak: newLongestStreak }));
    setUserProfile((prev) =>
      prev ? { ...prev, xp: newXp, streak: newStreak, longestStreak: newLongestStreak } : prev
    );

    const todayStr = new Date().toISOString().slice(0, 10);
    const weekId = getWeekId(new Date());
    const isWeekly = details?.type === 'weekly' || challengeId.startsWith('weekly');
    const challengeTitle =
      details?.title || todayChallenge?.title || (isWeekly ? 'Weekly Defense Challenge' : 'Daily Defense Challenge');

    const userPatch = {
      xp: newXp,
      streak: newStreak,
      longestStreak: newLongestStreak,
      lastActiveDate: new Date().toISOString(),
      ...(isWeekly ? { pendingWeeklyChallenge: null } : { pendingDailyChallenge: null }),
    };

    const challengeDocId = `${user.uid}_${isWeekly ? weekId + '_weekly' : todayStr}`;
    const challengePayload = {
      userId: user.uid,
      date: todayStr,
      weekId,
      type: isWeekly ? 'weekly' : 'daily',
      title: challengeTitle,
      scenarioKey: details?.scenarioKey || '',
      topicsUsed: details?.topicsUsed || getStudiedTopics(),
      scenario: details?.scenario || todayChallenge || {},
      evaluation: details?.evaluation || null,
      userResponses: details?.userResponses || [],
      status: 'completed',
      score,
      xpAwarded: xp,
      completedAt: new Date().toISOString(),
    };

    const activityPayload = {
      userId: user.uid,
      type: isWeekly ? 'weekly' : 'daily',
      scamType: details?.scenario?.scamType || '',
      title: challengeTitle,
      score,
      xp,
      durationSec: isWeekly ? 420 : 210,
      timestamp: new Date().toISOString(),
    };

    if (isRealFirebaseUser(user.uid)) {
      await setDoc(doc(db, 'users', user.uid), userPatch, { merge: true });
      await setDoc(doc(db, 'challenges', challengeDocId), challengePayload, { merge: true });
      await addDoc(collection(db, 'activityLog'), activityPayload).catch((err) =>
        console.warn('Activity log skipped:', err)
      );
    } else {
      updateDemoProfile(userPatch);
      upsertDemoChallenge({ id: challengeDocId, ...challengePayload });
      appendDemoActivity(activityPayload);
    }

    await updateWeeklyStats({ xpDelta: xp, score, streakOverride: newStreak });
  };

  const handleUpdateProfile = async (updatedFields: Partial<UserProfileData>) => {
    if (!user) return;
    if (isRealFirebaseUser(user.uid)) {
      await setDoc(doc(db, 'users', user.uid), updatedFields, { merge: true });
    } else {
      updateDemoProfile(updatedFields);
    }

    if (auth.currentUser && updatedFields.displayName && auth.currentUser.displayName !== updatedFields.displayName) {
      try {
        await updateProfile(auth.currentUser, { displayName: updatedFields.displayName });
      } catch (e) {
        console.warn('Could not sync Auth displayName:', e);
      }
    }

    if (!isRealFirebaseUser(user.uid) && updatedFields.displayName) {
      try {
        const stored = JSON.parse(localStorage.getItem('aegis_demo_user') || '{}');
        localStorage.setItem(
          'aegis_demo_user',
          JSON.stringify({ ...stored, displayName: updatedFields.displayName })
        );
      } catch {
        // ignore storage parse error
      }
    }

    if (updatedFields.displayName) {
      setUser((prev: any) => (prev ? { ...prev, displayName: updatedFields.displayName } : prev));
      await updateWeeklyStats({ displayNameOverride: updatedFields.displayName });
    }

    setUserProfile((prev) => (prev ? { ...prev, ...updatedFields } : prev));
  };

  const handleAppearanceChange = async (nextAppearance: AppearanceSettings, persist: boolean) => {
    setAppearance(nextAppearance);
    setUserProfile((prev) => (prev ? { ...prev, ...nextAppearance } : prev));
    if (persist && user && !needCategorySelection) {
      try {
        if (isRealFirebaseUser(user.uid)) {
          await setDoc(doc(db, 'users', user.uid), nextAppearance, { merge: true });
        } else {
          updateDemoProfile(nextAppearance);
        }
      } catch (e) {
        console.error('Error saving appearance settings:', e);
        throw e;
      }
    }
  };

  const handleNavbarDarkModeToggle = async () => {
    const nextTheme: 'light' | 'dark' = darkMode ? 'light' : 'dark';
    const nextAppearance = { ...appearance, theme: nextTheme };
    setAppearance(nextAppearance);
    setUserProfile((prev) => (prev ? { ...prev, theme: nextTheme } : prev));
    showAppToast('success', `Switched to ${nextTheme === 'dark' ? 'Dark' : 'Light'} theme.`);
    if (user && !needCategorySelection) {
      try {
        if (isRealFirebaseUser(user.uid)) {
          await setDoc(doc(db, 'users', user.uid), { theme: nextTheme }, { merge: true });
        } else {
          updateDemoProfile({ theme: nextTheme });
        }
      } catch (e) {
        console.error('Error saving theme preference:', e);
        showAppToast('error', 'Theme updated locally, but failed to sync to cloud.');
      }
    }
  };

  const handleResetProgress = async () => {
    if (!user) return;
    const weekId = getWeekId(new Date());
    const statId = `${weekId}_${user.uid}`;

    if (isRealFirebaseUser(user.uid)) {
      const progressSnap = await getDocs(query(collection(db, 'userProgress'), where('userId', '==', user.uid)));
      await Promise.all(progressSnap.docs.map((d) => deleteDoc(d.ref)));

      await setDoc(
        doc(db, 'users', user.uid),
        {
          xp: 0,
          streak: 0,
          longestStreak: 0,
          lastActiveDate: new Date().toISOString(),
        },
        { merge: true }
      );

      const statRef = doc(db, 'weeklyStats', statId);
      const statSnap = await getDoc(statRef);
      if (statSnap.exists()) {
        await setDoc(
          statRef,
          {
            points: 0,
            lessons: 0,
            avgScore: 0,
            scoreSum: 0,
            scoreCount: 0,
            streak: 0,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    } else {
      clearDemoProgressOnly();
      try {
        const key = 'aegis_demo_weekly_stats';
        const store = JSON.parse(localStorage.getItem(key) || '{}');
        delete store[statId];
        localStorage.setItem(key, JSON.stringify(store));
      } catch {
        // ignore storage errors
      }
    }

    setUserProgress([]);
    setSelectedModule(null);
    setTodayChallenge(null);
    setUserStats((prev) => ({ ...prev, xp: 0, streak: 0, longestStreak: 0 }));
    setUserProfile((prev) => (prev ? { ...prev, xp: 0, streak: 0, longestStreak: 0 } : prev));
  };

  const handleDeleteAccount = async (reauthOptions: { method: 'password' | 'google' | 'demo'; password?: string }) => {
    if (!user) return;

    if (isRealFirebaseUser(user.uid) && auth.currentUser) {
      if (reauthOptions.method === 'password') {
        if (!auth.currentUser.email || !reauthOptions.password) {
          throw new Error('Password is required to delete your account.');
        }
        const credential = EmailAuthProvider.credential(auth.currentUser.email, reauthOptions.password);
        await reauthenticateWithCredential(auth.currentUser, credential);
      } else if (reauthOptions.method === 'google') {
        await reauthenticateWithPopup(auth.currentUser, googleProvider);
      }

      const [progressSnap, challengesSnap, activitySnap, badgesSnap, weeklySnap] = await Promise.all([
        getDocs(query(collection(db, 'userProgress'), where('userId', '==', user.uid))),
        getDocs(query(collection(db, 'challenges'), where('userId', '==', user.uid))),
        getDocs(query(collection(db, 'activityLog'), where('userId', '==', user.uid))),
        getDocs(query(collection(db, 'badges'), where('userId', '==', user.uid))),
        getDocs(query(collection(db, 'weeklyStats'), where('userId', '==', user.uid))),
      ]);

      await Promise.all([
        ...progressSnap.docs.map((d) => deleteDoc(d.ref)),
        ...challengesSnap.docs.map((d) => deleteDoc(d.ref)),
        ...activitySnap.docs.map((d) => deleteDoc(d.ref)),
        ...badgesSnap.docs.map((d) => deleteDoc(d.ref)),
        ...weeklySnap.docs.map((d) => deleteDoc(d.ref)),
        deleteDoc(doc(db, 'users', user.uid)),
      ]);

      await deleteUser(auth.currentUser);
    } else {
      clearAllDemoSandbox();
    }

    sessionStorage.removeItem('aegis_intended_route');
    setProfileDirty(false);
    setPendingNavView(null);
    setUser(null);
    setUserProfile(null);
    setUserStats({ xp: 0, streak: 0, longestStreak: 0, category: 'student' });
    setNeedCategorySelection(false);
    setUserProgress([]);
    setSelectedModule(null);
    setTodayChallenge(null);
    setCurrentView('dashboard');
    setAuthNotice({ type: 'info', text: 'Your account has been permanently deleted.' });
    window.history.replaceState(null, '', '/login');
  };

  const navigateToView = (nextView: string) => {
    const safeTarget = isProtectedView(nextView) ? nextView : 'dashboard';
    setCurrentView(safeTarget);
    if (window.location.pathname !== `/${safeTarget}`) {
      window.history.pushState({ view: safeTarget }, '', `/${safeTarget}`);
    }
  };

  const handleSafeNavigate = (nextView: string) => {
    if (currentView === 'profile' && nextView !== 'profile' && profileDirty) {
      setPendingNavView(nextView);
      return;
    }
    navigateToView(nextView);
  };

  if (authLoading) {
    return (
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
            <div className="h-36 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthModal
        darkMode={darkMode}
        onToggleDarkMode={handleNavbarDarkModeToggle}
        notice={authNotice}
        onSuccess={(demoUser) => {
          setAuthNotice(null);
          if (demoUser) {
            setUser(demoUser);
            loadUserSessionData(demoUser);
          }
          showAppToast('success', 'Signed in successfully.');
        }}
      />
    );
  }

  if (needCategorySelection) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6"><RouteSkeleton /></div>}>
        <CategorySelection onSelectCategory={handleSelectCategory} onSignOut={handleSignOut} />
      </Suspense>
    );
  }

  return (
    <div
      className={`min-h-screen transition-colors ${
        userStats.category === 'senior' || appearance.highContrast
          ? 'bg-white dark:bg-black text-slate-950 dark:text-white'
          : 'bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100'
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-sky-600 focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Navbar
        currentView={currentView}
        onNavigate={handleSafeNavigate}
        user={user}
        avatarUrl={userProfile?.avatarUrl}
        userStats={userStats}
        darkMode={darkMode}
        onToggleDarkMode={handleNavbarDarkModeToggle}
        onSignOut={handleSignOut}
      />

      <div className="lg:pl-64 min-h-[calc(100vh-4rem)]">
        <main id="main-content" tabIndex={-1} className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 focus:outline-none">
          {sessionError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{sessionError}</span>
              </div>
              <button
                type="button"
                disabled={retryingSession}
                onClick={handleRetrySessionLoad}
                className="self-start sm:self-center min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${retryingSession ? 'animate-spin' : ''}`} />
                <span>{retryingSession ? 'Retrying...' : 'Retry'}</span>
              </button>
            </div>
          )}

          <Suspense fallback={<RouteSkeleton />}>
            {currentView === 'dashboard' && (
              <Dashboard
                user={user}
                userStats={userStats}
                userProfile={userProfile}
                modules={modules}
                modulesLoading={modulesLoading}
                userProgress={userProgress}
                todayChallenge={todayChallenge}
                onNavigate={handleSafeNavigate}
                onSelectModule={(mod) => {
                  setSelectedModule(mod);
                  navigateToView('modules');
                }}
              />
            )}

            {currentView === 'modules' && (
              <ModulesView
                modules={modules}
                modulesLoading={modulesLoading}
                modulesError={modulesError}
                onRetryModules={handleRetrySessionLoad}
                userProgress={userProgress}
                selectedModule={selectedModule}
                onSelectModule={setSelectedModule}
                onBackToModules={() => setSelectedModule(null)}
                onCompleteLesson={handleCompleteLesson}
                onSubmitScenario={handleSubmitScenario}
                userCategory={userStats.category}
              />
            )}

            {currentView === 'challenges' && (
              <ChallengesView
                user={user}
                userStats={userStats}
                modules={modules}
                userProgress={userProgress}
                todayChallenge={todayChallenge}
                onGenerateDailyChallenge={handleGenerateDailyChallenge}
                onGenerateWeeklyChallenge={handleGenerateWeeklyChallenge}
                onEvaluateChallenge={handleEvaluateChallenge}
                onSubmitChallengeResult={handleSubmitChallengeResult}
                onNavigate={handleSafeNavigate}
                userCategory={userStats.category}
              />
            )}

            {currentView === 'leaderboard' && (
              <LeaderboardView
                user={user}
                userStats={userStats}
                userProfile={userProfile}
                onNavigate={handleSafeNavigate}
              />
            )}

            {currentView === 'progress' && (
              <ProgressView
                user={user}
                userStats={userStats}
                userProgress={userProgress}
                modules={modules}
                authorizedFetch={authorizedFetch}
                onSelectModule={(mod) => {
                  setSelectedModule(mod);
                  navigateToView('modules');
                }}
                onNavigate={handleSafeNavigate}
                userCategory={userStats.category}
              />
            )}

            {currentView === 'profile' && (
              <ProfileView
                user={user}
                userStats={userStats}
                userProfile={userProfile || buildProfileFromDoc(user, userStats)}
                userProgress={userProgress}
                modulesCount={modules.length}
                onUpdateProfile={handleUpdateProfile}
                onAppearanceChange={handleAppearanceChange}
                onResetProgress={handleResetProgress}
                onDeleteAccount={handleDeleteAccount}
                onSignOut={handleSignOut}
                onDirtyChange={setProfileDirty}
              />
            )}

            {currentView === 'not-found' && (
              <NotFoundView
                attemptedPath={notFoundPath}
                userCategory={userStats.category}
                onGoDashboard={() => navigateToView('dashboard')}
                onGoBack={() => {
                  if (window.history.length > 1) {
                    window.history.back();
                  } else {
                    navigateToView('dashboard');
                  }
                }}
                onNavigate={handleSafeNavigate}
              />
            )}
          </Suspense>
        </main>
      </div>

      {/* Global Toast */}
      {globalToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl border shadow-lg flex items-center gap-3 text-sm font-medium transition-all ${
            globalToast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {globalToast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span className="flex-1">{globalToast.text}</span>
          <button
            type="button"
            onClick={() => setGlobalToast(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {pendingNavView && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-nav-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 id="unsaved-nav-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Unsaved Profile Changes
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              You have unsaved changes in your profile settings. If you leave now, those edits will be discarded.
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingNavView(null)}
                className="min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Stay &amp; Review
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingNavView;
                  setProfileDirty(false);
                  setPendingNavView(null);
                  navigateToView(target);
                }}
                className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                Discard &amp; Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
