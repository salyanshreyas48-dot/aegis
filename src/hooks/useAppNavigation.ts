/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import {
  VIEW_TITLES,
  getInitialViewFromUrl,
  getPathSlug,
  parseProfileUidFromPath,
  isProtectedView,
  type AppView,
  type AuthNotice,
} from '../types/user';

export function useAppNavigation(params: {
  authLoading: boolean;
  user: any;
  needCategorySelection: boolean;
  setAuthNotice: React.Dispatch<React.SetStateAction<AuthNotice | null>>;
}) {
  const { authLoading, user, needCategorySelection, setAuthNotice } = params;

  const [currentView, setCurrentView] = useState<AppView>(() => {
    const initialSlug = getPathSlug();
    if (isProtectedView(initialSlug)) {
      sessionStorage.setItem('aegis_intended_route', initialSlug);
    }
    return getInitialViewFromUrl().view;
  });
  const [publicProfileUid, setPublicProfileUid] = useState<string | null>(() => {
    return getInitialViewFromUrl().profileUid;
  });
  const [notFoundPath, setNotFoundPath] = useState<string>(() => getPathSlug());
  const [profileDirty, setProfileDirty] = useState(false);
  const [pendingNavView, setPendingNavView] = useState<string | null>(null);

  // Sync accessible document title per screen
  useEffect(() => {
    if (authLoading) {
      document.title = 'Loading · Aegis';
    } else if (!user) {
      if (typeof window !== 'undefined' && window.location.pathname === '/login') {
        document.title = 'Sign In · Aegis';
      } else {
        document.title = 'Aegis – Online Scam Education & Digital Safety Platform';
      }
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
        setAuthNotice({ type: 'info', text: 'Sign in to continue' });
        if (window.location.pathname !== '/') {
          window.history.replaceState(null, '', '/');
        }
      } else if (slug === 'login') {
        // Public sign-in modal entry
      } else if (!slug || slug === 'modules') {
        // Public browse entry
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
      const profileUid = parseProfileUidFromPath(intended);
      if (profileUid) {
        setCurrentView('public-profile');
        setPublicProfileUid(profileUid);
        window.history.replaceState({ view: 'public-profile', uid: profileUid }, '', `/${intended}`);
        return;
      }
      setCurrentView(intended as AppView);
      setPublicProfileUid(null);
      window.history.replaceState({ view: intended }, '', `/${intended}`);
      return;
    }

    if (!slug || slug === 'login' || slug === 'onboarding') {
      const target = isProtectedView(currentView) ? currentView : 'dashboard';
      if (currentView !== target) setCurrentView(target);
      setPublicProfileUid(null);
      window.history.replaceState({ view: target }, '', `/${target}`);
    } else {
      const profileUid = parseProfileUidFromPath(slug);
      if (profileUid) {
        if (currentView !== 'public-profile' || publicProfileUid !== profileUid) {
          setCurrentView('public-profile');
          setPublicProfileUid(profileUid);
        }
      } else if (isProtectedView(slug)) {
        if (slug !== currentView) {
          setCurrentView(slug as AppView);
          setPublicProfileUid(null);
        }
      } else {
        setNotFoundPath(slug);
        if (currentView !== 'not-found') {
          setCurrentView('not-found');
          setPublicProfileUid(null);
        }
      }
    }
  }, [authLoading, user, needCategorySelection, currentView, publicProfileUid, setAuthNotice]);

  useEffect(() => {
    const handlePopState = () => {
      if (authLoading || !user || needCategorySelection) return;
      const slug = getPathSlug();
      if (!slug) {
        setCurrentView('dashboard');
        setPublicProfileUid(null);
        return;
      }

      const profileUid = parseProfileUidFromPath(slug);
      if (profileUid) {
        if (currentView === 'profile' && profileDirty) {
          setPendingNavView(slug);
          window.history.pushState({ view: 'profile' }, '', '/profile');
          return;
        }
        setCurrentView('public-profile');
        setPublicProfileUid(profileUid);
        return;
      }

      if (isProtectedView(slug)) {
        if (currentView === 'profile' && slug !== 'profile' && profileDirty) {
          setPendingNavView(slug);
          window.history.pushState({ view: 'profile' }, '', '/profile');
          return;
        }
        setCurrentView(slug as AppView);
        setPublicProfileUid(null);
      } else {
        setNotFoundPath(slug);
        setCurrentView('not-found');
        setPublicProfileUid(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [authLoading, user, needCategorySelection, currentView, profileDirty]);

  const navigateToView = useCallback((nextView: string) => {
    const profileUid = parseProfileUidFromPath(nextView);
    if (profileUid) {
      setCurrentView('public-profile');
      setPublicProfileUid(profileUid);
      if (window.location.pathname !== `/profile/${profileUid}`) {
        window.history.pushState({ view: 'public-profile', uid: profileUid }, '', `/profile/${profileUid}`);
      }
      return;
    }

    if (nextView === 'profile') {
      setCurrentView('profile');
      setPublicProfileUid(null);
      if (window.location.pathname !== '/profile') {
        window.history.pushState({ view: 'profile' }, '', '/profile');
      }
      return;
    }

    const safeTarget = isProtectedView(nextView) ? nextView : 'dashboard';
    setCurrentView(safeTarget as AppView);
    setPublicProfileUid(null);
    if (window.location.pathname !== `/${safeTarget}`) {
      window.history.pushState({ view: safeTarget }, '', `/${safeTarget}`);
    }
  }, []);

  const handleSafeNavigate = useCallback(
    (nextView: string) => {
      if (currentView === 'profile' && nextView !== 'profile' && profileDirty) {
        setPendingNavView(nextView);
        return;
      }
      navigateToView(nextView);
    },
    [currentView, profileDirty, navigateToView]
  );

  return {
    currentView,
    setCurrentView,
    publicProfileUid,
    setPublicProfileUid,
    notFoundPath,
    profileDirty,
    setProfileDirty,
    pendingNavView,
    setPendingNavView,
    navigateToView,
    handleSafeNavigate,
  };
}
