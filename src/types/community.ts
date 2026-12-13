/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const SCAM_TYPE_OPTIONS = [
  { value: 'phishing', label: 'Phishing & Fake Email Scams' },
  { value: 'upi_fraud', label: 'UPI & Digital Payment Fraud' },
  { value: 'fake_job', label: 'Fake Job & Work-From-Home Scams' },
  { value: 'lottery_scam', label: 'Lottery & Prize Scams' },
  { value: 'otp_fraud', label: 'OTP & Bank Fraud' },
  { value: 'romance_scam', label: 'Romance & Catfishing Scams' },
  { value: 'fake_kyc', label: 'Fake KYC & Document Update Scams' },
  { value: 'tech_support', label: 'Tech Support & Computer Virus Scams' },
  { value: 'crypto_scam', label: 'Investment & Crypto Ponzi Scams' },
  { value: 'social_impersonation', label: 'Social Media Impersonation' },
  { value: 'fake_shopping', label: 'Fake Shopping Sites & E-Commerce Traps' },
  { value: 'loan_app_fraud', label: 'Instant Loan App Fraud & Harassment' },
  { value: 'sextortion', label: 'Sextortion & Blackmail Scams' },
  { value: 'deepfake_scam', label: 'Deepfake & Voice-Clone Scams' },
  { value: 'malware_apps', label: 'Malware & Fake App Store Apps' },
  { value: 'unknown', label: 'Unknown / New scam' },
] as const;

export type ScamTypeValue = (typeof SCAM_TYPE_OPTIONS)[number]['value'];

export type MoneyLostOption = 'yes' | 'no' | 'almost';

export type CommunitySortOption = 'newest' | 'helpful';

export const FLAG_REASONS = [
  'Contains personal info (phone, bank, or OTP)',
  'Spam or promotional link',
  'Misleading or false information',
  'Harassment or inappropriate content',
  'Duplicate report',
] as const;

export const MAX_DAILY_REPORTS = 5;
export const COMMUNITY_PAGE_SIZE = 10;
export const HIDDEN_FLAG_THRESHOLD = 5;
export const TITLE_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 1500;
export const OPTIONAL_FIELD_MAX_LENGTH = 500;
export const FLAG_REASON_MAX_LENGTH = 300;

export type ModerationStatus = 'visible' | 'approved' | 'removed';

export interface CommunityFlagDetail {
  id: string;
  reportId: string;
  userId: string;
  reason: string;
  createdAt: string;
}

export interface CommunityReport {
  id: string;
  authorId: string;
  authorName: string;
  isAnonymous: boolean;
  title: string;
  scamType: ScamTypeValue;
  description: string;
  redFlags?: string;
  actionTaken?: string;
  moneyLost: MoneyLostOption;
  helpfulCount: number;
  flagCount: number;
  moderationStatus?: ModerationStatus;
  dayNum: number;
  createdAt: string;
}

export interface CreateCommunityReportInput {
  title: string;
  scamType: ScamTypeValue;
  description: string;
  redFlags?: string;
  actionTaken?: string;
  moneyLost: MoneyLostOption;
  isAnonymous: boolean;
}

export function getScamTypeLabel(scamType: string): string {
  const match = SCAM_TYPE_OPTIONS.find((opt) => opt.value === scamType);
  return match ? match.label : 'Unknown / New scam';
}
