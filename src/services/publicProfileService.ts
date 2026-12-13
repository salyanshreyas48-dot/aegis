/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '../config/firebase';
import { isRealFirebaseUser, readDemoCommunityStore, readDemoSandbox } from '../utils/demoStore';
import { computeUserBadgesFromProgress } from '../utils/badges';

export interface PublicProfileData {
  uid: string;
  displayName: string;
  avatarUrl: string;
  category: 'student' | 'senior';
  level: number;
  xp: number;
  streak: number;
  longestStreak: number;
  modulesCompleted: number;
  badgesCount: number;
  badgeIds?: string[];
  badges: any[];
  joinDate: string;
  bio: string;
  isPublic: boolean;
  updatedAt: string;
}

export async function syncPublicProfile(params: {
  uid: string;
  displayName: string;
  avatarUrl: string;
  category: 'student' | 'senior';
  xp: number;
  streak: number;
  longestStreak: number;
  bio: string;
  createdAt: string;
  isPublic?: boolean;
  progressList?: any[];
}): Promise<void> {
  const { uid, displayName, avatarUrl, category, xp, streak, longestStreak, bio, createdAt } = params;
  const level = Math.floor((xp || 0) / 250) + 1;

  if (!isRealFirebaseUser(uid)) {
    try {
      const sandbox = readDemoSandbox();
      const currentProfile = sandbox.profile || {};
      const isPublic =
        typeof params.isPublic === 'boolean'
          ? params.isPublic
          : typeof currentProfile.isPublic === 'boolean'
          ? currentProfile.isPublic
          : false;
      const effectiveProgress = Array.isArray(params.progressList)
        ? params.progressList
        : sandbox.progress || [];
      const modulesCompleted = effectiveProgress.filter((p: any) => p?.status === 'completed').length;
      const computedBadges = computeUserBadgesFromProgress(effectiveProgress, {
        xp,
        streak,
        longestStreak,
      });
      const unlockedBadges = computedBadges.filter((b) => b.unlocked);
      const badgeIds = unlockedBadges.map((b) => b.id);
      const badges = unlockedBadges.map((b) => ({
        badgeId: b.id,
        title: b.title,
        description: b.requirement,
      }));

      const demoKey = 'aegis_demo_public_profiles';
      const store = JSON.parse(localStorage.getItem(demoKey) || '{}');
      store[uid] = {
        uid,
        displayName: displayName || 'Defender',
        avatarUrl: avatarUrl || '',
        category,
        level,
        xp,
        streak,
        longestStreak,
        modulesCompleted,
        badgesCount: unlockedBadges.length,
        badgeIds,
        badges,
        joinDate: createdAt || new Date().toISOString(),
        bio: bio || '',
        isPublic,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(demoKey, JSON.stringify(store));
    } catch {
      // ignore
    }
    return;
  }

  try {
    const pubRef = doc(db, 'publicProfiles', uid);
    let isPublic = params.isPublic;
    if (isPublic === undefined) {
      const existingSnap = await getDoc(pubRef);
      if (existingSnap.exists() && typeof existingSnap.data()?.isPublic === 'boolean') {
        isPublic = existingSnap.data().isPublic;
      } else {
        isPublic = false; // default OFF for existing users until they opt-in
      }
    }

    let effectiveProgress: any[];
    if (Array.isArray(params.progressList)) {
      effectiveProgress = params.progressList;
    } else {
      const progressSnap = await getDocs(
        query(collection(db, 'userProgress'), where('userId', '==', uid))
      );
      effectiveProgress = progressSnap.docs.map((d) => d.data());
    }

    const modulesCompleted = effectiveProgress.filter((p: any) => p?.status === 'completed').length;
    const computedBadges = computeUserBadgesFromProgress(effectiveProgress, {
      xp,
      streak,
      longestStreak,
    });
    const unlockedBadges = computedBadges.filter((b) => b.unlocked);
    const badgeIds = unlockedBadges.map((b) => b.id).slice(0, 30);
    const badges = unlockedBadges.slice(0, 100).map((b) => ({
      badgeId: b.id,
      title: b.title,
      description: b.requirement,
    }));

    const payload = {
      uid,
      displayName: (displayName || 'Defender').slice(0, 100),
      avatarUrl: avatarUrl || '',
      category,
      level,
      xp,
      streak,
      longestStreak,
      modulesCompleted,
      badgesCount: unlockedBadges.length,
      badgeIds,
      badges,
      joinDate: (createdAt || new Date().toISOString()).slice(0, 64),
      bio: (bio || '').slice(0, 300),
      isPublic: Boolean(isPublic),
      updatedAt: serverTimestamp(),
    };

    await setDoc(pubRef, payload, { merge: true });
  } catch (err) {
    console.error('Error syncing public profile:', err);
  }
}

export async function fetchPublicProfile(targetUid: string): Promise<{
  profile: PublicProfileData | null;
  status: 'found' | 'private' | 'not-found';
  reports: any[];
}> {
  if (!targetUid) {
    return { profile: null, status: 'not-found', reports: [] };
  }

  if (!isRealFirebaseUser(targetUid) && targetUid.startsWith('demo-')) {
    try {
      const demoKey = 'aegis_demo_public_profiles';
      const store = JSON.parse(localStorage.getItem(demoKey) || '{}');
      const data = store[targetUid];
      if (!data) return { profile: null, status: 'not-found', reports: [] };
      if (!data.isPublic) return { profile: data, status: 'private', reports: [] };
      const demoReports = readDemoCommunityStore().reports.filter(
        (r: any) =>
          r?.authorId === targetUid &&
          r?.isAnonymous === false &&
          r?.moderationStatus !== 'removed' &&
          (r?.moderationStatus === 'approved' || (r?.flagCount || 0) < 5)
      );
      demoReports.sort((a: any, b: any) => {
        const tA = new Date(a.createdAt || 0).getTime();
        const tB = new Date(b.createdAt || 0).getTime();
        return tB - tA;
      });
      return { profile: data, status: 'found', reports: demoReports };
    } catch {
      return { profile: null, status: 'not-found', reports: [] };
    }
  }

  if (!auth.currentUser) {
    throw new Error('Sign in with a Google or Email account to view other defenders’ public profiles.');
  }

  try {
    const pubSnap = await getDoc(doc(db, 'publicProfiles', targetUid));
    if (!pubSnap.exists()) {
      return { profile: null, status: 'not-found', reports: [] };
    }

    const data = pubSnap.data() as PublicProfileData;
    if (!data.isPublic) {
      return { profile: data, status: 'private', reports: [] };
    }

    // Fetch non-anonymous community reports posted by this author (non-blocking if index/query fails)
    const reports: any[] = [];
    try {
      const reportsSnap = await getDocs(
        query(
          collection(db, 'communityReports'),
          where('authorId', '==', targetUid),
          where('isAnonymous', '==', false),
          limit(20)
        )
      );

      reportsSnap.forEach((d) => {
        const rData = d.data();
        if (rData.moderationStatus === 'removed') return;
        if (rData.moderationStatus === 'approved' || (rData.flagCount || 0) < 5) {
          reports.push({ id: d.id, ...rData });
        }
      });

      reports.sort((a, b) => {
        const tA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : new Date(a.createdAt || 0).getTime();
        const tB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : new Date(b.createdAt || 0).getTime();
        return tB - tA;
      });
    } catch (reportsErr) {
      console.warn('Could not load author community reports:', reportsErr);
    }

    return {
      profile: data,
      status: 'found',
      reports,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `publicProfiles/${targetUid}`);
  }
}
