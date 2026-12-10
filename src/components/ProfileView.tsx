/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  User,
  Palette,
  BookOpen,
  Bell,
  ShieldCheck,
  Database,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Save,
  Upload,
  Trash2,
  Download,
  RotateCcw,
  LogOut,
  KeyRound,
  Sun,
  Moon,
  Monitor,
  Flame,
  Trophy,
  Award,
  Calendar,
  Layers,
  TrendingUp,
  ZoomIn,
  X,
  Compass,
  Lock,
  Sparkles,
  Eye,
  EyeOff,
} from 'lucide-react';
import { auth, db } from '../firebase';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { isRealFirebaseUser, readDemoSandbox } from '../utils/demoStore';

export interface NotificationSettings {
  dailyChallenge: boolean;
  weeklyChallenge: boolean;
  leaderboardUpdates: boolean;
}

export interface AppearanceSettings {
  theme: 'light' | 'dark' | 'system';
  fontSize: number;
  highContrast: boolean;
  reduceMotion: boolean;
}

export interface UserProfileData {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  category: 'student' | 'senior';
  xp: number;
  streak: number;
  longestStreak: number;
  bio: string;
  ageGroup: string;
  language: string;
  country: string;
  timezone: string;
  theme: 'light' | 'dark' | 'system';
  fontSize: number;
  highContrast: boolean;
  reduceMotion: boolean;
  dailyGoal: number;
  preferredDifficulty: 'beginner' | 'intermediate' | 'adaptive';
  studyReminders: boolean;
  notifications: NotificationSettings;
  createdAt: string;
  lastActiveDate: string;
}

interface ProfileViewProps {
  user: any;
  userStats: {
    xp: number;
    streak: number;
    longestStreak?: number;
    category: 'student' | 'senior';
  };
  userProfile: UserProfileData;
  userProgress: any[];
  modulesCount: number;
  onUpdateProfile: (updatedFields: Partial<UserProfileData> & { notificationPreferences?: boolean }) => Promise<void>;
  onAppearanceChange: (next: AppearanceSettings, persist: boolean) => Promise<void> | void;
  onResetProgress: () => Promise<void>;
  onDeleteAccount: (reauthOptions: { method: 'password' | 'google' | 'demo'; password?: string }) => Promise<void>;
  onSignOut: () => Promise<void> | void;
  onDirtyChange: (dirty: boolean) => void;
}

type TabId = 'account' | 'appearance' | 'learning' | 'notifications' | 'security' | 'data';

const TABS: { id: TabId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'learning', label: 'Learning', icon: BookOpen },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'data', label: 'Data', icon: Database },
];

const AGE_GROUPS = ['13-17', '18-24', '25-34', '35-54', '55-64', '65+'];
const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Hindi', 'Portuguese', 'Japanese'];
const COUNTRIES = [
  'United States',
  'United Kingdom',
  'Canada',
  'India',
  'Australia',
  'Germany',
  'France',
  'Singapore',
  'Japan',
  'Brazil',
  'Other',
];
const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

interface PresetAvatar {
  id: string;
  label: string;
  bgClass: string;
  renderSvg: () => React.ReactNode;
}

const PRESET_AVATARS: PresetAvatar[] = [
  {
    id: 'preset:shield',
    label: 'Aegis Shield',
    bgClass: 'bg-gradient-to-br from-sky-500 to-blue-700',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-3/5 h-3/5 text-white" fill="none" aria-hidden="true">
        <path
          d="M32 8L12 16v15c0 13.5 8.5 23.4 20 27 11.5-3.6 20-13.5 20-27V16L32 8z"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
          fill="rgba(255,255,255,0.18)"
        />
        <path
          d="M24 32l5.5 5.5L41 26"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'preset:owl',
    label: 'Watchful Owl',
    bgClass: 'bg-gradient-to-br from-emerald-500 to-teal-700',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-3/5 h-3/5 text-white" fill="none" aria-hidden="true">
        <circle cx="22" cy="28" r="8" stroke="currentColor" strokeWidth="3.5" fill="rgba(255,255,255,0.16)" />
        <circle cx="42" cy="28" r="8" stroke="currentColor" strokeWidth="3.5" fill="rgba(255,255,255,0.16)" />
        <circle cx="22" cy="28" r="2.8" fill="currentColor" />
        <circle cx="42" cy="28" r="2.8" fill="currentColor" />
        <path d="M29 36l3 5 3-5h-6z" fill="currentColor" />
        <path d="M14 17l7 4M50 17l-7 4" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M15 41c4 9 11 13 17 13s13-4 17-13" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'preset:fox',
    label: 'Alert Fox',
    bgClass: 'bg-gradient-to-br from-amber-500 to-orange-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-3/5 h-3/5 text-white" fill="none" aria-hidden="true">
        <path
          d="M12 14l11 11h18l11-11-3 22-17 16-17-16-3-22z"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
          fill="rgba(255,255,255,0.16)"
        />
        <circle cx="25" cy="33" r="2.5" fill="currentColor" />
        <circle cx="39" cy="33" r="2.5" fill="currentColor" />
        <circle cx="32" cy="43" r="2.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'preset:compass',
    label: 'Digital Compass',
    bgClass: 'bg-gradient-to-br from-cyan-500 to-sky-700',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-3/5 h-3/5 text-white" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="3.5" fill="rgba(255,255,255,0.14)" />
        <polygon points="38,26 30,30 26,38 34,34" fill="currentColor" />
        <circle cx="32" cy="32" r="2.2" fill="#0284c7" />
      </svg>
    ),
  },
  {
    id: 'preset:vault',
    label: 'Vault Guardian',
    bgClass: 'bg-gradient-to-br from-slate-600 to-slate-800',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-3/5 h-3/5 text-white" fill="none" aria-hidden="true">
        <rect x="14" y="26" width="36" height="26" rx="6" stroke="currentColor" strokeWidth="3.5" fill="rgba(255,255,255,0.15)" />
        <path d="M22 26v-6a10 10 0 0120 0v6" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="32" cy="39" r="3.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'preset:star',
    label: 'Sentinel Star',
    bgClass: 'bg-gradient-to-br from-indigo-500 to-blue-700',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-3/5 h-3/5 text-white" fill="none" aria-hidden="true">
        <path
          d="M32 10l6.6 13.4L53.4 25.5 42.7 36l2.5 14.8L32 43.8l-13.2 7 2.5-14.8-10.7-10.5 14.8-2.1L32 10z"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
          fill="rgba(255,255,255,0.18)"
        />
      </svg>
    ),
  },
];

