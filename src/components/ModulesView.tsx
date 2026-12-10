/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  BookOpen,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Send,
  AlertTriangle,
  Check,
  Lock,
  Unlock,
  RefreshCw,
  Trophy,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react';
import { db } from '../firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';

interface ModulesViewProps {
  modules: any[];
  modulesLoading?: boolean;
  modulesError?: string | null;
  onRetryModules?: () => Promise<void> | void;
  userProgress: any[];
  selectedModule: any;
  onSelectModule: (mod: any) => void;
  onBackToModules: () => void;
  onCompleteLesson: (moduleId: string, lessonId: string) => Promise<{ xpEarned: number; isNewLesson: boolean } | void>;
  onSubmitScenario: (scamType: string, scenarioPrompt: string, userAnswer: string) => Promise<any>;
  userCategory: string;
}

type ModuleFilter = 'all' | 'unlocked' | 'in_progress' | 'completed' | 'locked';

const SCENARIO_PROMPTS: Record<string, string> = {
  phishing:
    'You receive an urgent email from "support@bank-security-verify.com" saying your online banking access is suspended due to unusual login activity and urging you to click "Verify Account Now" within 2 hours. How do you respond?',
  upi_fraud:
    'A buyer interested in your second-hand bicycle says they have sent ₹8,500 via UPI and sends you a QR code asking you to scan it and enter your UPI PIN to "accept the incoming payment". What steps should you take?',
  fake_job:
    'A recruiter messages you on WhatsApp offering a remote part-time role paying $180/day to rate products, and asks you to deposit $60 in crypto to unlock "VIP task payouts". How do you handle this offer?',
  lottery_scam:
    'You get a message with an official-looking PDF claiming your phone number won $500,000 in an international lucky draw, asking for $120 in gift cards to cover customs clearance. How should you respond?',
  otp_fraud:
    'Someone claiming to be a senior bank manager calls saying your debit card will be deactivated in 10 minutes unless you read aloud the 6-digit OTP that just arrived on your phone. What do you do?',
  romance_scam:
    'Someone you met online three weeks ago claims their medical shipment is stuck at overseas customs and asks you to wire $950 urgently via gift cards while declining any live video calls. How do you respond?',
  fake_kyc:
    'An SMS warns that your electricity supply will be disconnected tonight at 9:30 PM because KYC is pending, and instructs you to call a personal mobile number and install AnyDesk. What action do you take?',
  tech_support:
    'Your browser freezes on a loud flashing red screen claiming "Trojan Virus Detected — Call Toll-Free Support immediately or lose all files." How do you safely resolve this?',
  crypto_scam:
    'An online group promises a guaranteed 4% daily return using an "AI Arbitrage Bot" if you deposit $500 and invite three friends for bonus tiers. How do you evaluate and respond to this?',
  social_impersonation:
    'A close friend messages you from a brand-new social account saying "My old account was hacked and I lost my wallet abroad—please send $200 urgently and I will repay Monday." What do you do?',
  fake_shopping:
    'A sponsored social media ad offers a flagship gaming console for 85% off ($59) on a newly registered ".shop" website that only accepts prepaid card entry with no return address. How do you handle it?',
  loan_app_fraud:
    'An instant loan app advertises zero-paperwork cash in 5 minutes, but asks for full access to your phone contacts, SMS messages, and photo gallery during setup. What is the safe decision?',
  sextortion:
    'An unfamiliar account claims they recorded a video of you and threatens to send it to your contacts unless you transfer $800 in Bitcoin within 24 hours. How should you respond?',
  deepfake_scam:
    'You receive a frantic phone call that sounds exactly like a family member saying they had a car accident, begging you to keep it secret from other relatives and wire bail money right now. What do you do?',
  malware_apps:
    'An SMS sends a direct ".apk" download link claiming it is a mandatory banking security update not yet on the official app store. How do you respond?',
};

