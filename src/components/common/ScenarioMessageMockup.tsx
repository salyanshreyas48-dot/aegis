/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Mail,
  MessageSquare,
  PhoneCall,
  AtSign,
  Wallet,
  ShieldAlert,
  ExternalLink,
  AlertTriangle,
  Wifi,
  Lock,
} from 'lucide-react';

export type MockupChannelVariant = 'sms' | 'email' | 'call' | 'social_dm' | 'payment_alert';

interface ScenarioMessageMockupProps {
  scamType?: string;
  channel?: string;
  senderLabel?: string;
  title?: string;
  messageContent: string;
  contextNote?: string;
  isSenior?: boolean;
  compact?: boolean;
}

export function resolveMockupVariant(scamType = '', channel = '', messageContent = ''): MockupChannelVariant {
  const ch = channel.toLowerCase();
  const st = scamType.toLowerCase();
  const msg = messageContent.toLowerCase();

  if (ch.includes('email') || ch.includes('mail') || ch.includes('inbox')) {
    return 'email';
  }
  if (ch.includes('upi') || ch.includes('pay') || ch.includes('wallet') || ch.includes('bank app') || ch.includes('loan')) {
    return 'payment_alert';
  }
  if (ch.includes('call') || ch.includes('phone') || ch.includes('voice') || ch.includes('ivr') || ch.includes('browser') || ch.includes('screen')) {
    return 'call';
  }
  if (
    ch.includes('whatsapp') ||
    ch.includes('telegram') ||
    ch.includes('instagram') ||
    ch.includes('facebook') ||
    ch.includes('social') ||
    ch.includes('dm') ||
    ch.includes('chat')
  ) {
    return 'social_dm';
  }
  if (ch.includes('sms') || ch.includes('text')) {
    return 'sms';
  }

  switch (st) {
    case 'phishing':
      return 'email';
    case 'upi_fraud':
    case 'loan_app_fraud':
      return 'payment_alert';
    case 'otp_fraud':
    case 'deepfake_scam':
    case 'tech_support':
      return 'call';
    case 'social_impersonation':
    case 'romance_scam':
    case 'crypto_scam':
    case 'sextortion':
    case 'fake_shopping':
    case 'fake_job':
      return 'social_dm';
    case 'fake_kyc':
    case 'lottery_scam':
    case 'malware_apps':
      return 'sms';
    default:
      if (msg.includes('subject:') || msg.includes('@')) return 'email';
      if (msg.includes('upi') || msg.includes('qr')) return 'payment_alert';
      return 'sms';
  }
}

function getDefaultMetadata(scamType = '', variant: MockupChannelVariant) {
  const defaultsByScam: Record<string, { sender: string; subject: string; handle: string }> = {
    phishing: {
      sender: 'support@bank-security-verify.com',
      subject: 'URGENT: Online Banking Access Suspended — Verify Within 2 Hours',
      handle: 'Security Notice',
    },
    upi_fraud: {
      sender: 'Buyer-Rajesh · UPI Collect Request',
      subject: 'Incoming Payment QR / Collect Prompt — ₹8,500',
      handle: 'Instant Pay Alert',
    },
    fake_job: {
      sender: 'HR Coordinator · Remote Task Desk',
      subject: 'Work-From-Home Offer: $180/day (VIP Unlock Deposit)',
      handle: '@talent_recruiter_global',
    },
    lottery_scam: {
      sender: '+44-7700-900412',
      subject: 'Official Prize Draw Notification: $500,000 Winner',
      handle: 'International Draw',
    },
    otp_fraud: {
      sender: '+1 (800) 555-0199 · Claimed Bank Manager',
      subject: 'Live Call Transcript — Card Deactivation Threat',
      handle: 'Voice Call · 01:42',
    },
    romance_scam: {
      sender: 'Alex Mercer (Met 3 weeks ago)',
      subject: 'Urgent Customs Fee Request',
      handle: '@alex.m_traveler',
    },
    fake_kyc: {
      sender: 'TX-ELEC-ALERT',
      subject: 'Electricity Disconnection Tonight at 9:30 PM — KYC Pending',
      handle: 'SMS Shortcode',
    },
    tech_support: {
      sender: 'System Security Pop-Up / Toll-Free Caller',
      subject: 'Critical Alert: Trojan Virus Detected on This Device',
      handle: 'Security Warning',
    },
    crypto_scam: {
      sender: 'AI Arbitrage VIP Signals',
      subject: 'Guaranteed 4% Daily Returns · Referral Bonus Tier',
      handle: '@alpha_bot_vip',
    },
    social_impersonation: {
      sender: 'Jordan (New Backup Profile)',
      subject: 'Locked out of old account — urgent favor',
      handle: '@jordan.backup92',
    },
    fake_shopping: {
      sender: 'FlashOutlet.shop (Sponsored Ad)',
      subject: '85% Off Flagship Console — Prepaid Only',
      handle: '@flash_deals_shop',
    },
    loan_app_fraud: {
      sender: 'QuickCash 5-Min Loan App',
      subject: 'Zero-Paperwork Approval — Permission Request',
      handle: 'Permissions Prompt',
    },
    sextortion: {
      sender: 'Unknown Account',
      subject: '24-Hour Ultimatum — Bitcoin Transfer Demanded',
      handle: '@anon_msg_882',
    },
    deepfake_scam: {
      sender: 'Incoming Call — Familiar Family Voice',
      subject: 'Live Call Transcript — Emergency Bail Request',
      handle: 'Voice Call · Unknown Number',
    },
    malware_apps: {
      sender: 'BNK-UPDATE',
      subject: 'Mandatory Banking Security Update (.apk link)',
      handle: 'SMS Alert',
    },
  };

  const entry = defaultsByScam[scamType] || {
    sender: variant === 'email' ? 'alerts@external-verify-notice.com' : '+1-555-0148',
    subject: 'Urgent Account Verification Notice',
    handle: 'Unverified Contact',
  };

  return entry;
}