const AvatarDisplay: React.FC<{
  avatarUrl: string;
  displayName: string;
  sizeClass?: string;
  textSizeClass?: string;
}> = ({ avatarUrl, displayName, sizeClass = 'w-20 h-20', textSizeClass = 'text-2xl' }) => {
  const preset = PRESET_AVATARS.find((p) => p.id === avatarUrl);

  if (avatarUrl && avatarUrl.startsWith('data:image/')) {
    return (
      <div className={`${sizeClass} rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 shadow-sm`}>
        <img src={avatarUrl} alt={`${displayName} avatar`} className="w-full h-full object-cover" />
      </div>
    );
  }

  if (preset) {
    return (
      <div
        className={`${sizeClass} rounded-2xl ${preset.bgClass} flex items-center justify-center shrink-0 shadow-md`}
        aria-label={`${displayName} ${preset.label} avatar`}
      >
        {preset.renderSvg()}
      </div>
    );
  }

  const initial = (displayName || 'D').trim().charAt(0).toUpperCase() || 'D';
  return (
    <div
      className={`${sizeClass} rounded-2xl bg-sky-600 text-white flex items-center justify-center font-bold ${textSizeClass} shrink-0 shadow-md`}
      aria-label={`${displayName} initials avatar`}
    >
      {initial}
    </div>
  );
};

interface SwitchRowProps {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  icon?: React.ReactNode;
}

