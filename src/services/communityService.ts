/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../config/firebase';
import {
  COMMUNITY_PAGE_SIZE,
  DESCRIPTION_MAX_LENGTH,
  FLAG_REASON_MAX_LENGTH,
  HIDDEN_FLAG_THRESHOLD,
  MAX_DAILY_REPORTS,
  OPTIONAL_FIELD_MAX_LENGTH,
  SCAM_TYPE_OPTIONS,
  TITLE_MAX_LENGTH,
  type CommunityFlagDetail,
  type CommunityReport,
  type CommunitySortOption,
  type CreateCommunityReportInput,
  type ModerationStatus,
  type ScamTypeValue,
} from '../types/community';
import {
  isRealFirebaseUser,
  readDemoCommunityStore,
  writeDemoCommunityStore,
} from '../utils/demoStore';

const VALID_SCAM_TYPES = new Set<string>(SCAM_TYPE_OPTIONS.map((opt) => opt.value));

export function getUtcDayNum(date: Date = new Date()): number {
  return (
    date.getUTCFullYear() * 10000 +
    (date.getUTCMonth() + 1) * 100 +
    date.getUTCDate()
  );
}

function toIsoTimestamp(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as any).toDate === 'function') {
    return (value as any).toDate().toISOString();
  }
  if (typeof value === 'string' && value) {
    return value;
  }
  return new Date().toISOString();
}

function mapDocToReport(snap: QueryDocumentSnapshot<DocumentData>): CommunityReport {
  const data = snap.data();
  const moderationStatus: ModerationStatus =
    data.moderationStatus === 'approved' || data.moderationStatus === 'removed'
      ? data.moderationStatus
      : 'visible';
  return {
    id: snap.id,
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Anonymous defender'),
    isAnonymous: Boolean(data.isAnonymous),
    title: String(data.title || ''),
    scamType: (VALID_SCAM_TYPES.has(data.scamType) ? data.scamType : 'unknown') as ScamTypeValue,
    description: String(data.description || ''),
    redFlags: typeof data.redFlags === 'string' && data.redFlags ? data.redFlags : undefined,
    actionTaken: typeof data.actionTaken === 'string' && data.actionTaken ? data.actionTaken : undefined,
    moneyLost: data.moneyLost === 'yes' || data.moneyLost === 'almost' ? data.moneyLost : 'no',
    helpfulCount: typeof data.helpfulCount === 'number' ? data.helpfulCount : 0,
    flagCount: typeof data.flagCount === 'number' ? data.flagCount : 0,
    moderationStatus,
    dayNum: typeof data.dayNum === 'number' ? data.dayNum : getUtcDayNum(),
    createdAt: toIsoTimestamp(data.createdAt),
  };
}

export function isReportVisibleInFeed(report: CommunityReport): boolean {
  if (report.moderationStatus === 'removed') return false;
  if (report.moderationStatus === 'approved') return true;
  return (report.flagCount || 0) < HIDDEN_FLAG_THRESHOLD;
}

