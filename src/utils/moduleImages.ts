/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ModuleImageInfo {
  src: string;
  alt: string;
  categoryTheme: string;
}

const MODULE_IMAGE_MAP: Record<string, ModuleImageInfo> = {
  phishing: {
    src: '/images/modules/phishing.svg',
    alt: 'Illustration of phishing email defense with secure lock and mail icon',
    categoryTheme: 'Email Security',
  },
  upi_fraud: {
    src: '/images/modules/upi_fraud.svg',
    alt: 'Illustration of secure digital payments and UPI fraud prevention',
    categoryTheme: 'Payment Security',
  },
  fake_job: {
    src: '/images/modules/fake_job.svg',
    alt: 'Illustration of remote work safety and spotting fraudulent job offers',
    categoryTheme: 'Employment Safety',
  },
  lottery_scam: {
    src: '/images/modules/lottery_scam.svg',
    alt: 'Illustration warning against fake lottery and prize notification traps',
    categoryTheme: 'Prize Verification',
  },
  otp_fraud: {
    src: '/images/modules/otp_fraud.svg',
    alt: 'Illustration of OTP security and protecting bank account credentials',
    categoryTheme: 'Account Protection',
  },
  romance_scam: {
    src: '/images/modules/romance_scam.svg',
    alt: 'Illustration for detecting online catfishing and romance investment scams',
    categoryTheme: 'Relationship Safety',
  },
  fake_kyc: {
    src: '/images/modules/fake_kyc.svg',
    alt: 'Illustration of verified KYC documentation and utility bill safety',
    categoryTheme: 'Document Security',
  },
  tech_support: {
    src: '/images/modules/tech_support.svg',
    alt: 'Illustration of technical support pop-up scam avoidance on browsers',
    categoryTheme: 'Device Safety',
  },
  crypto_scam: {
    src: '/images/modules/crypto_scam.svg',
    alt: 'Illustration of cryptocurrency investment safety and high-yield traps',
    categoryTheme: 'Financial Shield',
  },
  social_impersonation: {
    src: '/images/modules/social_impersonation.svg',
    alt: 'Illustration of social media account safety and friend impersonation defense',
    categoryTheme: 'Social Privacy',
  },
  fake_shopping: {
    src: '/images/modules/fake_shopping.svg',
    alt: 'Illustration of secure online shopping and fake e-commerce detection',
    categoryTheme: 'E-Commerce Guard',
  },
  loan_app_fraud: {
    src: '/images/modules/loan_app_fraud.svg',
    alt: 'Illustration of instant loan app safety and permission auditing',
    categoryTheme: 'Credit Security',
  },
  sextortion: {
    src: '/images/modules/sextortion.svg',
    alt: 'Illustration of digital privacy, blackmail prevention, and safety guidelines',
    categoryTheme: 'Privacy Defense',
  },
  deepfake_scam: {
    src: '/images/modules/deepfake_scam.svg',
    alt: 'Illustration of AI voice and deepfake verification protocols',
    categoryTheme: 'AI Voice Shield',
  },
  malware_apps: {
    src: '/images/modules/malware_apps.svg',
    alt: 'Illustration of safe app store installation and APK sideloading defense',
    categoryTheme: 'App Security',
  },
};

export function getModuleImage(scamTypeOrId: string): ModuleImageInfo {
  const normalized = (scamTypeOrId || '').toLowerCase().trim();
  if (MODULE_IMAGE_MAP[normalized]) {
    return MODULE_IMAGE_MAP[normalized];
  }
  // Fallback search by key substring
  for (const [key, info] of Object.entries(MODULE_IMAGE_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return info;
    }
  }
  // Default fallback
  return {
    src: '/images/dashboard_banner.svg',
    alt: 'Cybersecurity defense training module illustration',
    categoryTheme: 'Digital Safety',
  };
}
