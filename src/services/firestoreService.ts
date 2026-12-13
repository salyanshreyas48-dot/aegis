/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  doc,
  getDoc,
  getDocFromCache,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  getDocs,
  getDocsFromCache,
  writeBatch,
  enableNetwork,
  type DocumentReference,
  type WriteBatch,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError, isFirestoreOfflineError } from '../config/firebase';
import { getWeekId } from '../utils/week';
import { getUtcDayNum } from './communityService';
import {
  isRealFirebaseUser,
  updateDemoProfile,
  upsertDemoProgress,
  upsertDemoChallenge,
  appendDemoActivity,
  clearDemoProgressOnly,
  clearAllDemoSandbox,
} from '../utils/demoStore';

async function withFirestoreConnectionRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 1
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      // Do not stall on repeated timeouts if network is offline
      if (isFirestoreOfflineError(err) || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 350 * (attempt + 1);
      await new Promise((resolve) => window.setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export async function deleteDocRefsInBatches(
  refs: DocumentReference[],
  pathLabel: string
): Promise<void> {
  const BATCH_LIMIT = 450;
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const chunk = refs.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, pathLabel);
    }
  }
}

export async function fetchUserProfileAndProgress(uid: string): Promise<{
  profileData: any | null;
  progressList: any[];
}> {
  const userDocRef = doc(db, 'users', uid);
  let userSnap = null;
  try {
    userSnap = await withFirestoreConnectionRetry(() => getDoc(userDocRef));
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      try {
        userSnap = await getDocFromCache(userDocRef);
      } catch {
        userSnap = null;
      }
    } else {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      throw err;
    }
  }

  const profileData = userSnap && userSnap.exists() && userSnap.data()?.category ? userSnap.data() : null;

  const progressQuery = query(collection(db, 'userProgress'), where('userId', '==', uid));
  let progressSnap = null;
  try {
    progressSnap = await withFirestoreConnectionRetry(() => getDocs(progressQuery));
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      try {
        progressSnap = await getDocsFromCache(progressQuery);
      } catch {
        progressSnap = null;
      }
    } else {
      handleFirestoreError(err, OperationType.LIST, 'userProgress');
      throw err;
    }
  }

  const progressList: any[] = [];
  if (progressSnap) {
    progressSnap.forEach((d) => progressList.push(d.data()));
  }

  return { profileData, progressList };
}

export async function hasActivityLogEntry(logId: string): Promise<boolean> {
  try {
    const snap = await withFirestoreConnectionRetry(() => getDoc(doc(db, 'activityLog', logId)), 1);
    return snap.exists();
  } catch {
    return false;
  }
}