export interface CommunityFeedPageResult {
  reports: CommunityReport[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export interface UserCommunityMeta {
  votedReportIds: Set<string>;
  flaggedReportIds: Set<string>;
  todayReportCount: number;
}

export async function fetchCommunityFeedPage(params: {
  uid: string;
  scamType: 'all' | ScamTypeValue;
  sortBy: CommunitySortOption;
  cursor: QueryDocumentSnapshot<DocumentData> | null;
  demoOffset?: number;
}): Promise<CommunityFeedPageResult> {
  const { uid, scamType, sortBy, cursor, demoOffset = 0 } = params;

  if (!isRealFirebaseUser(uid)) {
    const store = readDemoCommunityStore();
    const visible = (store.reports as CommunityReport[])
      .filter((r) => isReportVisibleInFeed(r))
      .filter((r) => scamType === 'all' || r.scamType === scamType)
      .sort((a, b) => {
        if (sortBy === 'helpful') {
          if (b.helpfulCount !== a.helpfulCount) return b.helpfulCount - a.helpfulCount;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    const slice = visible.slice(demoOffset, demoOffset + COMMUNITY_PAGE_SIZE);
    return {
      reports: slice,
      nextCursor: null,
      hasMore: demoOffset + COMMUNITY_PAGE_SIZE < visible.length,
    };
  }

  const orderField = sortBy === 'helpful' ? 'helpfulCount' : 'createdAt';
  const batchLimit = scamType === 'all' ? 14 : 25;
  const maxFetchRounds = 5;

  const collected: CommunityReport[] = [];
  let activeCursor = cursor;
  let reachedEnd = false;

  try {
    for (let round = 0; round < maxFetchRounds; round++) {
      const constraints = activeCursor
        ? [orderBy(orderField, 'desc'), startAfter(activeCursor), limit(batchLimit)]
        : [orderBy(orderField, 'desc'), limit(batchLimit)];

      const snap = await getDocs(query(collection(db, 'communityReports'), ...constraints));
      if (snap.empty) {
        reachedEnd = true;
        break;
      }

      for (let i = 0; i < snap.docs.length; i++) {
        const docSnap = snap.docs[i];
        activeCursor = docSnap;
        const mapped = mapDocToReport(docSnap);
        if (!isReportVisibleInFeed(mapped)) continue;
        if (scamType !== 'all' && mapped.scamType !== scamType) continue;

        collected.push(mapped);
        if (collected.length === COMMUNITY_PAGE_SIZE) {
          const remainingInSnap = snap.docs.slice(i + 1).some((d) => {
            const candidate = mapDocToReport(d);
            return (
              isReportVisibleInFeed(candidate) &&
              (scamType === 'all' || candidate.scamType === scamType)
            );
          });
          const hasMoreDocs = snap.docs.length === batchLimit || remainingInSnap;
          return {
            reports: collected,
            nextCursor: activeCursor,
            hasMore: hasMoreDocs,
          };
        }
      }

      if (snap.docs.length < batchLimit) {
        reachedEnd = true;
        break;
      }
    }

    return {
      reports: collected,
      nextCursor: activeCursor,
      hasMore: !reachedEnd && collected.length >= COMMUNITY_PAGE_SIZE,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'communityReports');
  }
}

export async function fetchUserCommunityMeta(uid: string): Promise<UserCommunityMeta> {
  const dayNum = getUtcDayNum();

  if (!isRealFirebaseUser(uid)) {
    const store = readDemoCommunityStore();
    return {
      votedReportIds: new Set(store.votedIds),
      flaggedReportIds: new Set(store.flaggedIds),
      todayReportCount: store.dailyCounts[String(dayNum)] || 0,
    };
  }

  try {
    const limitDocId = `${uid}_${dayNum}`;
    const [votesSnap, flagsSnap, limitSnap] = await Promise.all([
      getDocs(query(collection(db, 'communityReportVotes'), where('userId', '==', uid), limit(300))),
      getDocs(query(collection(db, 'communityReportFlags'), where('userId', '==', uid), limit(300))),
      getDoc(doc(db, 'communityReportLimits', limitDocId)),
    ]);

    const votedReportIds = new Set<string>();
    votesSnap.forEach((d) => {
      const reportId = d.data()?.reportId;
      if (typeof reportId === 'string' && reportId) votedReportIds.add(reportId);
    });

    const flaggedReportIds = new Set<string>();
    flagsSnap.forEach((d) => {
      const reportId = d.data()?.reportId;
      if (typeof reportId === 'string' && reportId) flaggedReportIds.add(reportId);
    });

    const todayReportCount =
      limitSnap.exists() && typeof limitSnap.data()?.count === 'number'
        ? limitSnap.data().count
        : 0;

    return {
      votedReportIds,
      flaggedReportIds,
      todayReportCount,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'communityReportVotes/communityReportFlags/communityReportLimits');
  }
}

export async function createCommunityReport(params: {
  uid: string;
  displayName: string;
  input: CreateCommunityReportInput;
}): Promise<{ report: CommunityReport; todayCount: number }> {
  const { uid, displayName, input } = params;

  const title = input.title.trim();
  const description = input.description.trim();
  const redFlags = input.redFlags?.trim() || '';
  const actionTaken = input.actionTaken?.trim() || '';

  if (!title || title.length > TITLE_MAX_LENGTH) {
    throw new Error(`Title is required and must be ${TITLE_MAX_LENGTH} characters or less.`);
  }
  if (!VALID_SCAM_TYPES.has(input.scamType)) {
    throw new Error('Please choose a valid scam type.');
  }
  if (!description || description.length > DESCRIPTION_MAX_LENGTH) {
    throw new Error(`Description is required and must be ${DESCRIPTION_MAX_LENGTH} characters or less.`);
  }
  if (redFlags.length > OPTIONAL_FIELD_MAX_LENGTH) {
    throw new Error(`Red flags must be ${OPTIONAL_FIELD_MAX_LENGTH} characters or less.`);
  }
  if (actionTaken.length > OPTIONAL_FIELD_MAX_LENGTH) {
    throw new Error(`What you did must be ${OPTIONAL_FIELD_MAX_LENGTH} characters or less.`);
  }
  if (!['yes', 'no', 'almost'].includes(input.moneyLost)) {
    throw new Error('Please indicate whether money was lost.');
  }

  const authorName = input.isAnonymous
    ? 'Anonymous defender'
    : (displayName.trim() || 'Defender').slice(0, 100);
  const dayNum = getUtcDayNum();

  if (!isRealFirebaseUser(uid)) {
    const store = readDemoCommunityStore();
    const currentCount = store.dailyCounts[String(dayNum)] || 0;
    if (currentCount >= MAX_DAILY_REPORTS) {
      throw new Error(`Daily limit reached (${MAX_DAILY_REPORTS} reports per day). Please try again tomorrow.`);
    }

    const newReport: CommunityReport = {
      id: `demo-report-${Date.now()}`,
      authorId: uid,
      authorName,
      isAnonymous: input.isAnonymous,
      title,
      scamType: input.scamType,
      description,
      ...(redFlags ? { redFlags } : {}),
      ...(actionTaken ? { actionTaken } : {}),
      moneyLost: input.moneyLost,
      helpfulCount: 0,
      flagCount: 0,
      moderationStatus: 'visible',
      dayNum,
      createdAt: new Date().toISOString(),
    };

    const nextCount = currentCount + 1;
    writeDemoCommunityStore({
      ...store,
      reports: [newReport, ...store.reports],
      dailyCounts: { ...store.dailyCounts, [String(dayNum)]: nextCount },
    });

    return { report: newReport, todayCount: nextCount };
  }

  const limitRef = doc(db, 'communityReportLimits', `${uid}_${dayNum}`);
  let currentCount = 0;
  try {
    const limitSnap = await getDoc(limitRef);
    currentCount =
      limitSnap.exists() && typeof limitSnap.data()?.count === 'number'
        ? limitSnap.data().count
        : 0;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `communityReportLimits/${uid}_${dayNum}`);
  }

  if (currentCount >= MAX_DAILY_REPORTS) {
    throw new Error(`Daily limit reached (${MAX_DAILY_REPORTS} reports per day). Please try again tomorrow.`);
  }

  const reportRef = doc(collection(db, 'communityReports'));
  const reportPayload: Record<string, any> = {
    authorId: uid,
    authorName,
    isAnonymous: input.isAnonymous,
    title,
    scamType: input.scamType,
    description,
    moneyLost: input.moneyLost,
    helpfulCount: 0,
    flagCount: 0,
    moderationStatus: 'visible',
    dayNum,
    createdAt: serverTimestamp(),
  };
  if (redFlags) reportPayload.redFlags = redFlags;
  if (actionTaken) reportPayload.actionTaken = actionTaken;

  const batch = writeBatch(db);
  batch.set(reportRef, reportPayload);

  if (currentCount === 0) {
    batch.set(limitRef, {
      userId: uid,
      dayNum,
      count: 1,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(limitRef, {
      count: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `communityReports/${reportRef.id}`);
  }

  const createdReport: CommunityReport = {
    id: reportRef.id,
    authorId: uid,
    authorName,
    isAnonymous: input.isAnonymous,
    title,
    scamType: input.scamType,
    description,
    ...(redFlags ? { redFlags } : {}),
    ...(actionTaken ? { actionTaken } : {}),
    moneyLost: input.moneyLost,
    helpfulCount: 0,
    flagCount: 0,
    moderationStatus: 'visible',
    dayNum,
    createdAt: new Date().toISOString(),
  };

  return { report: createdReport, todayCount: currentCount + 1 };
}

export async function toggleHelpfulVote(params: {
  uid: string;
  reportId: string;
  currentlyVoted: boolean;
}): Promise<{ voted: boolean; delta: number }> {
  const { uid, reportId, currentlyVoted } = params;
  const delta = currentlyVoted ? -1 : 1;

  if (!isRealFirebaseUser(uid)) {
    const store = readDemoCommunityStore();
    const nextVoted = !currentlyVoted;
    const votedIds = nextVoted
      ? Array.from(new Set([...store.votedIds, reportId]))
      : store.votedIds.filter((id) => id !== reportId);

    const reports = store.reports.map((r) =>
      r.id === reportId
        ? { ...r, helpfulCount: Math.max(0, (r.helpfulCount || 0) + delta) }
        : r
    );

    writeDemoCommunityStore({ ...store, votedIds, reports });
    return { voted: nextVoted, delta };
  }

  const reportRef = doc(db, 'communityReports', reportId);
  const voteRef = doc(db, 'communityReportVotes', `${reportId}_${uid}`);
  const batch = writeBatch(db);

  if (currentlyVoted) {
    batch.delete(voteRef);
    batch.update(reportRef, { helpfulCount: increment(-1) });
  } else {
    batch.set(voteRef, {
      reportId,
      userId: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(reportRef, { helpfulCount: increment(1) });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `communityReportVotes/${reportId}_${uid}`);
  }

  return { voted: !currentlyVoted, delta };
}

export async function flagCommunityReport(params: {
  uid: string;
  reportId: string;
  reason: string;
}): Promise<void> {
  const { uid, reportId, reason } = params;
  const trimmedReason = reason.trim();

  if (!trimmedReason || trimmedReason.length > FLAG_REASON_MAX_LENGTH) {
    throw new Error(`Please provide a reason (${FLAG_REASON_MAX_LENGTH} characters or less).`);
  }

  if (!isRealFirebaseUser(uid)) {
    const store = readDemoCommunityStore();
    if (store.flaggedIds.includes(reportId)) {
      throw new Error('You have already flagged this report.');
    }
    const reports = store.reports.map((r) =>
      r.id === reportId ? { ...r, flagCount: (r.flagCount || 0) + 1 } : r
    );
    writeDemoCommunityStore({
      ...store,
      flaggedIds: [...store.flaggedIds, reportId],
      reports,
    });
    return;
  }

  const reportRef = doc(db, 'communityReports', reportId);
  const flagRef = doc(db, 'communityReportFlags', `${reportId}_${uid}`);
  const batch = writeBatch(db);

  batch.set(flagRef, {
    reportId,
    userId: uid,
    reason: trimmedReason,
    createdAt: serverTimestamp(),
  });
  batch.update(reportRef, { flagCount: increment(1) });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `communityReportFlags/${reportId}_${uid}`);
  }
}

export async function deleteCommunityReport(params: {
  uid: string;
  reportId: string;
  isAdmin?: boolean;
}): Promise<void> {
  const { uid, reportId, isAdmin = false } = params;

  if (!isRealFirebaseUser(uid)) {
    const store = readDemoCommunityStore();
    writeDemoCommunityStore({
      ...store,
      reports: store.reports.filter((r) => r.id !== reportId),
      votedIds: store.votedIds.filter((id) => id !== reportId),
      flaggedIds: store.flaggedIds.filter((id) => id !== reportId),
    });
    return;
  }

  try {
    if (isAdmin) {
      const flagsSnap = await getDocs(
        query(collection(db, 'communityReportFlags'), where('reportId', '==', reportId), limit(100))
      );
      if (!flagsSnap.empty) {
        const batch = writeBatch(db);
        flagsSnap.docs.forEach((flagDoc) => batch.delete(flagDoc.ref));
        batch.delete(doc(db, 'communityReports', reportId));
        await batch.commit();
        return;
      }
    }
    await deleteDoc(doc(db, 'communityReports', reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `communityReports/${reportId}`);
  }
}

export async function checkUserIsAdmin(uid: string): Promise<boolean> {
  if (!uid || !isRealFirebaseUser(uid)) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export interface FlaggedReportModerationItem {
  report: CommunityReport;
  flags: CommunityFlagDetail[];
}

export async function fetchFlaggedReportsForModeration(
  uid: string
): Promise<FlaggedReportModerationItem[]> {
  if (!uid || !isRealFirebaseUser(uid)) return [];
  const isAdmin = await checkUserIsAdmin(uid);
  if (!isAdmin) return [];

  try {
    const reportsSnap = await getDocs(
      query(
        collection(db, 'communityReports'),
        where('flagCount', '>=', HIDDEN_FLAG_THRESHOLD),
        orderBy('flagCount', 'desc'),
        limit(50)
      )
    );

    const items = await Promise.all(
      reportsSnap.docs.map(async (reportDoc) => {
        const report = mapDocToReport(reportDoc);
        const flagsSnap = await getDocs(
          query(
            collection(db, 'communityReportFlags'),
            where('reportId', '==', report.id),
            limit(50)
          )
        );
        const flags: CommunityFlagDetail[] = flagsSnap.docs
          .map((flagDoc) => {
            const d = flagDoc.data();
            return {
              id: flagDoc.id,
              reportId: String(d.reportId || report.id),
              userId: String(d.userId || ''),
              reason: String(d.reason || ''),
              createdAt: toIsoTimestamp(d.createdAt),
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        return { report, flags };
      })
    );

    const statusOrder: Record<ModerationStatus, number> = {
      visible: 0,
      approved: 1,
      removed: 2,
    };

    return items.sort((a, b) => {
      const statusA = statusOrder[a.report.moderationStatus || 'visible'];
      const statusB = statusOrder[b.report.moderationStatus || 'visible'];
      if (statusA !== statusB) return statusA - statusB;
      return b.report.flagCount - a.report.flagCount;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'communityReports/communityReportFlags');
  }
}

export async function moderateCommunityReport(params: {
  uid: string;
  reportId: string;
  status: 'approved' | 'removed';
}): Promise<void> {
  const { uid, reportId, status } = params;
  if (!uid || !isRealFirebaseUser(uid)) return;

  try {
    await updateDoc(doc(db, 'communityReports', reportId), {
      moderationStatus: status,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `communityReports/${reportId}`);
  }
}