export const ScenarioMessageMockup: React.FC<ScenarioMessageMockupProps> = ({
  scamType = '',
  channel = '',
  senderLabel,
  title,
  messageContent,
  contextNote,
  isSenior = false,
  compact = false,
}) => {
  const variant = resolveMockupVariant(scamType, channel, messageContent);
  const fallbackMeta = getDefaultMetadata(scamType, variant);
  const resolvedSender = senderLabel?.trim() || fallbackMeta.sender;
  const resolvedSubject = title?.trim() || fallbackMeta.subject;
  const bodySize = isSenior ? 'text-base leading-relaxed' : compact ? 'text-xs leading-relaxed' : 'text-sm leading-relaxed';
  const metaSize = isSenior ? 'text-sm' : 'text-xs';

  return (
    <div className="space-y-2.5">
      {contextNote && (
        <p className={`${isSenior ? 'text-base' : 'text-sm'} text-slate-700 dark:text-slate-300 leading-relaxed`}>
          {contextNote}
        </p>
      )}

      {/* Variant 1: EMAIL CARD */}
      {variant === 'email' && (
        <div
          className="rounded-2xl border border-[var(--aegis-border-strong)] bg-[var(--aegis-surface)] shadow-xs overflow-hidden"
          aria-label="Simulated phishing email"
        >
          <div className="px-4 py-2.5 bg-[var(--aegis-surface-muted)] border-b border-[var(--aegis-border)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
              <Mail className="w-4 h-4 shrink-0" />
              <span className={`${metaSize} font-bold`}>Inbox Message Preview</span>
            </div>
            <span className={`${metaSize} font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1`}>
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              External Sender
            </span>
          </div>

          <div className={`px-4 sm:px-5 py-3.5 border-b border-[var(--aegis-border)] space-y-1.5 ${metaSize}`}>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-semibold text-slate-500 dark:text-slate-400 w-16 shrink-0">From:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 break-all">
                {resolvedSender}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-semibold text-slate-500 dark:text-slate-400 w-16 shrink-0">Subject:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">
                {resolvedSubject}
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <p className={`${bodySize} text-slate-800 dark:text-slate-100 whitespace-pre-line`}>
              {messageContent}
            </p>
            {!compact && (
              <div className="pt-2 border-t border-dashed border-[var(--aegis-border)] flex flex-wrap items-center justify-between gap-3">
                <span
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200 select-none"
                  aria-hidden="true"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Unverified Action Link (Preview Only)</span>
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Simulated message — links disabled
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Variant 2: SMS CHAT BUBBLE */}
      {variant === 'sms' && (
        <div
          className="rounded-2xl border border-[var(--aegis-border-strong)] bg-[var(--aegis-surface)] shadow-xs overflow-hidden"
          aria-label="Simulated SMS message"
        >
          <div className="px-4 py-2.5 bg-[var(--aegis-surface-muted)] border-b border-[var(--aegis-border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-indigo-700 text-white flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className={`${metaSize} font-bold text-slate-900 dark:text-slate-100 truncate`}>
                  {resolvedSender}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {channel ? `${channel} · Unsaved sender` : 'SMS · Unsaved sender'}
                </p>
              </div>
            </div>
            <Wifi className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          </div>

          <div className="p-4 sm:p-5 bg-[var(--aegis-surface-subtle)] space-y-2">
            <div className="max-w-2xl rounded-2xl rounded-tl-sm bg-[var(--aegis-surface)] border border-[var(--aegis-border)] p-4 shadow-xs">
              <p className={`${bodySize} text-slate-900 dark:text-slate-100 whitespace-pre-line`}>
                {messageContent}
              </p>
              <div className="mt-2.5 pt-2 border-t border-[var(--aegis-border)] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>Received just now</span>
                <span className="font-semibold text-amber-700 dark:text-amber-300">Unknown number</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Variant 3: CALL TRANSCRIPT / DEVICE ALERT */}
      {variant === 'call' && (
        <div
          className="rounded-2xl border border-[var(--aegis-border-strong)] bg-[var(--aegis-surface)] shadow-xs overflow-hidden"
          aria-label="Simulated call transcript"
        >
          <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                <PhoneCall className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className={`${metaSize} font-bold text-white truncate`}>{resolvedSender}</p>
                <p className="text-[11px] text-slate-300">
                  {channel ? `${channel} · Transcript` : fallbackMeta.handle}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1 tabular-nums">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Unverified Caller / Alert
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-3 bg-[var(--aegis-surface-subtle)]">
            <div className="rounded-xl bg-[var(--aegis-surface)] border border-[var(--aegis-border)] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-1.5">
                Recorded Transcript
              </p>
              <blockquote className={`${bodySize} text-slate-900 dark:text-slate-100 whitespace-pre-line`}>
                &ldquo;{messageContent}&rdquo;
              </blockquote>
            </div>
          </div>
        </div>
      )}

      {/* Variant 4: SOCIAL MEDIA DM */}
      {variant === 'social_dm' && (
        <div
          className="rounded-2xl border border-[var(--aegis-border-strong)] bg-[var(--aegis-surface)] shadow-xs overflow-hidden"
          aria-label="Simulated social direct message"
        >
          <div className="px-4 py-2.5 bg-[var(--aegis-surface-muted)] border-b border-[var(--aegis-border)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-teal-600 text-white flex items-center justify-center shrink-0">
                <AtSign className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className={`${metaSize} font-bold text-slate-900 dark:text-slate-100 truncate`}>
                  {resolvedSender}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {channel ? `${channel} · Message Request` : `${fallbackMeta.handle} · Direct Message`}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Not in your verified contacts
            </span>
          </div>

          <div className="p-4 sm:p-5 bg-[var(--aegis-surface-subtle)] space-y-2.5">
            <div className="max-w-2xl rounded-2xl rounded-bl-sm bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/80 p-4">
              <p className={`${bodySize} text-slate-900 dark:text-slate-100 whitespace-pre-line`}>
                {messageContent}
              </p>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              New chat thread · Replying lets the sender see your active status
            </p>
          </div>
        </div>
      )}

      {/* Variant 5: PAYMENT APP ALERT */}
      {variant === 'payment_alert' && (
        <div
          className="rounded-2xl border border-[var(--aegis-border-strong)] bg-[var(--aegis-surface)] shadow-xs overflow-hidden"
          aria-label="Simulated payment app prompt"
        >
          <div className="px-4 py-3 bg-gradient-to-r from-indigo-800 to-teal-700 text-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <p className={`${metaSize} font-bold text-white truncate`}>{resolvedSender}</p>
                <p className="text-[11px] text-teal-100">
                  {channel ? `${channel} · Pending Request` : fallbackMeta.handle}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/90">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              PIN / Permission Action
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className={`${metaSize} font-medium text-amber-900 dark:text-amber-100`}>
                Action requested by external party — verify whether money or device access leaves your account before confirming.
              </p>
            </div>
            <p className={`${bodySize} text-slate-900 dark:text-slate-100 whitespace-pre-line`}>
              {messageContent}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
