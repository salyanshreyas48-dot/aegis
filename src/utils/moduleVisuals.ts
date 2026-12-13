/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  MailWarning,
  QrCode,
  Briefcase,
  Ticket,
  KeyRound,
  HeartHandshake,
  FileCheck2,
  MonitorX,
  Coins,
  UserCheck,
  ShoppingBag,
  Landmark,
  EyeOff,
  AudioLines,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';

export interface ModuleVisualInfo {
  categoryTheme: string;
  icon: React.FC<{ className?: string }>;
  gradientClass: string;
  accentColor: string;
  patternKind: 'grid' | 'rings' | 'nodes' | 'waves';
}

const MODULE_VISUAL_MAP: Record<string, ModuleVisualInfo> = {
  phishing: {
    categoryTheme: 'Email Security',
    icon: MailWarning,
    gradientClass: 'from-indigo-800 via-indigo-700 to-teal-700',
    accentColor: 'text-teal-200',
    patternKind: 'grid',
  },
  upi_fraud: {
    categoryTheme: 'Payment Security',
    icon: QrCode,
    gradientClass: 'from-teal-700 via-teal-800 to-indigo-900',
    accentColor: 'text-teal-200',
    patternKind: 'rings',
  },
  fake_job: {
    categoryTheme: 'Employment Safety',
    icon: Briefcase,
    gradientClass: 'from-indigo-900 via-indigo-700 to-slate-800',
    accentColor: 'text-indigo-200',
    patternKind: 'nodes',
  },
  lottery_scam: {
    categoryTheme: 'Prize Verification',
    icon: Ticket,
    gradientClass: 'from-amber-700 via-indigo-800 to-indigo-950',
    accentColor: 'text-amber-200',
    patternKind: 'waves',
  },
  otp_fraud: {
    categoryTheme: 'Account Protection',
    icon: KeyRound,
    gradientClass: 'from-indigo-800 via-teal-700 to-emerald-800',
    accentColor: 'text-teal-200',
    patternKind: 'rings',
  },
  romance_scam: {
    categoryTheme: 'Relationship Safety',
    icon: HeartHandshake,
    gradientClass: 'from-rose-800 via-indigo-800 to-indigo-950',
    accentColor: 'text-rose-200',
    patternKind: 'waves',
  },
  fake_kyc: {
    categoryTheme: 'Document Security',
    icon: FileCheck2,
    gradientClass: 'from-teal-800 via-indigo-800 to-indigo-950',
    accentColor: 'text-teal-200',
    patternKind: 'grid',
  },
  tech_support: {
    categoryTheme: 'Device Safety',
    icon: MonitorX,
    gradientClass: 'from-slate-800 via-indigo-800 to-teal-800',
    accentColor: 'text-teal-200',
    patternKind: 'nodes',
  },
  crypto_scam: {
    categoryTheme: 'Financial Shield',
    icon: Coins,
    gradientClass: 'from-indigo-900 via-violet-800 to-teal-800',
    accentColor: 'text-indigo-200',
    patternKind: 'nodes',
  },
  social_impersonation: {
    categoryTheme: 'Social Privacy',
    icon: UserCheck,
    gradientClass: 'from-indigo-700 via-indigo-900 to-teal-800',
    accentColor: 'text-teal-200',
    patternKind: 'rings',
  },
  fake_shopping: {
    categoryTheme: 'E-Commerce Guard',
    icon: ShoppingBag,
    gradientClass: 'from-teal-700 via-indigo-700 to-indigo-900',
    accentColor: 'text-teal-200',
    patternKind: 'grid',
  },
  loan_app_fraud: {
    categoryTheme: 'Credit Security',
    icon: Landmark,
    gradientClass: 'from-indigo-900 via-slate-800 to-teal-800',
    accentColor: 'text-teal-200',
    patternKind: 'waves',
  },
  sextortion: {
    categoryTheme: 'Privacy Defense',
    icon: EyeOff,
    gradientClass: 'from-slate-900 via-indigo-900 to-rose-900',
    accentColor: 'text-indigo-200',
    patternKind: 'rings',
  },
  deepfake_scam: {
    categoryTheme: 'AI Voice Shield',
    icon: AudioLines,
    gradientClass: 'from-indigo-800 via-teal-700 to-cyan-800',
    accentColor: 'text-teal-200',
    patternKind: 'waves',
  },
  malware_apps: {
    categoryTheme: 'App Security',
    icon: Smartphone,
    gradientClass: 'from-teal-800 via-emerald-800 to-indigo-900',
    accentColor: 'text-emerald-200',
    patternKind: 'grid',
  },
};

export function getModuleVisual(scamTypeOrId: string): ModuleVisualInfo {
  const normalized = (scamTypeOrId || '').toLowerCase().trim();
  if (MODULE_VISUAL_MAP[normalized]) {
    return MODULE_VISUAL_MAP[normalized];
  }
  for (const [key, info] of Object.entries(MODULE_VISUAL_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return info;
    }
  }
  return {
    categoryTheme: 'Digital Safety',
    icon: ShieldCheck,
    gradientClass: 'from-indigo-800 via-indigo-900 to-teal-800',
    accentColor: 'text-teal-200',
    patternKind: 'grid',
  };
}
