/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signOut,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  EmailAuthProvider,
  updateProfile,
} from 'firebase/auth';
import { auth, db, googleProvider, authPersistenceReady, isFirestoreOfflineError } from '../config/firebase';
import { getWeekId } from '../utils/week';
import { isRealFirebaseUser, readDemoSandbox } from '../utils/demoStore';
import { computeUserBadgesFromProgress } from '../utils/badges';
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
  getFriendlyErrorMessage,
} from '../services/apiClient';
import { doc, getDoc, type WriteBatch } from 'firebase/firestore';
import {
  commitActivityRewardBatch,
  deleteUserAccountRecords,
  fetchUserProfileAndProgress,
  hasActivityLogEntry,
  persistUserDocument,
  resetUserProgressData,
  syncWeeklyStatsRecord,
} from '../services/firestoreService';
import { getUtcDayNum } from '../services/communityService';
import { syncPublicProfile } from '../services/publicProfileService';

function getPreviousUtcDayNum(now: Date = new Date()): number {
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
  return getUtcDayNum(prev);
}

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
  const rewardLocksRef = useRef<Set<string>>(new Set());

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
      lastActivityLogId: typeof data?.lastActivityLogId === 'string' ? data.lastActivityLogId : null,
      lastStreakDay: typeof data?.lastStreakDay === 'number' ? data.lastStreakDay : undefined,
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

      // Load read-only modules & lessons catalog independently so transient Firestore blips don't block curriculum
      const modulesPromise = fetchModulesCatalog(activeUser)
        .then((modData) => {
          setModules(modData);
          return null;
        })
        .catch((modErr: unknown) => {
          const modMsg = getFriendlyErrorMessage(modErr, 'Unable to load learning modules right now. Please retry.');
          setModulesError(modMsg);
          return modMsg;
        });

      try {
        if (isRealFirebaseUser(activeUser.uid)) {
          const { profileData, progressList } = await fetchUserProfileAndProgress(activeUser.uid);
          if (profileData) {
            let profile = buildProfileFromDoc(activeUser, profileData);
            const yesterdayNum = getPreviousUtcDayNum();
            if (
              profile.streak > 0 &&
              typeof profile.lastStreakDay === 'number' &&
              profile.lastStreakDay > 0 &&
              profile.lastStreakDay < yesterdayNum
            ) {
              profile = { ...profile, streak: 0 };
              try {
                await persistUserDocument(activeUser.uid, { streak: 0 });
                await syncWeeklyStatsRecord({
                  uid: activeUser.uid,
                  displayName: profile.displayName,
                  category: profile.category,
                  streak: 0,
                });
              } catch {
                // ignore background streak reset errors
              }
            }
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

            // Backfill publicProfiles badgeIds/badgesCount/modulesCompleted for existing accounts
            void (async () => {
              try {
                const pubSnap = await getDoc(doc(db, 'publicProfiles', activeUser.uid));
                const expectedBadgeIds = computeUserBadgesFromProgress(progressList, {
                  xp: profile.xp,
                  streak: profile.streak,
                  longestStreak: profile.longestStreak,
                })
                  .filter((b) => b.unlocked)
                  .map((b) => b.id);
                const expectedModulesCompleted = progressList.filter(
                  (p: any) => p?.status === 'completed'
                ).length;
                const pubData = pubSnap.exists() ? pubSnap.data() : null;
                const storedBadgeIds: string[] = Array.isArray(pubData?.badgeIds)
                  ? pubData.badgeIds
                  : [];
                const badgesMatch =
                  Array.isArray(pubData?.badgeIds) &&
                  storedBadgeIds.length === expectedBadgeIds.length &&
                  expectedBadgeIds.every((id, idx) => storedBadgeIds[idx] === id);
                const needsBackfill =
                  !pubData ||
                  !badgesMatch ||
                  Number(pubData.badgesCount ?? -1) !== expectedBadgeIds.length ||
                  Number(pubData.modulesCompleted ?? -1) !== expectedModulesCompleted ||
                  Number(pubData.xp ?? -1) !== Number(profile.xp || 0);

                if (needsBackfill) {
                  await syncPublicProfile({
                    uid: activeUser.uid,
                    displayName: profile.displayName,
                    avatarUrl: profile.avatarUrl || '',
                    category: profile.category,
                    xp: profile.xp,
                    streak: profile.streak,
                    longestStreak: profile.longestStreak,
                    bio: profile.bio || '',
                    createdAt: profile.createdAt,
                    isPublic:
                      typeof pubData?.isPublic === 'boolean' ? pubData.isPublic : profile.isPublic,
                    progressList,
                  });
                }
              } catch {
                // Ignore background backfill failures (e.g., offline mode)
              }
            })();
          } else {
            setNeedCategorySelection(true);
          }
          setUserProgress(progressList);
        } else {
          // Demo Guest uses isolated local sandbox only (never touches other users' Firestore data)
          const sandbox = readDemoSandbox();
          const demoProgress = sandbox.progress || [];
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

            try {
              const demoKey = 'aegis_demo_public_profiles';
              const store = JSON.parse(localStorage.getItem(demoKey) || '{}');
              const existingDemoPub = store[activeUser.uid];
              const expectedBadgeIds = computeUserBadgesFromProgress(demoProgress, {
                xp: profile.xp,
                streak: profile.streak,
                longestStreak: profile.longestStreak,
              })
                .filter((b) => b.unlocked)
                .map((b) => b.id);
              const storedBadgeIds: string[] = Array.isArray(existingDemoPub?.badgeIds)
                ? existingDemoPub.badgeIds
                : [];
              const badgesMatch =
                Array.isArray(existingDemoPub?.badgeIds) &&
                storedBadgeIds.length === expectedBadgeIds.length &&
                expectedBadgeIds.every((id, idx) => storedBadgeIds[idx] === id);
              if (
                !existingDemoPub ||
                !badgesMatch ||
                Number(existingDemoPub.badgesCount ?? -1) !== expectedBadgeIds.length
              ) {
                void syncPublicProfile({
                  uid: activeUser.uid,
                  displayName: profile.displayName,
                  avatarUrl: profile.avatarUrl || '',
                  category: profile.category,
                  xp: profile.xp,
                  streak: profile.streak,
                  longestStreak: profile.longestStreak,
                  bio: profile.bio || '',
                  createdAt: profile.createdAt,
                  isPublic: profile.isPublic,
                  progressList: demoProgress,
                });
              }
            } catch {
              // Ignore demo backfill errors
            }
          } else {
            setNeedCategorySelection(true);
          }
          setUserProgress(demoProgress);
        }
      } catch (e: any) {
        if (isFirestoreOfflineError(e)) {
          console.warn('Firestore offline during session load; serving fallback profile.');
          const fallbackProfile = buildProfileFromDoc(activeUser, {
            displayName: activeUser.displayName || 'Cyber Defender',
            category: 'student',
            xp: 0,
            streak: 0,
          });
          setUserProfile(fallbackProfile);
          setUserStats({
            xp: 0,
            streak: 0,
            longestStreak: 0,
            category: 'student',
          });
          setNeedCategorySelection(false);
        } else {
          console.error('Error loading user data:', e);
          const msg = getFriendlyErrorMessage(e, 'Could not load your account data. Please try again.');
          setSessionError(msg);
        }
      } finally {
        await modulesPromise;
        setModulesLoading(false);
      }
    },
    [buildProfileFromDoc, setAppearance]
  );

  useEffect(() => {
    if (!sessionError || !user) return;
    const handleOnline = () => {
      void loadUserSessionData(user);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [sessionError, user, loadUserSessionData]);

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
    lastActivityLogId?: string;
    batch?: WriteBatch;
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
      lastActivityLogId: opts.lastActivityLogId,
      batch: opts.batch,
    });
  };

  const computeNextStreakState = () => {
    const todayNum = getUtcDayNum();
    const prevStreak = userStats.streak || 0;
    const prevLongest = userStats.longestStreak ?? 0;
    const lastDay = userProfile?.lastStreakDay;

    if (typeof lastDay === 'number' && lastDay === todayNum && prevStreak > 0) {
      return {
        newStreak: prevStreak,
        newLongestStreak: Math.max(prevLongest, prevStreak),
        lastStreakDay: todayNum,
      };
    }

    const newStreak = prevStreak + 1;
    const newLongestStreak = newStreak > prevLongest ? prevLongest + 1 : prevLongest;
    return {
      newStreak,
      newLongestStreak,
      lastStreakDay: todayNum,
    };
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
      lastStreakDay: 0,
      lastActivityLogId: null,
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
      progressList: [],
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
    const logId = `${user.uid}_lesson_${lessonId}`;

    let isNewLesson = !completedLessons.includes(lessonId) && !rewardLocksRef.current.has(logId);
    if (isNewLesson && isRealFirebaseUser(user.uid)) {
      const alreadyLogged = await hasActivityLogEntry(logId);
      if (alreadyLogged) {
        isNewLesson = false;
      }
    }

    if (!isNewLesson) {
      return { xpEarned: 0, isNewLesson: false };
    }

    rewardLocksRef.current.add(logId);
    try {

    completedLessons.push(lessonId);
    const payload = {
      ...(existing || {}),
      userId: user.uid,
      moduleId,
      completedLessons,
      status: existing?.status === 'completed' ? 'completed' : 'in_progress',
      completedAt: existing?.completedAt || new Date().toISOString(),
    };

    const xpEarned = 50;
    const newXp = userStats.xp + xpEarned;
    const { newStreak, newLongestStreak, lastStreakDay } = computeNextStreakState();
    const nowIso = new Date().toISOString();
    const displayName =
      (userProfile?.displayName || user.displayName || 'Defender').trim().slice(0, 100) || 'Defender';

    const userPatch = {
      xp: newXp,
      streak: newStreak,
      longestStreak: newLongestStreak,
      lastStreakDay,
      lastActiveDate: nowIso,
    };

    const mod = modules.find((m) => m.id === moduleId);
    const lessonTitle = mod?.lessons?.find((l: any) => l.id === lessonId)?.title || lessonId;
    const activityEntry = {
      userId: user.uid,
      type: 'lesson',
      moduleId,
      lessonId,
      scamType: mod?.scamType || '',
      title: `${mod?.title || 'Module'}: ${lessonTitle}`,
      xp: xpEarned,
      durationSec: 180,
      timestamp: nowIso,
    };

    const committed = await commitActivityRewardBatch({
      uid: user.uid,
      activityLogId: logId,
      activityEntry,
      userPatch,
      progressWrite: { progressId, payload },
      weeklyStats: {
        displayName,
        category: userStats.category,
        streak: newStreak,
        xpDelta: xpEarned,
        lessonsDelta: 1,
      },
    });

    const nextProgress = [...userProgress.filter((p) => p.moduleId !== moduleId), payload];
    setUserProgress(nextProgress);
    setUserStats((prev) => ({
      ...prev,
      xp: committed.xp,
      streak: committed.streak,
      longestStreak: committed.longestStreak,
    }));
    setUserProfile((prev) =>
      prev
        ? {
            ...prev,
            xp: committed.xp,
            streak: committed.streak,
            longestStreak: committed.longestStreak,
            lastStreakDay: committed.lastStreakDay,
            lastActivityLogId: logId,
          }
        : prev
    );

      await syncPublicProfile({
        uid: user.uid,
        displayName,
        avatarUrl: userProfile?.avatarUrl || '',
        category: userStats.category,
        xp: committed.xp,
        streak: committed.streak,
        longestStreak: committed.longestStreak,
        bio: userProfile?.bio || '',
        createdAt: userProfile?.createdAt || nowIso,
        isPublic: userProfile?.isPublic ?? false,
        progressList: nextProgress,
      });

      return { xpEarned, isNewLesson: true };
    } finally {
      rewardLocksRef.current.delete(logId);
    }
  };

  const handleSubmitScenario = async (
    scamType: string,
    scenarioPrompt: string,
    userAnswer: string,
    scenarioKey?: string
  ) => {
    const targetModuleId = selectedModule?.id || scenarioKey || scamType;
    const evaluation = await evaluateScenarioApi(user, {
      scamType,
      scenarioPrompt,
      userAnswer,
      scenarioKey: targetModuleId,
      userCategory: userStats.category,
    });

    const isBasicFallback = Boolean(evaluation?.isFallback || evaluation?.feedbackMode === 'basic');
    const existing = selectedModule
      ? userProgress.find((p) => p.moduleId === selectedModule.id)
      : null;
    const logId = `${user.uid}_scenario_${targetModuleId}`;
    let alreadyRewarded = existing?.status === 'completed' || rewardLocksRef.current.has(logId);

    if (!alreadyRewarded && isRealFirebaseUser(user.uid)) {
      alreadyRewarded = await hasActivityLogEntry(logId);
    }

    if (isBasicFallback) {
      return { ...evaluation, xpAwarded: 0, isPreview: true, alreadyRewarded };
    }

    if (alreadyRewarded || !selectedModule) {
      return { ...evaluation, xpAwarded: 0, alreadyRewarded: true };
    }

    rewardLocksRef.current.add(logId);
    const safeScore = Math.min(100, Math.max(0, Math.round(Number(evaluation.score ?? 0))));
    const xpAwarded = Math.min(150, Math.max(1, Math.round(Number(evaluation.xpAwarded ?? 90))));
    const normalizedEval = { ...evaluation, score: safeScore, xpAwarded };

    const newXp = userStats.xp + xpAwarded;
    const { newStreak, newLongestStreak, lastStreakDay } = computeNextStreakState();
    const nowIso = new Date().toISOString();
    const displayName =
      (userProfile?.displayName || user.displayName || 'Defender').trim().slice(0, 100) || 'Defender';

    const userPatch = {
      xp: newXp,
      streak: newStreak,
      longestStreak: newLongestStreak,
      lastStreakDay,
      lastActiveDate: nowIso,
    };

    const progressId = `${user.uid}_${selectedModule.id}`;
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
      scenarioScore: safeScore,
      lastScenarioEvaluation: normalizedEval,
      status: 'completed',
      completedAt: nowIso,
    };
    const activityEntry = {
      userId: user.uid,
      type: 'moduleScenario',
      moduleId: selectedModule.id,
      scamType: selectedModule.scamType || scamType || '',
      title: `${selectedModule.title} Scenario`,
      score: safeScore,
      xp: xpAwarded,
      durationSec: 240,
      timestamp: nowIso,
    };

    try {
      const committed = await commitActivityRewardBatch({
        uid: user.uid,
        activityLogId: logId,
        activityEntry,
        userPatch,
        progressWrite: { progressId, payload },
        weeklyStats: {
          displayName,
          category: userStats.category,
          streak: newStreak,
          xpDelta: xpAwarded,
          score: safeScore,
        },
      });

      setUserStats((prev) => ({
        ...prev,
        xp: committed.xp,
        streak: committed.streak,
        longestStreak: committed.longestStreak,
      }));
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              xp: committed.xp,
              streak: committed.streak,
              longestStreak: committed.longestStreak,
              lastStreakDay: committed.lastStreakDay,
              lastActivityLogId: logId,
            }
          : prev
      );
      const nextProgress = [...userProgress.filter((p) => p.moduleId !== selectedModule.id), payload];
      setUserProgress(nextProgress);

      await syncPublicProfile({
        uid: user.uid,
        displayName,
        avatarUrl: userProfile?.avatarUrl || '',
        category: userStats.category,
        xp: committed.xp,
        streak: committed.streak,
        longestStreak: committed.longestStreak,
        bio: userProfile?.bio || '',
        createdAt: userProfile?.createdAt || nowIso,
        isPublic: userProfile?.isPublic ?? false,
        progressList: nextProgress,
      });

      return normalizedEval;
    } finally {
      rewardLocksRef.current.delete(logId);
    }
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
    if (details?.evaluation?.isFallback || details?.evaluation?.feedbackMode === 'basic') {
      return;
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const weekId = getWeekId(new Date());
    const isWeekly = details?.type === 'weekly' || challengeId.startsWith('weekly');
    const safeScore = Math.min(100, Math.max(0, Math.round(score)));
    const safeXp = Math.min(isWeekly ? 500 : 150, Math.max(1, Math.round(xp)));
    const logId = isWeekly ? `${user.uid}_weekly_${weekId}` : `${user.uid}_daily_${todayStr}`;
    if (rewardLocksRef.current.has(logId)) {
      return;
    }
    if (isRealFirebaseUser(user.uid)) {
      const alreadyCommitted = await hasActivityLogEntry(logId);
      if (alreadyCommitted) {
        return;
      }
    }

    rewardLocksRef.current.add(logId);
    const challengeDocId = `${user.uid}_${isWeekly ? weekId + '_weekly' : todayStr}`;
    const challengeTitle = String(
      details?.title || todayChallenge?.title || (isWeekly ? 'Weekly Defense Challenge' : 'Daily Defense Challenge')
    ).slice(0, 200);
    const safeTopicsUsed = (Array.isArray(details?.topicsUsed) ? details.topicsUsed : getStudiedTopics())
      .map((t) => String(t))
      .slice(0, 30);
    const safeResponses = (Array.isArray(details?.userResponses) ? details.userResponses : [])
      .map((r) => String(r))
      .slice(0, 10);

    const newXp = userStats.xp + safeXp;
    const { newStreak, newLongestStreak, lastStreakDay } = computeNextStreakState();
    const nowIso = new Date().toISOString();
    const displayName =
      (userProfile?.displayName || user.displayName || 'Defender').trim().slice(0, 100) || 'Defender';

    const userPatch = {
      xp: newXp,
      streak: newStreak,
      longestStreak: newLongestStreak,
      lastStreakDay,
      lastActiveDate: nowIso,
      ...(isWeekly ? { pendingWeeklyChallenge: null } : { pendingDailyChallenge: null }),
    };

    const challengePayload = {
      userId: user.uid,
      date: todayStr,
      weekId,
      type: isWeekly ? 'weekly' : 'daily',
      title: challengeTitle,
      scenarioKey: String(details?.scenarioKey || '').slice(0, 128),
      topicsUsed: safeTopicsUsed,
      scenario: details?.scenario || todayChallenge || {},
      evaluation: details?.evaluation || null,
      userResponses: safeResponses,
      status: 'completed',
      score: safeScore,
      xpAwarded: safeXp,
      completedAt: nowIso,
    };

    const activityPayload: Record<string, any> = {
      userId: user.uid,
      type: isWeekly ? 'weekly' : 'daily',
      ...(isWeekly ? { weekId } : { date: todayStr }),
      scamType: String(details?.scenario?.scamType || '').slice(0, 64),
      title: challengeTitle,
      score: safeScore,
      xp: safeXp,
      durationSec: isWeekly ? 420 : 210,
      timestamp: nowIso,
    };

    try {
      const committed = await commitActivityRewardBatch({
        uid: user.uid,
        activityLogId: logId,
        activityEntry: activityPayload,
        userPatch,
        challengeWrite: { challengeDocId, payload: challengePayload },
        weeklyStats: {
          displayName,
          category: userStats.category,
          streak: newStreak,
          xpDelta: safeXp,
          score: safeScore,
        },
      });

      setUserStats((prev) => ({
        ...prev,
        xp: committed.xp,
        streak: committed.streak,
        longestStreak: committed.longestStreak,
      }));
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              xp: committed.xp,
              streak: committed.streak,
              longestStreak: committed.longestStreak,
              lastStreakDay: committed.lastStreakDay,
              lastActivityLogId: logId,
            }
          : prev
      );

      await syncPublicProfile({
        uid: user.uid,
        displayName,
        avatarUrl: userProfile?.avatarUrl || '',
        category: userStats.category,
        xp: committed.xp,
        streak: committed.streak,
        longestStreak: committed.longestStreak,
        bio: userProfile?.bio || '',
        createdAt: userProfile?.createdAt || nowIso,
        isPublic: userProfile?.isPublic ?? false,
        progressList: userProgress,
      });
    } finally {
      rewardLocksRef.current.delete(logId);
    }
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
      progressList: userProgress,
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
              lastStreakDay: 0,
              lastActivityLogId: null,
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
        progressList: [],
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
