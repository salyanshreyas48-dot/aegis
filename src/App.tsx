/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { authorizedFetch } from './services/apiClient';
import { persistUserDocument } from './services/firestoreService';
import { useThemeAppearance } from './hooks/useThemeAppearance';
import { useAuthSession } from './hooks/useAuthSession';
import { useAppNavigation } from './hooks/useAppNavigation';
import type { ToastMessage } from './types/user';

import { AuthModal } from './components/common/AuthModal';
import { GuestDashboardView } from './views/GuestDashboardView';
import { AuthLoadingShell, RouteSkeleton } from './components/common/RouteSkeleton';
import { ErrorStateCard } from './components/common/StateFeedback';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Navbar } from './components/layout/Navbar';
import { GlobalToast } from './components/layout/GlobalToast';
import { UnsavedChangesModal } from './components/layout/UnsavedChangesModal';

const CategorySelectionView = lazy(() =>
  import('./views/CategorySelectionView').then((m) => ({ default: m.CategorySelectionView }))
);
const DashboardPage = lazy(() =>
  import('./views/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ModulesPage = lazy(() =>
  import('./views/ModulesPage').then((m) => ({ default: m.ModulesPage }))
);
const ChallengesPage = lazy(() =>
  import('./views/ChallengesPage').then((m) => ({ default: m.ChallengesPage }))
);
const CommunityPage = lazy(() =>
  import('./views/CommunityPage').then((m) => ({ default: m.CommunityPage }))
);
const LeaderboardPage = lazy(() =>
  import('./views/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage }))
);
const ProgressPage = lazy(() =>
  import('./views/ProgressPage').then((m) => ({ default: m.ProgressPage }))
);
const ProfilePage = lazy(() =>
  import('./views/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const PublicProfilePage = lazy(() =>
  import('./views/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage }))
);
const NotFoundPage = lazy(() =>
  import('./views/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

export default function App() {
  const [globalToast, setGlobalToast] = useState<ToastMessage | null>(null);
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

  const [themeCategory, setThemeCategory] = useState<'student' | 'senior'>('student');
  const { appearance, setAppearance, darkMode } = useThemeAppearance(themeCategory);

  const session = useAuthSession({
    appearance,
    setAppearance,
    showAppToast,
  });

  useEffect(() => {
    setThemeCategory(session.userStats.category);
  }, [session.userStats.category]);

  const navigation = useAppNavigation({
    authLoading: session.authLoading,
    user: session.user,
    needCategorySelection: session.needCategorySelection,
    setAuthNotice: session.setAuthNotice,
  });

  const handleSignOut = async () => {
    await session.handleSignOut(() => {
      navigation.setProfileDirty(false);
      navigation.setPendingNavView(null);
      navigation.setCurrentView('dashboard');
    });
  };

  const handleDeleteAccount = async (reauthOptions: {
    method: 'password' | 'google' | 'demo';
    password?: string;
  }) => {
    await session.handleDeleteAccount(reauthOptions, () => {
      navigation.setProfileDirty(false);
      navigation.setPendingNavView(null);
      navigation.setCurrentView('dashboard');
    });
  };

  const handleNavbarDarkModeToggle = async () => {
    const nextTheme: 'light' | 'dark' = darkMode ? 'light' : 'dark';
    const nextAppearance = { ...appearance, theme: nextTheme };
    setAppearance(nextAppearance);
    session.setUserProfile((prev) => (prev ? { ...prev, theme: nextTheme } : prev));
    showAppToast('success', `Switched to ${nextTheme === 'dark' ? 'Dark' : 'Light'} theme.`);
    if (session.user && !session.needCategorySelection) {
      try {
        await persistUserDocument(session.user.uid, { theme: nextTheme });
      } catch (e) {
        console.error('Error saving theme preference:', e);
        showAppToast('error', 'Theme updated locally, but failed to sync to cloud.');
      }
    }
  };

  if (session.authLoading) {
    return (
      <ErrorBoundary>
        <AuthLoadingShell />
      </ErrorBoundary>
    );
  }

  if (!session.user) {
    return (
      <ErrorBoundary>
        <GuestDashboardView
          darkMode={darkMode}
          onToggleDarkMode={handleNavbarDarkModeToggle}
          fontSize={appearance.fontSize}
          onToggleFontSize={() => {
            const nextSize = appearance.fontSize >= 18 ? 16 : 18;
            setAppearance({ ...appearance, fontSize: nextSize });
          }}
          highContrast={appearance.highContrast}
          onToggleHighContrast={() => {
            setAppearance({ ...appearance, highContrast: !appearance.highContrast });
          }}
          initialAuthOpen={Boolean(session.authNotice || (typeof window !== 'undefined' && window.location.pathname === '/login'))}
          initialAuthNotice={session.authNotice}
          onSuccessAuth={(demoUser) => {
            session.setAuthNotice(null);
            if (demoUser) {
              session.setUser(demoUser);
              session.loadUserSessionData(demoUser);
            }
            showAppToast('success', 'Signed in successfully.');
          }}
        />
      </ErrorBoundary>
    );
  }

  if (session.needCategorySelection) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6"><RouteSkeleton /></div>}>
          <CategorySelectionView onSelectCategory={session.handleSelectCategory} onSignOut={handleSignOut} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[var(--aegis-canvas)] text-[var(--aegis-text)] transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-indigo-700 focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Navbar
        currentView={navigation.currentView}
        onNavigate={navigation.handleSafeNavigate}
        user={session.user}
        avatarUrl={session.userProfile?.avatarUrl}
        userStats={session.userStats}
        darkMode={darkMode}
        onToggleDarkMode={handleNavbarDarkModeToggle}
        onSignOut={handleSignOut}
      />

      <div className="lg:pl-64 min-h-[calc(100vh-4rem)]">
        <main id="main-content" tabIndex={-1} className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-12 focus:outline-none">
          {session.sessionError && (
            <div className="mb-6">
              <ErrorStateCard
                compact
                message={session.sessionError}
                onRetry={session.handleRetrySessionLoad}
                retrying={session.retryingSession}
                isSenior={session.userStats.category === 'senior'}
              />
            </div>
          )}

          <Suspense fallback={<RouteSkeleton />}>
            {navigation.currentView === 'dashboard' && (
              <DashboardPage
                user={session.user}
                userStats={session.userStats}
                userProfile={session.userProfile}
                modules={session.modules}
                modulesLoading={session.modulesLoading}
                userProgress={session.userProgress}
                todayChallenge={session.todayChallenge}
                onNavigate={navigation.handleSafeNavigate}
                onSelectModule={(mod) => {
                  session.setSelectedModule(mod);
                  navigation.navigateToView('modules');
                }}
              />
            )}

            {navigation.currentView === 'modules' && (
              <ModulesPage
                modules={session.modules}
                modulesLoading={session.modulesLoading}
                modulesError={session.modulesError}
                onRetryModules={session.handleRetrySessionLoad}
                userProgress={session.userProgress}
                selectedModule={session.selectedModule}
                onSelectModule={session.setSelectedModule}
                onBackToModules={() => session.setSelectedModule(null)}
                onCompleteLesson={session.handleCompleteLesson}
                onSubmitScenario={session.handleSubmitScenario}
                userCategory={session.userStats.category}
              />
            )}

            {navigation.currentView === 'challenges' && (
              <ChallengesPage
                user={session.user}
                userStats={session.userStats}
                modules={session.modules}
                userProgress={session.userProgress}
                todayChallenge={session.todayChallenge}
                onGenerateDailyChallenge={session.handleGenerateDailyChallenge}
                onGenerateWeeklyChallenge={session.handleGenerateWeeklyChallenge}
                onEvaluateChallenge={session.handleEvaluateChallenge}
                onSubmitChallengeResult={session.handleSubmitChallengeResult}
                onNavigate={navigation.handleSafeNavigate}
                userCategory={session.userStats.category}
              />
            )}

            {navigation.currentView === 'community' && (
              <CommunityPage
                user={session.user}
                userCategory={session.userStats.category}
                modules={session.modules}
                onLearnScamModule={(scamType) => {
                  const matchedMod = session.modules.find((m) => m.scamType === scamType);
                  if (matchedMod) {
                    session.setSelectedModule(matchedMod);
                    navigation.navigateToView('modules');
                  }
                }}
                onShowToast={showAppToast}
                onNavigate={navigation.handleSafeNavigate}
              />
            )}

            {navigation.currentView === 'leaderboard' && (
              <LeaderboardPage
                user={session.user}
                userStats={session.userStats}
                userProfile={session.userProfile}
                onNavigate={navigation.handleSafeNavigate}
              />
            )}

            {navigation.currentView === 'progress' && (
              <ProgressPage
                user={session.user}
                userStats={session.userStats}
                userProgress={session.userProgress}
                modules={session.modules}
                authorizedFetch={authorizedFetch}
                onSelectModule={(mod) => {
                  session.setSelectedModule(mod);
                  navigation.navigateToView('modules');
                }}
                onNavigate={navigation.handleSafeNavigate}
                userCategory={session.userStats.category}
              />
            )}

            {navigation.currentView === 'profile' && (
              <ProfilePage
                user={session.user}
                userStats={session.userStats}
                userProfile={session.userProfile || session.buildProfileFromDoc(session.user, session.userStats)}
                userProgress={session.userProgress}
                modulesCount={session.modules.length}
                onUpdateProfile={session.handleUpdateProfile}
                onAppearanceChange={session.handleAppearanceChange}
                onResetProgress={session.handleResetProgress}
                onDeleteAccount={handleDeleteAccount}
                onSignOut={handleSignOut}
                onDirtyChange={navigation.setProfileDirty}
              />
            )}

            {navigation.currentView === 'public-profile' && (
              <PublicProfilePage
                targetUid={navigation.publicProfileUid || ''}
                currentUser={session.user}
                userCategory={session.userStats.category}
                onNavigate={navigation.handleSafeNavigate}
                onBack={navigation.handleBackFromPublicProfile}
                backTarget={navigation.publicProfileBackTarget}
                onSelectScamModule={(scamType) => {
                  const matchedMod = session.modules.find((m) => m.scamType === scamType);
                  if (matchedMod) {
                    session.setSelectedModule(matchedMod);
                    navigation.navigateToView('modules');
                  }
                }}
              />
            )}

            {navigation.currentView === 'not-found' && (
              <NotFoundPage
                attemptedPath={navigation.notFoundPath}
                userCategory={session.userStats.category}
                onGoDashboard={() => navigation.navigateToView('dashboard')}
                onGoBack={() => {
                  if (window.history.length > 1) {
                    window.history.back();
                  } else {
                    navigation.navigateToView('dashboard');
                  }
                }}
                onNavigate={navigation.handleSafeNavigate}
              />
            )}
          </Suspense>
        </main>
      </div>

      <GlobalToast toast={globalToast} onDismiss={() => setGlobalToast(null)} />

      <UnsavedChangesModal
        pendingNavView={navigation.pendingNavView}
        onStay={() => navigation.setPendingNavView(null)}
        onDiscardAndLeave={(target) => {
          navigation.setProfileDirty(false);
          navigation.setPendingNavView(null);
          navigation.navigateToView(target);
        }}
      />
      </div>
    </ErrorBoundary>
  );
}
