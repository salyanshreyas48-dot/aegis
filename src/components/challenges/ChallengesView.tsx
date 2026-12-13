/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Flame,
  Calendar,
  Sparkles,
  Send,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  Lock,
  Clock,
  Loader2,
  Trophy,
  BookOpen,
  ShieldCheck,
  Eye,
  EyeOff,
  History,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import { db } from '../../config/firebase';
import { collection, query, where, getDocs, getDoc, setDoc, doc, limit } from 'firebase/firestore';
import { getWeekId } from '../../utils/week';
import { isRealFirebaseUser, readDemoSandbox, updateDemoProfile } from '../../utils/demoStore';
import { formatAiBusyMessage, getFriendlyErrorMessage } from '../../services/apiClient';
import { PageHeader } from '../layout/PageHeader';
import { ScoreRing } from '../common/ScoreRing';
import { ScenarioMessageMockup } from '../common/ScenarioMessageMockup';
import {
  ToastBanner,
  ErrorStateCard,
  EmptyStateCard,
  LoadingListSkeleton,
} from '../common/StateFeedback';

interface ChallengeEvaluation {
  score: number;
  xpAwarded: number;
  whatTheyDidRight: string;
  whatToImprove: string;
  redFlagsCaught: string[];
  missedRedFlags: string[];
  feedback: string;
  isFallback?: boolean;
  feedbackMode?: string;
  code?: string;
  retryAfterSec?: number | null;
}

interface DailyChallengeScenario {
  scenarioKey: string;
  scamType: string;
  channel: string;
  senderLabel: string;
  title: string;
  description: string;
  messageContent: string;
  redFlags: string[];
  correctAction: string;
  difficulty?: string;
  maxXp?: number;
  isFallback?: boolean;
  feedbackMode?: string;
  code?: string;
  retryAfterSec?: number | null;
}

interface WeeklyChallengeStep {
  stepNumber: number;
  stageLabel: string;
  channel: string;
  senderLabel: string;
  prompt: string;
  messageContent: string;
  hint: string;
}

interface WeeklyChallengeScenario {
  scenarioKey: string;
  title: string;
  scamType: string;
  description: string;
  topicsCovered: string[];
  steps: WeeklyChallengeStep[];
  redFlags: string[];
  correctAction: string;
  maxXp?: number;
  isFallback?: boolean;
  feedbackMode?: string;
  code?: string;
  retryAfterSec?: number | null;
}

interface ChallengeRecord {
  id: string;
  userId: string;
  date: string;
  weekId: string;
  type: 'daily' | 'weekly';
  title: string;
  scenarioKey?: string;
  topicsUsed?: string[];
  scenario?: any;
  evaluation?: ChallengeEvaluation | null;
  userResponses?: string[];
  status: 'pending' | 'completed';
  score: number;
  xpAwarded: number;
  completedAt?: string;
}

interface ChallengesViewProps {
  user: any;
  userStats: { xp: number; streak: number; longestStreak?: number; category: string };
  modules: any[];
  userProgress: any[];
  todayChallenge: any;
  onGenerateDailyChallenge: (options?: {
    seenScenarioKeys?: string[];
    seenTitles?: string[];
  }) => Promise<DailyChallengeScenario>;
  onGenerateWeeklyChallenge: (options?: {
    seenScenarioKeys?: string[];
    seenTitles?: string[];
    weekId?: string;
  }) => Promise<WeeklyChallengeScenario>;
  onEvaluateChallenge: (payload: {
    challengeType: 'daily' | 'weekly';
    scenarioKey?: string;
    scenarioTitle: string;
    scamType: string;
    scenarioPrompt: string;
    redFlags: string[];
    correctAction: string;
    userResponses: string[];
  }) => Promise<ChallengeEvaluation>;
  onSubmitChallengeResult: (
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
  ) => Promise<void>;
  onNavigate: (view: string) => void;
  userCategory: string;
}

function getDailyCountdown(now: Date) {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return {
    hours: h,
    minutes: m,
    seconds: s,
    formatted: `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`,
  };
}

function getWeeklyCountdown(now: Date) {
  const day = now.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  const isWeekend = day === 0 || day === 6;

  // Target: if weekend -> Sunday 23:59:59; if weekday -> Saturday 00:00:00
  const target = isWeekend
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + (day === 6 ? 1 : 0), 23, 59, 59, 999)
    : new Date(now.getFullYear(), now.getMonth(), now.getDate() + (6 - day), 0, 0, 0, 0);

  const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;

  // Monday reset countdown
  const daysUntilMon = day === 0 ? 1 : 8 - day;
  const nextMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilMon, 0, 0, 0, 0);
  const monSec = Math.max(0, Math.floor((nextMonday.getTime() - now.getTime()) / 1000));
  const monD = Math.floor(monSec / 86400);
  const monH = Math.floor((monSec % 86400) / 3600);
  const monM = Math.floor((monSec % 3600) / 60);

  return {
    isWeekend,
    days: d,
    hours: h,
    minutes: m,
    seconds: s,
    formatted: `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`,
    mondayResetFormatted: `${monD}d ${String(monH).padStart(2, '0')}h ${String(monM).padStart(2, '0')}m`,
  };
}

