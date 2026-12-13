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
  Trophy,
  Loader2,
  RefreshCw,
  X,
  XCircle,
  MessageSquareQuote,
  Award,
} from 'lucide-react';
import { db } from '../../config/firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { getModuleVisual } from '../../utils/moduleVisuals';
import { PageHeader } from '../layout/PageHeader';
import { formatAiBusyMessage, getFriendlyErrorMessage } from '../../services/apiClient';
import { ScoreRing } from '../common/ScoreRing';
import { ScenarioMessageMockup } from '../common/ScenarioMessageMockup';
import {
  ToastBanner,
  ErrorStateCard,
  EmptyStateCard,
  LoadingCardGridSkeleton,
  LoadingListSkeleton,
} from '../common/StateFeedback';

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
  onSubmitScenario: (
    scamType: string,
    scenarioPrompt: string,
    userAnswer: string,
    scenarioKey?: string
  ) => Promise<any>;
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

const SCENARIO_MOCKUP_META: Record<
  string,
  { channel: string; senderLabel: string; title: string; messageContent: string }
> = {
  phishing: {
    channel: 'Email',
    senderLabel: 'support@bank-security-verify.com',
    title: 'Urgent: Online Banking Access Suspended',
    messageContent:
      'Dear Customer,\n\nYour online banking access has been temporarily suspended due to unusual login activity. Please click "Verify Account Now" within 2 hours to restore access and avoid permanent account lock.',
  },
  upi_fraud: {
    channel: 'UPI App',
    senderLabel: 'Buyer · Incoming Collect Request',
    title: 'QR / Collect Request for ₹8,500',
    messageContent:
      'I have sent ₹8,500 for your bicycle! Scan this QR code and enter your UPI PIN right now to accept the incoming payment into your bank account.',
  },
  fake_job: {
    channel: 'WhatsApp',
    senderLabel: 'Global Task Recruiter (+44-7400-112980)',
    title: 'Remote Part-Time Product Rater — $180/day',
    messageContent:
      'Hi! You are shortlisted for our remote part-time role paying $180/day to rate products from home. Deposit $60 in crypto today to unlock your VIP task payouts immediately.',
  },
  lottery_scam: {
    channel: 'SMS',
    senderLabel: '+44-7700-900412',
    title: 'International Lucky Draw Winner',
    messageContent:
      'CONGRATULATIONS! Attached is your official award PDF. Your mobile number won $500,000 in the International Lucky Draw. Reply with $120 in gift cards to clear customs fees.',
  },
  otp_fraud: {
    channel: 'Phone Call',
    senderLabel: 'Claimed Senior Bank Manager',
    title: 'Incoming Call — Card Deactivation Warning',
    messageContent:
      'Hello, this is the bank fraud desk. Your debit card will be deactivated in 10 minutes due to a pending update. Please read aloud the 6-digit OTP that just arrived on your phone so I can verify it.',
  },
  romance_scam: {
    channel: 'Social DM',
    senderLabel: 'Alex (@alex.traveler)',
    title: 'Urgent Customs Clearance Request',
    messageContent:
      'I know we met online 3 weeks ago, and I still cannot get my camera working for a video call—but my medical shipment is stuck at overseas customs. Can you wire $950 urgently via gift cards?',
  },
  fake_kyc: {
    channel: 'SMS',
    senderLabel: 'ELEC-KYC-ALERT',
    title: 'Electricity Disconnection Notice — 9:30 PM',
    messageContent:
      'URGENT: Your electricity supply will be disconnected tonight at 9:30 PM because KYC is pending. Call 98XX-XXX-412 immediately and install AnyDesk to update your meter record.',
  },
  tech_support: {
    channel: 'Browser Alert',
    senderLabel: 'Windows Defender Critical Pop-up',
    title: 'Trojan Virus Detected — Do Not Close',
    messageContent:
      'CRITICAL WARNING: Trojan Virus Detected! Your banking passwords and personal photos are at risk. Call Toll-Free Support 1-800-XXX-0199 immediately or lose all files.',
  },
  crypto_scam: {
    channel: 'Telegram',
    senderLabel: 'AI Arbitrage VIP Signals',
    title: 'Guaranteed 4% Daily Returns Bot',
    messageContent:
      'Join our AI Arbitrage Bot! Guaranteed 4% daily profit with zero risk. Deposit $500 USDT today and invite 3 friends to unlock VIP bonus payout tiers.',
  },
  social_impersonation: {
    channel: 'Social DM',
    senderLabel: 'Jordan (New Backup Profile)',
    title: 'Message Request from "Friend"',
    messageContent:
      'Hey! My old account was hacked and I lost my wallet while traveling abroad. Can you please send $200 urgently to this transfer handle? I will pay you back on Monday.',
  },
  fake_shopping: {
    channel: 'Social Ad',
    senderLabel: 'FlashConsoleOutlet.shop',
    title: '85% Off Flagship Gaming Console ($59)',
    messageContent:
      'LIMITED FLASH SALE: Brand-new flagship gaming console for $59 (85% off)! Prepaid card entry only at checkout. Hurry, only 2 left in stock!',
  },
  loan_app_fraud: {
    channel: 'Loan App Prompt',
    senderLabel: 'QuickCash Instant Credit',
    title: 'Zero-Paperwork Cash in 5 Minutes',
    messageContent:
      'Approved for instant cash in 5 minutes with zero paperwork! Tap "Allow All" to grant full access to your phone Contacts, SMS messages, and Photo Gallery to receive funds.',
  },
  sextortion: {
    channel: 'Social DM',
    senderLabel: 'Unknown Sender (@anon_alert_99)',
    title: '24-Hour Blackmail Demand',
    messageContent:
      'I recorded a private video of you on your webcam. Transfer $800 in Bitcoin within 24 hours to the wallet below or I will send this to every person in your contact list.',
  },
  deepfake_scam: {
    channel: 'Phone Call',
    senderLabel: 'Unknown Number · Familiar Family Voice',
    title: 'Emergency Call Transcript',
    messageContent:
      'Please help me—I just had a bad car accident and I need bail money wired right now! Please do not tell anyone else in the family, keep this completely secret and send the transfer immediately.',
  },
  malware_apps: {
    channel: 'SMS',
    senderLabel: 'BANK-SEC-APP',
    title: 'Mandatory Banking Security Update',
    messageContent:
      'Notice: A mandatory banking security update is required today. It is not yet on the official app store—tap this direct link to install BankGuard_v4.apk now.',
  },
};

