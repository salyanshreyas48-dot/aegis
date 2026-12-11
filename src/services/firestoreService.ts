/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../config/firebase';
import { getWeekId } from '../utils/week';
import {
  isRealFirebaseUser,
  updateDemoProfile,
  upsertDemoProgress,
  upsertDemoChallenge,
  appendDemoActivity,
  clearDemoProgressOnly,
  clearAllDemoSandbox,
} from '../utils/demoStore';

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
  const userSnap = await getDoc(userDocRef);
  const profileData = userSnap.exists() && userSnap.data()?.category ? userSnap.data() : null;

  const progressQuery = query(collection(db, 'userProgress'), where('userId', '==', uid));
  const progressSnap = await getDocs(progressQuery);
  const progressList: any[] = [];
  progressSnap.forEach((d) => progressList.push(d.data()));

  return { profileData, progressList };
}

export async function syncWeeklyStatsRecord(opts: {
  uid: string;
  displayName: string;
  category: 'student' | 'senior';
  streak: number;
  xpDelta?: number;
  lessonsDelta?: number;
  score?: number;
}): Promise<void> {
  const weekId = getWeekId(new Date());
  const statId = `${weekId}_${opts.uid}`;

  if (isRealFirebaseUser(opts.uid)) {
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

    const refsToDelete: DocumentReference[] = [
      ...progressSnap.docs.map((d) => d.ref),
      ...challengesSnap.docs.map((d) => d.ref),
      ...activitySnap.docs.map((d) => d.ref),
      ...badgesSnap.docs.map((d) => d.ref),
    ];

    await deleteDocRefsInBatches(refsToDelete, 'userProgress/challenges/activityLog/badges');

    const statRef = doc(db, 'weeklyStats', statId);
    let statExists = false;
    try {
      const statSnap = await getDoc(statRef);
      statExists = statSnap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `weeklyStats/${statId}`);
    }

    const resetBatch = writeBatch(db);
    resetBatch.set(
      doc(db, 'users', uid),
      {
        xp: 0,
        streak: 0,
        longestStreak: 0,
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

    const refsToDelete: DocumentReference[] = [
      ...progressSnap.docs.map((d) => d.ref),
      ...challengesSnap.docs.map((d) => d.ref),
      ...activitySnap.docs.map((d) => d.ref),
      ...badgesSnap.docs.map((d) => d.ref),
      ...weeklySnap.docs.map((d) => d.ref),
      doc(db, 'users', uid),
    ];

    await deleteDocRefsInBatches(
      refsToDelete,
      'userProgress/challenges/activityLog/badges/weeklyStats/users'
    );
    return;
  }

  clearAllDemoSandbox();
}