export async function syncWeeklyStatsRecord(opts: {
  uid: string;
  displayName: string;
  category: 'student' | 'senior';
  streak: number;
  xpDelta?: number;
  lessonsDelta?: number;
  score?: number;
  lastActivityLogId?: string;
  batch?: WriteBatch;
}): Promise<void> {
  const weekId = getWeekId(new Date());
  const statId = `${weekId}_${opts.uid}`;
  const xpDelta = Math.max(0, Math.round(opts.xpDelta || 0));
  const lessonsDelta = Math.max(0, Math.round(opts.lessonsDelta || 0));

  if (isRealFirebaseUser(opts.uid)) {
    try {
      const statRef = doc(db, 'weeklyStats', statId);
      const snap = await withFirestoreConnectionRetry(() => getDoc(statRef));
      const existing = snap.exists() ? snap.data() : {};

      const points = Math.max(0, Math.round((existing.points || 0) + xpDelta));
      const lessons = Math.max(0, Math.round((existing.lessons || 0) + lessonsDelta));
      const prevScoreSum = existing.scoreSum || 0;
      const prevScoreCount = existing.scoreCount || 0;
      const hasScore = typeof opts.score === 'number' && !Number.isNaN(opts.score);
      const safeScore = hasScore ? Math.min(100, Math.max(0, Math.round(opts.score!))) : 0;
      const scoreSum = prevScoreSum + (hasScore ? safeScore : 0);
      const scoreCount = prevScoreCount + (hasScore ? 1 : 0);
      const avgScore = scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : existing.avgScore || 0;

      const statPayload: Record<string, any> = {
        weekId,
        userId: opts.uid,
        displayName: opts.displayName,
        category: opts.category,
        points,
        lessons,
        avgScore,
        scoreSum,
        scoreCount,
        streak: opts.streak,
        updatedAt: new Date().toISOString(),
      };

      const resolvedLogId = opts.lastActivityLogId ?? existing.lastActivityLogId;
      if (resolvedLogId) {
        statPayload.lastActivityLogId = resolvedLogId;
      }

      if (opts.batch) {
        opts.batch.set(statRef, statPayload);
      } else {
        await setDoc(statRef, statPayload);
      }
    } catch (e) {
      console.error('Error updating weeklyStats in Firestore:', e);
      if (opts.batch) throw e;
    }
    return;
  }

  try {
    const key = 'aegis_demo_weekly_stats';
    const store = JSON.parse(localStorage.getItem(key) || '{}');
    const existing = store[statId] || {};
    const points = Math.max(0, Math.round((existing.points || 0) + xpDelta));
    const lessons = Math.max(0, Math.round((existing.lessons || 0) + lessonsDelta));
    const prevScoreSum = existing.scoreSum || 0;
    const prevScoreCount = existing.scoreCount || 0;
    const hasScore = typeof opts.score === 'number' && !Number.isNaN(opts.score);
    const safeScore = hasScore ? Math.min(100, Math.max(0, Math.round(opts.score!))) : 0;
    const scoreSum = prevScoreSum + (hasScore ? safeScore : 0);
    const scoreCount = prevScoreCount + (hasScore ? 1 : 0);
    const avgScore = scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : existing.avgScore || 0;

    store[statId] = {
      id: statId,
      weekId,
      userId: opts.uid,
      displayName: opts.displayName,
      category: opts.category,
      points,
      lessons,
      avgScore,
      scoreSum,
      scoreCount,
      streak: opts.streak,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify(store));
  } catch (e) {
    console.error('Error updating local demo weeklyStats:', e);
  }
}

export interface CommittedRewardState {
  xp: number;
  streak: number;
  longestStreak: number;
  lastStreakDay: number;
}