function getModuleDifficulty(mod: any, idx: number): 'Foundational' | 'Intermediate' | 'Advanced' {
  if (mod?.difficulty === 'Foundational' || mod?.difficulty === 'Intermediate' || mod?.difficulty === 'Advanced') {
    return mod.difficulty;
  }
  if (idx < 5) return 'Foundational';
  if (idx < 10) return 'Intermediate';
  return 'Advanced';
}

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
  const [scamTypeFilter, setScamTypeFilter] = useState<string>('all');

  const [lessons, setLessons] = useState<any[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [lessonError, setLessonError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  // activeLessonIndex: 0..lessons.length-1 = lesson, lessons.length = module-end scenario
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const [completingLesson, setCompletingLesson] = useState(false);
  const [justCompletedLessonId, setJustCompletedLessonId] = useState<string | null>(null);

  const [scenarioAnswer, setScenarioAnswer] = useState('');
  const [lastSubmittedAnswer, setLastSubmittedAnswer] = useState('');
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
        setLessonError('Failed to load lessons right now. Please check your connection and retry.');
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

  // Reset celebration state whenever the selected module changes
  useEffect(() => {
    setJustCompletedLessonId(null);
  }, [selectedModule?.id]);

  // Unique scam-type filter chips derived from module visual themes
  const scamTypeChips = useMemo(() => {
    const seen = new Map<string, string>();
    for (const mod of modules) {
      const key = String(mod.scamType || mod.id || '');
      const theme = getModuleVisual(key).categoryTheme;
      if (key && !seen.has(key)) {
        seen.set(key, theme);
      }
    }
    return Array.from(seen.entries()).map(([scamType, label]) => ({
      scamType,
      label,
    }));
  }, [modules]);

  const filteredModuleStates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return moduleStates.filter((st) => {
      const visualTheme = getModuleVisual(st.mod.scamType || st.mod.id).categoryTheme.toLowerCase();
      const matchesSearch =
        !q ||
        st.mod.title.toLowerCase().includes(q) ||
        st.mod.description.toLowerCase().includes(q) ||
        String(st.mod.scamType || '').toLowerCase().includes(q) ||
        visualTheme.includes(q);

      if (!matchesSearch) return false;
      if (scamTypeFilter !== 'all' && String(st.mod.scamType || st.mod.id) !== scamTypeFilter) {
        return false;
      }
      if (statusFilter === 'completed') return st.isCompleted;
      if (statusFilter === 'in_progress') return !st.isCompleted && st.completedLessons.length > 0;
      if (statusFilter === 'unlocked') return st.isUnlocked;
      if (statusFilter === 'locked') return !st.isUnlocked;
      return true;
    });
  }, [moduleStates, searchQuery, statusFilter, scamTypeFilter]);

  const handleMarkComplete = async () => {
    if (!selectedModule || !lessons[activeLessonIndex] || completingLesson) return;
    const currentLesson = lessons[activeLessonIndex];
    setCompletingLesson(true);
    try {
      const result = await onCompleteLesson(selectedModule.id, currentLesson.id);
      setJustCompletedLessonId(currentLesson.id);
      if (result && result.isNewLesson) {
        showToast('success', `Lesson completed! +${result.xpEarned} XP earned.`);
      } else {
        showToast('success', 'Lesson completion verified.');
      }
    } catch (err: any) {
      console.error('Failed to mark lesson complete:', err);
      showToast('error', getFriendlyErrorMessage(err, 'Failed to save lesson progress. Please retry.'));
    } finally {
      setCompletingLesson(false);
    }
  };

  const runScenarioEvaluation = async (answerToEvaluate: string) => {
    if (!selectedModule || evaluating) return;
    setScenarioError('');
    setEvaluating(true);

    const scenarioPrompt =
      SCENARIO_PROMPTS[selectedModule.scamType] ||
      `You encounter a suspicious situation involving ${selectedModule.title}. Explain step-by-step how you verify and protect yourself.`;

    try {
      const res = await onSubmitScenario(
        selectedModule.scamType,
        scenarioPrompt,
        answerToEvaluate,
        selectedModule.id
      );
      setLastSubmittedAnswer(answerToEvaluate);
      setEvaluationResult((prev: any) => {
        if (res?.alreadyRewarded && prev && typeof prev.xpAwarded === 'number' && prev.xpAwarded > 0 && res.xpAwarded === 0) {
          return { ...res, displayXpPreserved: prev.xpAwarded };
        }
        return res;
      });
      if (res?.isFallback) {
        showToast('info', formatAiBusyMessage('evaluation', res.retryAfterSec, res.code));
      } else if (res?.alreadyRewarded) {
        showToast('success', `AI feedback updated! Score ${res.score}/100 (module reward already claimed).`);
      } else {
        showToast('success', `Module completed! Score ${res.score}/100 (+${res.xpAwarded} XP).`);
      }
    } catch (err: any) {
      console.error('Scenario evaluation error:', err);
      const friendlyMsg = getFriendlyErrorMessage(
        err,
        'The AI coach is busy right now. Please try again in 30s.'
      );
      setScenarioError(friendlyMsg);
      showToast('error', friendlyMsg);
    } finally {
      setEvaluating(false);
    }
  };

  const handleEvaluateScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (evaluating) return;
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

    await runScenarioEvaluation(trimmed);
  };

  // RENDER TOAST HELPER
  const toastBanner = toast && (
    <ToastBanner
      type={toast.type}
      message={toast.message}
      onDismiss={() => setToast(null)}
    />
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
    const buttonHeightClass = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';
    const moduleDifficulty = getModuleDifficulty(selectedModule, Math.max(0, modIndex));
    const scenarioMockup = SCENARIO_MOCKUP_META[selectedModule.scamType] || {
      channel: 'Message',
      senderLabel: 'Unverified Contact',
      title: selectedModule.title,
      messageContent: scenarioPromptText,
    };

    return (
      <div className="aegis-fade-in max-w-4xl mx-auto space-y-6 pb-16">
        {toastBanner}

        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToModules}
            className={`${buttonHeightClass} px-3.5 -ml-2 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Modules</span>
          </button>

          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
            Module {selectedModule.id.replace('mod-', '')} of {modules.length || 15}
          </span>
        </div>

        {/* Module Header + Top Progress Bar + Stepper */}
        <section className="aegis-card p-6 sm:p-8 space-y-5">
          {/* Pure CSS/SVG Pattern Cover Banner */}
          {(() => {
            const modVisual = getModuleVisual(selectedModule.scamType || selectedModule.id);
            const ModIcon = modVisual.icon;
            return (
              <div
                className={`relative w-full h-32 sm:h-40 rounded-xl overflow-hidden bg-gradient-to-br ${modVisual.gradientClass} p-5 flex flex-col justify-between text-white`}
              >
                <div className="aegis-pattern-dots absolute inset-0 opacity-35 pointer-events-none" aria-hidden="true" />
                <svg
                  viewBox="0 0 400 160"
                  className="absolute right-0 top-0 h-full w-64 opacity-20 pointer-events-none"
                  aria-hidden="true"
                >
                  <circle cx="320" cy="40" r="76" stroke="white" strokeWidth="1.5" fill="none" />
                  <circle cx="320" cy="40" r="46" stroke="white" strokeWidth="1.5" strokeDasharray="5 5" fill="none" />
                  <path d="M120 150 Q 220 90 380 120" stroke="white" strokeWidth="1.5" fill="none" />
                </svg>
                <div className="relative z-10 w-11 h-11 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center">
                  <ModIcon className="w-6 h-6 text-white" />
                </div>
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold uppercase tracking-widest ${modVisual.accentColor}`}>
                    {modVisual.categoryTheme}
                  </span>
                  <span className="text-xs font-semibold text-white/90 tabular-nums">
                    {moduleDifficulty} · {totalLessons} lessons
                  </span>
                </div>
              </div>
            );
          })()}

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span className="font-bold text-indigo-700 dark:text-indigo-300">
                  Module {selectedModule.id.replace('mod-', '')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{moduleDifficulty}</span>
                <span aria-hidden="true">·</span>
                <span>{lessons.length || selectedModule.lessonsCount} lessons + AI scenario</span>
                {isModuleCompleted && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Completed
                      {typeof modState?.progressRecord?.scenarioScore === 'number'
                        ? ` (${modState.progressRecord.scenarioScore}/100)`
                        : ''}
                    </span>
                  </>
                )}
              </div>
              <h1 className={`${isSenior ? 'text-2xl sm:text-3xl' : 'text-2xl sm:text-3xl'} font-extrabold tracking-tight text-slate-900 dark:text-slate-100`}>
                {selectedModule.title}
              </h1>
              <p className={`${isSenior ? 'text-lg leading-relaxed' : 'text-sm sm:text-base leading-relaxed'} text-slate-600 dark:text-slate-300`}>
                {selectedModule.description}
              </p>
            </div>
          </div>

          {/* Top Progress Bar */}
          <div className="space-y-2 pt-3 border-t border-[var(--aegis-border)]">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-300 tabular-nums">
                {completedLessonsCount} of {totalLessons} lessons complete
                {isModuleCompleted ? ' · Scenario passed' : allLessonsDone ? ' · Scenario unlocked' : ''}
              </span>
              <span className="text-indigo-700 dark:text-indigo-300 tabular-nums">{detailProgressPercent}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Module progress"
              aria-valuenow={detailProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  isModuleCompleted ? 'bg-emerald-600' : 'bg-indigo-700 dark:bg-indigo-400'
                }`}
                style={{ width: `${detailProgressPercent}%` }}
              />
            </div>
          </div>

          {/* Lesson & Scenario Stepper Rail */}
          {!loadingLessons && !lessonError && lessons.length > 0 && (
            <nav aria-label="Module steps" className="aegis-scroll-x flex items-center gap-2 overflow-x-auto pt-1 pb-1">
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
                      setJustCompletedLessonId(null);
                      setActiveLessonIndex(idx);
                    }}
                    className={`${buttonHeightClass} px-4 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-indigo-700 border-indigo-700 text-white shadow-xs cursor-pointer'
                        : done
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 cursor-pointer'
                        : unlocked
                        ? 'bg-[var(--aegis-surface-subtle)] border-[var(--aegis-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                        : 'bg-slate-100/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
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
                  setJustCompletedLessonId(null);
                  setActiveLessonIndex(lessons.length);
                }}
                className={`${buttonHeightClass} px-4 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                  isScenarioScreen
                    ? 'bg-indigo-700 border-indigo-700 text-white shadow-xs cursor-pointer'
                    : isModuleCompleted
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer'
                    : allLessonsDone
                    ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 hover:bg-teal-100 cursor-pointer'
                    : 'bg-slate-100/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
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
          <div className="aegis-card p-6 sm:p-8">
            <LoadingListSkeleton rows={4} label="Loading lessons" />
          </div>
        )}

        {/* Error State with Retry */}
        {!loadingLessons && lessonError && (
          <ErrorStateCard
            title="Could not load lessons"
            message={lessonError}
            onRetry={() => setReloadNonce((n) => n + 1)}
            retryLabel="Retry Loading"
            isSenior={isSenior}
            secondaryAction={{
              label: 'Back to Modules',
              onClick: onBackToModules,
            }}
          />
        )}

        {/* Empty State if Module has 0 lessons */}
        {!loadingLessons && !lessonError && lessons.length === 0 && (
          <EmptyStateCard
            icon={<BookOpen className="w-6 h-6" />}
            title="No lessons found for this module"
            description="Try reloading from Firestore or return to the modules catalog."
            isSenior={isSenior}
            actions={[
              {
                label: 'Reload Lessons',
                onClick: () => setReloadNonce((n) => n + 1),
              },
            ]}
          />
        )}

        {/* Focused Step-by-Step Lesson Reader */}
        {!loadingLessons && !lessonError && !isScenarioScreen && currentLesson && (
          <article className="aegis-card p-6 sm:p-8 space-y-7">
            {/* Reader Step Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[var(--aegis-border)]">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                <span>Step {activeLessonIndex + 1} of {lessons.length}</span>
                {isCurrentLessonDone && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Completed
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={completingLesson || isCurrentLessonDone}
                onClick={handleMarkComplete}
                className={`${buttonHeightClass} px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 ${
                  isCurrentLessonDone
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                    : 'aegis-btn-primary cursor-pointer disabled:opacity-60'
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

            {/* Reduced-Motion-Safe Lesson Completion Celebration */}
            {justCompletedLessonId === currentLesson.id && (
              <div
                role="status"
                className="aegis-scale-in rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-indigo-50/70 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-indigo-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div className="relative w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <span className="aegis-shield-glow absolute inset-0 rounded-2xl bg-emerald-400/35 pointer-events-none" aria-hidden="true" />
                    <Award className="w-6 h-6 relative z-10" />
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      {activeLessonIndex + 1 < lessons.length
                        ? `Lesson ${activeLessonIndex + 1} Complete!`
                        : 'All Lessons Complete — Scenario Unlocked!'}
                    </p>
                    <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 font-medium">
                      Great work reinforcing your scam defenses. Ready for the next step?
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setJustCompletedLessonId(null);
                    if (activeLessonIndex + 1 < lessons.length) {
                      setActiveLessonIndex(activeLessonIndex + 1);
                    } else if (allLessonsDone) {
                      setActiveLessonIndex(lessons.length);
                    }
                  }}
                  className={`${buttonHeightClass} px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0`}
                >
                  <span>
                    {activeLessonIndex + 1 < lessons.length ? 'Continue to Next Lesson' : 'Start AI Scenario'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Main Lesson Explanation with Large Readable Typography */}
            <div className="space-y-3">
              <h2 className={`${isSenior ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'} font-extrabold text-slate-900 dark:text-slate-100`}>
                {currentLesson.title}
              </h2>
              <p className={`${isSenior ? 'text-lg sm:text-xl leading-relaxed' : 'text-base sm:text-lg leading-relaxed'} text-slate-700 dark:text-slate-200`}>
                {currentLesson.explanation}
              </p>
            </div>

            {/* Distinct Block 1: Red Flags */}
            <section className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-300">
                <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className={`${isSenior ? 'text-lg' : 'text-base'} font-bold`}>Red Flags</h3>
              </div>
              <ul className={`space-y-2.5 ${isSenior ? 'text-base leading-relaxed' : 'text-sm leading-relaxed'} text-slate-800 dark:text-slate-200`}>
                {currentLesson.redFlags?.map((flag: string, i: number) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="text-rose-600 dark:text-rose-400 font-bold mt-0.5 shrink-0" aria-hidden="true">•</span>
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Distinct Block 2: Real Example */}
            {currentLesson.examples && currentLesson.examples.length > 0 && (
              <section className="rounded-2xl border border-[var(--aegis-border-strong)] bg-[var(--aegis-surface-subtle)] p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-indigo-800 dark:text-indigo-300">
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 flex items-center justify-center shrink-0">
                    <MessageSquareQuote className="w-4 h-4" />
                  </div>
                  <h3 className={`${isSenior ? 'text-lg' : 'text-base'} font-bold`}>
                    Real {currentLesson.examples.length > 1 ? 'Examples' : 'Example'}
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {currentLesson.examples.map((ex: string, i: number) => (
                    <blockquote
                      key={i}
                      className={`${isSenior ? 'text-base leading-relaxed' : 'text-sm leading-relaxed'} text-slate-800 dark:text-slate-100 font-mono bg-[var(--aegis-surface)] p-4 rounded-xl border border-[var(--aegis-border)]`}
                    >
                      {ex}
                    </blockquote>
                  ))}
                </div>
              </section>
            )}

            {/* Distinct Block 3: Do and Don't (2 columns on desktop, stacked on mobile / Senior) */}
            <section className="space-y-3">
              <h3 className={`${isSenior ? 'text-lg' : 'text-base'} font-bold text-slate-900 dark:text-slate-100`}>
                Do and Don&apos;t
              </h3>
              <div className={`grid grid-cols-1 ${isSenior ? '' : 'md:grid-cols-2'} gap-4`}>
                {/* DO Column */}
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm sm:text-base">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Do</span>
                  </div>
                  <ul className={`space-y-2.5 ${isSenior ? 'text-base leading-relaxed' : 'text-sm leading-relaxed'} text-slate-800 dark:text-slate-200`}>
                    {currentLesson.dosAndDonts?.dos?.map((d: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* DON'T Column */}
                <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-bold text-sm sm:text-base">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>Don&apos;t</span>
                  </div>
                  <ul className={`space-y-2.5 ${isSenior ? 'text-base leading-relaxed' : 'text-sm leading-relaxed'} text-slate-800 dark:text-slate-200`}>
                    {currentLesson.dosAndDonts?.donts?.map((d: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <X className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-1" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* Previous / Next Navigation Bar */}
            <div className="pt-6 border-t border-[var(--aegis-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                disabled={activeLessonIndex === 0}
                onClick={() => {
                  setJustCompletedLessonId(null);
                  setActiveLessonIndex((idx) => Math.max(0, idx - 1));
                }}
                className={`${buttonHeightClass} px-4 py-2.5 rounded-xl border border-[var(--aegis-border-strong)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer`}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous Lesson</span>
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                {!canGoNext && (
                  <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 text-center sm:text-right">
                    Mark this lesson complete to unlock next step
                  </span>
                )}
                <button
                  type="button"
                  disabled={!canGoNext}
                  onClick={() => {
                    setJustCompletedLessonId(null);
                    if (activeLessonIndex + 1 < lessons.length) {
                      setActiveLessonIndex(activeLessonIndex + 1);
                    } else if (allLessonsDone) {
                      setActiveLessonIndex(lessons.length);
                    }
                  }}
                  className={`${buttonHeightClass} px-5 py-2.5 rounded-xl aegis-btn-primary disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors`}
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
          <section className="aegis-card p-6 sm:p-8 space-y-6">
            {!allLessonsDone ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Scenario Locked
                  </h2>
                  <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-600 dark:text-slate-400 max-w-md mx-auto`}>
                    Complete all {lessons.length} lessons in this module to unlock the final AI scenario assessment.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = lessons.findIndex((l) => !completedLessons.includes(l.id));
                    setActiveLessonIndex(nextIdx !== -1 ? nextIdx : 0);
                  }}
                  className={`${buttonHeightClass} px-5 py-2.5 rounded-xl aegis-btn-primary text-sm font-semibold cursor-pointer`}
                >
                  Go to Next Incomplete Lesson
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--aegis-border)]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                        Module Scenario Assessment
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        Inspect the realistic message below and explain your defense steps
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveLessonIndex(Math.max(0, lessons.length - 1))}
                    className={`${buttonHeightClass} px-3.5 py-2 rounded-xl border border-[var(--aegis-border-strong)] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Review Lessons</span>
                  </button>
                </div>

                {/* Realistic Channel-Specific HTML/CSS Message Mockup */}
                <ScenarioMessageMockup
                  scamType={selectedModule.scamType}
                  channel={scenarioMockup.channel}
                  senderLabel={scenarioMockup.senderLabel}
                  title={scenarioMockup.title}
                  messageContent={scenarioMockup.messageContent}
                  contextNote={scenarioPromptText}
                  isSenior={isSenior}
                />

                {scenarioError && (
                  <ErrorStateCard
                    compact
                    message={scenarioError}
                    onRetry={() => handleEvaluateScenario({ preventDefault: () => {} } as React.FormEvent)}
                    retrying={evaluating}
                    isSenior={isSenior}
                  />
                )}

                {!evaluationResult ? (
                  <form onSubmit={handleEvaluateScenario} className="space-y-4" noValidate>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          htmlFor="scenario-response-input"
                          className={`block ${isSenior ? 'text-sm' : 'text-xs'} font-semibold text-slate-700 dark:text-slate-300`}
                        >
                          Your Response / Action Plan
                        </label>
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {scenarioAnswer.trim().length} characters (min 15)
                        </span>
                      </div>
                      <textarea
                        id="scenario-response-input"
                        rows={isSenior ? 5 : 4}
                        disabled={evaluating}
                        value={scenarioAnswer}
                        onChange={(e) => {
                          setScenarioAnswer(e.target.value);
                          if (scenarioValidationError) setScenarioValidationError('');
                        }}
                        aria-invalid={Boolean(scenarioValidationError)}
                        aria-describedby={scenarioValidationError ? 'scenario-val-err' : undefined}
                        placeholder="Describe what red flags you noticed and the exact steps you would take..."
                        className={`aegis-input w-full p-4 ${isSenior ? 'text-base' : 'text-sm'} disabled:opacity-60 ${
                          scenarioValidationError ? '!border-rose-500' : ''
                        }`}
                      />
                      {scenarioValidationError && (
                        <p id="scenario-val-err" className="text-xs text-rose-600 dark:text-rose-400 mt-1.5 font-medium">
                          {scenarioValidationError}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end">
                      <button
                        type="submit"
                        disabled={evaluating}
                        className={`${buttonHeightClass} py-3 px-6 aegis-btn-primary disabled:opacity-60 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed`}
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
                  <div className="space-y-6 bg-[var(--aegis-surface-subtle)] p-5 sm:p-6 rounded-2xl border border-[var(--aegis-border)]">
                    {(evaluationResult.isFallback || evaluationResult.feedbackMode === 'basic') && (
                      <div
                        role="status"
                        className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <span className="inline-block text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                              {evaluationResult.isPreview && !evaluationResult.alreadyRewarded
                                ? 'Basic feedback (Preview)'
                                : 'Basic feedback'}
                            </span>
                            <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-amber-900 dark:text-amber-100 leading-relaxed`}>
                              {formatAiBusyMessage('evaluation', evaluationResult.retryAfterSec, evaluationResult.code)}{' '}
                              {evaluationResult.isPreview && !evaluationResult.alreadyRewarded
                                ? 'Your XP reward and final score are not saved until AI evaluation succeeds.'
                                : ''}
                            </p>
                          </div>
                        </div>
                        {lastSubmittedAnswer.trim().length >= 15 && (
                          <button
                            type="button"
                            disabled={evaluating}
                            onClick={() => runScenarioEvaluation(lastSubmittedAnswer)}
                            className={`${buttonHeightClass} px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors`}
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${evaluating ? 'animate-spin' : ''}`} />
                            <span>{evaluating ? 'Retrying AI...' : 'Retry AI Feedback'}</span>
                          </button>
                        )}
                      </div>
                    )}

                    {(() => {
                      const isBasicResult = Boolean(evaluationResult.isFallback || evaluationResult.feedbackMode === 'basic');
                      const isUncommittedPreview = isBasicResult && !evaluationResult.alreadyRewarded;
                      const xpValue =
                        typeof evaluationResult.displayXpPreserved === 'number'
                          ? evaluationResult.displayXpPreserved
                          : evaluationResult.xpAwarded;

                      return (
                        <div className="aegis-scale-in flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-5 border-b border-[var(--aegis-border)]">
                          <div className="flex items-center gap-4">
                            <ScoreRing
                              score={evaluationResult.score}
                              isPreview={isUncommittedPreview}
                              isSenior={isSenior}
                            />
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                                <span
                                  className={
                                    isUncommittedPreview
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : evaluationResult.score >= 85
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : evaluationResult.score >= 65
                                      ? 'text-indigo-700 dark:text-indigo-300'
                                      : 'text-amber-700 dark:text-amber-300'
                                  }
                                >
                                  {isBasicResult
                                    ? isUncommittedPreview
                                      ? 'Basic feedback (Preview)'
                                      : 'Basic feedback'
                                    : evaluationResult.score >= 85
                                    ? 'Excellent Defense'
                                    : evaluationResult.score >= 65
                                    ? 'Good Vigilance'
                                    : 'Needs Review'}
                                </span>
                                <span aria-hidden="true" className="text-slate-400">·</span>
                                <span className="text-slate-600 dark:text-slate-300">
                                  {isUncommittedPreview ? 'Uncommitted Preview' : 'Module Assessment'}
                                </span>
                              </div>
                              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg sm:text-xl">
                                {isUncommittedPreview
                                  ? 'Basic Feedback Preview'
                                  : isBasicResult
                                  ? 'Basic Feedback Results'
                                  : 'AI Evaluation Results'}
                              </h3>
                              <p className={`${isSenior ? 'text-sm' : 'text-xs'} text-slate-600 dark:text-slate-400`}>
                                {isUncommittedPreview
                                  ? 'Retry AI feedback when ready to lock in your score and XP reward.'
                                  : isBasicResult
                                  ? 'Rubric checklist check while the AI coach recovers.'
                                  : evaluationResult.score >= 85
                                  ? 'You spotted the threat cues and chose safe verification steps.'
                                  : evaluationResult.score >= 65
                                  ? 'Solid awareness with a few defense details you can tighten.'
                                  : 'Review the guidance below and feel free to practice again.'}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {isUncommittedPreview ? (
                              <div className="px-4 py-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-center">
                                <span className="block text-[11px] font-semibold">XP Reward</span>
                                <span className="text-sm font-extrabold">Pending AI</span>
                              </div>
                            ) : (
                              <div className="px-4 py-2.5 rounded-xl bg-indigo-700 text-white text-center shadow-xs">
                                <span className="block text-[11px] font-semibold text-indigo-100">XP Earned</span>
                                <span className="text-lg font-extrabold inline-flex items-center gap-1 tabular-nums">
                                  <Trophy className="w-4 h-4" />
                                  +{xpValue} XP
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    <div className={`grid grid-cols-1 ${isSenior ? '' : 'md:grid-cols-2'} gap-4 ${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
                      <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 space-y-1.5">
                        <strong className="text-emerald-800 dark:text-emerald-300 block">What You Did Right</strong>
                        <p>{evaluationResult.whatTheyDidRight}</p>
                      </div>
                      <div className="p-4 sm:p-5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-1.5">
                        <strong className="text-amber-800 dark:text-amber-300 block">What to Improve</strong>
                        <p>{evaluationResult.whatToImprove}</p>
                      </div>
                    </div>

                    <div className={`p-4 sm:p-5 rounded-xl bg-[var(--aegis-surface)] border border-[var(--aegis-border)] ${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed space-y-1.5`}>
                      <strong className="text-indigo-700 dark:text-indigo-300 block">
                        {evaluationResult.isFallback || evaluationResult.feedbackMode === 'basic'
                          ? 'Basic Rubric Feedback'
                          : 'Aegis AI Feedback'}
                      </strong>
                      <p>{evaluationResult.feedback}</p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                      <button
                        type="button"
                        disabled={evaluating}
                        onClick={() => {
                          setEvaluationResult(null);
                          setScenarioAnswer('');
                          setScenarioError('');
                        }}
                        className={`${buttonHeightClass} px-4 py-2.5 rounded-xl border border-[var(--aegis-border-strong)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold cursor-pointer disabled:opacity-50`}
                      >
                        Practice Scenario Again
                      </button>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          onClick={onBackToModules}
                          className={`${buttonHeightClass} px-5 py-2.5 bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm rounded-xl cursor-pointer`}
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
                            className={`${buttonHeightClass} px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer`}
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
  const isSenior = userCategory === 'senior';
  const catalogButtonHeight = isSenior ? 'min-h-[48px]' : 'min-h-[44px]';

  return (
    <div className="aegis-fade-in space-y-6 pb-16">
      {toastBanner}

      <PageHeader
        patterned
        isSenior={isSenior}
        icon={<BookOpen className="w-5 h-5" />}
        eyebrow={`${isSenior ? 'Senior Citizen Track' : 'Student Track'} · ${completedModulesCount} of ${modules.length || 15} completed`}
        title="Learning Modules"
        description={`Master ${modules.length || 15} real-world scam defense modules with step-by-step lessons and AI evaluation scenarios.`}
        actions={
          <div className="relative w-full sm:w-72">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              aria-label="Search scam modules"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search modules..."
              className="aegis-input w-full pl-10 pr-10 py-2 text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        }
      />

      {/* Status Filter Tabs + Scam-Type Filter Chips */}
      <div className="space-y-3">
        <div className="aegis-scroll-x flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Filter modules by progress">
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
                className={`${catalogButtonHeight} px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-indigo-700 text-white shadow-xs'
                    : 'bg-[var(--aegis-surface)] border border-[var(--aegis-border)] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {scamTypeChips.length > 0 && (
          <div className="aegis-scroll-x flex items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filter modules by scam type">
            <button
              type="button"
              aria-pressed={scamTypeFilter === 'all'}
              onClick={() => setScamTypeFilter('all')}
              className={`${catalogButtonHeight} px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                scamTypeFilter === 'all'
                  ? 'bg-teal-700 border-teal-700 text-white shadow-xs'
                  : 'bg-[var(--aegis-surface-subtle)] border-[var(--aegis-border)] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All Topics
            </button>
            {scamTypeChips.map((chip) => {
              const active = scamTypeFilter === chip.scamType;
              return (
                <button
                  key={chip.scamType}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScamTypeFilter(active ? 'all' : chip.scamType)}
                  className={`${catalogButtonHeight} px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-teal-700 border-teal-700 text-white shadow-xs'
                      : 'bg-[var(--aegis-surface-subtle)] border-[var(--aegis-border)] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Modules Catalog Loading Skeleton */}
      {modulesLoading && modules.length === 0 ? (
        <LoadingCardGridSkeleton count={6} columns={isSenior ? '1' : '3'} label="Loading modules" />
      ) : modulesError && modules.length === 0 ? (
        /* Catalog Error State */
        <ErrorStateCard
          title="Could not load modules"
          message={modulesError}
          onRetry={onRetryModules ? () => onRetryModules() : undefined}
          retryLabel="Retry Loading Modules"
          isSenior={isSenior}
        />
      ) : filteredModuleStates.length === 0 ? (
        /* Empty Search / Filter State */
        <EmptyStateCard
          icon={<Search className="w-6 h-6" />}
          title="No matching modules"
          description="Try a different search term or reset your active module filters."
          isSenior={isSenior}
          actions={[
            {
              label: 'Reset Filters',
              onClick: () => {
                setSearchQuery('');
                setStatusFilter('all');
                setScamTypeFilter('all');
              },
            },
          ]}
        />
      ) : (
        /* Module Grid (Single column in Senior mode) */
        <div className={`grid grid-cols-1 ${isSenior ? '' : 'md:grid-cols-2 lg:grid-cols-3'} gap-6`}>
          {filteredModuleStates.map(
            ({ mod, idx, isCompleted, completedLessons, totalLessons, progressPercent, isUnlocked, unlockRequirement }) => {
              const completedCount = Math.min(totalLessons, completedLessons.length);
              const inProgress = !isCompleted && completedCount > 0;
              const difficultyLabel = getModuleDifficulty(mod, idx);
              const statusText = isCompleted
                ? 'Completed'
                : !isUnlocked
                ? 'Locked'
                : inProgress
                ? 'In progress'
                : 'Not started';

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
                    setJustCompletedLessonId(null);
                    onSelectModule(mod);
                  }}
                  className={`text-left p-6 flex flex-col justify-between group focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                    isUnlocked
                      ? 'aegis-card-interactive cursor-pointer'
                      : 'rounded-[1.25rem] border bg-slate-100/80 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800/80 opacity-85 cursor-not-allowed'
                  }`}
                >
                  <div>
                    {/* Pure CSS/SVG Pattern Card Visual */}
                    {(() => {
                      const modVisual = getModuleVisual(mod.scamType || mod.id);
                      const ModIcon = modVisual.icon;
                      return (
                        <div
                          className={`relative w-full h-28 rounded-xl overflow-hidden mb-4 bg-gradient-to-br ${modVisual.gradientClass} p-3.5 flex flex-col justify-between text-white`}
                        >
                          <div
                            className={`${
                              modVisual.patternKind === 'grid' ? 'aegis-pattern-grid' : 'aegis-pattern-dots'
                            } absolute inset-0 opacity-35 pointer-events-none`}
                            aria-hidden="true"
                          />
                          <svg
                            viewBox="0 0 220 100"
                            className="absolute right-0 bottom-0 h-full w-36 opacity-20 pointer-events-none"
                            aria-hidden="true"
                          >
                            {modVisual.patternKind === 'waves' ? (
                              <>
                                <path d="M20 80 Q 90 40 160 75 T 220 55" stroke="white" strokeWidth="1.75" fill="none" />
                                <path d="M40 95 Q 110 55 180 88 T 220 75" stroke="white" strokeWidth="1.25" fill="none" />
                              </>
                            ) : modVisual.patternKind === 'nodes' ? (
                              <>
                                <circle cx="140" cy="35" r="5" fill="white" />
                                <circle cx="185" cy="25" r="4" fill="white" />
                                <circle cx="170" cy="70" r="6" fill="white" />
                                <path d="M140 35 L185 25 L170 70 Z" stroke="white" strokeWidth="1.25" fill="none" />
                              </>
                            ) : (
                              <>
                                <circle cx="170" cy="30" r="42" stroke="white" strokeWidth="1.5" fill="none" />
                                <circle cx="170" cy="30" r="22" stroke="white" strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
                              </>
                            )}
                          </svg>
                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <div className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-xs flex items-center justify-center">
                              <ModIcon className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-[11px] font-semibold text-white/90 tabular-nums">
                              Module {mod.id.replace('mod-', '')}
                            </span>
                          </div>
                          <span className={`relative z-10 text-[10px] font-bold uppercase tracking-widest ${modVisual.accentColor}`}>
                            {modVisual.categoryTheme}
                          </span>
                        </div>
                      );
                    })()}

                    <div className="flex items-center justify-between gap-2 mb-2.5 text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                        {difficultyLabel} · {totalLessons} lessons
                      </span>

                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {statusText}
                        </span>
                      ) : !isUnlocked ? (
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 font-semibold">
                          <Lock className="w-3.5 h-3.5" />
                          {statusText}
                        </span>
                      ) : inProgress ? (
                        <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300 font-semibold">
                          <Unlock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                          {statusText}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 font-medium">
                          <Unlock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                          {statusText}
                        </span>
                      )}
                    </div>

                    <h2 className={`${isSenior ? 'text-xl' : 'text-lg'} font-bold text-slate-900 dark:text-slate-100 mb-2 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition-colors`}>
                      {mod.title}
                    </h2>
                    <p className={`${isSenior ? 'text-base' : 'text-xs sm:text-sm'} text-slate-600 dark:text-slate-400 leading-relaxed mb-5`}>
                      {mod.description}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                        <span>{completedCount} of {totalLessons} lessons</span>
                        <span>{progressPercent}%</span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`${mod.title} progress`}
                        aria-valuenow={progressPercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden"
                      >
                        <div
                          className={`h-full transition-all duration-300 ${
                            isCompleted ? 'bg-emerald-600' : 'bg-indigo-700 dark:bg-indigo-400'
                          }`}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className={`flex items-center justify-between text-xs sm:text-sm font-semibold pt-3 border-t border-[var(--aegis-border)] ${isSenior ? 'min-h-[44px]' : ''}`}>
                      {!isUnlocked ? (
                        <span className="text-slate-600 dark:text-slate-400 truncate pr-2">{unlockRequirement}</span>
                      ) : (
                        <span className="text-indigo-700 dark:text-indigo-300">
                          {isCompleted ? 'Review Module' : inProgress ? 'Resume Module' : 'Start Learning'}
                        </span>
                      )}
                      {isUnlocked ? (
                        <ArrowRight className="w-4 h-4 text-indigo-700 dark:text-indigo-300 group-hover:translate-x-1 transition-transform shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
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
