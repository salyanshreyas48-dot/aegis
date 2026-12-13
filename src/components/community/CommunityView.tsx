/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import {
  ShieldAlert,
  ShieldCheck,
  Plus,
  ThumbsUp,
  Flag,
  Trash2,
  BookOpen,
  Calendar,
  User as UserIcon,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  Lock,
  X,
  MessageSquareWarning,
  RefreshCw,
} from 'lucide-react';
import { PageHeader } from '../layout/PageHeader';
import {
  COMMUNITY_PAGE_SIZE,
  DESCRIPTION_MAX_LENGTH,
  FLAG_REASONS,
  FLAG_REASON_MAX_LENGTH,
  HIDDEN_FLAG_THRESHOLD,
  MAX_DAILY_REPORTS,
  OPTIONAL_FIELD_MAX_LENGTH,
  SCAM_TYPE_OPTIONS,
  TITLE_MAX_LENGTH,
  getScamTypeLabel,
  type CommunityReport,
  type CommunitySortOption,
  type MoneyLostOption,
  type ScamTypeValue,
} from '../../types/community';
import {
  checkUserIsAdmin,
  createCommunityReport,
  deleteCommunityReport,
  fetchCommunityFeedPage,
  fetchFlaggedReportsForModeration,
  fetchUserCommunityMeta,
  flagCommunityReport,
  isReportVisibleInFeed,
  moderateCommunityReport,
  toggleHelpfulVote,
  type FlaggedReportModerationItem,
} from '../../services/communityService';
import { EmptyStateCard, ErrorStateCard } from '../common/StateFeedback';

interface CommunityViewProps {
  user: { uid: string; displayName?: string | null };
  userCategory: 'student' | 'senior';
  modules: any[];
  onLearnScamModule: (scamType: string) => void;
  onShowToast?: (type: 'success' | 'error', text: string) => void;
  onNavigate?: (view: string) => void;
}

function formatReportDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Recently';
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

function getFriendlyError(err: unknown, fallback: string): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Action blocked by security rules or rate limit. Please verify your input and try again.';
        }
        return parsed.error;
      }
    } catch {
      // non-JSON error message
    }
    return err.message || fallback;
  }
  return fallback;
}

const MONEY_LOST_BADGES: Record<
  MoneyLostOption,
  { label: string; textClass: string }
