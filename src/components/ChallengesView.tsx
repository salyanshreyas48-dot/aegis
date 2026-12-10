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
  AlertCircle,
  Lock,
  Clock,
  RefreshCw,
  Loader2,
  Trophy,
  BookOpen,
  ShieldCheck,
  Eye,
  EyeOff,
  History,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { db } from '../firebase';
import { collection, query, where, getDocs, getDoc, setDoc, doc, limit } from 'firebase/firestore';
import { getWeekId } from '../utils/week';
import { isRealFirebaseUser, readDemoSandbox, updateDemoProfile } from '../utils/demoStore';

interface ChallengeEvaluation {
  score: number;
  xpAwarded: number;
  whatTheyDidRight: string;
  whatToImprove: string;
  redFlagsCaught: string[];
  missedRedFlags: string[];
  feedback: string;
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
      textClass: 'text-sky-700 dark:text-sky-300',
      panelClass: 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800',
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
      setLoadError(err?.message || 'Unable to load your challenge state from Firestore.');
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
      setDailyAnswer('');
      setDailyValidationError('');
      setDailySubmitError(null);
      setShowDailyHint(false);
      await recordSeenScenario('daily', scenario);
      showToast('success', "Today's unique scenario is ready.");
    } catch (err: any) {
      console.error('Daily generation error:', err);
      setDailyGenError(err?.message || "Failed to generate today's challenge. Please try again.");
      showToast('error', "Could not load today's challenge.");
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
        scenarioTitle: dailyScenario.title,
        scamType: dailyScenario.scamType,
        scenarioPrompt: `${dailyScenario.description} Message: ${dailyScenario.messageContent}`,
        redFlags: dailyScenario.redFlags || [],
        correctAction: dailyScenario.correctAction || '',
        userResponses: [trimmed],
      });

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
      setChallengeRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);
      showToast('success', `Daily Challenge completed! Score ${evaluation.score}/100 (+${evaluation.xpAwarded} XP).`);
    } catch (err: any) {
      console.error('Daily submit error:', err);
      setDailySubmitError(err?.message || 'Unable to submit your response right now. Please retry.');
      showToast('error', 'Submission failed. Please retry.');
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
      setWeeklyStepIndex(0);
      setWeeklyAnswers(new Array(scenario.steps?.length || 3).fill(''));
      setWeeklyValidationError('');
      setWeeklySubmitError(null);
      setShowWeeklyHint(false);
      await recordSeenScenario('weekly', scenario);
      showToast('success', 'Weekend 3-stage challenge is ready.');
    } catch (err: any) {
      console.error('Weekly generation error:', err);
      setWeeklyGenError(err?.message || 'Failed to generate weekend challenge. Please try again.');
      showToast('error', 'Could not start weekend challenge.');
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
        scenarioTitle: weeklyScenario.title,
        scamType: weeklyScenario.scamType,
        scenarioPrompt: combinedPrompt,
        redFlags: weeklyScenario.redFlags || [],
        correctAction: weeklyScenario.correctAction || '',
        userResponses: totalResponses,
      });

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
      setChallengeRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);
      showToast('success', `Weekly Challenge completed! Score ${evaluation.score}/100 (+${evaluation.xpAwarded} XP).`);
    } catch (err: any) {
      console.error('Weekly submit error:', err);
      setWeeklySubmitError(err?.message || 'Unable to submit your weekend challenge. Please retry.');
      showToast('error', 'Weekly submission failed. Please retry.');
    } finally {
      setSubmittingWeekly(false);
    }
  };

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return challengeRecords;
    return challengeRecords.filter((r) => r.type === historyFilter);
  }, [challengeRecords, historyFilter]);

  const touchButtonHeight = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  // Reusable Result Screen Renderer
  const renderResultScreen = (record: ChallengeRecord, kind: 'daily' | 'weekly') => {
    const evalData = record.evaluation;
    const scenarioData = record.scenario;
    const tier = getScoreTier(record.score);

    return (
      <div className="space-y-6 pt-2">
        {/* Top Score + XP Banner */}
        <div className={`rounded-2xl border p-5 sm:p-6 ${tier.panelClass}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className={`w-6 h-6 shrink-0 mt-0.5 ${tier.textClass}`} />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className={tier.textClass}>{tier.label}</span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {kind === 'daily' ? 'Daily Challenge Complete' : 'Weekend Challenge Complete'}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {record.title}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-6 shrink-0">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Score</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                  {record.score}
                  <span className="text-sm font-semibold text-slate-500">/100</span>
                </p>
              </div>
              <div className="h-10 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">XP Earned</p>
                <p className="text-2xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums">
                  +{record.xpAwarded}
                </p>
              </div>
            </div>
          </div>

          {evalData?.feedback && (
            <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-200 leading-relaxed mt-4 pt-4 border-t border-black/5 dark:border-white/10`}>
              {evalData.feedback}
            </p>
          )}
        </div>

        {/* AI Breakdown Grid */}
        {evalData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-2">
              <h4 className="font-bold text-emerald-700 dark:text-emerald-400 text-sm flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>What You Did Right</span>
              </h4>
              <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
                {evalData.whatTheyDidRight}
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-2">
              <h4 className="font-bold text-amber-700 dark:text-amber-400 text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>What to Improve</span>
              </h4>
              <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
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
            <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-2">
                    Red Flags You Spotted
                  </h4>
                  {caughtFlags.length > 0 ? (
                    <ul className={`space-y-1.5 ${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300`}>
                      {caughtFlags.map((f: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold" aria-hidden="true">✓</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Focus on calling out specific sender, link, or urgency clues next time.
                    </p>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold text-rose-700 dark:text-rose-400 mb-2">
                    Cues to Watch Closer
                  </h4>
                  {missedFlags.length > 0 ? (
                    <ul className={`space-y-1.5 ${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300`}>
                      {missedFlags.map((f: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-rose-500 font-bold" aria-hidden="true">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      None missed — you caught every key warning sign.
                    </p>
                  )}
                </div>
              </div>

              {scenarioData?.correctAction && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1">
                    Recommended Defense Action
                  </p>
                  <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-600 dark:text-slate-300 leading-relaxed`}>
                    {scenarioData.correctAction}
                  </p>
                </div>
              )}
            </div>
          );
        })()}

        {/* Next Challenge Countdown + Action Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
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
              className={`${touchButtonHeight} px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Practice Modules</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className={`${touchButtonHeight} px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>View Leaderboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl border shadow-lg flex items-center gap-3 text-sm font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-sky-50 dark:bg-sky-950/90 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header + Segmented View Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{isSenior ? 'Senior Citizen Track' : 'Student Track'}</span>
            <span aria-hidden="true">·</span>
            <span>Week {currentWeekId}</span>
            <span aria-hidden="true">·</span>
            <span>{challengeRecords.length} unique challenges completed</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Daily &amp; Weekly Challenges
          </h1>
          <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-500 dark:text-slate-400`}>
            Practice live AI scam defense scenarios tailored to your progress with zero repeated situations.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Challenge views"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 self-start md:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'active'}
            onClick={() => setActiveTab('active')}
            className={`${touchButtonHeight} px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTab === 'active'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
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
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>History ({challengeRecords.length})</span>
          </button>
        </div>
      </div>

      {/* Firestore Load Error Banner with Retry */}
      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadChallengesData}
            className={`${touchButtonHeight} px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loadingState ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading challenges">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-slate-800" />
                  <div className="space-y-2">
                    <div className="h-3 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-6 w-56 bg-slate-200 dark:bg-slate-800 rounded" />
                  </div>
                </div>
                <div className="h-5 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
              </div>
              <div className="h-4 w-3/4 bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-11 w-48 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            </div>
          ))}
        </div>
      ) : activeTab === 'active' ? (
        <div className="space-y-6">
          {/* ==========================================
              1. DAILY CHALLENGE CARD
             ========================================== */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Flame className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="text-amber-600 dark:text-amber-400">Today&apos;s Challenge</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        dailyStatus === 'completed'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-sky-600 dark:text-sky-400'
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
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">Up to 150 XP</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {todayCompletedRecord?.title || dailyScenario?.title || 'Daily Scam Defense Drill'}
                  </h2>
                </div>
              </div>

              {/* Daily Live Countdown Timer */}
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 self-start sm:self-center tabular-nums">
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  {dailyStatus === 'completed' ? 'Next in' : 'Resets in'} {dailyCountdown.formatted}
                </span>
              </div>
            </div>

            {/* DAILY STATE: COMPLETED */}
            {dailyStatus === 'completed' && todayCompletedRecord ? (
              renderResultScreen(todayCompletedRecord, 'daily')
            ) : !dailyScenario ? (
              /* DAILY STATE: AVAILABLE (Not generated yet today) */
              <div className="space-y-5">
                <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl`}>
                  Test your instincts against a fresh, realistic scam tailored to your studied topics ({studiedModuleTitles.slice(0, 2).join(', ')}). Every scenario is tracked so you never get a repeat.
                </p>

                {dailyGenError && (
                  <div
                    role="alert"
                    className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{dailyGenError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleGenerateDaily}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {generatingDaily ? (
                  <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3 animate-pulse" aria-busy="true">
                    <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
                    <div className="h-16 w-full bg-slate-200 dark:bg-slate-700 rounded-xl" />
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={generatingDaily}
                    onClick={handleGenerateDaily}
                    className={`${touchButtonHeight} py-3 px-6 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm rounded-2xl shadow-sm transition-colors inline-flex items-center gap-2 cursor-pointer`}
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
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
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
                    className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {showDailyHint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showDailyHint ? 'Hide Hint' : 'Need a Hint?'}</span>
                  </button>
                </div>

                <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
                  {dailyScenario.description}
                </p>

                <div className="bg-slate-50 dark:bg-slate-800/60 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Intercepted Message / Transcript
                  </p>
                  <p className={`${isSenior ? 'text-sm' : 'text-xs'} font-mono text-slate-800 dark:text-slate-100 leading-relaxed`}>
                    {dailyScenario.messageContent}
                  </p>
                </div>

                {showDailyHint && dailyScenario.redFlags?.length > 0 && (
                  <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-200">
                    <strong>Hint:</strong> Look closely at {dailyScenario.redFlags[0].toLowerCase()}.
                  </div>
                )}

                {dailySubmitError && (
                  <div
                    role="alert"
                    className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{dailySubmitError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleSubmitDaily(e as any)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                )}

                <form onSubmit={handleSubmitDaily} className="space-y-4" noValidate>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="daily-challenge-answer"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        How do you spot the scam and protect yourself?
                      </label>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {dailyAnswer.trim().length} chars (min 15)
                      </span>
                    </div>
                    <textarea
                      id="daily-challenge-answer"
                      rows={4}
                      disabled={submittingDaily}
                      value={dailyAnswer}
                      onChange={(e) => {
                        setDailyAnswer(e.target.value);
                        if (dailyValidationError) setDailyValidationError('');
                      }}
                      aria-invalid={Boolean(dailyValidationError)}
                      aria-describedby={dailyValidationError ? 'daily-val-error' : undefined}
                      placeholder="List the red flags you see and your exact safety actions..."
                      className={`w-full p-4 ${isSenior ? 'text-base' : 'text-sm'} bg-slate-50 dark:bg-slate-800 border rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100 disabled:opacity-60 ${
                        dailyValidationError
                          ? 'border-rose-400 dark:border-rose-600'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    />
                    {dailyValidationError && (
                      <p id="daily-val-error" className="text-xs text-rose-600 dark:text-rose-400 mt-1.5">
                        {dailyValidationError}
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingDaily}
                      className={`${touchButtonHeight} py-3 px-6 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm rounded-2xl shadow-sm transition-colors inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed`}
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
              2. WEEKEND GRAND CHALLENGE CARD
             ========================================== */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    weeklyStatus === 'locked'
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                  }`}
                >
                  {weeklyStatus === 'locked' ? <Lock className="w-6 h-6" /> : <Calendar className="w-6 h-6" />}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="text-indigo-600 dark:text-indigo-400">Weekend Grand Challenge</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        weeklyStatus === 'completed'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : weeklyStatus === 'available'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-500 dark:text-slate-400'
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
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">3 Stages · Up to 500 XP</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {weeklyCompletedRecord?.title || weeklyScenario?.title || 'Multi-Step Grand Scam Defense'}
                  </h2>
                </div>
              </div>

              {/* Weekly Live Countdown */}
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 self-start sm:self-center tabular-nums">
                <Clock className="w-4 h-4 text-indigo-500 shrink-0" />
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
                <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl`}>
                  Every Saturday and Sunday, Aegis unlocks a 3-stage escalation scenario synthesizing the scam patterns you studied all week for up to 500 bonus XP.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Countdown to Saturday Unlock
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {weeklyCountdown.formatted}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Opens automatically Saturday at 12:00 AM local time.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Topics Queued for Your Scenario
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
                      {studiedModuleTitles.slice(0, 3).map((title, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span className="truncate">{title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Complete more modules before Saturday to expand your weekend challenge pool.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('modules')}
                    className={`${touchButtonHeight} px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors`}
                  >
                    <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Practice Modules to Prepare</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : !weeklyScenario ? (
              /* WEEKLY STATE: AVAILABLE (Weekend, not yet generated) */
              <div className="space-y-5">
                <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl`}>
                  This weekend&apos;s 3-stage challenge is unlocked! Handle an evolving scam across initial lure, pressure escalation, and payout attempt to earn up to 500 bonus XP.
                </p>

                {weeklyGenError && (
                  <div
                    role="alert"
                    className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{weeklyGenError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleGenerateWeekly}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={generatingWeekly}
                  onClick={handleGenerateWeekly}
                  className={`${touchButtonHeight} py-3 px-6 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm rounded-2xl shadow-sm transition-colors inline-flex items-center gap-2 cursor-pointer`}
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
                <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-300 leading-relaxed`}>
                  {weeklyScenario.description}
                </p>

                {/* Stage Stepper */}
                <nav aria-label="Weekly challenge stages" className="flex flex-wrap items-center gap-2">
                  {weeklyScenario.steps.map((st, idx) => {
                    const answered = (weeklyAnswers[idx] || '').trim().length >= 15;
                    const active = weeklyStepIndex === idx;
                    return (
                      <button
                        key={st.stepNumber}
                        type="button"
                        onClick={() => {
                          setWeeklyValidationError('');
                          setWeeklyStepIndex(idx);
                        }}
                        className={`${touchButtonHeight} px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                            : answered
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {answered && !active && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        <span>{st.stageLabel}</span>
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
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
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
                              className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {showWeeklyHint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              <span>{showWeeklyHint ? 'Hide Hint' : 'Stage Hint'}</span>
                            </button>
                          </div>

                          <div className="bg-slate-50 dark:bg-slate-800/60 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              Stage {step.stepNumber} Interaction
                            </p>
                            <p className={`${isSenior ? 'text-sm' : 'text-xs'} font-mono text-slate-800 dark:text-slate-100 leading-relaxed`}>
                              {step.messageContent}
                            </p>
                          </div>

                          {showWeeklyHint && (
                            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-900 dark:text-indigo-200">
                              <strong>Hint:</strong> {step.hint}
                            </div>
                          )}

                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label
                                htmlFor={`weekly-stage-${weeklyStepIndex}`}
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                              >
                                {step.prompt}
                              </label>
                              <span className="text-xs text-slate-400 tabular-nums shrink-0 ml-2">
                                {currentVal.trim().length} chars (min 15)
                              </span>
                            </div>
                            <textarea
                              id={`weekly-stage-${weeklyStepIndex}`}
                              rows={4}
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
                              className={`w-full p-4 ${isSenior ? 'text-base' : 'text-sm'} bg-slate-50 dark:bg-slate-800 border rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-slate-100 disabled:opacity-60 ${
                                weeklyValidationError
                                  ? 'border-rose-400 dark:border-rose-600'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            />
                            {weeklyValidationError && (
                              <p className="text-xs text-rose-600 dark:text-rose-400 mt-1.5">
                                {weeklyValidationError}
                              </p>
                            )}
                          </div>

                          {weeklySubmitError && (
                            <div
                              role="alert"
                              className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>{weeklySubmitError}</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => handleSubmitWeekly(e as any)}
                                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer shrink-0"
                              >
                                Retry
                              </button>
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                            <button
                              type="button"
                              disabled={weeklyStepIndex === 0 || submittingWeekly}
                              onClick={() => {
                                setWeeklyValidationError('');
                                setWeeklyStepIndex((i) => Math.max(0, i - 1));
                              }}
                              className={`${touchButtonHeight} px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed`}
                            >
                              <ArrowLeft className="w-4 h-4" />
                              <span>Previous Stage</span>
                            </button>

                            {!isLastStep ? (
                              <button
                                type="button"
                                onClick={handleWeeklyNextStep}
                                className={`${touchButtonHeight} px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer`}
                              >
                                <span>Next Stage</span>
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                type="submit"
                                disabled={submittingWeekly}
                                className={`${touchButtonHeight} px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed`}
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
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-4">
              <History className="w-9 h-9 text-slate-400 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  No completed challenges yet
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Complete today&apos;s Daily Challenge or a Weekend Challenge to build your defense history here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('active')}
                className={`${touchButtonHeight} px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer`}
              >
                Go to Active Challenges
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredHistory.map((item) => {
                const isExpanded = expandedHistoryId === item.id;
                const tier = getScoreTier(item.score);
                return (
                  <article
                    key={item.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4"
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
                          <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                            +{item.xpAwarded} XP
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedHistoryId(isExpanded ? null : item.id)}
                          className={`${touchButtonHeight} px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer`}
                        >
                          <span>{isExpanded ? 'Hide' : 'Review'}</span>
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                        {item.scenario?.messageContent && (
                          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200">
                            {item.scenario.messageContent}
                          </div>
                        )}

                        {item.userResponses && item.userResponses.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              Your Submitted Defense
                            </p>
                            {item.userResponses.map((resp, idx) => (
                              <p
                                key={idx}
                                className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-800"
                              >
                                {item.userResponses && item.userResponses.length > 1 ? `Stage ${idx + 1}: ` : ''}
                                {resp}
                              </p>
                            ))}
                          </div>
                        )}

                        {item.evaluation?.feedback && (
                          <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 space-y-2 text-xs">
                            <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                              AI Feedback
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
