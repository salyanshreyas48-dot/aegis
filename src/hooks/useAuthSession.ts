/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signOut,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  EmailAuthProvider,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, authPersistenceReady } from '../config/firebase';
import { getWeekId } from '../utils/week';
import { isRealFirebaseUser, readDemoSandbox } from '../utils/demoStore';
import {
  DEFAULT_NOTIFICATIONS,
  getInitialThemeMode,
  type AppearanceSettings,
  type AuthNotice,
  type ReauthOptions,
  type UserProfileData,
  type UserStats,
} from '../types/user';
import {
  evaluateChallengeApi,
  evaluateScenarioApi,
  fetchModulesCatalog,
  generateDailyChallengeApi,
  generateWeeklyChallengeApi,
} from '../services/apiClient';
import {
  deleteUserAccountRecords,
  fetchUserProfileAndProgress,
  persistActivityRecord,
  persistChallengeRecord,
  persistProgressRecord,
  persistUserDocument,
  resetUserProgressData,
  syncWeeklyStatsRecord,
} from '../services/firestoreService';
import { syncPublicProfile } from '../services/publicProfileService';

export function useAuthSession(params: {
  appearance: AppearanceSettings;
  setAppearance: React.Dispatch<React.SetStateAction<AppearanceSettings>>;
  showAppToast: (type: 'success' | 'error', text: string) => void;
}) {
  const { appearance, setAppearance, showAppToast } = params;

  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [retryingSession, setRetryingSession] = useState(false);

  const [userStats, setUserStats] = useState<UserStats>({
    xp: 0,
    streak: 0,
    longestStreak: 0,
    category: 'student',
  });
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [needCategorySelection, setNeedCategorySelection] = useState(false);

  const [modules, setModules] = useState<any[]>([]);
  const [modulesLoading, setModulesLoading] = useState(true);
  const [modulesError, setModulesError] = useState<string | null>(null);
  const [userProgress, setUserProgress] = useState<any[]>([]);
  const [selectedModule, setSelectedModule] = useState<any>(null);
  const [todayChallenge, setTodayChallenge] = useState<any>(null);
  const [resettingProgress, setResettingProgress] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const buildProfileFromDoc = useCallback((activeUser: any, data: any): UserProfileData => {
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
      isPublic: typeof data?.isPublic === 'boolean' ? data.isPublic : false,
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
  }, []);

  const loadUserSessionData = useCallback(
    async (activeUser: any) => {
      setSessionError(null);
      setModulesLoading(true);
      setModulesError(null);
      try {
        if (isRealFirebaseUser(activeUser.uid)) {
          const { profileData, progressList } = await fetchUserProfileAndProgress(activeUser.uid);
          if (profileData) {
            const profile = buildProfileFromDoc(activeUser, profileData);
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
        const modData = await fetchModulesCatalog(activeUser);
        setModules(modData);
      } catch (e: any) {
        console.error('Error loading user data:', e);
        const msg = e?.message || 'Could not load your account data.';
        setSessionError(msg);
        setModulesError(msg);
      } finally {
        setModulesLoading(false);
      }
    },
    [buildProfileFromDoc, setAppearance]
  );

  const handleRetrySessionLoad = async () => {
    if (!user) return;
    setRetryingSession(true);
    await loadUserSessionData(user);
    setRetryingSession(false);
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
    const displayName =
      (opts.displayNameOverride || userProfile?.displayName || user.displayName || 'Defender')
        .trim()
        .slice(0, 100) || 'Defender';
    const category = (opts.categoryOverride || userStats.category || 'student') as 'student' | 'senior';
    const streak = opts.streakOverride ?? userStats.streak ?? 0;

    await syncWeeklyStatsRecord({
      uid: user.uid,
      displayName,
      category,
      streak,
      xpDelta: opts.xpDelta,
      lessonsDelta: opts.lessonsDelta,
      score: opts.score,
    });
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
      isPublic: true,
      createdAt: new Date().toISOString(),
      lastActiveDate: new Date().toISOString(),
    };
    await persistUserDocument(user.uid, payload);
    await syncPublicProfile({
      uid: user.uid,
      displayName: payload.displayName,
      avatarUrl: '',
      category,
      xp: 0,
      streak: 0,
      longestStreak: 0,
      bio: payload.bio,
      createdAt: payload.createdAt,
      isPublic: true,
    });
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

    await persistProgressRecord(user.uid, progressId, payload);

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

      await persistUserDocument(user.uid, userPatch);
      await persistActivityRecord(user.uid, activityEntry);
      await updateWeeklyStats({ xpDelta: xpEarned, lessonsDelta: 1, streakOverride: newStreak });
      await syncPublicProfile({
        uid: user.uid,
        displayName: userProfile?.displayName || user.displayName || 'Defender',
        avatarUrl: userProfile?.avatarUrl || '',
        category: userStats.category,
        xp: newXp,
        streak: newStreak,
        longestStreak: newLongestStreak,
        bio: userProfile?.bio || '',
        createdAt: userProfile?.createdAt || new Date().toISOString(),
        isPublic: userProfile?.isPublic ?? false,
      });
    }
    return { xpEarned, isNewLesson };
  };

  const handleSubmitScenario = async (
    scamType: string,
    scenarioPrompt: string,
    userAnswer: string,
    scenarioKey?: string
  ) => {
    const evaluation = await evaluateScenarioApi(user, {
      scamType,
      scenarioPrompt,
      userAnswer,
      scenarioKey: scenarioKey || selectedModule?.id || scamType,
      userCategory: userStats.category,
    });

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

    await persistUserDocument(user.uid, userPatch);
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
      await persistProgressRecord(user.uid, progressId, payload);
      await persistActivityRecord(user.uid, activityEntry);
      setUserProgress((prev) => {
        const filtered = prev.filter((p) => p.moduleId !== selectedModule.id);
        return [...filtered, payload];
      });
    }

    await syncPublicProfile({
      uid: user.uid,
      displayName: userProfile?.displayName || user.displayName || 'Defender',
      avatarUrl: userProfile?.avatarUrl || '',
      category: userStats.category,
      xp: newXp,
      streak: newStreak,
      longestStreak: newLongestStreak,
      bio: userProfile?.bio || '',
      createdAt: userProfile?.createdAt || new Date().toISOString(),
      isPublic: userProfile?.isPublic ?? false,
    });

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
    const challenge = await generateDailyChallengeApi(user, {
      completedTopics: getStudiedTopics(),
      userCategory: userStats.category,
      seenScenarioKeys: options?.seenScenarioKeys || [],
      seenTitles: options?.seenTitles || [],
      preferredDifficulty: userProfile?.preferredDifficulty || 'adaptive',
    });
    setTodayChallenge(challenge);
    return challenge;
  };

  const handleGenerateWeeklyChallenge = async (options?: {
    seenScenarioKeys?: string[];
    seenTitles?: string[];
    weekId?: string;
  }) => {
    return await generateWeeklyChallengeApi(user, {
      completedTopics: getStudiedTopics(),
      userCategory: userStats.category,
      seenScenarioKeys: options?.seenScenarioKeys || [],
      seenTitles: options?.seenTitles || [],
      weekId: options?.weekId || getWeekId(new Date()),
    });
  };

  const handleEvaluateChallenge = async (payload: {
    challengeType: 'daily' | 'weekly';
    scenarioKey?: string;
    scenarioTitle: string;
    scamType: string;
    scenarioPrompt: string;
    redFlags: string[];
    correctAction: string;
    userResponses: string[];
  }) => {
    return await evaluateChallengeApi(user, {
      ...payload,
      userCategory: userStats.category,
    });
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

    await persistUserDocument(user.uid, userPatch);
    await persistChallengeRecord(user.uid, challengeDocId, challengePayload);
    await persistActivityRecord(user.uid, activityPayload);
    await updateWeeklyStats({ xpDelta: xp, score, streakOverride: newStreak });
    await syncPublicProfile({
      uid: user.uid,
      displayName: userProfile?.displayName || user.displayName || 'Defender',
      avatarUrl: userProfile?.avatarUrl || '',
      category: userStats.category,
      xp: newXp,
      streak: newStreak,
      longestStreak: newLongestStreak,
      bio: userProfile?.bio || '',
      createdAt: userProfile?.createdAt || new Date().toISOString(),
      isPublic: userProfile?.isPublic ?? false,
    });
  };

  const handleUpdateProfile = async (updatedFields: Partial<UserProfileData>) => {
    if (!user) return;
    await persistUserDocument(user.uid, updatedFields);
    await syncPublicProfile({
      uid: user.uid,
      displayName: updatedFields.displayName || userProfile?.displayName || 'Defender',
      avatarUrl: updatedFields.avatarUrl !== undefined ? updatedFields.avatarUrl : (userProfile?.avatarUrl || ''),
      category: userStats.category,
      xp: userStats.xp,
      streak: userStats.streak,
      longestStreak: userStats.longestStreak || 0,
      bio: updatedFields.bio !== undefined ? updatedFields.bio : (userProfile?.bio || ''),
      createdAt: userProfile?.createdAt || new Date().toISOString(),
      isPublic: updatedFields.isPublic !== undefined ? updatedFields.isPublic : (userProfile?.isPublic ?? false),
    });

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
        await persistUserDocument(user.uid, nextAppearance);
      } catch (e) {
        console.error('Error saving appearance settings:', e);
        throw e;
      }
    }
  };

  const handleResetProgress = async () => {
    if (!user || resettingProgress) return;
    setResettingProgress(true);
    try {
      await resetUserProgressData(user.uid);
      setUserProgress([]);
      setSelectedModule(null);
      setTodayChallenge(null);
      setUserStats((prev) => ({ ...prev, xp: 0, streak: 0, longestStreak: 0 }));
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              xp: 0,
              streak: 0,
              longestStreak: 0,
            }
          : prev
      );
      await syncPublicProfile({
        uid: user.uid,
        displayName: userProfile?.displayName || user.displayName || 'Defender',
        avatarUrl: userProfile?.avatarUrl || '',
        category: userStats.category,
        xp: 0,
        streak: 0,
        longestStreak: 0,
        bio: userProfile?.bio || '',
        createdAt: userProfile?.createdAt || new Date().toISOString(),
        isPublic: userProfile?.isPublic ?? false,
      });
      showAppToast('success', 'Your learning progress, XP, and streak have been reset.');
    } catch (err) {
      showAppToast('error', 'Failed to reset learning progress. Please try again.');
      throw err;
    } finally {
      setResettingProgress(false);
    }
  };

  const handleSignOut = async (afterReset?: () => void) => {
    localStorage.removeItem('aegis_demo_user');
    sessionStorage.removeItem('aegis_intended_route');
    try {
      await signOut(auth);
    } catch (e) {
      console.error('Sign out error:', e);
    }
    afterReset?.();
    setSessionError(null);
    setUser(null);
    setUserProfile(null);
    setUserStats({ xp: 0, streak: 0, longestStreak: 0, category: 'student' });
    setNeedCategorySelection(false);
    setUserProgress([]);
    setSelectedModule(null);
    setTodayChallenge(null);
    setAuthNotice({ type: 'success', text: 'You have been signed out safely.' });
    window.history.replaceState(null, '', '/login');
  };

  const handleDeleteAccount = async (
    reauthOptions: ReauthOptions,
    afterReset?: () => void
  ) => {
    if (!user || deletingAccount) return;
    setDeletingAccount(true);

    try {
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

        await deleteUserAccountRecords(user.uid);
        await deleteUser(auth.currentUser);
      } else {
        await deleteUserAccountRecords(user.uid);
      }

      sessionStorage.removeItem('aegis_intended_route');
      afterReset?.();
      setUser(null);
      setUserProfile(null);
      setUserStats({ xp: 0, streak: 0, longestStreak: 0, category: 'student' });
      setNeedCategorySelection(false);
      setUserProgress([]);
      setSelectedModule(null);
      setTodayChallenge(null);
      setAuthNotice({ type: 'info', text: 'Your account has been permanently deleted.' });
      showAppToast('success', 'Your account has been permanently deleted.');
      window.history.replaceState(null, '', '/login');
    } catch (err) {
      showAppToast('error', 'Failed to delete account. Please try again.');
      throw err;
    } finally {
      setDeletingAccount(false);
    }
  };

  return {
    user,
    setUser,
    authLoading,
    authNotice,
    setAuthNotice,
    sessionError,
    retryingSession,
    userStats,
    userProfile,
    setUserProfile,
    needCategorySelection,
    modules,
    modulesLoading,
    modulesError,
    userProgress,
    selectedModule,
    setSelectedModule,
    todayChallenge,
    buildProfileFromDoc,
    loadUserSessionData,
    handleRetrySessionLoad,
    handleSignOut,
    handleSelectCategory,
    handleCompleteLesson,
    handleSubmitScenario,
    handleGenerateDailyChallenge,
    handleGenerateWeeklyChallenge,
    handleEvaluateChallenge,
    handleSubmitChallengeResult,
    handleUpdateProfile,
    handleAppearanceChange,
    handleResetProgress,
    handleDeleteAccount,
  };
}