> = {
  no: {
    label: 'No money lost',
    textClass: 'text-emerald-700 dark:text-emerald-300',
  },
  almost: {
    label: 'Almost lost money',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  yes: {
    label: 'Money lost',
    textClass: 'text-rose-700 dark:text-rose-300',
  },
};

export const CommunityView: React.FC<CommunityViewProps> = ({
  user,
  userCategory,
  modules,
  onLearnScamModule,
  onShowToast,
  onNavigate,
}) => {
  const isSenior = userCategory === 'senior';
  const uid = user?.uid || '';
  const displayName = user?.displayName || 'Defender';

  const [scamFilter, setScamFilter] = useState<'all' | ScamTypeValue>('all');
  const [sortBy, setSortBy] = useState<CommunitySortOption>('newest');

  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [nextCursor, setNextCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [feedLoading, setFeedLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [todayReportCount, setTodayReportCount] = useState(0);

  // Report form state
  const [formOpen, setFormOpen] = useState(false);
  const [showOptionalSeniorFields, setShowOptionalSeniorFields] = useState(false);
  const [title, setTitle] = useState('');
  const [scamType, setScamType] = useState<ScamTypeValue>('phishing');
  const [description, setDescription] = useState('');
  const [redFlags, setRedFlags] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [moneyLost, setMoneyLost] = useState<MoneyLostOption>('no');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Per-card interaction states
  const [votingIds, setVotingIds] = useState<Set<string>>(new Set());
  const [flagTargetId, setFlagTargetId] = useState<string | null>(null);
  const [selectedFlagReason, setSelectedFlagReason] = useState<string>(FLAG_REASONS[0]);
  const [customFlagReason, setCustomFlagReason] = useState('');
  const [flagSubmitting, setFlagSubmitting] = useState(false);
  const [flagError, setFlagError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Admin moderation state (hidden from non-admins)
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState<'feed' | 'moderation'>('feed');
  const [moderationItems, setModerationItems] = useState<FlaggedReportModerationItem[]>([]);
  const [moderationLoading, setModerationLoading] = useState(false);
  const [moderationError, setModerationError] = useState<string | null>(null);
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [modConfirmDeleteId, setModConfirmDeleteId] = useState<string | null>(null);

  const fetchNonceRef = useRef(0);

  const moduleByScamType = useMemo(() => {
    const map = new Map<string, any>();
    for (const mod of modules || []) {
      if (mod?.scamType) map.set(mod.scamType, mod);
    }
    return map;
  }, [modules]);

  const loadInitialFeed = useCallback(async () => {
    if (!uid) return;
    const currentNonce = ++fetchNonceRef.current;
    setFeedLoading(true);
    setFeedError(null);

    try {
      const [pageResult, meta] = await Promise.all([
        fetchCommunityFeedPage({
          uid,
          scamType: scamFilter,
          sortBy,
          cursor: null,
          demoOffset: 0,
        }),
        fetchUserCommunityMeta(uid),
      ]);

      if (currentNonce !== fetchNonceRef.current) return;

      setReports(pageResult.reports);
      setNextCursor(pageResult.nextCursor);
      setHasMore(pageResult.hasMore);
      setVotedIds(meta.votedReportIds);
      setFlaggedIds(meta.flaggedReportIds);
      setTodayReportCount(meta.todayReportCount);
    } catch (err) {
      if (currentNonce !== fetchNonceRef.current) return;
      setFeedError(getFriendlyError(err, 'Unable to load community reports. Please try again.'));
    } finally {
      if (currentNonce === fetchNonceRef.current) {
        setFeedLoading(false);
      }
    }
  }, [uid, scamFilter, sortBy]);

  useEffect(() => {
    loadInitialFeed();
  }, [loadInitialFeed]);

  const loadModerationQueue = useCallback(async () => {
    if (!uid) return;
    setModerationLoading(true);
    setModerationError(null);
    try {
      const items = await fetchFlaggedReportsForModeration(uid);
      setModerationItems(items);
    } catch (err) {
      setModerationError(getFriendlyError(err, 'Unable to load flagged reports.'));
    } finally {
      setModerationLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    let cancelled = false;
    setIsAdmin(false);
    setActiveTab('feed');
    setModerationItems([]);
    setModerationError(null);

    if (!uid) return;

    checkUserIsAdmin(uid).then((admin) => {
      if (cancelled) return;
      setIsAdmin(admin);
      if (admin) {
        loadModerationQueue();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [uid, loadModerationQueue]);

  const handleLoadMore = async () => {
    if (!uid || loadingMore || !hasMore) return;
    setLoadingMore(true);
    setFeedError(null);

    try {
      const pageResult = await fetchCommunityFeedPage({
        uid,
        scamType: scamFilter,
        sortBy,
        cursor: nextCursor,
        demoOffset: reports.length,
      });

      setReports((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const incoming = pageResult.reports.filter((r) => !existingIds.has(r.id));
        return [...prev, ...incoming];
      });
      setNextCursor(pageResult.nextCursor);
      setHasMore(pageResult.hasMore);
    } catch (err) {
      setFeedError(getFriendlyError(err, 'Failed to load more reports.'));
    } finally {
      setLoadingMore(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setScamType('phishing');
    setDescription('');
    setRedFlags('');
    setActionTaken('');
    setMoneyLost('no');
    setIsAnonymous(false);
    setShowOptionalSeniorFields(false);
    setFormError(null);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setFormSuccess(null);

    if (todayReportCount >= MAX_DAILY_REPORTS) {
      setFormError(`Daily limit reached (${MAX_DAILY_REPORTS} reports per day). Please try again tomorrow.`);
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const trimmedRedFlags = redFlags.trim();
    const trimmedActionTaken = actionTaken.trim();

    if (!trimmedTitle) {
      setFormError('Please enter a short title describing the scam.');
      return;
    }
    if (trimmedTitle.length > TITLE_MAX_LENGTH) {
      setFormError(`Title must be ${TITLE_MAX_LENGTH} characters or less.`);
      return;
    }
    if (!trimmedDescription) {
      setFormError('Please describe how the scam happened.');
      return;
    }
    if (trimmedDescription.length > DESCRIPTION_MAX_LENGTH) {
      setFormError(`Description must be ${DESCRIPTION_MAX_LENGTH} characters or less.`);
      return;
    }
    if (trimmedRedFlags.length > OPTIONAL_FIELD_MAX_LENGTH) {
      setFormError(`Red flags must be ${OPTIONAL_FIELD_MAX_LENGTH} characters or less.`);
      return;
    }
    if (trimmedActionTaken.length > OPTIONAL_FIELD_MAX_LENGTH) {
      setFormError(`"What you did" must be ${OPTIONAL_FIELD_MAX_LENGTH} characters or less.`);
      return;
    }

    setSubmitting(true);
    try {
      const result = await createCommunityReport({
        uid,
        displayName,
        input: {
          title: trimmedTitle,
          scamType,
          description: trimmedDescription,
          redFlags: trimmedRedFlags || undefined,
          actionTaken: trimmedActionTaken || undefined,
          moneyLost,
          isAnonymous,
        },
      });

      setTodayReportCount(result.todayCount);
      setFormSuccess('Thank you! Your scam report has been shared with the community.');
      onShowToast?.('success', 'Community report posted.');
      resetForm();
      setFormOpen(false);

      if (scamFilter !== 'all' && scamFilter !== result.report.scamType) {
        setScamFilter('all');
      } else {
        setReports((prev) => [result.report, ...prev]);
      }
    } catch (err) {
      const message = getFriendlyError(err, 'Could not submit your report. Please try again.');
      setFormError(message);
      onShowToast?.('error', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleHelpful = async (report: CommunityReport) => {
    if (!uid || votingIds.has(report.id)) return;
    const currentlyVoted = votedIds.has(report.id);

    setVotingIds((prev) => new Set(prev).add(report.id));
    try {
      const { voted, delta } = await toggleHelpfulVote({
        uid,
        reportId: report.id,
        currentlyVoted,
      });

      setVotedIds((prev) => {
        const next = new Set(prev);
        if (voted) next.add(report.id);
        else next.delete(report.id);
        return next;
      });

      setReports((prev) =>
        prev.map((item) =>
          item.id === report.id
            ? { ...item, helpfulCount: Math.max(0, item.helpfulCount + delta) }
            : item
        )
      );
    } catch (err) {
      onShowToast?.('error', getFriendlyError(err, 'Could not update vote. Please try again.'));
    } finally {
      setVotingIds((prev) => {
        const next = new Set(prev);
        next.delete(report.id);
        return next;
      });
    }
  };

  const openFlagPicker = (reportId: string) => {
    setFlagTargetId(reportId);
    setSelectedFlagReason(FLAG_REASONS[0]);
    setCustomFlagReason('');
    setFlagError(null);
  };

  const handleConfirmFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !flagTargetId || flagSubmitting) return;

    const reasonText =
      selectedFlagReason === '__custom__' ? customFlagReason.trim() : selectedFlagReason;

    if (!reasonText) {
      setFlagError('Please select or enter a reason for flagging this report.');
      return;
    }
    if (reasonText.length > FLAG_REASON_MAX_LENGTH) {
      setFlagError(`Reason must be ${FLAG_REASON_MAX_LENGTH} characters or less.`);
      return;
    }

    setFlagSubmitting(true);
    setFlagError(null);

    try {
      await flagCommunityReport({
        uid,
        reportId: flagTargetId,
        reason: reasonText,
      });

      setFlaggedIds((prev) => new Set(prev).add(flagTargetId));
      setReports((prev) =>
        prev
          .map((item) =>
            item.id === flagTargetId
              ? { ...item, flagCount: item.flagCount + 1 }
              : item
          )
          .filter((item) => isReportVisibleInFeed(item))
      );

      onShowToast?.('success', 'Report flagged for review.');
      setFlagTargetId(null);
    } catch (err) {
      setFlagError(getFriendlyError(err, 'Could not submit flag. Please try again.'));
    } finally {
      setFlagSubmitting(false);
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    if (!uid || deletingId) return;
    setDeletingId(reportId);
    try {
      await deleteCommunityReport({ uid, reportId, isAdmin });
      setReports((prev) => prev.filter((item) => item.id !== reportId));
      setModerationItems((prev) => prev.filter((item) => item.report.id !== reportId));
      setConfirmDeleteId(null);
      setModConfirmDeleteId(null);
      onShowToast?.('success', 'Report deleted.');
    } catch (err) {
      onShowToast?.('error', getFriendlyError(err, 'Could not delete report.'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleModerateReport = async (reportId: string, status: 'approved' | 'removed') => {
    if (!uid || !isAdmin || moderatingId) return;
    setModeratingId(reportId);
    try {
      await moderateCommunityReport({ uid, reportId, status });
      setModerationItems((prev) =>
        prev.map((item) =>
          item.report.id === reportId
            ? { ...item, report: { ...item.report, moderationStatus: status } }
            : item
        )
      );
      if (status === 'removed') {
        setReports((prev) => prev.filter((item) => item.id !== reportId));
      } else {
        loadInitialFeed();
      }
      onShowToast?.(
        'success',
        status === 'approved'
          ? 'Report approved and visible in the community feed.'
          : 'Report removed and hidden from all users.'
      );
    } catch (err) {
      onShowToast?.('error', getFriendlyError(err, 'Could not update moderation status.'));
    } finally {
      setModeratingId(null);
    }
  };

  const pendingModerationCount = useMemo(
    () =>
      moderationItems.filter(
        (item) => (item.report.moderationStatus || 'visible') === 'visible'
      ).length,
    [moderationItems]
  );

  const remainingToday = Math.max(0, MAX_DAILY_REPORTS - todayReportCount);
  const controlHeight = isSenior ? 'min-h-[50px]' : 'min-h-[44px]';
  const bodyText = isSenior ? 'text-base leading-relaxed' : 'text-sm leading-relaxed';
  const labelText = isSenior ? 'text-base font-semibold' : 'text-sm font-semibold';

  return (
    <div className="aegis-fade-in space-y-6 pb-16">
      <PageHeader
        patterned
        isSenior={isSenior}
        icon={<MessageSquareWarning className="w-5 h-5" />}
        eyebrow={`Community Defense Feed · ${remainingToday} of ${MAX_DAILY_REPORTS} daily reports remaining`}
        title="Community Scam Reports"
        description="Read real scam attempts reported by fellow defenders and share what you spotted to help protect others."
        actions={
          <button
            type="button"
            onClick={() => {
              setFormSuccess(null);
              setFormError(null);
              setFormOpen((prev) => !prev);
            }}
            className={`${isSenior ? 'min-h-[54px] px-6 text-base' : 'min-h-[44px] px-5 text-sm'} rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold shadow-xs inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap`}
          >
            {formOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{formOpen ? 'Close Form' : 'Report a Scam'}</span>
          </button>
        }
      />

      {/* Admin-only Tab Bar (hidden from everyone else) */}
      {isAdmin && (
        <div
          role="tablist"
          aria-label="Community views"
          className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'feed'}
            onClick={() => setActiveTab('feed')}
            className={`${isSenior ? 'min-h-[44px] px-4 text-base' : 'min-h-[38px] px-3.5 text-xs'} rounded-lg font-bold transition-colors cursor-pointer ${
              activeTab === 'feed'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Community Feed
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'moderation'}
            onClick={() => {
              setActiveTab('moderation');
              loadModerationQueue();
            }}
            className={`${isSenior ? 'min-h-[44px] px-4 text-base' : 'min-h-[38px] px-3.5 text-xs'} rounded-lg font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'moderation'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Moderation</span>
            {pendingModerationCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[11px] font-extrabold tabular-nums">
                {pendingModerationCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Admin Moderation Queue */}
      {isAdmin && activeTab === 'moderation' ? (
        <section aria-label="Moderation queue" className="space-y-4">
          <div className="aegis-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={`${isSenior ? 'text-xl' : 'text-base'} font-extrabold text-slate-900 dark:text-slate-100`}>
                Flagged Reports ({HIDDEN_FLAG_THRESHOLD}+ Flags)
              </h2>
              <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-600 dark:text-slate-400`}>
                Approve legitimate reports to restore feed visibility, remove unsafe posts, or permanently delete them.
              </p>
            </div>
            <button
              type="button"
              disabled={moderationLoading}
              onClick={loadModerationQueue}
              className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[40px] px-3.5 text-xs'} rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${moderationLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {moderationLoading ? (
            <div className="aegis-card p-8 flex items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
              <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
              <span className={bodyText}>Loading flagged reports...</span>
            </div>
          ) : moderationError ? (
            <ErrorStateCard
              title="Could not load moderation queue"
              message={moderationError}
              onRetry={loadModerationQueue}
              retrying={moderationLoading}
              isSenior={isSenior}
            />
          ) : moderationItems.length === 0 ? (
            <EmptyStateCard
              icon={<ShieldCheck className="w-6 h-6" />}
              title="No flagged reports"
              description={`No community reports currently have ${HIDDEN_FLAG_THRESHOLD} or more flags.`}
              isSenior={isSenior}
            />
          ) : (
            <div className="space-y-4">
              {moderationItems.map(({ report, flags }) => {
                const status = report.moderationStatus || 'visible';
                const isBusy = moderatingId === report.id || deletingId === report.id;
                const isConfirmingDel = modConfirmDeleteId === report.id;

                return (
                  <article key={report.id} className="aegis-card p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold tabular-nums inline-flex items-center gap-1">
                          <Flag className="w-3.5 h-3.5" />
                          <span>{report.flagCount} flags</span>
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-bold ${
                            status === 'approved'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : status === 'removed'
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {status === 'approved'
                            ? 'Approved (Visible)'
                            : status === 'removed'
                              ? 'Removed (Hidden)'
                              : 'Pending Review'}
                        </span>
                        <span className="font-semibold text-sky-700 dark:text-sky-300">
                          {getScamTypeLabel(report.scamType)}
                        </span>
                      </div>

                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                        {!report.isAnonymous && report.authorId ? (
                          <a
                            href={`/profile/${encodeURIComponent(report.authorId)}`}
                            onClick={(e) => {
                              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                                e.preventDefault();
                                onNavigate?.(`profile/${report.authorId}`);
                              }
                            }}
                            className={`${isSenior ? 'min-h-[48px]' : 'min-h-[44px]'} px-2 py-1.5 -ml-2 rounded-xl inline-flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-300 underline decoration-sky-300 dark:decoration-sky-700 underline-offset-2 hover:bg-sky-50 dark:hover:bg-sky-950/40 active:bg-sky-100 dark:active:bg-sky-900/50 transition-colors cursor-pointer touch-manipulation`}
                          >
                            <UserIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{report.authorName}</span>
                          </a>
                        ) : (
                          <span>{report.authorName}</span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatReportDate(report.createdAt)}</span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className={`${isSenior ? 'text-xl' : 'text-lg'} font-extrabold text-slate-900 dark:text-slate-100 break-words`}>
                        {report.title}
                      </h3>
                      <p className={`${bodyText} text-slate-700 dark:text-slate-300 whitespace-pre-line break-words`}>
                        {report.description}
                      </p>
                    </div>

                    {/* Flag Reasons */}
                    <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60 space-y-2">
                      <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                        Flag Reasons ({flags.length})
                      </p>
                      {flags.length === 0 ? (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          No detailed flag notes found.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {flags.map((flagItem) => (
                            <li
                              key={flagItem.id}
                              className="text-xs text-slate-700 dark:text-slate-200 flex items-start justify-between gap-3"
                            >
                              <span className="break-words">• {flagItem.reason}</span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                                {formatReportDate(flagItem.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Moderation Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={isBusy || status === 'approved'}
                        onClick={() => handleModerateReport(report.id, 'approved')}
                        className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[40px] px-3.5 text-xs'} rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer`}
                      >
                        {moderatingId === report.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>Approve</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy || status === 'removed'}
                        onClick={() => handleModerateReport(report.id, 'removed')}
                        className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[40px] px-3.5 text-xs'} rounded-xl font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer`}
                      >
                        {moderatingId === report.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        <span>Remove</span>
                      </button>

                      {!isConfirmingDel ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setModConfirmDeleteId(report.id)}
                          className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[40px] px-3.5 text-xs'} rounded-xl font-semibold border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingId === report.id}
                            onClick={() => handleDeleteReport(report.id)}
                            className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[40px] px-3.5 text-xs'} rounded-xl font-bold bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60`}
                          >
                            {deletingId === report.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>Confirm Delete</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === report.id}
                            onClick={() => setModConfirmDeleteId(null)}
                            className={`${isSenior ? 'min-h-[48px] px-3 text-base' : 'min-h-[40px] px-3 text-xs'} rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors cursor-pointer`}
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>

      {/* Form Success Banner */}
      {formSuccess && (
        <div
          role="status"
          className="aegis-fade-in p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className={bodyText}>{formSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormSuccess(null)}
            aria-label="Dismiss success notice"
            className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Report a Scam Form */}
      {formOpen && (
        <section
          aria-label="Report a scam form"
          className="aegis-card aegis-scale-in p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className={`${isSenior ? 'text-xl' : 'text-lg'} font-extrabold text-slate-900 dark:text-slate-100`}>
                Report a Scam Encounter
              </h2>
              <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-600 dark:text-slate-400 mt-0.5`}>
                {isSenior
                  ? 'Fill in the basic steps below. Extra details are optional.'
                  : 'Share details of a suspicious message, call, or website so the community stays alert.'}
              </p>
            </div>
          </div>

          {/* Mandatory Privacy Notice */}
          <div
            role="note"
            className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-3"
          >
            <Lock className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <p className={`${isSenior ? 'text-base' : 'text-sm'} font-semibold`}>
              Don&apos;t include your own phone number, address, bank or OTP details.
            </p>
          </div>

          {formError && (
            <ErrorStateCard compact message={formError} isSenior={isSenior} />
          )}

          <form onSubmit={handleSubmitReport} className="space-y-5" noValidate>
            {/* Title */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="report-title" className={`${labelText} text-slate-800 dark:text-slate-100`}>
                  {isSenior ? '1. Short title' : 'Title'}{' '}
                  <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {title.length}/{TITLE_MAX_LENGTH}
                </span>
              </div>
              <input
                id="report-title"
                type="text"
                maxLength={TITLE_MAX_LENGTH}
                required
                disabled={submitting}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Fake electricity disconnection SMS asking to call mobile number"
                className={`aegis-input w-full ${controlHeight} px-4 py-2.5 ${bodyText}`}
              />
            </div>

            {/* Scam Type & Money Lost */}
            <div className={`grid grid-cols-1 ${isSenior ? 'gap-5' : 'md:grid-cols-2 gap-5'}`}>
              <div className="space-y-1.5">
                <label htmlFor="report-scam-type" className={`${labelText} block text-slate-800 dark:text-slate-100`}>
                  {isSenior ? '2. Type of scam' : 'Scam Type'}{' '}
                  <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <select
                  id="report-scam-type"
                  disabled={submitting}
                  value={scamType}
                  onChange={(e) => setScamType(e.target.value as ScamTypeValue)}
                  className={`aegis-input w-full ${controlHeight} px-4 py-2.5 ${bodyText}`}
                >
                  {SCAM_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className={`${labelText} block text-slate-800 dark:text-slate-100`}>
                  {isSenior ? '3. Did you lose money?' : 'Did you lose money?'}{' '}
                  <span className="text-rose-500" aria-hidden="true">*</span>
                </span>
                <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Did you lose money?">
                  {(
                    [
                      { value: 'no', label: 'No' },
                      { value: 'almost', label: 'Almost' },
                      { value: 'yes', label: 'Yes' },
                    ] as const
                  ).map((option) => {
                    const selected = moneyLost === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={submitting}
                        onClick={() => setMoneyLost(option.value)}
                        className={`${controlHeight} px-3 rounded-xl font-bold ${isSenior ? 'text-base' : 'text-sm'} border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* How it happened */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="report-description" className={`${labelText} text-slate-800 dark:text-slate-100`}>
                  {isSenior ? '4. What happened?' : 'How it happened'}{' '}
                  <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {description.length}/{DESCRIPTION_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="report-description"
                rows={4}
                maxLength={DESCRIPTION_MAX_LENGTH}
                required
                disabled={submitting}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain how the scammer contacted you and what they asked you to do..."
                className={`aegis-input w-full px-4 py-3 ${bodyText}`}
              />
            </div>

            {/* Optional fields (collapsed behind toggle in Senior mode for a simplified form) */}
            {isSenior && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowOptionalSeniorFields((prev) => !prev)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-base font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  {showOptionalSeniorFields ? (
                    <ChevronUp className="w-5 h-5" />
                  ) : (
                    <ChevronDown className="w-5 h-5" />
                  )}
                  <span>
                    {showOptionalSeniorFields
                      ? 'Hide optional details'
                      : 'Add optional details (red flags or what you did)'}
                  </span>
                </button>
              </div>
            )}

            {(!isSenior || showOptionalSeniorFields) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="report-red-flags" className={`${labelText} text-slate-800 dark:text-slate-100`}>
                      Red flags you noticed <span className="text-slate-500 dark:text-slate-400 font-normal">(optional)</span>
                    </label>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {redFlags.length}/{OPTIONAL_FIELD_MAX_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="report-red-flags"
                    rows={3}
                    maxLength={OPTIONAL_FIELD_MAX_LENGTH}
                    disabled={submitting}
                    value={redFlags}
                    onChange={(e) => setRedFlags(e.target.value)}
                    placeholder="e.g., Urgent 10-minute deadline, misspelled sender domain, asked for OTP..."
                    className={`aegis-input w-full px-4 py-2.5 ${bodyText}`}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="report-action-taken" className={`${labelText} text-slate-800 dark:text-slate-100`}>
                      What you did <span className="text-slate-500 dark:text-slate-400 font-normal">(optional)</span>
                    </label>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {actionTaken.length}/{OPTIONAL_FIELD_MAX_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="report-action-taken"
                    rows={3}
                    maxLength={OPTIONAL_FIELD_MAX_LENGTH}
                    disabled={submitting}
                    value={actionTaken}
                    onChange={(e) => setActionTaken(e.target.value)}
                    placeholder="e.g., Hung up immediately, blocked the number, called bank official helpline..."
                    className={`aegis-input w-full px-4 py-2.5 ${bodyText}`}
                  />
                </div>
              </div>
            )}

            {/* Anonymous toggle */}
            <label
              htmlFor="report-anonymous"
              className={`aegis-panel-muted flex items-start sm:items-center gap-3 p-4 cursor-pointer ${
                isSenior ? 'min-h-[56px]' : 'min-h-[48px]'
              }`}
            >
              <input
                id="report-anonymous"
                type="checkbox"
                checked={isAnonymous}
                disabled={submitting}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-5 h-5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0 mt-0.5 sm:mt-0"
              />
              <div className="space-y-0.5">
                <span className={`${labelText} block text-slate-800 dark:text-slate-100`}>
                  Post anonymously
                </span>
                <span className={`${isSenior ? 'text-sm' : 'text-xs'} block text-slate-600 dark:text-slate-400`}>
                  {isAnonymous
                    ? 'Your name will appear publicly as "Anonymous defender".'
                    : `Your display name "${displayName}" will appear on this report.`}
                </span>
              </div>
            </label>

            {/* Form Submit Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  resetForm();
                  setFormOpen(false);
                }}
                className={`${isSenior ? 'min-h-[50px] px-5 text-base' : 'min-h-[44px] px-4 text-sm'} rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors cursor-pointer`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || remainingToday === 0}
                className={`${isSenior ? 'min-h-[52px] px-6 text-base' : 'min-h-[44px] px-5 text-sm'} rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer`}
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{submitting ? 'Submitting Report...' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filters Bar */}
      <div className="aegis-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <label
            htmlFor="community-scam-filter"
            className={`${isSenior ? 'text-base' : 'text-xs'} font-semibold text-slate-600 dark:text-slate-300 shrink-0`}
          >
            Filter by Scam Type
          </label>
          <select
            id="community-scam-filter"
            value={scamFilter}
            onChange={(e) => setScamFilter(e.target.value as 'all' | ScamTypeValue)}
            className={`aegis-input w-full sm:max-w-xs ${controlHeight} px-3.5 py-2 ${
              isSenior ? 'text-base' : 'text-sm'
            } font-medium`}
          >
            <option value="all">All Scam Types</option>
            {SCAM_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0" role="group" aria-label="Sort community reports">
          <span className={`${isSenior ? 'text-base' : 'text-xs'} font-semibold text-slate-600 dark:text-slate-300 mr-1`}>
            Sort:
          </span>
          {(
            [
              { id: 'newest', label: 'Newest' },
              { id: 'helpful', label: 'Most helpful' },
            ] as const
          ).map((option) => {
            const active = sortBy === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSortBy(option.id)}
                className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[44px] px-3.5 text-xs'} rounded-xl font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feed Content */}
      {feedLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading community reports">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="aegis-card p-6 space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="h-5 w-44 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
              </div>
              <div className="h-6 w-2/3 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-slate-100 dark:bg-slate-800/80" />
                <div className="h-4 w-5/6 rounded bg-slate-100 dark:bg-slate-800/80" />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <div className="h-10 w-52 rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-10 w-36 rounded-xl bg-slate-100 dark:bg-slate-800/80" />
              </div>
            </div>
          ))}
        </div>
      ) : feedError && reports.length === 0 ? (
        <ErrorStateCard
          title="Could not load community reports"
          message={feedError}
          onRetry={loadInitialFeed}
          retrying={feedLoading}
          isSenior={isSenior}
        />
      ) : reports.length === 0 ? (
        <EmptyStateCard
          icon={<ShieldAlert className="w-6 h-6" />}
          title={
            scamFilter === 'all'
              ? 'No scam reports yet'
              : `No reports for "${getScamTypeLabel(scamFilter)}" yet`
          }
          description={
            scamFilter === 'all'
              ? 'Be the first defender to share a scam attempt you encountered so others know what to watch out for.'
              : 'Try viewing all scam types or share a report if you encountered this type of scam.'
          }
          isSenior={isSenior}
          actions={[
            ...(scamFilter !== 'all'
              ? [
                  {
                    label: 'Show All Scam Types',
                    variant: 'secondary' as const,
                    onClick: () => setScamFilter('all'),
                  },
                ]
              : []),
            {
              label: 'Report a Scam',
              variant: 'primary' as const,
              onClick: () => setFormOpen(true),
            },
          ]}
        />
      ) : (
        <div className="space-y-4">
          {feedError && (
            <ErrorStateCard
              compact
              message={feedError}
              onRetry={loadInitialFeed}
              retrying={feedLoading}
              isSenior={isSenior}
            />
          )}

          {reports.map((report) => {
            const isAuthor = report.authorId === uid;
            const hasVoted = votedIds.has(report.id);
            const hasFlagged = flaggedIds.has(report.id);
            const isVoting = votingIds.has(report.id);
            const matchingModule =
              report.scamType !== 'unknown'
                ? moduleByScamType.get(report.scamType)
                : undefined;
            const moneyBadge = MONEY_LOST_BADGES[report.moneyLost] || MONEY_LOST_BADGES.no;
            const isFlagOpen = flagTargetId === report.id;
            const isConfirmingDelete = confirmDeleteId === report.id;

            return (
              <article
                key={report.id}
                className="aegis-card p-5 sm:p-6 space-y-4"
              >
                {/* Card Metadata Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className={`flex flex-wrap items-center gap-2 ${isSenior ? 'text-sm' : 'text-xs'}`}>
                    <span className="font-bold text-sky-700 dark:text-sky-300">
                      {getScamTypeLabel(report.scamType)}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className={`font-semibold ${moneyBadge.textClass}`}>
                      {moneyBadge.label}
                    </span>
                  </div>

                  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${isSenior ? 'text-sm' : 'text-xs'} text-slate-600 dark:text-slate-400`}>
                    {report.isAnonymous || !report.authorId ? (
                      <span className="min-h-[44px] inline-flex items-center gap-1.5 font-medium">
                        <EyeOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>{report.authorName}</span>
                      </span>
                    ) : (
                      <a
                        href={`/profile/${encodeURIComponent(report.authorId)}`}
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            onNavigate?.(`profile/${report.authorId}`);
                          }
                        }}
                        className={`${isSenior ? 'min-h-[48px]' : 'min-h-[44px]'} px-2.5 py-1.5 -ml-2.5 -my-1.5 rounded-xl inline-flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50 active:bg-sky-100 dark:active:bg-sky-900/60 text-left transition-colors cursor-pointer touch-manipulation`}
                        aria-label={`View ${report.authorName}'s public profile`}
                      >
                        <UserIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span className="underline decoration-sky-300 dark:decoration-sky-700 underline-offset-2">
                          {report.authorName}
                        </span>
                        {isAuthor && (
                          <span className="text-sky-600 dark:text-sky-400 font-bold">(You)</span>
                        )}
                      </a>
                    )}

                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>{formatReportDate(report.createdAt)}</span>
                    </span>
                  </div>
                </div>

                {/* Title & Story */}
                <div className="space-y-2">
                  <h3 className={`${isSenior ? 'text-xl' : 'text-lg'} font-extrabold text-slate-900 dark:text-slate-100 break-words`}>
                    {report.title}
                  </h3>
                  <p className={`${bodyText} text-slate-700 dark:text-slate-300 whitespace-pre-line break-words`}>
                    {report.description}
                  </p>
                </div>

                {/* Optional Red Flags & What They Did */}
                {(report.redFlags || report.actionTaken) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {report.redFlags && (
                      <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/60 space-y-1">
                        <p className={`${isSenior ? 'text-sm' : 'text-xs'} font-bold text-amber-800 dark:text-amber-300`}>
                          Red Flags Noticed
                        </p>
                        <p className={`${isSenior ? 'text-base' : 'text-xs'} text-slate-700 dark:text-slate-300 whitespace-pre-line break-words leading-relaxed`}>
                          {report.redFlags}
                        </p>
                      </div>
                    )}

                    {report.actionTaken && (
                      <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/60 space-y-1">
                        <p className={`${isSenior ? 'text-sm' : 'text-xs'} font-bold text-emerald-800 dark:text-emerald-300`}>
                          What They Did
                        </p>
                        <p className={`${isSenior ? 'text-base' : 'text-xs'} text-slate-700 dark:text-slate-300 whitespace-pre-line break-words leading-relaxed`}>
                          {report.actionTaken}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isVoting}
                      aria-pressed={hasVoted}
                      onClick={() => handleToggleHelpful(report)}
                      className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[44px] px-3.5 text-xs'} rounded-xl font-semibold border inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                        hasVoted
                          ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {isVoting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ThumbsUp className={`w-4 h-4 ${hasVoted ? 'fill-sky-600 dark:fill-sky-400' : ''}`} />
                      )}
                      <span>This helped me / I&apos;ve seen this too</span>
                      <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 font-bold tabular-nums">
                        {report.helpfulCount}
                      </span>
                    </button>

                    {matchingModule && (
                      <button
                        type="button"
                        onClick={() => onLearnScamModule(report.scamType)}
                        className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[44px] px-3.5 text-xs'} rounded-xl font-semibold border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap`}
                      >
                        <BookOpen className="w-4 h-4" />
                        <span>Learn about this scam</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {!isAuthor && (
                      <button
                        type="button"
                        disabled={hasFlagged}
                        onClick={() =>
                          isFlagOpen ? setFlagTargetId(null) : openFlagPicker(report.id)
                        }
                        className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[44px] px-3.5 text-xs'} rounded-xl font-semibold border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          hasFlagged
                            ? 'bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 cursor-not-allowed'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/30 hover:text-amber-700 dark:hover:text-amber-300 cursor-pointer'
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{hasFlagged ? 'Flagged' : 'Flag'}</span>
                      </button>
                    )}

                    {(isAuthor || isAdmin) && !isConfirmingDelete && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(report.id)}
                        className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[44px] px-3.5 text-xs'} rounded-xl font-semibold border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}

                    {(isAuthor || isAdmin) && isConfirmingDelete && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={deletingId === report.id}
                          onClick={() => handleDeleteReport(report.id)}
                          className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[44px] px-3.5 text-xs'} rounded-xl font-bold bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap`}
                        >
                          {deletingId === report.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Confirm Delete</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === report.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className={`${isSenior ? 'min-h-[48px] px-3 text-base' : 'min-h-[44px] px-3.5 text-xs'} rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors cursor-pointer whitespace-nowrap`}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Inline Flag Reason Picker */}
                {isFlagOpen && (
                  <form
                    onSubmit={handleConfirmFlag}
                    className="aegis-panel-muted aegis-fade-in p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`${labelText} text-slate-800 dark:text-slate-100`}>
                        Why are you flagging this report?
                      </span>
                      <button
                        type="button"
                        onClick={() => setFlagTargetId(null)}
                        aria-label="Close flag form"
                        className="min-h-[36px] min-w-[36px] rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {flagError && (
                      <ErrorStateCard compact message={flagError} isSenior={isSenior} />
                    )}

                    <select
                      value={selectedFlagReason}
                      disabled={flagSubmitting}
                      onChange={(e) => setSelectedFlagReason(e.target.value)}
                      className={`aegis-input w-full ${controlHeight} px-3.5 py-2 ${
                        isSenior ? 'text-base' : 'text-sm'
                      }`}
                    >
                      {FLAG_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {reason}
                        </option>
                      ))}
                      <option value="__custom__">Other reason...</option>
                    </select>

                    {selectedFlagReason === '__custom__' && (
                      <input
                        type="text"
                        maxLength={FLAG_REASON_MAX_LENGTH}
                        disabled={flagSubmitting}
                        value={customFlagReason}
                        onChange={(e) => setCustomFlagReason(e.target.value)}
                        placeholder="Describe the issue..."
                        className={`aegis-input w-full ${controlHeight} px-3.5 py-2 ${
                          isSenior ? 'text-base' : 'text-sm'
                        }`}
                      />
                    )}

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={flagSubmitting}
                        onClick={() => setFlagTargetId(null)}
                        className={`${isSenior ? 'min-h-[48px] px-4 text-base' : 'min-h-[44px] px-4 text-xs'} rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors cursor-pointer`}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={flagSubmitting}
                        className={`${isSenior ? 'min-h-[48px] px-5 text-base' : 'min-h-[44px] px-4 text-xs'} rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60`}
                      >
                        {flagSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Submit Flag</span>
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}

          {/* Pagination: Load more (10 at a time) */}
          {hasMore && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className={`aegis-card ${isSenior ? 'min-h-[52px] px-7 text-base' : 'min-h-[44px] px-6 text-sm'} hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60`}
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {loadingMore
                    ? 'Loading more reports...'
                    : `Load more (up to ${COMMUNITY_PAGE_SIZE})`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
};
