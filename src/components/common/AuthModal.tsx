/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { auth, googleProvider, authPersistenceReady } from '../../config/firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
} from 'firebase/auth';
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Loader2,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';

interface AuthModalProps {
  onSuccess: (demoUser?: { uid: string; email: string; displayName: string }) => void;
  onClose?: () => void;
  isModal?: boolean;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  notice?: { type: 'info' | 'success' | 'error'; text: string } | null;
  initialMode?: 'login' | 'signup';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const AnimatedShieldMark: React.FC = () => (
  <div className="relative inline-flex items-center justify-center w-12 h-12 mx-auto mb-1.5">
    <div
      className="aegis-shield-glow absolute inset-0 rounded-full bg-gradient-to-tr from-indigo-500/20 via-teal-400/20 to-indigo-400/15"
      aria-hidden="true"
    />
    <svg
      viewBox="0 0 64 64"
      className="relative w-12 h-12"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="32"
        cy="32"
        r="28"
        stroke="url(#aegis-orbit-grad)"
        strokeWidth="1.5"
        strokeDasharray="6 5"
        className="aegis-shield-orbit"
      />
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="#EEF2FF"
        stroke="#C7D2FE"
        strokeWidth="1"
      />
      <path
        d="M32 16L20 21V31.5C20 39.2 25.1 46.1 32 48.5C38.9 46.1 44 39.2 44 31.5V21L32 16Z"
        fill="url(#aegis-shield-fill)"
      />
      <path
        d="M32 18.2L22 22.4V31.5C22 38.1 26.2 44 32 46.2C37.8 44 42 38.1 42 31.5V22.4L32 18.2Z"
        stroke="#5EEAD4"
        strokeOpacity="0.6"
        strokeWidth="1"
      />
      <path
        d="M27.5 32.2L30.6 35.3L36.8 28.8"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient id="aegis-orbit-grad" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3730A3" />
          <stop offset="1" stopColor="#0D9488" />
        </linearGradient>
        <linearGradient id="aegis-shield-fill" x1="20" y1="16" x2="44" y2="48.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3730A3" />
          <stop offset="1" stopColor="#0D9488" />
        </linearGradient>
      </defs>
    </svg>
  </div>
);

export const AuthModal: React.FC<AuthModalProps> = ({
  onSuccess,
  onClose,
  isModal = false,
  darkMode = false,
  onToggleDarkMode,
  notice = null,
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot' | 'verify-pending'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submittingAction, setSubmittingAction] = useState<'form' | 'google' | 'demo' | 'resend' | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const isSubmitting = submittingAction !== null;
  const isDemoAllowed = (import.meta.env.VITE_ALLOW_DEMO ?? 'true') !== 'false';

  useEffect(() => {
    if (!onClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  const mapAuthError = (err: any) => {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use' || code === 'auth/account-exists-with-different-credential') {
      return 'An account already exists with the same email address using a different sign-in method. Please sign in using your original method.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email or password. Please check your credentials and try again.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 8 characters long with a strong combination.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many failed attempts. Please wait a moment before trying again.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Network error while contacting authentication servers. Check your connection and retry.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Google sign-in popup was closed before completing.';
    }
    return err?.message || 'Authentication failed. Please try again.';
  };

  const switchMode = (nextMode: 'login' | 'signup' | 'forgot' | 'verify-pending') => {
    setMode(nextMode);
    setFieldErrors({});
    setError('');
    setMessage('');
  };

  const getPasswordStrength = (pwd: string) => {
    if (!pwd) return { label: '', color: 'bg-slate-200', width: 'w-0' };
    if (pwd.length < 8) return { label: 'Too short (min 8 chars)', color: 'bg-rose-500', width: 'w-1/4' };
    let score = 0;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    if (score >= 2) return { label: 'Strong password', color: 'bg-emerald-500', width: 'w-full' };
    return { label: 'Moderate strength', color: 'bg-amber-500', width: 'w-2/3' };
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (mode !== 'forgot') {
      if (!password) {
        errors.password = 'Password is required.';
      } else if (mode === 'signup' && password.length < 8) {
        errors.password = 'Password must be at least 8 characters long.';
      }
    }

    if (mode === 'signup') {
      const trimmedName = displayName.trim();
      if (!trimmedName) {
        errors.displayName = 'Display name is required.';
      } else if (trimmedName.length < 2) {
        errors.displayName = 'Display name must be at least 2 characters.';
      } else if (trimmedName.length > 100) {
        errors.displayName = 'Display name must be 100 characters or fewer.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!validateForm()) return;

    setSubmittingAction('form');
    try {
      await authPersistenceReady;
      const trimmedEmail = email.trim();
      if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, trimmedEmail);
        // Neutral message that does not reveal whether email exists
        setMessage('If an account exists with this email, password reset instructions have been sent.');
        setMode('login');
      } else if (mode === 'login') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        onSuccess();
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        const trimmedName = displayName.trim();
        if (trimmedName) {
          await updateProfile(userCred.user, { displayName: trimmedName });
        }
        try {
          await sendEmailVerification(userCred.user);
        } catch (vErr) {
          console.warn('Verification email send failed:', vErr);
        }
        setMode('verify-pending');
      }
    } catch (err: any) {
      setError(mapAuthError(err));
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setMessage('');
    setSubmittingAction('google');
    try {
      await authPersistenceReady;
      await signInWithPopup(auth, googleProvider);
      onSuccess();
    } catch (err: any) {
      setError(mapAuthError(err));
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleDemoGuest = () => {
    setError('');
    setMessage('');
    setSubmittingAction('demo');
    const demoUser = { uid: 'demo-user-123', email: 'guest@aegis.app', displayName: 'Cyber Defender' };
    localStorage.setItem('aegis_demo_user', JSON.stringify(demoUser));
    onSuccess(demoUser);
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || !auth.currentUser) return;
    setSubmittingAction('resend');
    setError('');
    try {
      await sendEmailVerification(auth.currentUser);
      setMessage('Verification email resent successfully. Check your inbox.');
      setResendCooldown(60);
    } catch (err: any) {
      setError(mapAuthError(err));
    } finally {
      setSubmittingAction(null);
    }
  };

  const strength = getPasswordStrength(password);

  const cardNode = (
    <div className={`relative z-10 w-full max-w-[420px] rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-indigo-100 dark:border-slate-800 shadow-[0_20px_50px_-16px_rgba(55,48,163,0.16)] p-4 sm:p-5 text-slate-900 dark:text-slate-100 ${isModal ? 'mx-auto' : ''}`}>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-3.5 right-3.5 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      <div className="text-center mb-3">
          <AnimatedShieldMark />
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {mode === 'forgot'
              ? 'Reset Password'
              : mode === 'verify-pending'
              ? 'Verify Your Email'
              : 'Welcome to Aegis'}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5 max-w-[310px] mx-auto leading-snug">
            {mode === 'verify-pending'
              ? 'We have sent a verification link to your email address.'
              : 'Your personal shield against online scams and cyber fraud'}
          </p>
        </div>

        {notice && !error && !message && (
          <div
            role="status"
            className="mb-2 p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs flex items-start gap-2 leading-snug"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-600" />
            <span>{notice.text}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-2 p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 leading-snug"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div
            role="status"
            className="mb-2 p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{message}</span>
          </div>
        )}

        {/* Mode Tabs (Sign in / Create account) */}
        {(mode === 'login' || mode === 'signup') && (
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 p-1 mb-3 bg-slate-100 rounded-xl border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-[36px] text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`min-h-[36px] text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {mode === 'verify-pending' ? (
          <div className="space-y-4 text-center py-2">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Please check your inbox and click the verification link. Verification is encouraged but you can proceed to your dashboard right away.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => onSuccess()}
                className="w-full min-h-[42px] py-2 px-4 bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Continue to Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={resendCooldown > 0 || isSubmitting}
                onClick={handleResendVerification}
                className="w-full min-h-[38px] py-1.5 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl border border-slate-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5 text-indigo-700" />
                <span>
                  {resendCooldown > 0 ? `Resend email in ${resendCooldown}s` : 'Resend verification email'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-display-name" className="block text-xs font-bold text-slate-800 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    id="auth-display-name"
                    type="text"
                    autoComplete="name"
                    disabled={isSubmitting}
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (fieldErrors.displayName) setFieldErrors((p) => ({ ...p, displayName: '' }));
                    }}
                    aria-invalid={Boolean(fieldErrors.displayName)}
                    aria-describedby={fieldErrors.displayName ? 'auth-err-name' : undefined}
                    placeholder="Your name or alias"
                    className={`w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-50/70 text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-700 focus:ring-2 focus:ring-indigo-600/15 disabled:opacity-60 ${
                      fieldErrors.displayName ? 'border-rose-500' : ''
                    }`}
                  />
                </div>
                {fieldErrors.displayName && (
                  <p id="auth-err-name" className="text-[11px] text-rose-600 mt-0.5">
                    {fieldErrors.displayName}
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-bold text-slate-800 mb-1">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  disabled={isSubmitting}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'auth-err-email' : undefined}
                  placeholder="you@domain.com"
                  className={`w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-50/70 text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-700 focus:ring-2 focus:ring-indigo-600/15 disabled:opacity-60 ${
                    fieldErrors.email ? 'border-rose-500' : ''
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p id="auth-err-email" className="text-[11px] text-rose-600 mt-0.5">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className="block text-xs font-bold text-slate-800">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    disabled={isSubmitting}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                    }}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'auth-err-password' : undefined}
                    placeholder="At least 8 characters"
                    className={`w-full min-h-[40px] pl-9 pr-9 py-1.5 text-xs sm:text-sm bg-slate-50/70 text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-700 focus:ring-2 focus:ring-indigo-600/15 disabled:opacity-60 ${
                      fieldErrors.password ? 'border-rose-500' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    disabled={isSubmitting}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {mode === 'signup' && password.length > 0 && (
                  <div className="mt-1.5 space-y-1">
                    <div className="h-1 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div className={`h-full transition-all duration-300 ${strength.color} ${strength.width}`} />
                    </div>
                    <p className="text-[11px] font-medium text-slate-600">{strength.label}</p>
                  </div>
                )}

                {fieldErrors.password && (
                  <p id="auth-err-password" className="text-[11px] text-rose-600 mt-0.5">
                    {fieldErrors.password}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[42px] py-2 px-4 bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submittingAction === 'form' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {mode === 'forgot'
                      ? 'Sending Reset Email...'
                      : mode === 'login'
                      ? 'Signing In...'
                      : 'Creating Account...'}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {mode === 'forgot'
                      ? 'Send Reset Instructions'
                      : mode === 'login'
                      ? 'Sign In'
                      : 'Create Account'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>
        )}

        {mode !== 'verify-pending' && mode !== 'forgot' && (
          <div className="space-y-2 mt-2.5">
            <div className="relative flex py-0.5 items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-2.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">or</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSubmitting}
              className="w-full min-h-[40px] py-1.5 px-3 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs sm:text-sm rounded-xl border border-slate-300 shadow-xs transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submittingAction === 'google' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            {isDemoAllowed && (
              <button
                type="button"
                onClick={handleDemoGuest}
                disabled={isSubmitting}
                className="w-full min-h-[38px] py-1.5 px-3 bg-teal-50 hover:bg-teal-100/80 text-teal-900 font-bold text-xs sm:text-sm rounded-xl border border-teal-200 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-700" />
                <span>Explore as Demo Guest</span>
              </button>
            )}
          </div>
        )}

        <div className="mt-2.5 text-center text-xs text-slate-600">
          {mode === 'forgot' ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => switchMode('login')}
              className="text-indigo-700 font-semibold hover:underline cursor-pointer"
            >
              Back to sign in
            </button>
          ) : mode === 'verify-pending' ? (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="text-indigo-700 font-semibold hover:underline cursor-pointer"
            >
              Return to sign in
            </button>
          ) : null}
        </div>
    </div>
  );

  if (isModal) {
    return cardNode;
  }

  return (
    <main className="relative h-[100dvh] w-full flex flex-col items-center justify-center p-3 sm:p-5 overflow-hidden selection:bg-indigo-700 selection:text-white bg-[#F7F8FC] dark:bg-slate-950">
      {/* Bright Luminous Atmospheric Canvas */}
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        <div className="absolute inset-0 bg-gradient-to-br from-[#F8FAFF] via-[#F2F5FC] to-[#ECFDF9] dark:from-slate-950 dark:via-slate-900 dark:to-slate-950" />
        <div className="absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full bg-indigo-200/45 dark:bg-indigo-900/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-teal-200/45 dark:bg-teal-900/20 blur-3xl" />
        <div
          className="absolute inset-0 opacity-65 dark:opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(55, 48, 163, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(55, 48, 163, 0.045) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
      </div>

      {/* Theme Toggle */}
      {onToggleDarkMode && (
        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch app theme to light' : 'Switch app theme to dark'}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-white shadow-xs inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5 text-indigo-700" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      )}

      {cardNode}
    </main>
  );
};