function getScoreTier(score: number) {
  if (score >= 85) {
    return {
      label: 'Strong Defense',
      textClass: 'text-emerald-700 dark:text-emerald-300',
      panelClass: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800',
    };
  }
  if (score >= 65) {
    return {
      label: 'Good Vigilance',
      textClass: 'text-indigo-700 dark:text-indigo-300',
      panelClass: 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800',
    };
  }
  return {
    label: 'Needs Review',
    textClass: 'text-amber-700 dark:text-amber-300',
    panelClass: 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800',
  };
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  user,
  modules,
  userProgress,
  todayChallenge,
  onGenerateDailyChallenge,
  onGenerateWeeklyChallenge,
  onEvaluateChallenge,
  onSubmitChallengeResult,
  onNavigate,
  userCategory,
}) => {
  const isSenior = userCategory === 'senior';
  const [now, setNow] = useState(() => new Date());

  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'daily' | 'weekly'>('all');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Firestore history & loading states
  const [loadingState, setLoadingState] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [challengeRecords, setChallengeRecords] = useState<ChallengeRecord[]>([]);
  const [seenKeys, setSeenKeys] = useState<string[]>([]);
  const [seenTitles, setSeenTitles] = useState<string[]>([]);

  // Daily interactive states
  const [dailyScenario, setDailyScenario] = useState<DailyChallengeScenario | null>(todayChallenge || null);
  const [generatingDaily, setGeneratingDaily] = useState(false);
  const [dailyGenError, setDailyGenError] = useState<string | null>(null);
  const [dailyAnswer, setDailyAnswer] = useState('');
  const [dailyValidationError, setDailyValidationError] = useState('');
  const [dailySubmitError, setDailySubmitError] = useState<string | null>(null);
  const [submittingDaily, setSubmittingDaily] = useState(false);
  const [showDailyHint, setShowDailyHint] = useState(false);

  // Weekly interactive states
  const [weeklyScenario, setWeeklyScenario] = useState<WeeklyChallengeScenario | null>(null);
  const [generatingWeekly, setGeneratingWeekly] = useState(false);
  const [weeklyGenError, setWeeklyGenError] = useState<string | null>(null);
  const [weeklyStepIndex, setWeeklyStepIndex] = useState(0);
  const [weeklyAnswers, setWeeklyAnswers] = useState<string[]>(['', '', '']);
  const [weeklyValidationError, setWeeklyValidationError] = useState('');
  const [weeklySubmitError, setWeeklySubmitError] = useState<string | null>(null);
  const [submittingWeekly, setSubmittingWeekly] = useState(false);
  const [showWeeklyHint, setShowWeeklyHint] = useState(false);
  const [retryingDailyEval, setRetryingDailyEval] = useState(false);
  const [retryingWeeklyEval, setRetryingWeeklyEval] = useState(false);
  const [dailyPreviewEval, setDailyPreviewEval] = useState<{
    evaluation: any;
    userResponses: string[];
    scenario: DailyChallengeScenario;
  } | null>(null);
  const [weeklyPreviewEval, setWeeklyPreviewEval] = useState<{
    evaluation: any;
    userResponses: string[];
    scenario: WeeklyChallengeScenario;
  } | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // 1-second live countdown ticker
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayStr = now.toISOString().slice(0, 10);
  const currentWeekId = getWeekId(now);
  const dailyCountdown = useMemo(() => getDailyCountdown(now), [now]);
  const weeklyCountdown = useMemo(() => getWeeklyCountdown(now), [now]);

  const studiedModuleTitles = useMemo(() => {
    const activeIds = new Set(
      userProgress
        .filter((p) => p.status === 'completed' || (p.completedLessons?.length || 0) > 0)
        .map((p) => p.moduleId)
    );
    const list = modules.filter((m) => activeIds.has(m.id)).map((m) => m.title);
    return list.length > 0 ? list : ['Phishing & Fake Email Scams', 'UPI & Digital Payment Fraud'];
  }, [modules, userProgress]);

  const loadChallengesData = useCallback(async () => {
    if (!user?.uid) return;
    setLoadingState(true);
    setLoadError(null);

    try {
      let docs: ChallengeRecord[] = [];
      let userData: Record<string, any> = {};

      if (isRealFirebaseUser(user.uid)) {
        const [chalSnap, userSnap] = await Promise.all([
          getDocs(query(collection(db, 'challenges'), where('userId', '==', user.uid), limit(60))),
          getDoc(doc(db, 'users', user.uid)),
        ]);

        docs = chalSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as ChallengeRecord))
          .filter((d) => d.status === 'completed');
        userData = userSnap.exists() ? userSnap.data() : {};
      } else {
        const sandbox = readDemoSandbox();
        docs = (sandbox.challenges as ChallengeRecord[]).filter((d) => d.status === 'completed');
        userData = sandbox.profile || {};
      }

      docs.sort((a, b) => {
        const tA = new Date(a.completedAt || a.date || 0).getTime();
        const tB = new Date(b.completedAt || b.date || 0).getTime();
        return tB - tA;
      });

      setChallengeRecords(docs);

      const keySet = new Set<string>(Array.isArray(userData?.seenChallengeKeys) ? userData.seenChallengeKeys : []);
      const titleSet = new Set<string>(Array.isArray(userData?.seenChallengeTitles) ? userData.seenChallengeTitles : []);

      docs.forEach((rec) => {
        if (rec.scenarioKey) keySet.add(rec.scenarioKey);
        if (rec.scenario?.scenarioKey) keySet.add(rec.scenario.scenarioKey);
        if (rec.title) titleSet.add(rec.title);
        if (rec.scenario?.title) titleSet.add(rec.scenario.title);
      });

      setSeenKeys(Array.from(keySet));
      setSeenTitles(Array.from(titleSet));

      // Restore pending daily challenge if generated earlier today & not completed
      const completedToday = docs.find((d) => d.type === 'daily' && d.date === todayStr);
      if (!completedToday && userData?.pendingDailyChallenge?.date === todayStr && userData?.pendingDailyChallenge?.scenario) {
        setDailyScenario(userData.pendingDailyChallenge.scenario);
      }

      // Restore pending weekly challenge if generated earlier this week & not completed
      const completedThisWeek = docs.find((d) => d.type === 'weekly' && d.weekId === currentWeekId);
      if (
        !completedThisWeek &&
        userData?.pendingWeeklyChallenge?.weekId === currentWeekId &&
        userData?.pendingWeeklyChallenge?.scenario
      ) {
        setWeeklyScenario(userData.pendingWeeklyChallenge.scenario);
      }
    } catch (err: any) {
      console.error('Error loading challenges history:', err);
      setLoadError('Unable to load your challenge history right now. Please check your connection and retry.');
    } finally {
      setLoadingState(false);
    }
  }, [user?.uid, todayStr, currentWeekId]);

  useEffect(() => {
    loadChallengesData();
  }, [loadChallengesData]);

  const todayCompletedRecord = useMemo(
    () => challengeRecords.find((r) => r.type === 'daily' && r.date === todayStr) || null,
    [challengeRecords, todayStr]
  );

  const weeklyCompletedRecord = useMemo(
    () => challengeRecords.find((r) => r.type === 'weekly' && r.weekId === currentWeekId) || null,
    [challengeRecords, currentWeekId]
  );

  const dailyStatus: 'completed' | 'available' = todayCompletedRecord ? 'completed' : 'available';
  const weeklyStatus: 'completed' | 'available' | 'locked' = weeklyCompletedRecord
    ? 'completed'
    : weeklyCountdown.isWeekend
    ? 'available'
    : 'locked';

  const recordSeenScenario = async (
    kind: 'daily' | 'weekly',
    scenarioObj: DailyChallengeScenario | WeeklyChallengeScenario
  ) => {
    if (!user?.uid) return;
    const nextKeys = Array.from(new Set([...seenKeys, scenarioObj.scenarioKey].filter(Boolean))).slice(-100);
    const nextTitles = Array.from(new Set([...seenTitles, scenarioObj.title].filter(Boolean))).slice(-100);
    setSeenKeys(nextKeys);
    setSeenTitles(nextTitles);

    const patch = {
      seenChallengeKeys: nextKeys,
      seenChallengeTitles: nextTitles,
      ...(kind === 'daily'
        ? { pendingDailyChallenge: { date: todayStr, scenario: scenarioObj } }
        : { pendingWeeklyChallenge: { weekId: currentWeekId, scenario: scenarioObj } }),
    };

    try {
      if (isRealFirebaseUser(user.uid)) {
        await setDoc(doc(db, 'users', user.uid), patch, { merge: true });
      } else {
        updateDemoProfile(patch);
      }
    } catch (e) {
      console.warn('Could not persist pending challenge draft:', e);
    }
  };

  const handleGenerateDaily = async () => {
    if (generatingDaily) return;
    setGeneratingDaily(true);
    setDailyGenError(null);
    try {
      const scenario = await onGenerateDailyChallenge({
        seenScenarioKeys: seenKeys,
        seenTitles,
      });
      setDailyScenario(scenario);
      setDailyPreviewEval(null);
      setDailyAnswer('');
      setDailyValidationError('');
      setDailySubmitError(null);
      setShowDailyHint(false);
      await recordSeenScenario('daily', scenario);
      if (scenario?.isFallback) {
        showToast('info', formatAiBusyMessage('scenario', scenario.retryAfterSec, scenario.code));
      } else {
        showToast('success', "Today's unique scenario is ready.");
      }
    } catch (err: any) {
      console.error('Daily generation error:', err);
      const friendlyMsg = getFriendlyErrorMessage(
        err,
        "Unable to load today's challenge right now. Please try again in 30s."
      );
      setDailyGenError(friendlyMsg);
      showToast('error', friendlyMsg);
    } finally {
      setGeneratingDaily(false);
    }
  };

  const handleSubmitDaily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dailyScenario || submittingDaily) return;
    setDailyValidationError('');
    setDailySubmitError(null);

    const trimmed = dailyAnswer.trim();
    if (!trimmed) {
      setDailyValidationError('Please describe how you would spot and respond to this scam.');
      return;
    }
    if (trimmed.length < 15) {
      setDailyValidationError('Please write at least 15 characters explaining your defense actions.');
      return;
    }

    setSubmittingDaily(true);
    try {
      const evaluation = await onEvaluateChallenge({
        challengeType: 'daily',
        scenarioKey: dailyScenario.scenarioKey,
        scenarioTitle: dailyScenario.title,
        scamType: dailyScenario.scamType,
        scenarioPrompt: `${dailyScenario.description} Message: ${dailyScenario.messageContent}`,
        redFlags: dailyScenario.redFlags || [],
        correctAction: dailyScenario.correctAction || '',
        userResponses: [trimmed],
      });

      const isBasicFallback = Boolean(evaluation?.isFallback || evaluation?.feedbackMode === 'basic');
      if (isBasicFallback) {
        setDailyPreviewEval({
          evaluation,
          userResponses: [trimmed],
          scenario: dailyScenario,
        });
        showToast('info', formatAiBusyMessage('evaluation', evaluation.retryAfterSec, evaluation.code));
        return;
      }

      await onSubmitChallengeResult(`daily-${todayStr}`, evaluation.score, evaluation.xpAwarded, {
        type: 'daily',
        title: dailyScenario.title,
        scenarioKey: dailyScenario.scenarioKey,
        scenario: dailyScenario,
        evaluation,
        userResponses: [trimmed],
        topicsUsed: [dailyScenario.scamType],
      });

      const newRecord: ChallengeRecord = {
        id: `${user.uid}_${todayStr}`,
        userId: user.uid,
        date: todayStr,
        weekId: currentWeekId,
        type: 'daily',
        title: dailyScenario.title,
        scenarioKey: dailyScenario.scenarioKey,
        scenario: dailyScenario,
        evaluation,
        userResponses: [trimmed],
        status: 'completed',
        score: evaluation.score,
        xpAwarded: evaluation.xpAwarded,
        completedAt: new Date().toISOString(),
      };
      setDailyPreviewEval(null);
      setChallengeRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);
      showToast('success', `Daily Challenge completed! Score ${evaluation.score}/100 (+${evaluation.xpAwarded} XP).`);
    } catch (err: any) {
      console.error('Daily submit error:', err);
      const friendlyMsg = getFriendlyErrorMessage(
        err,
        'The AI coach is busy right now. Please try again in 30s.'
      );
      setDailySubmitError(friendlyMsg);
      showToast('error', friendlyMsg);
    } finally {
      setSubmittingDaily(false);
    }
  };

  const handleGenerateWeekly = async () => {
    if (generatingWeekly || weeklyStatus !== 'available') return;
    setGeneratingWeekly(true);
    setWeeklyGenError(null);
    try {
      const scenario = await onGenerateWeeklyChallenge({
        seenScenarioKeys: seenKeys,
        seenTitles,
        weekId: currentWeekId,
      });
      setWeeklyScenario(scenario);
      setWeeklyPreviewEval(null);
      setWeeklyStepIndex(0);
      setWeeklyAnswers(new Array(scenario.steps?.length || 3).fill(''));
      setWeeklyValidationError('');
      setWeeklySubmitError(null);
      setShowWeeklyHint(false);
      await recordSeenScenario('weekly', scenario);
      if (scenario?.isFallback) {
        showToast('info', formatAiBusyMessage('scenario', scenario.retryAfterSec, scenario.code));
      } else {
        showToast('success', 'Weekend 3-stage challenge is ready.');
      }
    } catch (err: any) {
      console.error('Weekly generation error:', err);
      const friendlyMsg = getFriendlyErrorMessage(
        err,
        'Unable to load the weekend challenge right now. Please try again in 30s.'
      );
      setWeeklyGenError(friendlyMsg);
      showToast('error', friendlyMsg);
    } finally {
      setGeneratingWeekly(false);
    }
  };

  const handleWeeklyNextStep = () => {
    const currentText = (weeklyAnswers[weeklyStepIndex] || '').trim();
    if (!currentText) {
      setWeeklyValidationError('Please enter your response for this stage before continuing.');
      return;
    }
    if (currentText.length < 15) {
      setWeeklyValidationError('Please write at least 15 characters for this stage.');
      return;
    }
    setWeeklyValidationError('');
    setShowWeeklyHint(false);
    setWeeklyStepIndex((i) => Math.min((weeklyScenario?.steps?.length || 3) - 1, i + 1));
  };

  const handleSubmitWeekly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weeklyScenario || submittingWeekly) return;
    setWeeklyValidationError('');
    setWeeklySubmitError(null);

    const currentText = (weeklyAnswers[weeklyStepIndex] || '').trim();
    if (!currentText || currentText.length < 15) {
      setWeeklyValidationError('Please write at least 15 characters for the final stage before submitting.');
      return;
    }

    const totalResponses = weeklyAnswers.map((a) => a.trim());
    if (totalResponses.some((r) => r.length < 15)) {
      setWeeklyValidationError('Please complete every stage with at least 15 characters.');
      return;
    }

    setSubmittingWeekly(true);
    try {
      const combinedPrompt = (weeklyScenario.steps || [])
        .map((st, idx) => `Stage ${idx + 1} (${st.stageLabel}): ${st.messageContent} — ${st.prompt}`)
        .join(' | ');

      const evaluation = await onEvaluateChallenge({
        challengeType: 'weekly',
        scenarioKey: weeklyScenario.scenarioKey,
        scenarioTitle: weeklyScenario.title,
        scamType: weeklyScenario.scamType,
        scenarioPrompt: combinedPrompt,
        redFlags: weeklyScenario.redFlags || [],
        correctAction: weeklyScenario.correctAction || '',
        userResponses: totalResponses,
      });

      const isBasicFallback = Boolean(evaluation?.isFallback || evaluation?.feedbackMode === 'basic');
      if (isBasicFallback) {
        setWeeklyPreviewEval({
          evaluation,
          userResponses: totalResponses,
          scenario: weeklyScenario,
        });
        showToast('info', formatAiBusyMessage('evaluation', evaluation.retryAfterSec, evaluation.code));
        return;
      }

      await onSubmitChallengeResult(`weekly-${currentWeekId}`, evaluation.score, evaluation.xpAwarded, {
        type: 'weekly',
        title: weeklyScenario.title,
        scenarioKey: weeklyScenario.scenarioKey,
        scenario: weeklyScenario,
        evaluation,
        userResponses: totalResponses,
        topicsUsed: weeklyScenario.topicsCovered || studiedModuleTitles,
      });

      const newRecord: ChallengeRecord = {
        id: `${user.uid}_${currentWeekId}_weekly`,
        userId: user.uid,
        date: todayStr,
        weekId: currentWeekId,
        type: 'weekly',
        title: weeklyScenario.title,
        scenarioKey: weeklyScenario.scenarioKey,
        topicsUsed: weeklyScenario.topicsCovered,
        scenario: weeklyScenario,
        evaluation,
        userResponses: totalResponses,
        status: 'completed',
        score: evaluation.score,
        xpAwarded: evaluation.xpAwarded,
        completedAt: new Date().toISOString(),
      };
      setWeeklyPreviewEval(null);
      setChallengeRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);
      showToast('success', `Weekly Challenge completed! Score ${evaluation.score}/100 (+${evaluation.xpAwarded} XP).`);
    } catch (err: any) {
      console.error('Weekly submit error:', err);
      const friendlyMsg = getFriendlyErrorMessage(
        err,
        'The AI coach is busy right now. Please try again in 30s.'
      );
      setWeeklySubmitError(friendlyMsg);
      showToast('error', friendlyMsg);
    } finally {
      setSubmittingWeekly(false);
    }
  };

  // Retry AI feedback on an uncommitted preview; commits the once-only reward batch only when real AI succeeds
  const handleRetryChallengePreview = async (kind: 'daily' | 'weekly') => {
    const preview = kind === 'daily' ? dailyPreviewEval : weeklyPreviewEval;
    const isBusy = kind === 'daily' ? retryingDailyEval : retryingWeeklyEval;
    if (!preview || isBusy || preview.userResponses.length === 0) return;

    if (kind === 'daily') setRetryingDailyEval(true);
    else setRetryingWeeklyEval(true);

    try {
      const scenarioData = preview.scenario;
      const scenarioPrompt =
        kind === 'weekly' && 'steps' in scenarioData && Array.isArray(scenarioData.steps)
          ? scenarioData.steps
              .map((st, idx) => `Stage ${idx + 1} (${st.stageLabel}): ${st.messageContent} — ${st.prompt}`)
              .join(' | ')
          : `${scenarioData.description} Message: ${(scenarioData as DailyChallengeScenario).messageContent || ''}`;

      const evaluation = await onEvaluateChallenge({
        challengeType: kind,
        scenarioKey: scenarioData.scenarioKey,
        scenarioTitle: scenarioData.title,
        scamType: scenarioData.scamType,
        scenarioPrompt,
        redFlags: scenarioData.redFlags || [],
        correctAction: scenarioData.correctAction || '',
        userResponses: preview.userResponses,
      });

      const isBasicFallback = Boolean(evaluation?.isFallback || evaluation?.feedbackMode === 'basic');
      if (isBasicFallback) {
        if (kind === 'daily' && dailyPreviewEval) {
          setDailyPreviewEval({ ...dailyPreviewEval, evaluation });
        } else if (kind === 'weekly' && weeklyPreviewEval) {
          setWeeklyPreviewEval({ ...weeklyPreviewEval, evaluation });
        }
        showToast('info', formatAiBusyMessage('evaluation', evaluation.retryAfterSec, evaluation.code));
        return;
      }

      if (kind === 'daily') {
        await onSubmitChallengeResult(`daily-${todayStr}`, evaluation.score, evaluation.xpAwarded, {
          type: 'daily',
          title: scenarioData.title,
          scenarioKey: scenarioData.scenarioKey,
          scenario: scenarioData,
          evaluation,
          userResponses: preview.userResponses,
          topicsUsed: [scenarioData.scamType],
        });
        const newRecord: ChallengeRecord = {
          id: `${user.uid}_${todayStr}`,
          userId: user.uid,
          date: todayStr,
          weekId: currentWeekId,
          type: 'daily',
          title: scenarioData.title,
          scenarioKey: scenarioData.scenarioKey,
          scenario: scenarioData,
          evaluation,
          userResponses: preview.userResponses,
          status: 'completed',
          score: evaluation.score,
          xpAwarded: evaluation.xpAwarded,
          completedAt: new Date().toISOString(),
        };
        setDailyPreviewEval(null);
        setChallengeRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);
        showToast('success', `Daily Challenge completed! Score ${evaluation.score}/100 (+${evaluation.xpAwarded} XP).`);
      } else {
        const weeklyData = scenarioData as WeeklyChallengeScenario;
        await onSubmitChallengeResult(`weekly-${currentWeekId}`, evaluation.score, evaluation.xpAwarded, {
          type: 'weekly',
          title: weeklyData.title,
          scenarioKey: weeklyData.scenarioKey,
          scenario: weeklyData,
          evaluation,
          userResponses: preview.userResponses,
          topicsUsed: weeklyData.topicsCovered || studiedModuleTitles,
        });
        const newRecord: ChallengeRecord = {
          id: `${user.uid}_${currentWeekId}_weekly`,
          userId: user.uid,
          date: todayStr,
          weekId: currentWeekId,
          type: 'weekly',
          title: weeklyData.title,
          scenarioKey: weeklyData.scenarioKey,
          topicsUsed: weeklyData.topicsCovered,
          scenario: weeklyData,
          evaluation,
          userResponses: preview.userResponses,
          status: 'completed',
          score: evaluation.score,
          xpAwarded: evaluation.xpAwarded,
          completedAt: new Date().toISOString(),
        };
        setWeeklyPreviewEval(null);
        setChallengeRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);
        showToast('success', `Weekly Challenge completed! Score ${evaluation.score}/100 (+${evaluation.xpAwarded} XP).`);
      }
    } catch (err: any) {
      showToast('error', getFriendlyErrorMessage(err, 'The AI coach is still busy. Please try again shortly.'));
    } finally {
      if (kind === 'daily') setRetryingDailyEval(false);
      else setRetryingWeeklyEval(false);
    }
  };

  // Retry AI feedback ONLY for display on an already-recorded basic-feedback challenge (never writes duplicate XP)
  const handleRetryChallengeAiFeedback = async (record: ChallengeRecord, kind: 'daily' | 'weekly') => {
    const isBusy = kind === 'daily' ? retryingDailyEval : retryingWeeklyEval;
    if (isBusy || !record.userResponses || record.userResponses.length === 0) return;

    if (kind === 'daily') setRetryingDailyEval(true);
    else setRetryingWeeklyEval(true);

    try {
      const scenarioData = record.scenario || {};
      const scenarioPrompt =
        kind === 'weekly' && Array.isArray(scenarioData.steps)
          ? scenarioData.steps
              .map((st: any, idx: number) => `Stage ${idx + 1} (${st.stageLabel}): ${st.messageContent} — ${st.prompt}`)
              .join(' | ')
          : `${scenarioData.description || ''} Message: ${scenarioData.messageContent || ''}`;

      const refreshed = await onEvaluateChallenge({
        challengeType: kind,
        scenarioKey: record.scenarioKey || scenarioData.scenarioKey,
        scenarioTitle: record.title,
        scamType: scenarioData.scamType || 'phishing',
        scenarioPrompt,
        redFlags: scenarioData.redFlags || [],
        correctAction: scenarioData.correctAction || '',
        userResponses: record.userResponses,
      });

      setChallengeRecords((prev) =>
        prev.map((r) =>
          r.id === record.id
            ? {
                ...r,
                evaluation: {
                  ...refreshed,
                  score: r.score,
                  xpAwarded: r.xpAwarded,
                },
              }
            : r
        )
      );

      if (refreshed?.isFallback) {
        showToast('info', formatAiBusyMessage('evaluation', refreshed.retryAfterSec, refreshed.code));
      } else {
        showToast('success', 'Personalized AI coach feedback loaded.');
      }
    } catch (err: any) {
      showToast('error', getFriendlyErrorMessage(err, 'The AI coach is still busy. Please try again shortly.'));
    } finally {
      if (kind === 'daily') setRetryingDailyEval(false);
      else setRetryingWeeklyEval(false);
    }
  };

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return challengeRecords;
    return challengeRecords.filter((r) => r.type === historyFilter);
  }, [challengeRecords, historyFilter]);

  const touchButtonHeight = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  // Reusable Result Screen Renderer (supports uncommitted fallback preview mode)
  const renderResultScreen = (
    record: ChallengeRecord,
    kind: 'daily' | 'weekly',
    previewOpts?: {
      isPreview?: boolean;
      onRetryPreview?: () => void;
      onEditResponse?: () => void;
    }
  ) => {
    const evalData = record.evaluation;
    const scenarioData = record.scenario;
    const tier = getScoreTier(record.score);
    const isPreview = Boolean(previewOpts?.isPreview);
    const isBasicFeedback = isPreview || Boolean(evalData?.isFallback || evalData?.feedbackMode === 'basic');
    const isRetryingFeedback = kind === 'daily' ? retryingDailyEval : retryingWeeklyEval;

    return (
      <div className="space-y-6 pt-2">
        {isBasicFeedback && (
          <div
            role="status"
            className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                  {isPreview ? 'Basic feedback (Preview)' : 'Basic feedback'}
                </span>
                <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-amber-900 dark:text-amber-100 leading-relaxed`}>
                  {formatAiBusyMessage('evaluation', evalData?.retryAfterSec, evalData?.code)}{' '}
                  {isPreview
                    ? 'Your once-only XP reward and final score are not saved until AI evaluation succeeds.'
                    : ''}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isPreview && previewOpts?.onEditResponse && (
                <button
                  type="button"
                  disabled={isRetryingFeedback}
                  onClick={previewOpts.onEditResponse}
                  className={`${touchButtonHeight} px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 disabled:opacity-60 text-xs font-semibold cursor-pointer transition-colors`}
                >
                  Edit Answer
                </button>
              )}
              {record.userResponses && record.userResponses.length > 0 && (
                <button
                  type="button"
                  disabled={isRetryingFeedback}
                  onClick={() =>
                    isPreview && previewOpts?.onRetryPreview
                      ? previewOpts.onRetryPreview()
                      : handleRetryChallengeAiFeedback(record, kind)
                  }
                  className={`${touchButtonHeight} px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRetryingFeedback ? 'animate-spin' : ''}`} />
                  <span>{isRetryingFeedback ? 'Retrying AI...' : 'Retry AI Feedback'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Top Score Ring + XP Banner */}
        <div className={`aegis-scale-in rounded-2xl border p-5 sm:p-6 ${tier.panelClass}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <ScoreRing
                score={record.score}
                isPreview={isPreview}
                isSenior={isSenior}
              />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className={tier.textClass}>{tier.label}</span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {isPreview
                      ? kind === 'daily'
                        ? 'Daily Challenge Preview'
                        : 'Weekend Challenge Preview'
                      : kind === 'daily'
                      ? 'Daily Challenge Complete'
                      : 'Weekend Challenge Complete'}
                  </span>
                  {isBasicFeedback && (
                    <>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="text-amber-700 dark:text-amber-300">
                        {isPreview ? 'Basic feedback (Preview)' : 'Basic feedback'}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {record.title}
                </h3>
              </div>
            </div>

            <div className="shrink-0">
              {isPreview ? (
                <div className="px-4 py-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-center">
                  <span className="block text-[11px] font-semibold">XP Reward</span>
                  <span className="text-sm font-extrabold">Pending AI</span>
                </div>
              ) : (
                <div className="px-4 py-2.5 rounded-xl bg-indigo-700 text-white text-center shadow-xs">
                  <span className="block text-[11px] font-semibold text-indigo-100">XP Earned</span>
                  <span className="text-lg font-extrabold inline-flex items-center gap-1 tabular-nums">
                    <Trophy className="w-4 h-4" />
                    +{record.xpAwarded}
                  </span>
                </div>
              )}
            </div>
          </div>

          {evalData?.feedback && (
            <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-200 leading-relaxed mt-4 pt-4 border-t border-black/5 dark:border-white/10`}>
              {evalData.feedback}
            </p>
          )}
        </div>

        {/* AI Breakdown Grid (Single column in Senior mode) */}
        {evalData && (
          <div className={`grid grid-cols-1 ${isSenior ? '' : 'md:grid-cols-2'} gap-4`}>
            <div className="bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-5 space-y-2">
              <h4 className={`font-bold text-emerald-800 dark:text-emerald-300 ${isSenior ? 'text-base' : 'text-sm'} flex items-center gap-2`}>
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>What You Did Right</span>
              </h4>
              <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
                {evalData.whatTheyDidRight}
              </p>
            </div>

            <div className="bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-5 space-y-2">
              <h4 className={`font-bold text-amber-800 dark:text-amber-300 ${isSenior ? 'text-base' : 'text-sm'} flex items-center gap-2`}>
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>What to Improve</span>
              </h4>
              <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
                {evalData.whatToImprove}
              </p>
            </div>
          </div>
        )}

        {/* Red Flags Caught vs Missed + Official Playbook */}
        {(() => {
          const caughtFlags = evalData?.redFlagsCaught ?? [];
          const missedFlags = evalData?.missedRedFlags ?? [];
          const hasFlagsOrAction =
            caughtFlags.length > 0 || missedFlags.length > 0 || Boolean(scenarioData?.correctAction);
          if (!hasFlagsOrAction) return null;

          return (
            <div className="bg-[var(--aegis-surface-subtle)] border border-[var(--aegis-border)] rounded-2xl p-5 space-y-4">
              <div className={`grid grid-cols-1 ${isSenior ? '' : 'md:grid-cols-2'} gap-4`}>
                <div>
                  <h4 className={`${isSenior ? 'text-sm' : 'text-xs'} font-bold text-emerald-700 dark:text-emerald-400 mb-2`}>
                    Red Flags You Spotted
                  </h4>
                  {caughtFlags.length > 0 ? (
                    <ul className={`space-y-1.5 ${isSenior ? 'text-base' : 'text-xs sm:text-sm'} text-slate-700 dark:text-slate-300`}>
                      {caughtFlags.map((f: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold" aria-hidden="true">✓</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-500 dark:text-slate-400`}>
                      Focus on calling out specific sender, link, or urgency clues next time.
                    </p>
                  )}
                </div>

                <div>
                  <h4 className={`${isSenior ? 'text-sm' : 'text-xs'} font-bold text-rose-700 dark:text-rose-400 mb-2`}>
                    Cues to Watch Closer
                  </h4>
                  {missedFlags.length > 0 ? (
                    <ul className={`space-y-1.5 ${isSenior ? 'text-base' : 'text-xs sm:text-sm'} text-slate-700 dark:text-slate-300`}>
                      {missedFlags.map((f: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-rose-500 font-bold" aria-hidden="true">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-emerald-600 dark:text-emerald-400 font-medium`}>
                      None missed — you caught every key warning sign.
                    </p>
                  )}
                </div>
              </div>

              {scenarioData?.correctAction && (
                <div className="pt-3 border-t border-[var(--aegis-border)]">
                  <p className={`${isSenior ? 'text-sm' : 'text-xs'} font-bold text-slate-900 dark:text-slate-100 mb-1`}>
                    Recommended Defense Action
                  </p>
                  <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
                    {scenarioData.correctAction}
                  </p>
                </div>
              )}
            </div>
          );
        })()}

        {/* Next Challenge Countdown + Action Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[var(--aegis-border)]">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            <Clock className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0" />
            <span>
              {kind === 'daily'
                ? `Next daily challenge unlocks in ${dailyCountdown.formatted}`
                : `Week resets Monday in ${weeklyCountdown.mondayResetFormatted}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('modules')}
              className={`${touchButtonHeight} px-4 py-2 rounded-xl border border-[var(--aegis-border-strong)] text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Practice Modules</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className={`${touchButtonHeight} px-4 py-2 aegis-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
            >
              <Trophy className="w-4 h-4" />
              <span>View Leaderboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="aegis-fade-in max-w-5xl mx-auto space-y-6 pb-16">
      {/* Toast Notification */}
      {toast && (
        <ToastBanner
          type={toast.type}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}

      <PageHeader
        patterned
        isSenior={isSenior}
        icon={<Calendar className="w-5 h-5" />}
        eyebrow={`${isSenior ? 'Senior Citizen Track' : 'Student Track'} · Week ${currentWeekId} · ${challengeRecords.length} completed`}
        title="Daily & Weekly Challenges"
        description="Practice live AI scam defense scenarios tailored to your progress with zero repeated situations."
        actions={
          <div
            role="tablist"
            aria-label="Challenge views"
            className="inline-flex items-center gap-1 p-1 bg-[var(--aegis-surface-muted)] rounded-xl border border-[var(--aegis-border)] self-start md:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'active'}
              onClick={() => setActiveTab('active')}
              className={`${touchButtonHeight} px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'active'
                  ? 'bg-[var(--aegis-surface)] text-indigo-700 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Active Challenges</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              className={`${touchButtonHeight} px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                activeTab === 'history'
                  ? 'bg-[var(--aegis-surface)] text-indigo-700 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <History className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>History ({challengeRecords.length})</span>
            </button>
          </div>
        }
      />

      {/* Firestore Load Error Banner with Retry */}
      {loadError && (
        <ErrorStateCard
          compact
          message={loadError}
          onRetry={loadChallengesData}
          retrying={loadingState}
          isSenior={isSenior}
        />
      )}

      {/* Loading Skeleton */}
      {loadingState ? (
        <div className="space-y-6">
          <div className="aegis-card p-6 sm:p-8">
            <LoadingListSkeleton rows={3} label="Loading daily challenge" />
          </div>
          <div className="aegis-card p-6 sm:p-8">
            <LoadingListSkeleton rows={3} label="Loading weekly challenge" />
          </div>
        </div>
      ) : activeTab === 'active' ? (
        <div className="space-y-6">
          {/* ==========================================
              1. DAILY CHALLENGE CARD (Available / Completed Status)
             ========================================== */}
          <section className="aegis-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--aegis-border)]">
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    dailyStatus === 'completed'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {dailyStatus === 'completed' ? <CheckCircle2 className="w-6 h-6" /> : <Flame className="w-6 h-6" />}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="text-amber-700 dark:text-amber-400">Today&apos;s Challenge</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        dailyStatus === 'completed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-indigo-700 dark:text-indigo-300'
                      }`}
                    >
                      {dailyStatus === 'completed' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Completed</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Available</span>
                        </>
                      )}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-400 tabular-nums">Up to 150 XP</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {todayCompletedRecord?.title || dailyScenario?.title || 'Daily Scam Defense Drill'}
                  </h2>
                </div>
              </div>

              {/* Daily Live Countdown Timer */}
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-[var(--aegis-surface-subtle)] px-3.5 py-2 rounded-xl border border-[var(--aegis-border)] self-start sm:self-center tabular-nums">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {dailyStatus === 'completed' ? 'Next in' : 'Resets in'} {dailyCountdown.formatted}
                </span>
              </div>
            </div>

            {/* DAILY STATE: COMPLETED / PREVIEW / AVAILABLE */}
            {dailyStatus === 'completed' && todayCompletedRecord ? (
              renderResultScreen(todayCompletedRecord, 'daily')
            ) : dailyPreviewEval ? (
              renderResultScreen(
                {
                  id: `preview-daily-${todayStr}`,
                  userId: user.uid,
                  date: todayStr,
                  weekId: currentWeekId,
                  type: 'daily',
                  title: dailyPreviewEval.scenario.title,
                  scenarioKey: dailyPreviewEval.scenario.scenarioKey,
                  scenario: dailyPreviewEval.scenario,
                  evaluation: dailyPreviewEval.evaluation,
                  userResponses: dailyPreviewEval.userResponses,
                  status: 'pending',
                  score: dailyPreviewEval.evaluation.score,
                  xpAwarded: 0,
                },
                'daily',
                {
                  isPreview: true,
                  onRetryPreview: () => handleRetryChallengePreview('daily'),
                  onEditResponse: () => setDailyPreviewEval(null),
                }
              )
            ) : !dailyScenario ? (
              /* DAILY STATE: AVAILABLE (Not generated yet today) */
              <div className="space-y-5">
                <div className={`rounded-2xl border border-[var(--aegis-border)] bg-[var(--aegis-surface-subtle)] p-5 space-y-3`}>
                  <p className={`${isSenior ? 'text-base sm:text-lg' : 'text-sm'} text-slate-700 dark:text-slate-200 leading-relaxed max-w-2xl`}>
                    Test your instincts against a fresh, realistic scam tailored to your studied topics ({studiedModuleTitles.slice(0, 2).join(', ')}). Every scenario is tracked so you never get a repeat.
                  </p>
                  <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    Status: Ready now · Window closes in {dailyCountdown.formatted}
                  </p>
                </div>

                {dailyGenError && (
                  <ErrorStateCard
                    compact
                    message={dailyGenError}
                    onRetry={handleGenerateDaily}
                    retrying={generatingDaily}
                    isSenior={isSenior}
                  />
                )}

                {generatingDaily ? (
                  <LoadingListSkeleton rows={2} label="Generating daily challenge" />
                ) : (
                  <button
                    type="button"
                    disabled={generatingDaily}
                    onClick={handleGenerateDaily}
                    className={`${touchButtonHeight} py-3 px-6 aegis-btn-primary disabled:opacity-60 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Start Today&apos;s Challenge</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              /* DAILY STATE: AVAILABLE (Interactive Scenario Active) */
              <div className="space-y-5">
                {dailyScenario.isFallback && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-amber-900 dark:text-amber-100 leading-relaxed`}>
                      {formatAiBusyMessage('scenario', dailyScenario.retryAfterSec, dailyScenario.code)}
                    </p>
                    <button
                      type="button"
                      disabled={generatingDaily || submittingDaily}
                      onClick={handleGenerateDaily}
                      className={`${isSenior ? 'min-h-[48px]' : 'min-h-[38px]'} px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${generatingDaily ? 'animate-spin' : ''}`} />
                      <span>{generatingDaily ? 'Retrying...' : 'Retry AI'}</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Channel: {dailyScenario.channel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>From: {dailyScenario.senderLabel}</span>
                    {dailyScenario.difficulty && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{dailyScenario.difficulty}</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDailyHint((v) => !v)}
                    className={`${isSenior ? 'min-h-[48px]' : 'min-h-[38px]'} px-3 py-1 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 inline-flex items-center gap-1.5 cursor-pointer`}
                  >
                    {showDailyHint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showDailyHint ? 'Hide Hint' : 'Need a Hint?'}</span>
                  </button>
                </div>

                {/* Realistic Channel-Specific HTML/CSS Scenario Mockup */}
                <ScenarioMessageMockup
                  scamType={dailyScenario.scamType}
                  channel={dailyScenario.channel}
                  senderLabel={dailyScenario.senderLabel}
                  title={dailyScenario.title}
                  messageContent={dailyScenario.messageContent}
                  contextNote={dailyScenario.description}
                  isSenior={isSenior}
                />

                {showDailyHint && dailyScenario.redFlags?.length > 0 && (
                  <div className={`p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 ${isSenior ? 'text-sm' : 'text-xs'} text-indigo-900 dark:text-indigo-200`}>
                    <strong>Hint:</strong> Look closely at {dailyScenario.redFlags[0].toLowerCase()}.
                  </div>
                )}

                {dailySubmitError && (
                  <ErrorStateCard
                    compact
                    message={dailySubmitError}
                    onRetry={() => handleSubmitDaily({ preventDefault: () => {} } as React.FormEvent)}
                    retrying={submittingDaily}
                    isSenior={isSenior}
                  />
                )}

                <form onSubmit={handleSubmitDaily} className="space-y-4" noValidate>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="daily-challenge-answer"
                        className={`block ${isSenior ? 'text-sm' : 'text-xs'} font-semibold text-slate-700 dark:text-slate-300`}
                      >
                        How do you spot the scam and protect yourself?
                      </label>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {dailyAnswer.trim().length} chars (min 15)
                      </span>
                    </div>
                    <textarea
                      id="daily-challenge-answer"
                      rows={isSenior ? 5 : 4}
                      disabled={submittingDaily}
                      value={dailyAnswer}
                      onChange={(e) => {
                        setDailyAnswer(e.target.value);
                        if (dailyValidationError) setDailyValidationError('');
                      }}
                      aria-invalid={Boolean(dailyValidationError)}
                      aria-describedby={dailyValidationError ? 'daily-val-error' : undefined}
                      placeholder="List the red flags you see and your exact safety actions..."
                      className={`aegis-input w-full p-4 ${isSenior ? 'text-base' : 'text-sm'} disabled:opacity-60 ${
                        dailyValidationError ? '!border-rose-500' : ''
                      }`}
                    />
                    {dailyValidationError && (
                      <p id="daily-val-error" className="text-xs text-rose-600 dark:text-rose-400 mt-1.5 font-medium">
                        {dailyValidationError}
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingDaily}
                      className={`${touchButtonHeight} py-3 px-6 aegis-btn-primary disabled:opacity-60 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed`}
                    >
                      {submittingDaily ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Evaluating Defense...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Submit Daily Solution</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>

          {/* ==========================================
              2. WEEKEND GRAND CHALLENGE CARD (Locked / Available / Completed)
             ========================================== */}
          <section className="aegis-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--aegis-border)]">
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    weeklyStatus === 'completed'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : weeklyStatus === 'locked'
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  }`}
                >
                  {weeklyStatus === 'completed' ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : weeklyStatus === 'locked' ? (
                    <Lock className="w-6 h-6" />
                  ) : (
                    <Calendar className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="text-indigo-700 dark:text-indigo-300">Weekend Grand Challenge</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        weeklyStatus === 'completed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : weeklyStatus === 'available'
                          ? 'text-teal-700 dark:text-teal-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {weeklyStatus === 'completed' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Completed</span>
                        </>
                      ) : weeklyStatus === 'available' ? (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Available</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Locked</span>
                        </>
                      )}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-400 tabular-nums">3 Stages · Up to 500 XP</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {weeklyCompletedRecord?.title || weeklyScenario?.title || 'Multi-Step Grand Scam Defense'}
                  </h2>
                </div>
              </div>

              {/* Weekly Live Countdown */}
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-[var(--aegis-surface-subtle)] px-3.5 py-2 rounded-xl border border-[var(--aegis-border)] self-start sm:self-center tabular-nums">
                <Clock className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0" />
                <span>
                  {weeklyStatus === 'completed'
                    ? `Resets in ${weeklyCountdown.mondayResetFormatted}`
                    : weeklyStatus === 'available'
                    ? `Ends in ${weeklyCountdown.formatted}`
                    : `Unlocks in ${weeklyCountdown.formatted}`}
                </span>
              </div>
            </div>

            {/* WEEKLY STATE: COMPLETED */}
            {weeklyStatus === 'completed' && weeklyCompletedRecord ? (
              renderResultScreen(weeklyCompletedRecord, 'weekly')
            ) : weeklyStatus === 'locked' ? (
              /* WEEKLY STATE: LOCKED (Monday - Friday) */
              <div className="space-y-5">
                <p className={`${isSenior ? 'text-base sm:text-lg' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl`}>
                  Every Saturday and Sunday, Aegis unlocks a 3-stage escalation scenario synthesizing the scam patterns you studied all week for up to 500 bonus XP.
                </p>

                <div className={`grid grid-cols-1 ${isSenior ? '' : 'md:grid-cols-2'} gap-4`}>
                  <div className="p-5 rounded-2xl bg-[var(--aegis-surface-subtle)] border border-[var(--aegis-border)] space-y-2">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Countdown to Saturday Unlock
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {weeklyCountdown.formatted}
                    </p>
                    <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-600 dark:text-slate-400`}>
                      Opens automatically Saturday at 12:00 AM local time.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-[var(--aegis-surface-subtle)] border border-[var(--aegis-border)] space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Topics Queued for Your Scenario
                    </p>
                    <ul className={`space-y-1.5 ${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-200`}>
                      {studiedModuleTitles.slice(0, 3).map((title, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                          <span className="truncate">{title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-600 dark:text-slate-400`}>
                    Complete more modules before Saturday to expand your weekend challenge pool.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('modules')}
                    className={`${touchButtonHeight} px-5 py-2.5 rounded-xl border border-[var(--aegis-border-strong)] text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors`}
                  >
                    <BookOpen className="w-4 h-4 text-indigo-700 dark:text-indigo-300" />
                    <span>Practice Modules to Prepare</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : weeklyPreviewEval ? (
              renderResultScreen(
                {
                  id: `preview-weekly-${currentWeekId}`,
                  userId: user.uid,
                  date: todayStr,
                  weekId: currentWeekId,
                  type: 'weekly',
                  title: weeklyPreviewEval.scenario.title,
                  scenarioKey: weeklyPreviewEval.scenario.scenarioKey,
                  topicsUsed: weeklyPreviewEval.scenario.topicsCovered,
                  scenario: weeklyPreviewEval.scenario,
                  evaluation: weeklyPreviewEval.evaluation,
                  userResponses: weeklyPreviewEval.userResponses,
                  status: 'pending',
                  score: weeklyPreviewEval.evaluation.score,
                  xpAwarded: 0,
                },
                'weekly',
                {
                  isPreview: true,
                  onRetryPreview: () => handleRetryChallengePreview('weekly'),
                  onEditResponse: () => setWeeklyPreviewEval(null),
                }
              )
            ) : !weeklyScenario ? (
              /* WEEKLY STATE: AVAILABLE (Weekend, not yet generated) */
              <div className="space-y-5">
                <div className="rounded-2xl border border-[var(--aegis-border)] bg-[var(--aegis-surface-subtle)] p-5 space-y-2">
                  <p className={`${isSenior ? 'text-base sm:text-lg' : 'text-sm'} text-slate-700 dark:text-slate-200 leading-relaxed max-w-2xl`}>
                    This weekend&apos;s 3-stage challenge is unlocked! Handle an evolving scam across initial lure, pressure escalation, and payout attempt to earn up to 500 bonus XP.
                  </p>
                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-300 tabular-nums">
                    Status: Weekend challenge active · Ends in {weeklyCountdown.formatted}
                  </p>
                </div>

                {weeklyGenError && (
                  <ErrorStateCard
                    compact
                    message={weeklyGenError}
                    onRetry={handleGenerateWeekly}
                    retrying={generatingWeekly}
                    isSenior={isSenior}
                  />
                )}

                <button
                  type="button"
                  disabled={generatingWeekly}
                  onClick={handleGenerateWeekly}
                  className={`${touchButtonHeight} py-3 px-6 aegis-btn-primary disabled:opacity-60 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer`}
                >
                  {generatingWeekly ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Preparing 3-Stage Scenario...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Start Weekend Challenge</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* WEEKLY STATE: AVAILABLE (Multi-Step Solver) */
              <div className="space-y-6">
                {weeklyScenario.isFallback && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-amber-900 dark:text-amber-100 leading-relaxed`}>
                      {formatAiBusyMessage('scenario', weeklyScenario.retryAfterSec, weeklyScenario.code)}
                    </p>
                    <button
                      type="button"
                      disabled={generatingWeekly || submittingWeekly}
                      onClick={handleGenerateWeekly}
                      className={`${isSenior ? 'min-h-[48px]' : 'min-h-[38px]'} px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${generatingWeekly ? 'animate-spin' : ''}`} />
                      <span>{generatingWeekly ? 'Retrying...' : 'Retry AI'}</span>
                    </button>
                  </div>
                )}

                <p className={`${isSenior ? 'text-base sm:text-lg' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
                  {weeklyScenario.description}
                </p>

                {/* Connected Multi-Step Stage Indicator */}
                <nav
                  aria-label="Weekly challenge stages"
                  className={`grid ${isSenior ? 'grid-cols-1 gap-2.5' : 'grid-cols-1 sm:grid-cols-3 gap-3'}`}
                >
                  {weeklyScenario.steps.map((st, idx) => {
                    const answered = (weeklyAnswers[idx] || '').trim().length >= 15;
                    const active = weeklyStepIndex === idx;
                    return (
                      <button
                        key={st.stepNumber}
                        type="button"
                        aria-current={active ? 'step' : undefined}
                        onClick={() => {
                          setWeeklyValidationError('');
                          setWeeklyStepIndex(idx);
                        }}
                        className={`${touchButtonHeight} p-3 rounded-xl text-left border flex items-center gap-3 cursor-pointer transition-colors ${
                          active
                            ? 'bg-indigo-700 border-indigo-700 text-white shadow-xs'
                            : answered
                            ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                            : 'bg-[var(--aegis-surface-subtle)] border-[var(--aegis-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                            active
                              ? 'bg-white text-indigo-800'
                              : answered
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {answered && !active ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                        </span>
                        <div className="min-w-0">
                          <span
                            className={`block text-[11px] font-semibold uppercase tracking-wide ${
                              active
                                ? 'text-indigo-100'
                                : answered
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            Step {idx + 1} of {weeklyScenario.steps.length}
                          </span>
                          <span className="block text-xs sm:text-sm font-bold truncate">
                            {st.stageLabel}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </nav>

                {weeklyScenario.steps[weeklyStepIndex] && (
                  <form onSubmit={handleSubmitWeekly} className="space-y-5" noValidate>
                    {(() => {
                      const step = weeklyScenario.steps[weeklyStepIndex];
                      const currentVal = weeklyAnswers[weeklyStepIndex] || '';
                      const isLastStep = weeklyStepIndex === weeklyScenario.steps.length - 1;

                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                Stage {weeklyStepIndex + 1} of {weeklyScenario.steps.length}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>Channel: {step.channel}</span>
                              <span aria-hidden="true">·</span>
                              <span>From: {step.senderLabel}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowWeeklyHint((v) => !v)}
                              className={`${isSenior ? 'min-h-[48px]' : 'min-h-[38px]'} px-3 py-1 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 inline-flex items-center gap-1.5 cursor-pointer`}
                            >
                              {showWeeklyHint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              <span>{showWeeklyHint ? 'Hide Hint' : 'Stage Hint'}</span>
                            </button>
                          </div>

                          {/* Realistic Channel-Specific HTML/CSS Stage Mockup */}
                          <ScenarioMessageMockup
                            scamType={weeklyScenario.scamType}
                            channel={step.channel}
                            senderLabel={step.senderLabel}
                            title={`${weeklyScenario.title} — ${step.stageLabel}`}
                            messageContent={step.messageContent}
                            isSenior={isSenior}
                          />

                          {showWeeklyHint && (
                            <div className={`p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 ${isSenior ? 'text-sm' : 'text-xs'} text-indigo-900 dark:text-indigo-200`}>
                              <strong>Hint:</strong> {step.hint}
                            </div>
                          )}

                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label
                                htmlFor={`weekly-stage-${weeklyStepIndex}`}
                                className={`block ${isSenior ? 'text-sm' : 'text-xs'} font-semibold text-slate-700 dark:text-slate-300`}
                              >
                                {step.prompt}
                              </label>
                              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0 ml-2">
                                {currentVal.trim().length} chars (min 15)
                              </span>
                            </div>
                            <textarea
                              id={`weekly-stage-${weeklyStepIndex}`}
                              rows={isSenior ? 5 : 4}
                              disabled={submittingWeekly}
                              value={currentVal}
                              onChange={(e) => {
                                const next = [...weeklyAnswers];
                                next[weeklyStepIndex] = e.target.value;
                                setWeeklyAnswers(next);
                                if (weeklyValidationError) setWeeklyValidationError('');
                              }}
                              aria-invalid={Boolean(weeklyValidationError)}
                              placeholder="Explain your exact response for this stage..."
                              className={`aegis-input w-full p-4 ${isSenior ? 'text-base' : 'text-sm'} disabled:opacity-60 ${
                                weeklyValidationError ? '!border-rose-500' : ''
                              }`}
                            />
                            {weeklyValidationError && (
                              <p className="text-xs text-rose-600 dark:text-rose-400 mt-1.5 font-medium">
                                {weeklyValidationError}
                              </p>
                            )}
                          </div>

                          {weeklySubmitError && (
                            <ErrorStateCard
                              compact
                              message={weeklySubmitError}
                              onRetry={() => handleSubmitWeekly({ preventDefault: () => {} } as React.FormEvent)}
                              retrying={submittingWeekly}
                              isSenior={isSenior}
                            />
                          )}

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                            <button
                              type="button"
                              disabled={weeklyStepIndex === 0 || submittingWeekly}
                              onClick={() => {
                                setWeeklyValidationError('');
                                setWeeklyStepIndex((i) => Math.max(0, i - 1));
                              }}
                              className={`${touchButtonHeight} px-4 py-2.5 rounded-xl border border-[var(--aegis-border-strong)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed`}
                            >
                              <ArrowLeft className="w-4 h-4" />
                              <span>Previous Stage</span>
                            </button>

                            {!isLastStep ? (
                              <button
                                type="button"
                                onClick={handleWeeklyNextStep}
                                className={`${touchButtonHeight} px-5 py-2.5 aegis-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer`}
                              >
                                <span>Next Stage</span>
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                type="submit"
                                disabled={submittingWeekly}
                                className={`${touchButtonHeight} px-6 py-2.5 aegis-btn-primary disabled:opacity-60 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed`}
                              >
                                {submittingWeekly ? (
                                  <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Evaluating 3 Stages...</span>
                                  </>
                                ) : (
                                  <>
                                    <Send className="w-4 h-4" />
                                    <span>Submit Weekend Challenge</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </form>
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* ==========================================
           COMPLETED HISTORY TAB
           ========================================== */
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 self-start">
              {(['all', 'daily', 'weekly'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setHistoryFilter(f)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                    historyFilter === f
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f === 'all' ? 'All Completed' : f === 'daily' ? 'Daily' : 'Weekly'}
                </button>
              ))}
            </div>

            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Showing {filteredHistory.length} unique scenarios
            </span>
          </div>

          {filteredHistory.length === 0 ? (
            <EmptyStateCard
              icon={<History className="w-6 h-6" />}
              title="No completed challenges yet"
              description="Complete today's Daily Challenge or a Weekend Challenge to build your defense history here."
              isSenior={isSenior}
              actions={[
                {
                  label: 'Go to Active Challenges',
                  onClick: () => setActiveTab('active'),
                },
              ]}
            />
          ) : (
            <div className="space-y-4">
              {filteredHistory.map((item) => {
                const isExpanded = expandedHistoryId === item.id;
                const tier = getScoreTier(item.score);
                return (
                  <article
                    key={item.id}
                    className="aegis-card p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className={`font-semibold ${item.type === 'weekly' ? 'text-indigo-600 dark:text-indigo-400' : 'text-amber-600 dark:text-amber-400'}`}>
                            {item.type === 'weekly' ? 'Weekly Challenge' : 'Daily Challenge'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.date || item.weekId}</span>
                          <span aria-hidden="true">·</span>
                          <span className={tier.textClass}>{tier.label}</span>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right tabular-nums">
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {item.score}/100
                          </p>
                          <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            +{item.xpAwarded} XP
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedHistoryId(isExpanded ? null : item.id)}
                          className={`${touchButtonHeight} px-3.5 py-2 rounded-xl border border-[var(--aegis-border-strong)] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer`}
                        >
                          <span>{isExpanded ? 'Hide' : 'Review'}</span>
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-4 border-t border-[var(--aegis-border)] space-y-4">
                        {item.scenario?.messageContent && (
                          <ScenarioMessageMockup
                            scamType={item.scenario?.scamType}
                            channel={item.scenario?.channel}
                            senderLabel={item.scenario?.senderLabel}
                            title={item.title}
                            messageContent={item.scenario.messageContent}
                            isSenior={isSenior}
                            compact
                          />
                        )}

                        {item.userResponses && item.userResponses.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              Your Submitted Defense
                            </p>
                            {item.userResponses.map((resp, idx) => (
                              <p
                                key={idx}
                                className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300 bg-[var(--aegis-surface-subtle)] p-3.5 rounded-xl border border-[var(--aegis-border)]`}
                              >
                                {item.userResponses && item.userResponses.length > 1 ? `Stage ${idx + 1}: ` : ''}
                                {resp}
                              </p>
                            ))}
                          </div>
                        )}

                        {item.evaluation?.feedback && (
                          <div className={`p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 space-y-2 ${isSenior ? 'text-sm' : 'text-xs'}`}>
                            <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                              {item.evaluation?.isFallback || item.evaluation?.feedbackMode === 'basic'
                                ? 'Basic Feedback'
                                : 'AI Feedback'}
                            </p>
                            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                              {item.evaluation.feedback}
                            </p>
                            {item.evaluation.whatToImprove && (
                              <p className="text-slate-600 dark:text-slate-400">
                                <strong>Key takeaway:</strong> {item.evaluation.whatToImprove}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