export async function commitActivityRewardBatch(params: {
  uid: string;
  activityLogId: string;
  activityEntry: Record<string, any>;
  userPatch: Record<string, any>;
  progressWrite?: { progressId: string; payload: Record<string, any> };
  challengeWrite?: { challengeDocId: string; payload: Record<string, any> };
  weeklyStats: {
    displayName: string;
    category: 'student' | 'senior';
    streak: number;
    xpDelta: number;
    lessonsDelta?: number;
    score?: number;
  };
}): Promise<CommittedRewardState> {
  const {
    uid,
    activityLogId,
    activityEntry,
    userPatch,
    progressWrite,
    challengeWrite,
    weeklyStats,
  } = params;

  if (!isRealFirebaseUser(uid)) {
    if (progressWrite) {
      upsertDemoProgress(progressWrite.payload);
    }
    if (challengeWrite) {
      upsertDemoChallenge({ id: challengeWrite.challengeDocId, ...challengeWrite.payload });
    }
    updateDemoProfile(userPatch);
    appendDemoActivity({ id: activityLogId, ...activityEntry });
    await syncWeeklyStatsRecord({
      uid,
      displayName: weeklyStats.displayName,
      category: weeklyStats.category,
      streak: weeklyStats.streak,
      xpDelta: weeklyStats.xpDelta,
      lessonsDelta: weeklyStats.lessonsDelta,
      score: weeklyStats.score,
    });
    return {
      xp: Number(userPatch.xp || 0),
      streak: Number(userPatch.streak || 0),
      longestStreak: Number(userPatch.longestStreak || 0),
      lastStreakDay: Number(userPatch.lastStreakDay || getUtcDayNum()),
    };
  }

  const userRef = doc(db, 'users', uid);
  let freshUser: Record<string, any> | null = null;
  try {
    const userSnap = await withFirestoreConnectionRetry(() => getDoc(userRef));
    if (userSnap.exists()) {
      freshUser = userSnap.data();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  const todayNum = getUtcDayNum();
  const baseXp = Math.max(0, Math.round(freshUser?.xp ?? 0));
  const nextXp = baseXp + Math.max(0, Math.round(weeklyStats.xpDelta));
  const prevStreak = Math.max(0, Math.round(freshUser?.streak ?? 0));
  const prevLongest = Math.max(0, Math.round(freshUser?.longestStreak ?? 0));
  const effectivePrevLongest = Math.max(prevLongest, prevStreak);
  const hasPrevLastDay = typeof freshUser?.lastStreakDay === 'number';
  const prevLastDay = hasPrevLastDay ? freshUser!.lastStreakDay : 0;

  let nextStreak: number;
  let nextLongestStreak: number;
  let nextLastStreakDay: number | undefined;

  if (hasPrevLastDay && prevLastDay >= todayNum) {
    nextStreak = prevStreak;
    nextLongestStreak = effectivePrevLongest;
    nextLastStreakDay = prevLastDay;
  } else {
    nextStreak = prevStreak + 1;
    nextLongestStreak = Math.max(effectivePrevLongest, nextStreak);
    nextLastStreakDay = todayNum;
  }

  const authoritativeUserPatch: Record<string, any> = {
    ...userPatch,
    xp: nextXp,
    streak: nextStreak,
    longestStreak: nextLongestStreak,
    lastActivityLogId: activityLogId,
    ...(nextLastStreakDay !== undefined ? { lastStreakDay: nextLastStreakDay } : {}),
  };

  const batch = writeBatch(db);

  if (progressWrite) {
    batch.set(doc(db, 'userProgress', progressWrite.progressId), progressWrite.payload, { merge: true });
  }

  if (challengeWrite) {
    batch.set(doc(db, 'challenges', challengeWrite.challengeDocId), challengeWrite.payload, { merge: true });
  }

  batch.set(doc(db, 'activityLog', activityLogId), activityEntry);
  batch.set(userRef, authoritativeUserPatch, { merge: true });

  await syncWeeklyStatsRecord({
    uid,
    displayName: weeklyStats.displayName,
    category: weeklyStats.category,
    streak: nextStreak,
    xpDelta: weeklyStats.xpDelta,
    lessonsDelta: weeklyStats.lessonsDelta,
    score: weeklyStats.score,
    lastActivityLogId: activityLogId,
    batch,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `batch(${activityLogId})`);
  }

  return {
    xp: nextXp,
    streak: nextStreak,
    longestStreak: nextLongestStreak,
    lastStreakDay: nextLastStreakDay ?? todayNum,
  };
}

export async function persistUserDocument(uid: string, payload: Record<string, any>): Promise<void> {
  if (isRealFirebaseUser(uid)) {
    await setDoc(doc(db, 'users', uid), payload, { merge: true });
  } else {
    updateDemoProfile(payload);
  }
}

export async function persistProgressRecord(
  uid: string,
  progressId: string,
  payload: Record<string, any>
): Promise<void> {
  if (isRealFirebaseUser(uid)) {
    await setDoc(doc(db, 'userProgress', progressId), payload, { merge: true });
  } else {
    upsertDemoProgress(payload);
  }
}

export async function persistActivityRecord(
  uid: string,
  activityEntry: Record<string, any>
): Promise<void> {
  if (isRealFirebaseUser(uid)) {
    await addDoc(collection(db, 'activityLog'), activityEntry).catch((err) =>
      console.warn('Activity log skipped:', err)
    );
  } else {
    appendDemoActivity(activityEntry);
  }
}

export async function persistChallengeRecord(
  uid: string,
  challengeDocId: string,
  challengePayload: Record<string, any>
): Promise<void> {
  if (isRealFirebaseUser(uid)) {
    await setDoc(doc(db, 'challenges', challengeDocId), challengePayload, { merge: true });
  } else {
    upsertDemoChallenge({ id: challengeDocId, ...challengePayload });
  }
}

export async function resetUserProgressData(uid: string): Promise<void> {
  const weekId = getWeekId(new Date());
  const statId = `${weekId}_${uid}`;

  if (isRealFirebaseUser(uid)) {
    let progressSnap;
    let challengesSnap;
    let activitySnap;
    let badgesSnap;
    try {
      [progressSnap, challengesSnap, activitySnap, badgesSnap] = await Promise.all([
        getDocs(query(collection(db, 'userProgress'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'challenges'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'activityLog'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'badges'), where('userId', '==', uid))),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'userProgress/challenges/activityLog/badges');
    }

    const statRef = doc(db, 'weeklyStats', statId);
    let statExists = false;
    try {
      const statSnap = await getDoc(statRef);
      statExists = statSnap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `weeklyStats/${statId}`);
    }

    // Reset users/{uid} (xp: 0) and weeklyStats first so rules permit deleting child records
    const resetBatch = writeBatch(db);
    resetBatch.set(
      doc(db, 'users', uid),
      {
        xp: 0,
        streak: 0,
        longestStreak: 0,
        lastStreakDay: 0,
        lastActivityLogId: null,
        pendingDailyChallenge: null,
        pendingWeeklyChallenge: null,
        seenChallengeKeys: [],
        seenChallengeTitles: [],
        aiInsightsCache: null,
        lastActiveDate: new Date().toISOString(),
      },
      { merge: true }
    );

    if (statExists) {
      resetBatch.set(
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

    try {
      await resetBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }

    const refsToDelete: DocumentReference[] = [
      ...progressSnap.docs.map((d) => d.ref),
      ...challengesSnap.docs.map((d) => d.ref),
      ...activitySnap.docs.map((d) => d.ref),
      ...badgesSnap.docs.map((d) => d.ref),
    ];

    await deleteDocRefsInBatches(refsToDelete, 'userProgress/challenges/activityLog/badges');
    return;
  }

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

export async function deleteUserAccountRecords(uid: string): Promise<void> {
  if (isRealFirebaseUser(uid)) {
    let progressSnap;
    let challengesSnap;
    let activitySnap;
    let badgesSnap;
    let weeklySnap;
    try {
      [progressSnap, challengesSnap, activitySnap, badgesSnap, weeklySnap] = await Promise.all([
        getDocs(query(collection(db, 'userProgress'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'challenges'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'activityLog'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'badges'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'weeklyStats'), where('userId', '==', uid))),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'userProgress/challenges/activityLog/badges/weeklyStats');
    }

    // Put users/{uid} first so !existsAfter(/users/{uid}) holds for child deletes in batch 1 and any subsequent chunks
    const refsToDelete: DocumentReference[] = [
      doc(db, 'users', uid),
      doc(db, 'publicProfiles', uid),
      ...progressSnap.docs.map((d) => d.ref),
      ...challengesSnap.docs.map((d) => d.ref),
      ...activitySnap.docs.map((d) => d.ref),
      ...badgesSnap.docs.map((d) => d.ref),
      ...weeklySnap.docs.map((d) => d.ref),
    ];

    await deleteDocRefsInBatches(
      refsToDelete,
      'users/publicProfiles/userProgress/challenges/activityLog/badges/weeklyStats'
    );
    return;
  }

  clearAllDemoSandbox();
}