const SwitchRow: React.FC<SwitchRowProps> = ({ id, title, description, checked, onChange, icon }) => (
  <div className="flex items-center justify-between gap-4 py-4 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
    <div className="flex items-start gap-3 min-w-0">
      {icon && <div className="mt-0.5 text-slate-400 shrink-0">{icon}</div>}
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-semibold text-slate-900 dark:text-slate-100 cursor-pointer">
          {title}
        </label>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
      </div>
    </div>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${
        checked ? 'bg-sky-600' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  userStats,
  userProfile,
  userProgress,
  modulesCount,
  onUpdateProfile,
  onAppearanceChange,
  onResetProgress,
  onDeleteAccount,
  onSignOut,
  onDirtyChange,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('account');
  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({
    account: null,
    appearance: null,
    learning: null,
    notifications: null,
    security: null,
    data: null,
  });

  // Editable Profile Form State (Account, Avatar, Learning, Notifications)
  const [displayName, setDisplayName] = useState(userProfile.displayName || 'Defender');
  const [bio, setBio] = useState(userProfile.bio || '');
  const [ageGroup, setAgeGroup] = useState(userProfile.ageGroup || '18-24');
  const [language, setLanguage] = useState(userProfile.language || 'English');
  const [country, setCountry] = useState(userProfile.country || 'United States');
  const [timezone, setTimezone] = useState(userProfile.timezone || 'UTC');
  const [avatarUrl, setAvatarUrl] = useState(userProfile.avatarUrl || '');

  const [dailyGoal, setDailyGoal] = useState<number>(userProfile.dailyGoal ?? 2);
  const [preferredDifficulty, setPreferredDifficulty] = useState<'beginner' | 'intermediate' | 'adaptive'>(
    userProfile.preferredDifficulty ?? 'adaptive'
  );
  const [studyReminders, setStudyReminders] = useState<boolean>(userProfile.studyReminders ?? true);

  const [notifications, setNotifications] = useState<NotificationSettings>(
    userProfile.notifications ?? {
      dailyChallenge: true,
      weeklyChallenge: true,
      leaderboardUpdates: true,
    }
  );

  // Appearance state (instant live application + Firestore persistence)
  const [appearance, setAppearance] = useState<AppearanceSettings>({
    theme: userProfile.theme ?? 'light',
    fontSize: userProfile.fontSize ?? (userStats.category === 'senior' ? 18 : 16),
    highContrast: userProfile.highContrast ?? (userStats.category === 'senior'),
    reduceMotion: userProfile.reduceMotion ?? false,
  });

  // Sync local state when Firestore profile loads/updates externally (e.g. Navbar theme toggle)
  useEffect(() => {
    setAppearance({
      theme: userProfile.theme ?? 'light',
      fontSize: userProfile.fontSize ?? (userStats.category === 'senior' ? 18 : 16),
      highContrast: userProfile.highContrast ?? (userStats.category === 'senior'),
      reduceMotion: userProfile.reduceMotion ?? false,
    });
  }, [
    userProfile.theme,
    userProfile.fontSize,
    userProfile.highContrast,
    userProfile.reduceMotion,
    userStats.category,
  ]);

  useEffect(() => {
    setDisplayName(userProfile.displayName || 'Defender');
    setBio(userProfile.bio || '');
    setAgeGroup(userProfile.ageGroup || '18-24');
    setLanguage(userProfile.language || 'English');
    setCountry(userProfile.country || 'United States');
    setTimezone(userProfile.timezone || 'UTC');
    setAvatarUrl(userProfile.avatarUrl || '');
    setDailyGoal(userProfile.dailyGoal ?? 2);
    setPreferredDifficulty(userProfile.preferredDifficulty ?? 'adaptive');
    setStudyReminders(userProfile.studyReminders ?? true);
    setNotifications(
      userProfile.notifications ?? {
        dailyChallenge: true,
        weeklyChallenge: true,
        leaderboardUpdates: true,
      }
    );
  }, [userProfile]);

  // Validation & Save Feedback
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Unsaved changes tracking across form tabs
  const isDirty = useMemo(() => {
    return (
      displayName !== (userProfile.displayName || 'Defender') ||
      bio !== (userProfile.bio || '') ||
      ageGroup !== (userProfile.ageGroup || '18-24') ||
      language !== (userProfile.language || 'English') ||
      country !== (userProfile.country || 'United States') ||
      timezone !== (userProfile.timezone || 'UTC') ||
      avatarUrl !== (userProfile.avatarUrl || '') ||
      dailyGoal !== (userProfile.dailyGoal ?? 2) ||
      preferredDifficulty !== (userProfile.preferredDifficulty ?? 'adaptive') ||
      studyReminders !== (userProfile.studyReminders ?? true) ||
      notifications.dailyChallenge !== (userProfile.notifications?.dailyChallenge ?? true) ||
      notifications.weeklyChallenge !== (userProfile.notifications?.weeklyChallenge ?? true) ||
      notifications.leaderboardUpdates !== (userProfile.notifications?.leaderboardUpdates ?? true)
    );
  }, [
    displayName,
    bio,
    ageGroup,
    language,
    country,
    timezone,
    avatarUrl,
    dailyGoal,
    preferredDifficulty,
    studyReminders,
    notifications,
    userProfile,
  ]);

  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Avatar Crop Modal State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{ dragging: boolean; startX: number; startY: number; origX: number; origY: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const [cropSourceUrl, setCropSourceUrl] = useState<string | null>(null);
  const [cropNaturalSize, setCropNaturalSize] = useState<{ w: number; h: number }>({ w: 1, h: 1 });
  const [cropZoom, setCropZoom] = useState<number>(1);
  const [cropOffset, setCropOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Security State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Data Tab State & Modals
  const [exporting, setExporting] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Escape key closes open modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cropSourceUrl) {
          URL.revokeObjectURL(cropSourceUrl);
          setCropSourceUrl(null);
        }
        setShowResetModal(false);
        setShowDeleteModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cropSourceUrl]);

  // Stats Calculations
  const level = Math.floor((userStats.xp || 0) / 250) + 1;
  const completedModules = userProgress.filter((p) => p.status === 'completed').length;
  const longestStreak = Math.max(userStats.longestStreak ?? userProfile.longestStreak ?? 0, userStats.streak || 0);
  const badgesEarned = useMemo(() => {
    let count = 0;
    if (userProgress.length > 0) count += 1;
    if (completedModules >= 1) count += 1;
    if (completedModules >= 3) count += 1;
    if (completedModules >= 5) count += 1;
    if (completedModules >= 10) count += 1;
    if (longestStreak >= 3) count += 1;
    if (longestStreak >= 7) count += 1;
    if ((userStats.xp || 0) >= 250) count += 1;
    if ((userStats.xp || 0) >= 1000) count += 1;
    return count;
  }, [userProgress.length, completedModules, longestStreak, userStats.xp]);

  const formattedJoinDate = useMemo(() => {
    try {
      const d = new Date(userProfile.createdAt);
      if (Number.isNaN(d.getTime())) return 'Recently';
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return 'Recently';
    }
  }, [userProfile.createdAt]);

  // Auth Provider Inspection
  const authProviderInfo = useMemo(() => {
    if (user?.uid?.startsWith('demo-') || !auth.currentUser) {
      return { type: 'demo' as const, label: 'Demo Guest Session', detail: 'Temporary local explorer session' };
    }
    const providers = auth.currentUser.providerData.map((p) => p.providerId);
    if (providers.includes('google.com')) {
      return {
        type: 'google' as const,
        label: 'Google Sign-In',
        detail: `Connected via Google (${auth.currentUser.email || user.email})`,
      };
    }
    if (providers.includes('password')) {
      return {
        type: 'password' as const,
        label: 'Email & Password',
        detail: `Signed in with ${auth.currentUser.email || user.email}`,
      };
    }
    return {
      type: 'other' as const,
      label: 'Authenticated Account',
      detail: auth.currentUser.email || user.email || '',
    };
  }, [user]);

  // Validation
  const validateProfileInputs = () => {
    const errors: Record<string, string> = {};
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      errors.displayName = 'Display name is required.';
    } else if (trimmedName.length < 2) {
      errors.displayName = 'Display name must be at least 2 characters.';
    } else if (trimmedName.length > 100) {
      errors.displayName = 'Display name must be 100 characters or fewer.';
    }

    if (bio.trim().length > 300) {
      errors.bio = 'Bio must be 300 characters or fewer.';
    }

    if (!timezone.trim()) {
      errors.timezone = 'Please select or enter a timezone.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validateProfileInputs()) {
      setActiveTab('account');
      showToast('error', 'Please fix the highlighted fields before saving.');
      return;
    }

    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        ageGroup,
        language,
        country,
        timezone: timezone.trim(),
        avatarUrl,
        dailyGoal,
        preferredDifficulty,
        studyReminders,
        notifications,
        notificationPreferences: notifications.dailyChallenge,
      });
      showToast('success', 'Your profile and preferences have been saved.');
    } catch (err: any) {
      console.error('Save profile error:', err);
      showToast('error', err?.message || 'Failed to save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardChanges = () => {
    setDisplayName(userProfile.displayName || 'Defender');
    setBio(userProfile.bio || '');
    setAgeGroup(userProfile.ageGroup || '18-24');
    setLanguage(userProfile.language || 'English');
    setCountry(userProfile.country || 'United States');
    setTimezone(userProfile.timezone || 'UTC');
    setAvatarUrl(userProfile.avatarUrl || '');
    setDailyGoal(userProfile.dailyGoal ?? 2);
    setPreferredDifficulty(userProfile.preferredDifficulty ?? 'adaptive');
    setStudyReminders(userProfile.studyReminders ?? true);
    setNotifications(
      userProfile.notifications ?? {
        dailyChallenge: true,
        weeklyChallenge: true,
        leaderboardUpdates: true,
      }
    );
    setFieldErrors({});
    showToast('success', 'Unsaved edits discarded.');
  };

  // Debounced font size persistence while applying live immediately
  const fontSaveTimerRef = useRef<number | null>(null);
  const updateAppearanceImmediate = async (patch: Partial<AppearanceSettings>, debounceSave = false) => {
    const next = { ...appearance, ...patch };
    setAppearance(next);

    if (debounceSave) {
      onAppearanceChange(next, false);
      if (fontSaveTimerRef.current) window.clearTimeout(fontSaveTimerRef.current);
      fontSaveTimerRef.current = window.setTimeout(async () => {
        try {
          await onAppearanceChange(next, true);
          showToast('success', 'Appearance settings saved.');
        } catch {
          showToast('error', 'Could not save appearance preference.');
        }
      }, 350);
    } else {
      try {
        await onAppearanceChange(next, true);
        showToast('success', 'Appearance settings applied & saved.');
      } catch {
        showToast('error', 'Could not save appearance preference.');
      }
    }
  };

  // Avatar File Upload & Cropper
  const handleAvatarFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAvatarError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAvatarError('Please choose a valid PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setAvatarError('Image file must be under 8 MB.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    setCropSourceUrl(objectUrl);
  };

  const handleApplyCroppedAvatar = () => {
    const img = cropImgRef.current;
    if (!img || !cropNaturalSize.w || !cropNaturalSize.h) return;

    const previewBoxSize = 240;
    const outputSize = 160;
    const baseScale = Math.max(previewBoxSize / cropNaturalSize.w, previewBoxSize / cropNaturalSize.h);
    const totalScale = baseScale * cropZoom;

    const renderedW = cropNaturalSize.w * totalScale;
    const renderedH = cropNaturalSize.h * totalScale;

    const leftInBox = (previewBoxSize - renderedW) / 2 + cropOffset.x;
    const topInBox = (previewBoxSize - renderedH) / 2 + cropOffset.y;

    const srcX = Math.max(0, -leftInBox / totalScale);
    const srcY = Math.max(0, -topInBox / totalScale);
    const srcSize = Math.min(
      previewBoxSize / totalScale,
      cropNaturalSize.w - srcX,
      cropNaturalSize.h - srcY
    );

    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outputSize, outputSize);
    ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, outputSize, outputSize);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    setAvatarUrl(dataUrl);
    if (cropSourceUrl) {
      URL.revokeObjectURL(cropSourceUrl);
      setCropSourceUrl(null);
    }
    showToast('success', 'Avatar cropped and ready. Click Save Changes to persist.');
  };

  // Tab keyboard navigation (ArrowLeft / ArrowRight / Home / End)
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const targetTab = TABS[nextIndex].id;
      setActiveTab(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  };

  // Security: Change Password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    if (!auth.currentUser || !auth.currentUser.email) {
      setPasswordError('Password updates require an active email/password session.');
      return;
    }

    setPasswordLoading(true);
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('success', 'Your password has been updated.');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setPasswordError('Current password is incorrect.');
      } else if (code === 'auth/weak-password') {
        setPasswordError('Please choose a stronger password (at least 8 characters).');
      } else if (code === 'auth/too-many-requests') {
        setPasswordError('Too many attempts. Please wait a moment and try again.');
      } else {
        setPasswordError(err?.message || 'Unable to update password.');
      }
    } finally {
      setPasswordLoading(false);
    }
  };

  // Data: Export JSON
  const handleExportData = async () => {
    setExporting(true);
    try {
      const uid = user.uid;
      let exportProfile: any = userProfile;
      let exportProgress: any[] = [];
      let exportChallenges: any[] = [];
      let exportActivity: any[] = [];
      let exportBadges: any[] = [];
      let weeklyStats: any[] = [];

      if (isRealFirebaseUser(uid)) {
        const [userSnap, progressSnap, challengesSnap, activitySnap, badgesSnap, weeklySnap] = await Promise.all([
          getDoc(doc(db, 'users', uid)),
          getDocs(query(collection(db, 'userProgress'), where('userId', '==', uid))),
          getDocs(query(collection(db, 'challenges'), where('userId', '==', uid))),
          getDocs(query(collection(db, 'activityLog'), where('userId', '==', uid))),
          getDocs(query(collection(db, 'badges'), where('userId', '==', uid))),
          getDocs(query(collection(db, 'weeklyStats'), where('userId', '==', uid))),
        ]);

        exportProfile = userSnap.exists() ? userSnap.data() : userProfile;
        exportProgress = progressSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        exportChallenges = challengesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        exportActivity = activitySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        exportBadges = badgesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        weeklyStats = weeklySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } else {
        const sandbox = readDemoSandbox();
        exportProfile = sandbox.profile ? { ...userProfile, ...sandbox.profile } : userProfile;
        exportProgress = sandbox.progress;
        exportChallenges = sandbox.challenges;
        exportActivity = sandbox.activityLog;
        try {
          const demoStore = JSON.parse(localStorage.getItem('aegis_demo_weekly_stats') || '{}');
          weeklyStats = Object.values(demoStore).filter((item: any) => item.userId === uid);
        } catch {
          weeklyStats = [];
        }
      }

      const exportBundle = {
        exportedAt: new Date().toISOString(),
        application: 'Aegis Digital Safety',
        profile: exportProfile,
        userProgress: exportProgress,
        challenges: exportChallenges,
        activityLog: exportActivity,
        badges: exportBadges,
        weeklyStats,
      };

      const blob = new Blob([JSON.stringify(exportBundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aegis-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showToast('success', 'Your data export has been downloaded as JSON.');
    } catch (err: any) {
      console.error('Export error:', err);
      showToast('error', 'Failed to export data. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  // Data: Confirm Reset Progress
  const handleConfirmResetProgress = async () => {
    if (resetConfirmText.trim().toUpperCase() !== 'RESET') return;
    setResetting(true);
    try {
      await onResetProgress();
      setShowResetModal(false);
      setResetConfirmText('');
      showToast('success', 'Your learning progress, XP, and streak have been reset.');
    } catch (err: any) {
      console.error('Reset progress error:', err);
      showToast('error', err?.message || 'Could not reset progress.');
    } finally {
      setResetting(false);
    }
  };

  // Data: Confirm Delete Account
  const handleConfirmDeleteAccount = async () => {
    setDeleteError(null);
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm permanent account removal.');
      return;
    }
    if (authProviderInfo.type === 'password' && !deletePassword) {
      setDeleteError('Please enter your password to verify your identity.');
      return;
    }

    setDeleting(true);
    try {
      await onDeleteAccount({
        method:
          authProviderInfo.type === 'google'
            ? 'google'
            : authProviderInfo.type === 'password'
            ? 'password'
            : 'demo',
        password: deletePassword || undefined,
      });
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setDeleteError('Incorrect password. Please try again.');
      } else if (code === 'auth/popup-closed-by-user') {
        setDeleteError('Google re-authentication popup was closed before completing.');
      } else {
        setDeleteError(err?.message || 'Unable to delete account. Please try again.');
      }
      setDeleting(false);
    }
  };

  const timezoneOptions = useMemo(() => {
    if (timezone && !COMMON_TIMEZONES.includes(timezone)) {
      return [timezone, ...COMMON_TIMEZONES];
    }
    return COMMON_TIMEZONES;
  }, [timezone]);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl border shadow-lg flex items-center gap-3 text-sm font-medium transition-all ${
            toast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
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

      {/* Profile Header */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <AvatarDisplay
              avatarUrl={avatarUrl}
              displayName={displayName}
              sizeClass="w-20 h-20 sm:w-24 sm:h-24"
              textSizeClass="text-3xl"
            />
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                  {displayName || 'Defender'}
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                  {userStats.category === 'senior' ? 'Senior Citizen' : 'Student'}
                </span>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                {userProfile.email || user?.email || 'Guest Explorer'}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
                  <TrendingUp className="w-4 h-4" />
                  Level {level}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-sky-500" />
                  {userStats.xp.toLocaleString()} XP
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
                  {userStats.streak} day streak
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Edit Profile
            </button>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section aria-label="Defender Statistics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total XP</span>
            <Trophy className="w-4 h-4 text-sky-500" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
            {userStats.xp.toLocaleString()}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Current Streak</span>
            <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
            {userStats.streak} <span className="text-xs font-medium text-slate-400">days</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Longest Streak</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
            {longestStreak} <span className="text-xs font-medium text-slate-400">days</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Badges Earned</span>
            <Award className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
            {badgesEarned}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Modules Done</span>
            <Layers className="w-4 h-4 text-sky-600" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
            {completedModules}
            <span className="text-xs font-medium text-slate-400"> / {modulesCount || 15}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Joined</span>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-2 text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
            {formattedJoinDate}
          </p>
        </div>
      </section>

      {/* Unsaved Changes Warning Banner */}
      {isDirty && (
        <div
          role="region"
          aria-live="polite"
          className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-200 text-sm font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>You have unsaved profile changes. Save your updates before leaving.</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDiscardChanges}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => handleSaveProfile()}
              disabled={saving}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Accessible Settings Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 overflow-x-auto">
          <div role="tablist" aria-label="Profile Settings Tabs" className="flex items-center gap-1 min-w-max">
            {TABS.map((tab, idx) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`flex items-center gap-2 px-4 py-4 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 ${
                    isSelected
                      ? 'border-sky-600 text-sky-600 dark:text-sky-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Panels */}
        <div className="p-6 sm:p-8">
          {/* 1. ACCOUNT TAB */}
          {activeTab === 'account' && (
            <form
              id="panel-account"
              role="tabpanel"
              aria-labelledby="tab-account"
              onSubmit={handleSaveProfile}
              className="space-y-8"
              noValidate
            >
              {/* Avatar Section */}
              <div className="space-y-4 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Profile Avatar</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Upload a custom photo with crop &amp; resize, or select a built-in guardian avatar.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                  <AvatarDisplay
                    avatarUrl={avatarUrl}
                    displayName={displayName}
                    sizeClass="w-20 h-20"
                    textSizeClass="text-2xl"
                  />

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleAvatarFileSelected}
                        className="sr-only"
                        id="avatar-upload-input"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload &amp; Crop Photo</span>
                      </button>

                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setAvatarUrl('')}
                          className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove Avatar</span>
                        </button>
                      )}
                    </div>
                    {avatarError && <p className="text-xs text-rose-600 dark:text-rose-400">{avatarError}</p>}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2.5">
                    Or pick a preset avatar
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                    {PRESET_AVATARS.map((preset) => {
                      const active = avatarUrl === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setAvatarUrl(preset.id)}
                          aria-pressed={active}
                          className={`group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border transition-all cursor-pointer ${
                            active
                              ? 'border-sky-600 bg-sky-50/70 dark:bg-sky-950/40 ring-2 ring-sky-500/40'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className={`w-11 h-11 rounded-xl ${preset.bgClass} flex items-center justify-center shadow-sm`}>
                            {preset.renderSvg()}
                          </div>
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-full">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Account Details Form */}
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Account Details</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Manage how your name, bio, and regional preferences appear across Aegis.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="account-display-name"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Display Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="account-display-name"
                      type="text"
                      value={displayName}
                      maxLength={100}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        if (fieldErrors.displayName) {
                          setFieldErrors((prev) => ({ ...prev, displayName: '' }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.displayName)}
                      aria-describedby={fieldErrors.displayName ? 'err-display-name' : undefined}
                      className={`w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100 ${
                        fieldErrors.displayName
                          ? 'border-rose-400 dark:border-rose-600'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    />
                    {fieldErrors.displayName && (
                      <p id="err-display-name" className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                        {fieldErrors.displayName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="account-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Email Address (read-only)
                    </label>
                    <input
                      id="account-email"
                      type="email"
                      value={userProfile.email || user?.email || 'Not linked (Demo Guest)'}
                      readOnly
                      disabled
                      className="w-full px-4 py-2.5 text-sm bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 dark:text-slate-400 cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="account-age-group"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Age Group
                    </label>
                    <select
                      id="account-age-group"
                      value={ageGroup}
                      onChange={(e) => setAgeGroup(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                    >
                      {AGE_GROUPS.map((group) => (
                        <option key={group} value={group}>
                          {group}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="account-language"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Preferred Language
                    </label>
                    <select
                      id="account-language"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                    >
                      {LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="account-country"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Country / Region
                    </label>
                    <select
                      id="account-country"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="account-timezone"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Timezone
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
                          if (localTz) setTimezone(localTz);
                        }}
                        className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Compass className="w-3 h-3" />
                        Detect local
                      </button>
                    </div>
                    <select
                      id="account-timezone"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                    >
                      {timezoneOptions.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.timezone && (
                      <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.timezone}</p>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="account-bio"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Bio / Defender Motto
                    </label>
                    <span className="text-[11px] text-slate-400 tabular-nums">{bio.length} / 300</span>
                  </div>
                  <textarea
                    id="account-bio"
                    rows={3}
                    maxLength={300}
                    value={bio}
                    onChange={(e) => {
                      setBio(e.target.value);
                      if (fieldErrors.bio) setFieldErrors((prev) => ({ ...prev, bio: '' }));
                    }}
                    placeholder="Share what motivates you to stay safe online..."
                    className={`w-full p-4 text-sm bg-slate-50 dark:bg-slate-800 border rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100 ${
                      fieldErrors.bio
                        ? 'border-rose-400 dark:border-rose-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  />
                  {fieldErrors.bio && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{fieldErrors.bio}</p>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Learning track: <strong className="text-slate-700 dark:text-slate-200">{userStats.category === 'senior' ? 'Senior Citizen' : 'Student'}</strong> (set during onboarding)
                  </p>
                  <button
                    type="submit"
                    disabled={saving}
                    className="py-2.5 px-5 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save Account Settings'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* 2. APPEARANCE TAB */}
          {activeTab === 'appearance' && (
            <div id="panel-appearance" role="tabpanel" aria-labelledby="tab-appearance" className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Appearance &amp; Accessibility</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Changes apply immediately across Aegis and sync automatically to your account.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateAppearanceImmediate({
                      theme: 'light',
                      fontSize: userStats.category === 'senior' ? 18 : 16,
                      highContrast: userStats.category === 'senior',
                      reduceMotion: false,
                    })
                  }
                  className="self-start sm:self-center text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Reset to Track Defaults
                </button>
              </div>

              {/* Theme Selector */}
              <div className="space-y-3">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Theme Mode</span>
                <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Theme Mode">
                  {[
                    { id: 'light' as const, label: 'Light', icon: Sun },
                    { id: 'dark' as const, label: 'Dark', icon: Moon },
                    { id: 'system' as const, label: 'System', icon: Monitor },
                  ].map((option) => {
                    const Icon = option.icon;
                    const selected = appearance.theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => updateAppearanceImmediate({ theme: option.id })}
                        className={`flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border text-sm font-semibold transition-all cursor-pointer ${
                          selected
                            ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/30'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Size Slider */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label htmlFor="appearance-font-size" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Base Text Size
                  </label>
                  <span className="text-xs font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                    {appearance.fontSize}px
                  </span>
                </div>
                <input
                  id="appearance-font-size"
                  type="range"
                  min={14}
                  max={22}
                  step={1}
                  value={appearance.fontSize}
                  onChange={(e) => updateAppearanceImmediate({ fontSize: Number(e.target.value) }, true)}
                  className="w-full accent-sky-600 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-400 font-medium tabular-nums">
                  <span>14px (Compact)</span>
                  <span>16px (Standard)</span>
                  <span>18px (Large)</span>
                  <span>22px (Extra Large)</span>
                </div>
              </div>

              {/* Accessibility Switches */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <SwitchRow
                  id="appearance-high-contrast"
                  title="High-Contrast Mode"
                  description="Boosts contrast and visible keyboard focus outlines for improved legibility."
                  checked={appearance.highContrast}
                  onChange={(val) => updateAppearanceImmediate({ highContrast: val })}
                />
                <SwitchRow
                  id="appearance-reduce-motion"
                  title="Reduce Motion"
                  description="Minimizes animations, transitions, and visual motion effects."
                  checked={appearance.reduceMotion}
                  onChange={(val) => updateAppearanceImmediate({ reduceMotion: val })}
                />
              </div>
            </div>
          )}

          {/* 3. LEARNING TAB */}
          {activeTab === 'learning' && (
            <form
              id="panel-learning"
              role="tabpanel"
              aria-labelledby="tab-learning"
              onSubmit={handleSaveProfile}
              className="space-y-8"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Learning Preferences</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Set your daily lesson commitment, scenario difficulty, and study reminder cadence.
                </p>
              </div>

              {/* Daily Goal */}
              <div className="space-y-3">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Daily Lesson Goal
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" role="radiogroup" aria-label="Daily Lesson Goal">
                  {[
                    { count: 1, label: 'Casual', sub: '1 lesson / day' },
                    { count: 2, label: 'Steady', sub: '2 lessons / day' },
                    { count: 3, label: 'Committed', sub: '3 lessons / day' },
                    { count: 5, label: 'Intensive', sub: '5 lessons / day' },
                  ].map((goal) => {
                    const selected = dailyGoal === goal.count;
                    return (
                      <button
                        key={goal.count}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setDailyGoal(goal.count)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/50 ring-2 ring-sky-500/30'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{goal.label}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">{goal.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preferred Difficulty */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Preferred Scenario Difficulty
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Preferred Difficulty">
                  {[
                    {
                      id: 'beginner' as const,
                      title: 'Guided Beginner',
                      desc: 'Clear red-flag hints and slower-paced walkthroughs.',
                    },
                    {
                      id: 'intermediate' as const,
                      title: 'Realistic Standard',
                      desc: 'Authentic scam messages with subtle manipulation cues.',
                    },
                    {
                      id: 'adaptive' as const,
                      title: 'Adaptive AI',
                      desc: 'Automatically scales challenge complexity from your scores.',
                    },
                  ].map((diff) => {
                    const selected = preferredDifficulty === diff.id;
                    return (
                      <button
                        key={diff.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setPreferredDifficulty(diff.id)}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/50 ring-2 ring-sky-500/30'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{diff.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{diff.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <SwitchRow
                  id="learning-study-reminders"
                  title="Daily Study Reminders"
                  description="Remind me to maintain my streak when I have not completed my daily lesson goal."
                  checked={studyReminders}
                  onChange={setStudyReminders}
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="py-2.5 px-5 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Learning Settings'}</span>
                </button>
              </div>
            </form>
          )}

          {/* 4. NOTIFICATIONS TAB */}
          {activeTab === 'notifications' && (
            <form
              id="panel-notifications"
              role="tabpanel"
              aria-labelledby="tab-notifications"
              onSubmit={handleSaveProfile}
              className="space-y-6"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Notification Preferences</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Choose which challenge alerts and leaderboard updates you want to receive.
                </p>
              </div>

              <div>
                <SwitchRow
                  id="notif-daily"
                  title="Daily Challenge Alerts"
                  description="Notify me when each day's new AI scam defense scenario is ready."
                  checked={notifications.dailyChallenge}
                  onChange={(val) => setNotifications((prev) => ({ ...prev, dailyChallenge: val }))}
                  icon={<Bell className="w-4 h-4" />}
                />
                <SwitchRow
                  id="notif-weekly"
                  title="Weekly Challenge Reminders"
                  description="Get notified when weekly deep-dive challenges open or are about to close."
                  checked={notifications.weeklyChallenge}
                  onChange={(val) => setNotifications((prev) => ({ ...prev, weeklyChallenge: val }))}
                  icon={<Calendar className="w-4 h-4" />}
                />
                <SwitchRow
                  id="notif-leaderboard"
                  title="Leaderboard Updates"
                  description="Receive updates when weekly winners are crowned or your rank shifts."
                  checked={notifications.leaderboardUpdates}
                  onChange={(val) => setNotifications((prev) => ({ ...prev, leaderboardUpdates: val }))}
                  icon={<Trophy className="w-4 h-4" />}
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="py-2.5 px-5 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Notification Settings'}</span>
                </button>
              </div>
            </form>
          )}

          {/* 5. SECURITY TAB */}
          {activeTab === 'security' && (
            <div id="panel-security" role="tabpanel" aria-labelledby="tab-security" className="space-y-8">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Security &amp; Sign-In</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review your authentication method, update your password, or sign out of this session.
                </p>
              </div>

              {/* Linked Sign-in Method */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-sky-600/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Linked Sign-In Method</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{authProviderInfo.label}</p>
                    {authProviderInfo.detail && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{authProviderInfo.detail}</p>
                    )}
                  </div>
                </div>
                <span className="self-start sm:self-center text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-lg">
                  Active
                </span>
              </div>

              {/* Change Password */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-slate-500" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Change Password</h3>
                </div>

                {authProviderInfo.type === 'password' ? (
                  <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
                    {passwordError && (
                      <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{passwordError}</span>
                      </div>
                    )}

                    <div>
                      <label htmlFor="sec-curr-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Current Password
                      </label>
                      <div className="relative">
                        <input
                          id="sec-curr-pw"
                          type={showPasswords ? 'text' : 'password'}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          autoComplete="current-password"
                          className="w-full px-4 py-2.5 pr-10 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswords((v) => !v)}
                          aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="sec-new-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        New Password (min 8 characters)
                      </label>
                      <input
                        id="sec-new-pw"
                        type={showPasswords ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                        className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label htmlFor="sec-confirm-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Confirm New Password
                      </label>
                      <input
                        id="sec-confirm-pw"
                        type={showPasswords ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={passwordLoading}
                      className="px-4 py-2.5 text-sm font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white cursor-pointer"
                    >
                      {passwordLoading ? 'Updating Password...' : 'Update Password'}
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                    {authProviderInfo.type === 'google'
                      ? 'Your account uses Google Sign-In. Manage your password and 2-step verification directly in your Google Account security settings.'
                      : 'Password management is unavailable in Demo Guest mode. Sign up with email or Google to secure a persistent account.'}
                  </p>
                )}
              </div>

              {/* Sign Out */}
              <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Sign Out of This Device</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Ends your active session on this browser and returns you to the sign-in screen.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSignOut()}
                  className="self-start sm:self-center px-4 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {/* 6. DATA TAB */}
          {activeTab === 'data' && (
            <div id="panel-data" role="tabpanel" aria-labelledby="tab-data" className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Data &amp; Privacy Controls</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Download a portable copy of your records, reset your learning progress, or permanently delete your account.
                </p>
              </div>

              {/* Export JSON */}
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Export My Data</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Download your profile, completed modules, challenges, activity log, and weekly stats as JSON.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportData}
                  disabled={exporting}
                  className="self-start sm:self-center px-4 py-2.5 text-sm font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{exporting ? 'Preparing JSON...' : 'Export as JSON'}</span>
                </button>
              </div>

              {/* Reset Progress */}
              <div className="p-5 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Reset Learning Progress</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Clears completed modules, XP, and streaks so you can restart training from zero. Your account stays active.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResetConfirmText('');
                    setShowResetModal(true);
                  }}
                  className="self-start sm:self-center px-4 py-2.5 text-sm font-semibold rounded-xl border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset Progress</span>
                </button>
              </div>

              {/* Delete Account */}
              <div className="p-5 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">Delete Account</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Permanently deletes your Aegis profile, saved progress, and sign-in credentials. This cannot be undone.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmText('');
                    setDeletePassword('');
                    setDeleteError(null);
                    setShowDeleteModal(true);
                  }}
                  className="self-start sm:self-center px-4 py-2.5 text-sm font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Account</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* AVATAR CROP & RESIZE MODAL */}
      {cropSourceUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crop-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 id="crop-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Crop &amp; Preview Avatar
              </h3>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(cropSourceUrl);
                  setCropSourceUrl(null);
                }}
                aria-label="Close crop dialog"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Drag the image to position it or use the zoom slider. Saved avatars are resized to 160×160px.
            </p>

            {/* 240x240 Interactive Crop Box */}
            <div className="flex justify-center">
              <div
                className="relative w-[240px] h-[240px] rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-sky-500 cursor-grab active:cursor-grabbing select-none touch-none"
                onPointerDown={(e) => {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  dragStateRef.current = {
                    dragging: true,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: cropOffset.x,
                    origY: cropOffset.y,
                  };
                }}
                onPointerMove={(e) => {
                  if (!dragStateRef.current.dragging) return;
                  const dx = e.clientX - dragStateRef.current.startX;
                  const dy = e.clientY - dragStateRef.current.startY;
                  setCropOffset({
                    x: Math.max(-160, Math.min(160, dragStateRef.current.origX + dx)),
                    y: Math.max(-160, Math.min(160, dragStateRef.current.origY + dy)),
                  });
                }}
                onPointerUp={() => {
                  dragStateRef.current.dragging = false;
                }}
              >
                <img
                  ref={cropImgRef}
                  src={cropSourceUrl}
                  alt="Avatar crop preview"
                  draggable={false}
                  onLoad={(e) => {
                    const target = e.currentTarget;
                    setCropNaturalSize({ w: target.naturalWidth, h: target.naturalHeight });
                  }}
                  style={{
                    transform: `translate(-50%, -50%) translate(${cropOffset.x}px, ${cropOffset.y}px) scale(${cropZoom})`,
                    minWidth: '100%',
                    minHeight: '100%',
                  }}
                  className="absolute left-1/2 top-1/2 max-w-none pointer-events-none object-cover"
                />
              </div>
            </div>

            {/* Zoom Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5" />
                  Zoom
                </span>
                <span className="tabular-nums">{cropZoom.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                aria-label="Zoom avatar crop"
                min={1}
                max={3}
                step={0.1}
                value={cropZoom}
                onChange={(e) => setCropZoom(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(cropSourceUrl);
                  setCropSourceUrl(null);
                }}
                className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyCroppedAvatar}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
              >
                Apply Avatar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET PROGRESS CONFIRMATION MODAL */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 id="reset-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Reset All Learning Progress?
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              This will permanently erase your completed modules, XP ({userStats.xp.toLocaleString()}), and streaks. Type{' '}
              <strong className="font-mono text-slate-900 dark:text-slate-100">RESET</strong> to confirm.
            </p>
            <input
              type="text"
              aria-label="Type RESET to confirm"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="Type RESET"
              className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-slate-100"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting || resetConfirmText.trim().toUpperCase() !== 'RESET'}
                onClick={handleConfirmResetProgress}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white cursor-pointer"
              >
                {resetting ? 'Resetting...' : 'Confirm Reset'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE ACCOUNT CONFIRMATION MODAL */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 id="delete-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Permanently Delete Account?
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              All of your Aegis records, stats, and authentication credentials will be permanently deleted.
              {authProviderInfo.type === 'google'
                ? ' You will be prompted to re-authenticate with Google before deletion completes.'
                : authProviderInfo.type === 'password'
                ? ' Enter your password and type DELETE to proceed.'
                : ' Type DELETE to remove this demo session.'}
            </p>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {deleteError}
              </div>
            )}

            {authProviderInfo.type === 'password' && (
              <div>
                <label htmlFor="delete-pw-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Current Password
                </label>
                <input
                  id="delete-pw-input"
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Verify your password"
                  className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            <div>
              <label htmlFor="delete-confirm-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Type DELETE to confirm
              </label>
              <input
                id="delete-confirm-input"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="w-full px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={handleConfirmDeleteAccount}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white cursor-pointer"
              >
                {deleting
                  ? 'Deleting...'
                  : authProviderInfo.type === 'google'
                  ? 'Re-authenticate & Delete'
                  : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
