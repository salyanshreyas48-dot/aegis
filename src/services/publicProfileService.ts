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
import { db, OperationType, handleFirestoreError } from '../config/firebase';
import { isRealFirebaseUser, readDemoSandbox, writeDemoSandbox } from '../utils/demoStore';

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
}): Promise<void> {
  const { uid, displayName, avatarUrl, category, xp, streak, longestStreak, bio, createdAt } = params;
  const level = Math.floor((xp || 0) / 250) + 1;

  if (!isRealFirebaseUser(uid)) {
    try {
      const sandbox = readDemoSandbox();
      const currentProfile = sandbox.profile || {};
      const isPublic = typeof currentProfile.isPublic === 'boolean' ? currentProfile.isPublic : false;
      const progressList = sandbox.progress || [];
      const modulesCompleted = progressList.filter((p: any) => p.status === 'completed').length;
      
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
        badgesCount: 0,
        badges: [],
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

    // Fetch user progress & badges count
    const [progressSnap, badgesSnap] = await Promise.all([
      getDocs(query(collection(db, 'userProgress'), where('userId', '==', uid))),
      getDocs(query(collection(db, 'badges'), where('userId', '==', uid))),
    ]);

    const modulesCompleted = progressSnap.docs.filter((d) => d.data()?.status === 'completed').length;
    const badges: any[] = [];
    badgesSnap.forEach((d) => badges.push(d.data()));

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
      badgesCount: badges.length,
      badges: badges.slice(0, 100),
      joinDate: createdAt || new Date().toISOString(),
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
      return { profile: data, status: 'found', reports: [] };
    } catch {
      return { profile: null, status: 'not-found', reports: [] };
    }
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

    // Fetch non-anonymous community reports posted by this author
    const reportsSnap = await getDocs(
      query(
        collection(db, 'communityReports'),
        where('authorId', '==', targetUid),
        where('isAnonymous', '==', false),
        limit(20)
      )
    );

    const reports: any[] = [];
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

    return {
      profile: data,
      status: 'found',
      reports,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `publicProfiles/${targetUid}`);
  }
}