function getLessonOrderValue(lesson: any, fallbackIdx: number): number {
  if (typeof lesson?.order === 'number') return lesson.order;
  const idMatch = String(lesson?.id || '').match(/-(\d+)$/);
  if (idMatch) return Number(idMatch[1]);
  return fallbackIdx;
}

export const ModulesView: React.FC<ModulesViewProps> = ({
  modules,
  modulesLoading = false,
  modulesError = null,
  onRetryModules,
  userProgress,
  selectedModule,
  onSelectModule,
  onBackToModules,
  onCompleteLesson,
  onSubmitScenario,
  userCategory,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ModuleFilter>('all');

  const [lessons, setLessons] = useState<any[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [lessonError, setLessonError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  // activeLessonIndex: 0..lessons.length-1 = lesson, lessons.length = module-end scenario
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const [completingLesson, setCompletingLesson] = useState(false);

  const [scenarioAnswer, setScenarioAnswer] = useState('');
  const [scenarioValidationError, setScenarioValidationError] = useState('');
  const [scenarioError, setScenarioError] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState<any>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Compute lock status per module:
  // First 3 foundational modules are unlocked by default; Module N unlocks once Module N-1 is completed (or if Module N already has progress).
  const moduleStates = useMemo(() => {
    return modules.map((mod, idx) => {
      const progressRecord = userProgress.find((p) => p.moduleId === mod.id);
      const isCompleted = progressRecord?.status === 'completed';
      const completedLessons: string[] = progressRecord?.completedLessons || [];
      const totalLessons = mod.lessonsCount || mod.lessons?.length || 1;
      const totalSteps = totalLessons + 1; // lessons + scenario
      const completedSteps = Math.min(totalLessons, completedLessons.length) + (isCompleted ? 1 : 0);
      const progressPercent = isCompleted ? 100 : Math.round((completedSteps / totalSteps) * 100);

      const prevMod = idx > 0 ? modules[idx - 1] : null;
      const prevCompleted = prevMod
        ? userProgress.some((p) => p.moduleId === prevMod.id && p.status === 'completed')
        : true;
      const hasOwnProgress = completedLessons.length > 0 || isCompleted;
      const isUnlocked = idx < 3 || prevCompleted || hasOwnProgress;

      return {
        mod,
        idx,
        progressRecord,
        isCompleted,
        completedLessons,
        totalLessons,
        progressPercent,
        isUnlocked,
        unlockRequirement: prevMod ? `Complete "${prevMod.title}" to unlock` : '',
      };
    });
  }, [modules, userProgress]);

  // Load lessons from Firestore whenever selectedModule changes or retry is triggered
  useEffect(() => {
    if (!selectedModule) return;
    let cancelled = false;

    async function fetchLessonsFromFirestore() {
      setLoadingLessons(true);
      setLessonError('');
      try {
        const q = query(
          collection(db, 'lessons'),
          where('moduleId', '==', selectedModule.id),
          limit(50)
        );
        const snap = await getDocs(q);
        if (cancelled) return;

        let list: any[] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

        // Fall back to module catalog lessons in memory if not yet seeded in Firestore
        if (list.length === 0 && Array.isArray(selectedModule.lessons) && selectedModule.lessons.length > 0) {
          list = selectedModule.lessons.map((les: any, i: number) => ({
            ...les,
            moduleId: selectedModule.id,
            order: i,
          }));
        }

        if (cancelled) return;

        list = list
          .map((item, i) => ({ item, sortVal: getLessonOrderValue(item, i) }))
          .sort((a, b) => a.sortVal - b.sortVal)
          .map((entry) => entry.item);

        setLessons(list);

        // Resume at first incomplete lesson (or scenario if all lessons complete and module incomplete)
        const progressRecord = userProgress.find((p) => p.moduleId === selectedModule.id);
        setEvaluationResult(progressRecord?.lastScenarioEvaluation || null);
        setScenarioAnswer('');
        setScenarioValidationError('');
        setScenarioError('');

        const doneIds: string[] = progressRecord?.completedLessons || [];
        const firstIncompleteIdx = list.findIndex((l) => !doneIds.includes(l.id));
        if (firstIncompleteIdx !== -1) {
          setActiveLessonIndex(firstIncompleteIdx);
        } else if (progressRecord?.status !== 'completed' && list.length > 0) {
          setActiveLessonIndex(list.length); // Jump straight to unlocked scenario
        } else {
          setActiveLessonIndex(0);
        }
      } catch (err: any) {
        if (cancelled) return;
        console.error('Error querying lessons from Firestore:', err);
        setLessonError(err?.message || 'Failed to load lessons from Firestore. Please check your connection and retry.');
      } finally {
        if (!cancelled) setLoadingLessons(false);
      }
    }

    fetchLessonsFromFirestore();
    return () => {
      cancelled = true;
    };
    // Only re-fetch when selected module id or manual retry changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModule?.id, reloadNonce]);

  const filteredModuleStates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return moduleStates.filter((st) => {
      const matchesSearch =
        !q ||
        st.mod.title.toLowerCase().includes(q) ||
        st.mod.description.toLowerCase().includes(q) ||
        String(st.mod.scamType || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'completed') return st.isCompleted;
      if (statusFilter === 'in_progress') return !st.isCompleted && st.completedLessons.length > 0;
      if (statusFilter === 'unlocked') return st.isUnlocked;
      if (statusFilter === 'locked') return !st.isUnlocked;
      return true;
    });
  }, [moduleStates, searchQuery, statusFilter]);

  const handleMarkComplete = async () => {
    if (!selectedModule || !lessons[activeLessonIndex] || completingLesson) return;
    const currentLesson = lessons[activeLessonIndex];
    setCompletingLesson(true);
    try {
      const result = await onCompleteLesson(selectedModule.id, currentLesson.id);
      if (result && result.isNewLesson) {
        showToast('success', `Lesson completed! +${result.xpEarned} XP earned.`);
      } else {
        showToast('success', 'Lesson completion verified.');
      }
    } catch (err: any) {
      console.error('Failed to mark lesson complete:', err);
      showToast('error', err?.message || 'Failed to save lesson progress. Please retry.');
    } finally {
      setCompletingLesson(false);
    }
  };

  const handleEvaluateScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    setScenarioValidationError('');
    setScenarioError('');

    const trimmed = scenarioAnswer.trim();
    if (!trimmed) {
      setScenarioValidationError('Please enter how you would respond to this scenario.');
      return;
    }
    if (trimmed.length < 15) {
      setScenarioValidationError('Please write at least 15 characters explaining your safety actions.');
      return;
    }

    setEvaluating(true);
    const scenarioPrompt =
      SCENARIO_PROMPTS[selectedModule.scamType] ||
      `You encounter a suspicious situation involving ${selectedModule.title}. Explain step-by-step how you verify and protect yourself.`;

    try {
      const res = await onSubmitScenario(selectedModule.scamType, scenarioPrompt, trimmed);
      setEvaluationResult(res);
      showToast('success', `Module completed! Score ${res.score}/100 (+${res.xpAwarded} XP).`);
    } catch (err: any) {
      console.error('Scenario evaluation error:', err);
      setScenarioError(err?.message || 'Unable to evaluate your scenario response. Please try again.');
      showToast('error', 'Evaluation failed. Please retry.');
    } finally {
      setEvaluating(false);
    }
  };

  // RENDER TOAST HELPER
  const toastBanner = toast && (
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
      ) : toast.type === 'error' ? (
        <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
      ) : (
        <Lock className="w-5 h-5 shrink-0 text-sky-600 dark:text-sky-400" />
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
  );

  // ==========================
  // MODULE DETAIL VIEW
  // ==========================
  if (selectedModule) {
    const modIndex = modules.findIndex((m) => m.id === selectedModule.id);
    const modState = moduleStates.find((s) => s.mod.id === selectedModule.id);
    const completedLessons: string[] = modState?.completedLessons || [];
    const isModuleCompleted = modState?.isCompleted ?? false;

    const totalLessons = lessons.length || selectedModule.lessonsCount || 0;
    const completedLessonsCount = lessons.filter((l) => completedLessons.includes(l.id)).length;
    const allLessonsDone = totalLessons > 0 && completedLessonsCount >= totalLessons;
    const totalSteps = totalLessons + 1;
    const completedSteps = completedLessonsCount + (isModuleCompleted ? 1 : 0);
    const detailProgressPercent = isModuleCompleted
      ? 100
      : totalSteps > 0
      ? Math.round((completedSteps / totalSteps) * 100)
      : 0;

    // Lesson i is unlocked if i === 0 or lesson i-1 is completed or lesson i is already completed
    const isLessonUnlocked = (idx: number) => {
      if (idx === 0) return true;
      const targetLesson = lessons[idx];
      const prevLesson = lessons[idx - 1];
      if (targetLesson && completedLessons.includes(targetLesson.id)) return true;
      if (prevLesson && completedLessons.includes(prevLesson.id)) return true;
      return false;
    };

    const isScenarioScreen = activeLessonIndex >= lessons.length;
    const currentLesson = !isScenarioScreen ? lessons[activeLessonIndex] : null;
    const isCurrentLessonDone = currentLesson ? completedLessons.includes(currentLesson.id) : false;
    const canGoNext = !isScenarioScreen && (isCurrentLessonDone || isLessonUnlocked(activeLessonIndex + 1));

    const nextModule = modIndex >= 0 && modIndex + 1 < modules.length ? modules[modIndex + 1] : null;
    const scenarioPromptText =
      SCENARIO_PROMPTS[selectedModule.scamType] ||
      `You encounter a suspicious message related to ${selectedModule.title}. Explain what red flags you spot and how you protect yourself.`;

    const isSenior = userCategory === 'senior';

    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-16">
        {toastBanner}

        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToModules}
            className="min-h-[44px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Modules</span>
          </button>

          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            Module {selectedModule.id.replace('mod-', '')} of {modules.length || 15}
          </span>
        </div>

        {/* Module Header + Progress Bar */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-sky-600 dark:text-sky-400">
                  Module {selectedModule.id.replace('mod-', '')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{lessons.length || selectedModule.lessonsCount} lessons + AI scenario</span>
                {isModuleCompleted && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Completed
                      {typeof modState?.progressRecord?.scenarioScore === 'number'
                        ? ` (${modState.progressRecord.scenarioScore}/100)`
                        : ''}
                    </span>
                  </>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                {selectedModule.title}
              </h1>
              <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-300 leading-relaxed`}>
                {selectedModule.description}
              </p>
            </div>
          </div>

          {/* Module Progress Bar */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                {completedLessonsCount} of {totalLessons} lessons complete
                {isModuleCompleted ? ' · Scenario passed' : allLessonsDone ? ' · Scenario unlocked' : ''}
              </span>
              <span className="text-sky-600 dark:text-sky-400 tabular-nums">{detailProgressPercent}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Module progress"
              aria-valuenow={detailProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  isModuleCompleted ? 'bg-emerald-500' : 'bg-sky-600'
                }`}
                style={{ width: `${detailProgressPercent}%` }}
              />
            </div>
          </div>

          {/* Lesson & Scenario Stepper Rail */}
          {!loadingLessons && !lessonError && lessons.length > 0 && (
            <nav aria-label="Module steps" className="flex items-center gap-2 overflow-x-auto pt-2 pb-1">
              {lessons.map((les, idx) => {
                const done = completedLessons.includes(les.id);
                const unlocked = isLessonUnlocked(idx);
                const active = activeLessonIndex === idx;
                return (
                  <button
                    key={les.id}
                    type="button"
                    disabled={!unlocked}
                    aria-current={active ? 'step' : undefined}
                    onClick={() => {
                      if (!unlocked) {
                        showToast('info', `Complete Lesson ${idx} first to unlock Lesson ${idx + 1}.`);
                        return;
                      }
                      setActiveLessonIndex(idx);
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-sky-600 border-sky-600 text-white shadow-sm cursor-pointer'
                        : done
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 cursor-pointer'
                        : unlocked
                        ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer'
                        : 'bg-slate-100/60 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : !unlocked ? (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>Lesson {idx + 1}</span>
                  </button>
                );
              })}

              <button
                type="button"
                disabled={!allLessonsDone}
                aria-current={isScenarioScreen ? 'step' : undefined}
                onClick={() => {
                  if (!allLessonsDone) {
                    showToast('info', 'Complete all lessons in this module to unlock the AI Scenario.');
                    return;
                  }
                  setActiveLessonIndex(lessons.length);
                }}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                  isScenarioScreen
                    ? 'bg-sky-600 border-sky-600 text-white shadow-sm cursor-pointer'
                    : isModuleCompleted
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer'
                    : allLessonsDone
                    ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-100 cursor-pointer'
                    : 'bg-slate-100/60 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                }`}
              >
                {isModuleCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : !allLessonsDone ? (
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>AI Scenario</span>
              </button>
            </nav>
          )}
        </section>

        {/* Loading Skeleton */}
        {loadingLessons && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6 animate-pulse" aria-busy="true" aria-label="Loading lessons">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="h-5 w-32 bg-slate-200 dark:bg-slate-800 rounded-lg" />
              <div className="h-9 w-40 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            </div>
            <div className="h-7 w-2/3 bg-slate-200 dark:bg-slate-800 rounded-lg" />
            <div className="space-y-2">
              <div className="h-4 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-4 w-5/6 bg-slate-100 dark:bg-slate-800/70 rounded" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="h-40 bg-slate-100 dark:bg-slate-800/70 rounded-2xl" />
              <div className="h-40 bg-slate-100 dark:bg-slate-800/70 rounded-2xl" />
            </div>
          </div>
        )}

        {/* Error State with Retry */}
        {!loadingLessons && lessonError && (
          <div
            role="alert"
            className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-3xl p-8 text-center space-y-4"
          >
            <AlertTriangle className="w-9 h-9 text-rose-500 mx-auto" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-rose-900 dark:text-rose-200">Could not load lessons</h2>
              <p className="text-sm text-rose-700 dark:text-rose-300 max-w-md mx-auto">{lessonError}</p>
            </div>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={onBackToModules}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/40 cursor-pointer"
              >
                Back to Modules
              </button>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Loading</span>
              </button>
            </div>
          </div>
        )}

        {/* Empty State if Module has 0 lessons */}
        {!loadingLessons && !lessonError && lessons.length === 0 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center space-y-4">
            <BookOpen className="w-9 h-9 text-slate-400 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">No lessons found for this module</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Try reloading from Firestore or return to the modules catalog.
            </p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="min-h-[44px] px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Lessons</span>
            </button>
          </div>
        )}

        {/* Active Lesson Card */}
        {!loadingLessons && !lessonError && !isScenarioScreen && currentLesson && (
          <article className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                <span>Lesson {activeLessonIndex + 1} of {lessons.length}</span>
                {isCurrentLessonDone && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Completed
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={completingLesson || isCurrentLessonDone}
                onClick={handleMarkComplete}
                className={`min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-2 ${
                  isCurrentLessonDone
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                    : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm cursor-pointer disabled:opacity-60'
                }`}
              >
                {completingLesson ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : isCurrentLessonDone ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Lesson Completed</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Mark Lesson Complete (+50 XP)</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mb-3">
                  {currentLesson.title}
                </h2>
                <p className={`${isSenior ? 'text-base leading-relaxed' : 'text-sm leading-relaxed'} text-slate-700 dark:text-slate-300`}>
                  {currentLesson.explanation}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-5 sm:p-6">
                  <h3 className="font-bold text-rose-700 dark:text-rose-400 text-sm mb-3 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Red Flags to Watch For</span>
                  </h3>
                  <ul className={`space-y-2 ${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300`}>
                    {currentLesson.redFlags?.map((flag: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-rose-500 font-bold" aria-hidden="true">•</span>
                        <span>{flag}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 rounded-2xl p-5 sm:p-6">
                  <h3 className="font-bold text-emerald-700 dark:text-emerald-400 text-sm mb-3 flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>Do&apos;s and Don&apos;ts</span>
                  </h3>
                  <div className={`space-y-3 ${isSenior ? 'text-sm' : 'text-xs'}`}>
                    <div>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 block mb-1">Do:</span>
                      <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                        {currentLesson.dosAndDonts?.dos?.map((d: string, i: number) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold" aria-hidden="true">✓</span>
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-semibold text-rose-700 dark:text-rose-400 block mb-1">Don&apos;t:</span>
                      <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                        {currentLesson.dosAndDonts?.donts?.map((d: string, i: number) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-rose-600 dark:text-rose-400 font-bold" aria-hidden="true">✗</span>
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              {currentLesson.examples && currentLesson.examples.length > 0 && (
                <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-3">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                    Real-World {currentLesson.examples.length > 1 ? 'Examples' : 'Example'}
                  </h3>
                  <div className="space-y-2">
                    {currentLesson.examples.map((ex: string, i: number) => (
                      <p
                        key={i}
                        className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-200 italic font-mono bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800`}
                      >
                        {ex}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Previous / Next Navigation Bar */}
            <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                disabled={activeLessonIndex === 0}
                onClick={() => setActiveLessonIndex((idx) => Math.max(0, idx - 1))}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous Lesson</span>
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                {!canGoNext && (
                  <span className="text-xs text-slate-500 dark:text-slate-400 text-center sm:text-right">
                    Mark this lesson complete to unlock next step
                  </span>
                )}
                <button
                  type="button"
                  disabled={!canGoNext}
                  onClick={() => {
                    if (activeLessonIndex + 1 < lessons.length) {
                      setActiveLessonIndex(activeLessonIndex + 1);
                    } else if (allLessonsDone) {
                      setActiveLessonIndex(lessons.length);
                    }
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <span>
                    {activeLessonIndex + 1 < lessons.length ? 'Next Lesson' : 'Proceed to AI Scenario'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </article>
        )}

        {/* Module-End AI Scenario Screen */}
        {!loadingLessons && !lessonError && lessons.length > 0 && isScenarioScreen && (
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
            {!allLessonsDone ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Scenario Locked
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Complete all {lessons.length} lessons in this module to unlock the final AI scenario assessment.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = lessons.findIndex((l) => !completedLessons.includes(l.id));
                    setActiveLessonIndex(nextIdx !== -1 ? nextIdx : 0);
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Go to Next Incomplete Lesson
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                        Module-End Scenario Assessment
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Apply what you learned to earn your module completion score and bonus XP
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveLessonIndex(Math.max(0, lessons.length - 1))}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Review Lessons</span>
                  </button>
                </div>

                <div className="bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 rounded-2xl p-5 sm:p-6 space-y-2">
                  <h3 className="font-bold text-sky-900 dark:text-sky-200 text-sm">Scenario Challenge</h3>
                  <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-800 dark:text-slate-200 leading-relaxed`}>
                    {scenarioPromptText}
                  </p>
                </div>

                {scenarioError && (
                  <div
                    role="alert"
                    className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{scenarioError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleEvaluateScenario}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {!evaluationResult ? (
                  <form onSubmit={handleEvaluateScenario} className="space-y-4" noValidate>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="scenario-response-input"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Your Response / Action Plan
                        </label>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {scenarioAnswer.trim().length} characters (min 15)
                        </span>
                      </div>
                      <textarea
                        id="scenario-response-input"
                        rows={4}
                        disabled={evaluating}
                        value={scenarioAnswer}
                        onChange={(e) => {
                          setScenarioAnswer(e.target.value);
                          if (scenarioValidationError) setScenarioValidationError('');
                        }}
                        aria-invalid={Boolean(scenarioValidationError)}
                        aria-describedby={scenarioValidationError ? 'scenario-val-err' : undefined}
                        placeholder="Describe what red flags you noticed and the exact steps you would take..."
                        className={`w-full p-4 ${isSenior ? 'text-base' : 'text-sm'} bg-slate-50 dark:bg-slate-800 border rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100 disabled:opacity-60 ${
                          scenarioValidationError
                            ? 'border-rose-400 dark:border-rose-600'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      />
                      {scenarioValidationError && (
                        <p id="scenario-val-err" className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                          {scenarioValidationError}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end">
                      <button
                        type="submit"
                        disabled={evaluating}
                        className="min-h-[44px] py-3 px-6 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm rounded-2xl shadow-md transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {evaluating ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Evaluating with Aegis AI...</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            <span>Submit for AI Evaluation</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-6 bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-700">
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg">AI Evaluation Results</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {evaluationResult.score >= 85
                            ? 'Excellent Defense — You spotted the threat cleanly.'
                            : evaluationResult.score >= 65
                            ? 'Good Vigilance — Solid habits with minor refinements.'
                            : 'Needs Review — Check the guidance below and try again.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        <div className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center">
                          <span className="block text-[10px] font-semibold uppercase text-slate-400">Score</span>
                          <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                            {evaluationResult.score} / 100
                          </span>
                        </div>
                        <div className="px-4 py-2 rounded-xl bg-sky-600 text-white text-center shadow-sm">
                          <span className="block text-[10px] font-semibold uppercase text-sky-100">Earned</span>
                          <span className="text-lg font-extrabold inline-flex items-center gap-1">
                            <Trophy className="w-4 h-4" />+{evaluationResult.xpAwarded} XP
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className={`space-y-3 ${isSenior ? 'text-sm' : 'text-xs'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
                      <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60">
                        <strong className="text-emerald-800 dark:text-emerald-300 block mb-1">What You Did Right</strong>
                        <p>{evaluationResult.whatTheyDidRight}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60">
                        <strong className="text-amber-800 dark:text-amber-300 block mb-1">Areas to Improve</strong>
                        <p>{evaluationResult.whatToImprove}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <strong className="text-sky-600 dark:text-sky-400 block mb-1">Aegis AI Feedback</strong>
                        <p>{evaluationResult.feedback}</p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEvaluationResult(null);
                          setScenarioAnswer('');
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold cursor-pointer"
                      >
                        Practice Scenario Again
                      </button>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          onClick={onBackToModules}
                          className="min-h-[44px] px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm rounded-xl cursor-pointer"
                        >
                          Back to Modules
                        </button>

                        {nextModule && (
                          <button
                            type="button"
                            onClick={() => {
                              setEvaluationResult(null);
                              setScenarioAnswer('');
                              onSelectModule(nextModule);
                            }}
                            className="min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md inline-flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <span>Next Module</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </div>
    );
  }

  // ==========================
  // MODULES CATALOG VIEW
  // ==========================
  const completedModulesCount = moduleStates.filter((s) => s.isCompleted).length;

  return (
    <div className="space-y-6 pb-16">
      {toastBanner}

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Learning Modules
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Master {modules.length || 15} scam defense modules ·{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {completedModulesCount} / {modules.length || 15} completed
            </span>
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            aria-label="Search scam modules"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search modules..."
            className="w-full min-h-[44px] pl-10 pr-9 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100 shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Filter modules">
        {[
          { id: 'all' as const, label: 'All' },
          { id: 'unlocked' as const, label: 'Unlocked' },
          { id: 'in_progress' as const, label: 'In Progress' },
          { id: 'completed' as const, label: 'Completed' },
          { id: 'locked' as const, label: 'Locked' },
        ].map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Modules Catalog Loading Skeleton */}
      {modulesLoading && modules.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true" aria-label="Loading modules">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-pulse"
            >
              <div className="flex justify-between">
                <div className="h-4 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
              </div>
              <div className="h-6 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-10 w-full bg-slate-100 dark:bg-slate-800/60 rounded" />
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full" />
            </div>
          ))}
        </div>
      ) : modulesError && modules.length === 0 ? (
        /* Catalog Error State */
        <div
          role="alert"
          className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-3xl p-8 text-center space-y-4"
        >
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">{modulesError}</p>
          {onRetryModules && (
            <button
              type="button"
              onClick={() => onRetryModules()}
              className="min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Loading Modules</span>
            </button>
          )}
        </div>
      ) : filteredModuleStates.length === 0 ? (
        /* Empty Search / Filter State */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center space-y-4">
          <Search className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">No matching modules</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Try a different search term or reset your active module filter.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
            }}
            className="min-h-[44px] px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        /* Module Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredModuleStates.map(
            ({ mod, isCompleted, completedLessons, totalLessons, progressPercent, isUnlocked, unlockRequirement }) => {
              const completedCount = Math.min(totalLessons, completedLessons.length);

              return (
                <button
                  key={mod.id}
                  type="button"
                  aria-disabled={!isUnlocked}
                  onClick={() => {
                    if (!isUnlocked) {
                      showToast('info', unlockRequirement);
                      return;
                    }
                    setEvaluationResult(null);
                    setScenarioAnswer('');
                    setScenarioValidationError('');
                    setScenarioError('');
                    onSelectModule(mod);
                  }}
                  className={`text-left rounded-3xl border p-6 shadow-sm transition-all flex flex-col justify-between group focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    isUnlocked
                      ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:shadow-md hover:border-sky-300 dark:hover:border-sky-800 cursor-pointer'
                      : 'bg-slate-100/70 dark:bg-slate-900/50 border-slate-200/80 dark:border-slate-800/80 opacity-80 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3 text-xs">
                      <span className="font-bold text-sky-600 dark:text-sky-400">
                        Module {mod.id.replace('mod-', '')}
                      </span>

                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      ) : !isUnlocked ? (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-semibold">
                          <Lock className="w-3.5 h-3.5" />
                          Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                          <Unlock className="w-3.5 h-3.5 text-sky-500" />
                          {completedCount} / {totalLessons} lessons
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-2 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                      {mod.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-5">
                      {mod.description}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>Progress</span>
                        <span>{progressPercent}%</span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`${mod.title} progress`}
                        aria-valuenow={progressPercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden"
                      >
                        <div
                          className={`h-full transition-all duration-300 ${
                            isCompleted ? 'bg-emerald-500' : 'bg-sky-600'
                          }`}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-semibold pt-3 border-t border-slate-100 dark:border-slate-800">
                      {!isUnlocked ? (
                        <span className="text-slate-500 dark:text-slate-400 truncate pr-2">{unlockRequirement}</span>
                      ) : (
                        <span className="text-sky-600 dark:text-sky-400">
                          {isCompleted ? 'Review Module' : completedCount > 0 ? 'Resume Module' : 'Start Learning'}
                        </span>
                      )}
                      {isUnlocked ? (
                        <ArrowRight className="w-4 h-4 text-sky-600 dark:text-sky-400 group-hover:translate-x-1 transition-transform shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </div>
                  </div>
                </button>
              );
            }
          )}
        </div>
      )}
    </div>
  );
};
