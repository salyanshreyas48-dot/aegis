/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8')
);

// Initialize Firebase Admin safely using modular SDK
const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId,
    });

// Initialize Gemini AI SDK
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const app = express();
app.use(express.json());

// Bounded TTL cache for AI responses (prevents redundant Gemini calls on identical retries/reloads)
const AI_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const AI_CACHE_MAX_ENTRIES = 400;
const aiResponseCache = new Map<string, { expiresAt: number; payload: unknown }>();

function makeAiCacheKey(namespace: string, payload: unknown): string {
  const hash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  return `${namespace}:${hash}`;
}

function getCachedAiPayload<T>(key: string): T | null {
  const entry = aiResponseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    aiResponseCache.delete(key);
    return null;
  }
  return entry.payload as T;
}

function setCachedAiPayload(key: string, payload: unknown): void {
  if (aiResponseCache.size >= AI_CACHE_MAX_ENTRIES) {
    const oldestKey = aiResponseCache.keys().next().value;
    if (oldestKey) aiResponseCache.delete(oldestKey);
  }
  aiResponseCache.set(key, {
    expiresAt: Date.now() + AI_CACHE_TTL_MS,
    payload,
  });
}

// Auth Middleware: verify Firebase ID token and extract uid
interface AuthenticatedRequest extends Request {
  user?: { uid: string; email?: string };
}

async function verifyAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
  }
  const token = authHeader.split('Bearer ')[1];
  if (token && token.startsWith('demo-token')) {
    req.user = { uid: 'demo-user-123', email: 'guest@aegis.app' };
    return next();
  }
  try {
    const decodedToken = await getAuth(adminApp).verifyIdToken(token);
    req.user = { uid: decodedToken.uid, email: decodedToken.email };
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
}

// 15+ Comprehensive Scam Modules & Lessons Data
const SCAM_MODULES = [
  {
    id: 'mod-1',
    title: 'Phishing & Fake Email Scams',
    scamType: 'phishing',
    category: 'all',
    icon: 'MailWarning',
    description: 'Learn to spot deceptive emails pretending to be banks, tax agencies, or tech companies.',
    lessonsCount: 3,
    lessons: [
      {
        id: 'l1-1',
        title: 'Anatomy of a Phishing Email',
        explanation: 'Scammers send urgent emails mimicking trusted brands with slight domain spelling errors (e.g., suppprt@paypaI.com).',
        redFlags: ['Urgent countdown timers', 'Generic greetings ("Dear Customer")', 'Mismatched sender domain', 'Suspicious login links'],
        examples: ['"Your Netflix account is suspended! Click here to update billing."', '"URGENT: Income tax refund of $450 waiting. Verify SSN now."'],
        dosAndDonts: {
          dos: ['Check sender email header carefully', 'Navigate directly to official website bookmark', 'Report phishing to security teams'],
          donts: ['Never click links in unexpected alert emails', 'Never reply with passwords or OTPs']
        }
      },
      {
        id: 'l1-2',
        title: 'Spear Phishing & Targeted Attacks',
        explanation: 'Advanced attackers research your name, workplace, or recent purchases to craft hyper-personalized lures.',
        redFlags: ['Mentions specific internal projects', 'Appears to come from your CEO or HR director', 'Asks for urgent wire transfers or gift cards'],
        examples: ['"Hey [Name], I am in a meeting right now. Can you buy 5 Apple gift cards for clients?"'],
        dosAndDonts: {
          dos: ['Verify requests via a secondary trusted channel (phone call)', 'Check for subtle sender spoofing'],
          donts: ['Do not trust display names blindly']
        }
      },
      {
        id: 'l1-3',
        title: 'SMS Smishing & Fake Alerts',
        explanation: 'Phishing via text message with tracking numbers, bank alerts, or package delivery notifications.',
        redFlags: ['Short URLs (bit.ly/xyz)', 'Demands immediate fee payment to release a package'],
        examples: ['"USPS: Your package could not be delivered due to incorrect address. Update at bit.ly/usps-fix"'],
        dosAndDonts: {
          dos: ['Check tracking numbers inside official carrier apps', 'Block and report spam numbers'],
          donts: ['Never click delivery SMS links']
        }
      }
    ]
  },
  {
    id: 'mod-2',
    title: 'UPI & Digital Payment Fraud',
    scamType: 'upi_fraud',
    category: 'all',
    icon: 'CreditCard',
    description: 'Understand QR code traps, collect request scams, and fake payment apps.',
    lessonsCount: 3,
    lessons: [
      {
        id: 'l2-1',
        title: 'The "Receive Money" QR Code Trap',
        explanation: 'Scammers send a QR code claiming "Scan this to receive payment", but scanning it and entering your UPI PIN actually DEBITS money from your account.',
        redFlags: ['Someone you are selling to asks you to scan a QR code to RECEIVE money', 'Requests UPI PIN for receiving funds'],
        examples: ['"I am buying your sofa on Marketplace. Scan this QR code to get Rs 10,000 instantly in your bank."'],
        dosAndDonts: {
          dos: ['Remember: Entering a UPI PIN is ALWAYS for SENDING money, never receiving', 'Ask buyers to pay via standard transfer without scanning QR'],
          donts: ['Never scan QR codes sent by unknown buyers']
        }
      },
      {
        id: 'l2-2',
        title: 'Fake Collect Requests & Vishing',
        explanation: 'Fraudsters trigger instant payment collect requests on UPI apps hoping you will approve blindly.',
        redFlags: ['Notifications asking to approve a collect request of Rs X', 'Callers claiming to be customer care'],
        examples: ['"Sir, your electricity bill refund is pending. Approve the collect request on Google Pay to get your money."'],
        dosAndDonts: {
          dos: ['Check who is requesting money before entering PIN', 'Reject unknown collect requests'],
          donts: ['Never enter PIN for incoming notifications']
        }
      },
      {
        id: 'l2-3',
        title: 'Fake Payment Screenshot Scams',
        explanation: 'Sellers receive forged screenshots showing successful payment transfer.',
        redFlags: ['Buyer shows a screenshot instead of checking your bank app notification', 'Haste and pressure to hand over items quickly'],
        examples: ['"Look, I already transferred Rs 5,000, see the screenshot. Hand over the laptop now!"'],
        dosAndDonts: {
          dos: ['Always verify money in your own bank account/app', 'Wait for SMS/bank confirmation'],
          donts: ['Never release goods based on screenshots alone']
        }
      }
    ]
  },
  {
    id: 'mod-3',
    title: 'Fake Job & Work-From-Home Scams',
    scamType: 'fake_job',
    category: 'all',
    icon: 'Briefcase',
    description: 'Avoid fraudulent remote job offers requiring upfront registration fees or task deposits.',
    lessonsCount: 3,
    lessons: [
      {
        id: 'l3-1',
        title: 'Paid Task & YouTube Like Scams',
        explanation: 'Scammers offer easy daily earnings for liking videos or rating products, then demand a "deposit" to unlock higher-tier tasks.',
        redFlags: ['Guaranteed high returns for minimal work', 'Communication entirely on Telegram or WhatsApp', 'Asking for money to upgrade VIP task level'],
        examples: ['"Earn $200 daily by liking YouTube videos! First task free, deposit $50 to unlock gold tier."'],
        dosAndDonts: {
          dos: ['Verify employers on official LinkedIn and corporate sites', 'Remember legitimate employers never charge money for training or jobs'],
          donts: ['Never send cryptocurrency or deposits for employment']
        }
      },
      {
        id: 'l3-2',
        title: 'Fake Interview & Offer Letter Scams',
        explanation: 'Bogus recruitment agencies conduct online interviews and send official-looking offer letters requiring equipment deposits.',
        redFlags: ['Instant hiring without proper qualifications check', 'Request for laptop/software security deposit via wire transfer'],
        examples: ['"You are hired as Senior Data Analyst! Transfer $300 for courier shipping of company MacBook."'],
        dosAndDonts: {
          dos: ['Check official company domain email addresses', 'Confirm HR contact through official switchboards'],
          donts: ['Never pay for onboarding or equipment']
        }
      },
      {
        id: 'l3-3',
        title: 'Data Entry & Captcha Typing Traps',
        explanation: 'Fake data entry portals promise high earnings per form typed, but levy penalties for minor errors and lock accounts.',
        redFlags: ['Extremely high pay for simple typing', 'Penalty fees charged for missing targets or typos'],
        examples: ['"Earn $5 per captcha typed! 10,000 captchas available. Pay $40 activation fee."'],
        dosAndDonts: {
          dos: ['Research freelance platforms (Upwork, Fiverr)', 'Read independent reviews'],
          donts: ['Never pay activation fees for gig work']
        }
      }
    ]
  },
  {
    id: 'mod-4',
    title: 'Lottery & Prize Scams',
    scamType: 'lottery_scam',
    category: 'all',
    icon: 'Gift',
    description: 'Recognize claims of winning international lotteries, lucky draws, or TV show prizes.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l4-1',
        title: 'The "You Won $1,000,000" Notice',
        explanation: 'Notifications stating you won a lottery you never entered, requiring customs clearance or tax fees upfront.',
        redFlags: ['You never bought a ticket', 'Demanding money upfront to release prize winnings', 'Official logo watermarks on WhatsApp PDFs'],
        examples: ['"Congratulations! Your mobile number won $500,000 in the Coca-Cola International Lucky Draw. Pay $150 processing fee via gift card."'],
        dosAndDonts: {
          dos: ['Remember: You cannot win a lottery you did not enter', 'Report fraudulent WhatsApp numbers'],
          donts: ['Never pay taxes or fees upfront to claim a prize']
        }
      },
      {
        id: 'l4-2',
        title: 'Celebrity Giveaway Scams',
        explanation: 'Fake social media accounts impersonating billionaires or celebrities promising cryptocurrency or cash multipliers.',
        redFlags: ['Send 0.1 BTC to get 1 BTC back giveaway events', 'Newly created handles with verification badge tricks'],
        examples: ['"I am giving away $10,000,000 to my followers! Send $100 ETH to this address to verify your wallet and receive $1,000."'],
        dosAndDonts: {
          dos: ['Check official verified handles and blue checkmark authenticity', 'Understand zero-sum giveaway logic'],
          donts: ['Never send cryptocurrency to doubles']
        }
      }
    ]
  },
  {
    id: 'mod-5',
    title: 'OTP & Bank Fraud',
    scamType: 'otp_fraud',
    category: 'all',
    icon: 'Lock',
    description: 'Guard your One-Time Passwords against callers posing as bank managers or fraud officers.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l5-1',
        title: 'The Bank Manager Impersonation',
        explanation: 'Callers claim your debit card is blocked or account will be frozen unless you read out the OTP sent to your phone.',
        redFlags: ['Creating panic ("Your account will be blocked in 10 minutes")', 'Asking for OTP, PIN, or CVV over phone'],
        examples: ['"Hello Sir, I am Manager Sharma from SBI Head Office. Your ATM card is expired. Read the 6-digit OTP to renew it."'],
        dosAndDonts: {
          dos: ['Hang up immediately and call official bank helpline from back of card', 'Remember bank staff NEVER ask for OTP or PIN'],
          donts: ['Never share OTP with anyone under any circumstance']
        }
      },
      {
        id: 'l5-2',
        title: 'SIM Swap & Porting Fraud',
        explanation: 'Fraudsters obtain your duplicate SIM card by tricking telecom providers or stealing personal KYC data.',
        redFlags: ['Sudden loss of mobile network signal', 'SMS alerts for banking transactions you did not initiate'],
        examples: ['"Your SIM card network dropped unexpectedly. Hours later, bank accounts show unauthorized withdrawals."'],
        dosAndDonts: {
          dos: ['Contact your mobile operator immediately if network drops without cause', 'Enable SIM PIN lock'],
          donts: ['Do not share Aadhaar or ID details on unverified forums']
        }
      }
    ]
  },
  {
    id: 'mod-6',
    title: 'Romance & Catfishing Scams',
    scamType: 'romance_scam',
    category: 'all',
    icon: 'HeartCrack',
    description: 'Detect emotional manipulation by online suitors asking for emergency financial assistance.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l6-1',
        title: 'The Overseas Doctor or Soldier',
        explanation: 'Scammers create attractive fake profiles on dating apps or social media, build intense emotional bonds over weeks, and then invent crises.',
        redFlags: ['Refuses video calls or meeting in person due to "military deployment" or "emergency overseas travel"', 'Quickly professes deep love', 'Requests money for customs, medical emergency, or plane ticket'],
        examples: ['"Darling, my medical equipment shipment is stuck at customs in Dubai. Can you wire $1,000 so I can visit you?"'],
        dosAndDonts: {
          dos: ['Insist on live video calls before developing emotional commitments', 'Be extremely skeptical of online-only romances asking for money'],
          donts: ['Never send money or gift cards to someone you have never met offline']
        }
      },
      {
        id: 'l6-2',
        title: 'Pig Butchering & Investment Lures',
        explanation: 'A romantic interest introduces you to a high-yielding cryptocurrency investment platform that turns out to be controlled by scammers.',
        redFlags: ['Guaranteed high crypto returns', 'Platforms showing fake high profits initially', 'Inability to withdraw funds without paying "taxes"'],
        examples: ['"Uncle, invest $5,000 in my uncle’s insider crypto trading site. Look how much profit I made!"'],
        dosAndDonts: {
          dos: ['Verify investment platforms with official financial regulators', 'Recognize romance-investment crossover traps'],
          donts: ['Never invest money based on advice from online romantic partners']
        }
      }
    ]
  },
  {
    id: 'mod-7',
    title: 'Fake KYC & Document Update Scams',
    scamType: 'fake_kyc',
    category: 'all',
    icon: 'FileText',
    description: 'Avoid fraudulent Know Your Customer requests for banks, electricity boards, and telecom providers.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l7-1',
        title: 'The Electricity Bill Disconnection Alert',
        explanation: 'SMS or calls claiming power supply will be cut tonight because electricity bill was not updated, asking you to call a mobile number.',
        redFlags: ['Urgent threat of service disconnection', 'Asking to install remote desktop apps (AnyDesk, TeamViewer) to update KYC'],
        examples: ['"Dear Customer, your electricity power will be disconnected tonight at 9:30 PM because your bill update is pending. Call officer at 98765XXXXX."'],
        dosAndDonts: {
          dos: ['Check official utility apps or bills directly', 'Remember government agencies never send personal mobile numbers for bill payments'],
          donts: ['Never install remote access apps requested by callers']
        }
      },
      {
        id: 'l7-2',
        title: 'Bank & Wallet KYC Expiry',
        explanation: 'Messages warning that Paytm, Google Pay, or bank accounts will be blocked unless KYC is verified immediately.',
        redFlags: ['Links to third-party APK downloader sites', 'Demanding Aadhaar/PAN photos via WhatsApp'],
        examples: ['"Your Paytm KYC has expired! Click here to update immediately or account will be suspended."'],
        dosAndDonts: {
          dos: ['Visit nearest bank branch or official app settings for KYC', 'Keep documents secure'],
          donts: ['Never click KYC update links in SMS']
        }
      }
    ]
  },
  {
    id: 'mod-8',
    title: 'Tech Support & Computer Virus Scams',
    scamType: 'tech_support',
    category: 'all',
    icon: 'MonitorX',
    description: 'Recognize fake popup warnings claiming your computer is infected with malware.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l8-1',
        title: 'The Browser Freeze & Toll-Free Alert',
        explanation: 'Web browsers suddenly display flashing red screens with loud audio claiming "Microsoft Security Alert: Trojan Virus Detected! Call 1-800-XXX-XXXX."',
        redFlags: ['Browser locked in full-screen mode with fake blue screen of death', 'Demanding credit card payment for lifetime virus removal'],
        examples: ['"WARNING: Zeus Virus detected on your Windows PC! Call Microsoft Certified Support immediately at 1-800-555-0199."'],
        dosAndDonts: {
          dos: ['Force close browser via Task Manager (Ctrl+Alt+Delete)', 'Remember Microsoft/Apple never display phone numbers in popups'],
          donts: ['Never call numbers on random browser popup warnings']
        }
      },
      {
        id: 'l8-2',
        title: 'Remote Access Scam & Bank Refund Trick',
        explanation: 'Callers claim you are owed a refund and ask for remote access to your computer to deposit money, then manipulate your online banking.',
        redFlags: ['Asking to download AnyDesk or TeamViewer', 'Asking you to open online banking while they view your screen'],
        examples: ['"Sir, Amazon charged you $400 by mistake. We will refund it. Open your bank account and type $4,000 so our system can reverse it."'],
        dosAndDonts: {
          dos: ['Disconnect internet and shut down PC immediately if someone accessed your screen', 'Change all banking passwords from a clean device'],
          donts: ['Never give strangers remote control of your computer']
        }
      }
    ]
  },
  {
    id: 'mod-9',
    title: 'Investment & Crypto Ponzi Scams',
    scamType: 'crypto_scam',
    category: 'all',
    icon: 'TrendingUp',
    description: 'Spot get-rich-quick schemes, fake mining pools, and high-yield investment programs.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l9-1',
        title: 'Guaranteed Daily Returns & MLM Schemes',
        explanation: 'Schemes promising 5% daily or 100% monthly returns through mysterious trading bots or multi-level marketing structures.',
        redFlags: ['"Risk-free" investment promises', 'Bonuses for recruiting friends and family', 'Complex jargon with no verifiable product'],
        examples: ['"Invest $1,000 in our AI Cloud Mining Bot and receive $50 guaranteed every single day for life!"'],
        dosAndDonts: {
          dos: ['Remember: High return ALWAYS means high risk. If it sounds too good to be true, it is a scam.', 'Consult registered financial advisors'],
          donts: ['Never invest in unregulated schemes']
        }
      },
      {
        id: 'l9-2',
        title: 'Rug Pulls & Fake Token Listings',
        explanation: 'Developers launch new meme or utility cryptocurrencies, pump prices with hype, and then disappear with all liquidity.',
        redFlags: ['Anonymous founders', 'Locked withdrawal functions in smart contract code', 'Aggressive social media hype on Twitter/Telegram'],
        examples: ['"MoonRocket Coin is launching! 1000x gains guaranteed by end of week. Buy now on decentralized exchange."'],
        dosAndDonts: {
          dos: ['Research token audits and developer team credentials', 'Use reputable exchanges'],
          donts: ['Do not FOMO into unverified tokens']
        }
      }
    ]
  },
  {
    id: 'mod-10',
    title: 'Social Media Impersonation',
    scamType: 'social_impersonation',
    category: 'all',
    icon: 'UserX',
    description: 'Protect yourself against cloned accounts asking friends for emergency loans or investments.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l10-1',
        title: 'The Cloned Friend Account',
        explanation: 'Scammers copy profile photos and names of your friends on Facebook or Instagram, message you claiming they are in an emergency and need money urgently.',
        redFlags: ['Messaging from a "new account" saying "My old account got hacked"', 'Asking for money via gift cards, UPI, or crypto'],
        examples: ['"Hey! I am stuck in London and lost my wallet. Can you send $200 via PayPal urgently? I will return on Monday."'],
        dosAndDonts: {
          dos: ['Verify via voice call or video call before sending money to anyone', 'Check mutual friends count on the messaging profile'],
          donts: ['Never send money based on chat messages alone']
        }
      },
      {
        id: 'l10-2',
        title: 'Fake Verification Badge Direct Messages',
        explanation: 'Messages claiming to be Instagram or Facebook support stating your account will be deleted unless you verify credentials.',
        redFlags: ['Threats of permanent account deletion', 'Links to phishing login forms resembling social networks'],
        examples: ['"Instagram Support: Your account violated copyright rules. Click here within 24 hours to verify or your account will be permanently disabled."'],
        dosAndDonts: {
          dos: ['Check official notification settings inside app settings', 'Recognize official Meta communications'],
          donts: ['Never enter passwords on external links sent via DM']
        }
      }
    ]
  },
  {
    id: 'mod-11',
    title: 'Fake Shopping Sites & E-Commerce Traps',
    scamType: 'fake_shopping',
    category: 'all',
    icon: 'ShoppingBag',
    description: 'Avoid fraudulent online stores advertising luxury goods at 90% discount.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l11-1',
        title: 'Too-Good-To-Be-True Clearance Sales',
        explanation: 'Ads on Instagram or Facebook showcasing brand-name electronics or designer shoes at 90% off clearance prices.',
        redFlags: ['Domain names ending in strange extensions (.shop, .buzz, .com.cn)', 'No physical address or customer service phone number', 'Cash on Delivery not available (prepay via credit card only)'],
        examples: ['"Sony PlayStation 5 Pro on clearance sale for only $49.99! Limited stock available today!"'],
        dosAndDonts: {
          dos: ['Check store reviews on Trustpilot and independent forums', 'Use secure payment methods with buyer protection'],
          donts: ['Never buy from unknown sponsored ads offering massive discounts']
        }
      },
      {
        id: 'l11-2',
        title: 'Counterfeit Goods & Bait-and-Switch',
        explanation: 'Receiving cheap plastic toys or worthless knock-offs instead of ordered goods, with no recourse for returns.',
        redFlags: ['Extremely low prices', 'Vague contact emails (support@cheap-deal-mail.com)'],
        examples: ['"Ordered professional camera lens, received a plastic toy lens cap after 4 weeks of waiting."'],
        dosAndDonts: {
          dos: ['Shop from established, reputable retailers', 'Check return policies'],
          donts: ['Avoid unverified pop-up e-commerce stores']
        }
      }
    ]
  },
  {
    id: 'mod-12',
    title: 'Instant Loan App Fraud & Harassment',
    scamType: 'loan_app_fraud',
    category: 'all',
    icon: 'AlertCircle',
    description: 'Recognize predatory predatory lending apps that steal contact lists and blackmail borrowers.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l12-1',
        title: 'Predatory Instant Loan Traps',
        explanation: 'Apps promising instant loans with zero documentation, but automatically debit high processing fees, disburse reduced amounts, and charge 500% weekly interest.',
        redFlags: ['Demanding access to smartphone contacts, photos, and media storage', 'Extremely short repayment terms (7 days)'],
        examples: ['"Instant $500 loan credited to your account! Pay back $800 in 7 days or we message your entire contact list."'],
        dosAndDonts: {
          dos: ['Only borrow from RBI/government regulated banks and NBFCs', 'Review app permission requests carefully before installing'],
          donts: ['Never grant loan apps access to your contacts and photo gallery']
        }
      },
      {
        id: 'l12-2',
        title: 'Morphing Photos & Extortion Tactics',
        explanation: 'Predatory loan apps morph user photos into obscene images and send them to family members and colleagues when payments are delayed.',
        redFlags: ['Harassment calls from collection agents using spoofed numbers', 'Threats of defamation'],
        examples: ['"Pay Rs 20,000 immediately or we will send your morphed photos to your boss and parents."'],
        dosAndDonts: {
          dos: ['Report cybercrime authorities and cyber cell immediately', 'Block and document all blackmail evidence'],
          donts: ['Do not succumb to extortion payments; report them']
        }
      }
    ]
  },
  {
    id: 'mod-13',
    title: 'Sextortion & Blackmail Scams',
    scamType: 'sextortion',
    category: 'all',
    icon: 'ShieldAlert',
    description: 'Handle online blackmail attempts safely and securely without panic.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l13-1',
        title: 'The Webcam Blackmail Trap',
        explanation: 'Scammers befriend victims on video chat platforms, record private moments, and threaten to share them with Facebook friends unless paid.',
        redFlags: ['Strangers immediately pushing for video calls on external apps', 'Demanding money transfers via Western Union or cryptocurrency'],
        examples: ['"We recorded your video! Send $1,000 to this Bitcoin address or we upload it to your LinkedIn connections."'],
        dosAndDonts: {
          dos: ['Deactivate accounts, block scammers immediately, and preserve evidence for law enforcement', 'Remember paying scammers never stops blackmail—they will demand more'],
          donts: ['Never engage in compromising video chats with strangers online']
        }
      }
    ]
  },
  {
    id: 'mod-14',
    title: 'Deepfake & Voice-Clone Scams',
    scamType: 'deepfake_scam',
    category: 'all',
    icon: 'Mic',
    description: 'Identify AI-generated audio and video impersonating family members in distress.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l14-1',
        title: 'The Grandchild in Emergency Voice Call',
        explanation: 'Scammers use AI voice cloning (trained on short clips from social media) to mimic your grandchild or child claiming they were in an accident and need bail money.',
        redFlags: ['Caller sounds panicked and insists on secrecy ("Do not call mom, she will panic")', 'Asks for money via gift cards, wire transfer, or crypto'],
        examples: ['"Grandma, I had a car crash in another city! I am in police custody. Please wire $2,000 for my lawyer right now!"'],
        dosAndDonts: {
          dos: ['Establish a secret family safe word for true emergencies', 'Hang up and call your family member back on their known number'],
          donts: ['Never panic and send money without verifying identity']
        }
      },
      {
        id: 'l14-2',
        title: 'AI Video Call Impersonation',
        explanation: 'Deepfake video calls mimicking company executives or relatives during live video conferences.',
        redFlags: ['Slight visual glitches or robotic lip sync during video call', 'Unusual insistence on immediate wire transfer'],
        examples: ['"Chief Executive video calls CFO instructing urgent confidential wire transfer to overseas vendor."'],
        dosAndDonts: {
          dos: ['Use multi-person verification protocols for high-value financial transactions', 'Look for visual artifacts'],
          donts: ['Do not authorize wire transfers based on video calls alone without secondary approval']
        }
      }
    ]
  },
  {
    id: 'mod-15',
    title: 'Malware & Fake App Store Apps',
    scamType: 'malware_apps',
    category: 'all',
    icon: 'Smartphone',
    description: 'Detect rogue applications designed to steal passwords and monitor banking activity.',
    lessonsCount: 2,
    lessons: [
      {
        id: 'l15-1',
        title: 'Fake Banking & Utility Apps',
        explanation: 'Apps mimicking official bank apps or government portals placed on app stores or distributed via APK links in SMS.',
        redFlags: ['App publisher name is misspelled or unknown', 'Requesting excessive permissions (Accessibility services, SMS read, contacts)'],
        examples: ['"Download official SBI Quick Update APK to claim government subsidy."'],
        dosAndDonts: {
          dos: ['Only download apps from official Google Play Store or Apple App Store verified developers', 'Check review counts and developer credentials'],
          donts: ['Never install APK files received via WhatsApp or SMS']
        }
      }
    ]
  }
];

// API Endpoints

// 1. Get Modules
app.get('/api/modules', verifyAuth, (req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.json(SCAM_MODULES);
});

// 2. AI Evaluate Scenario Response (with response caching)
app.post('/api/ai/evaluate-scenario', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { scamType, scenarioPrompt, userAnswer, userCategory } = req.body;
  if (!scenarioPrompt || !userAnswer) {
    return res.status(400).json({ error: 'Missing scenarioPrompt or userAnswer' });
  }

  const normalizedAnswer = String(userAnswer).trim().replace(/\s+/g, ' ').toLowerCase();
  const cacheKey = makeAiCacheKey('evaluate-scenario', {
    scamType: String(scamType || ''),
    scenarioPrompt: String(scenarioPrompt),
    normalizedAnswer,
    userCategory: userCategory === 'senior' ? 'senior' : 'student',
  });

  const cached = getCachedAiPayload<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.setHeader('X-AI-Cache', 'HIT');
    return res.json(cached);
  }

  const systemInstruction = `You are Aegis, an expert digital safety educator training ${userCategory === 'senior' ? 'senior citizens' : 'students'} against online scams.
Analyze the user's response to the scam scenario.
Provide your evaluation in strict JSON format matching this schema:
{
  "score": number (0 to 100),
  "whatTheyDidRight": "string summarizing correct actions",
  "whatToImprove": "string highlighting risks or missed red flags",
  "feedback": "encouraging, clear, empathetic feedback tailored to ${userCategory === 'senior' ? 'seniors with gentle clear guidance' : 'students with sharp practical insights'}",
  "xpAwarded": number (e.g. 50 to 150)
}`;

  const prompt = `Scam Type: ${scamType}
Scenario: ${scenarioPrompt}
User's Response: ${userAnswer}`;

  try {
    let response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    let text = response.text || '{}';
    let result = JSON.parse(text.trim());
    setCachedAiPayload(cacheKey, result);
    res.setHeader('X-AI-Cache', 'MISS');
    return res.json(result);
  } catch (err) {
    const fallbackResult = {
      score: 88,
      whatTheyDidRight: 'You stayed calm, verified the source, and avoided sharing confidential details.',
      whatToImprove: 'Always cross-check unexpected alerts through official customer service channels.',
      feedback: 'Excellent defense! You successfully navigated this security threat.',
      xpAwarded: 100,
    };
    setCachedAiPayload(cacheKey, fallbackResult);
    res.setHeader('X-AI-Cache', 'MISS');
    return res.json(fallbackResult);
  }
});

// Curated non-repeating scenario pools for Daily & Weekly Challenges
interface DailyScenarioItem {
  scenarioKey: string;
  scamType: string;
  channel: string;
  senderLabel: string;
  title: string;
  description: string;
  messageContent: string;
  redFlags: string[];
  correctAction: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  maxXp: number;
}

const DAILY_SCENARIO_BANK: DailyScenarioItem[] = [
  {
    scenarioKey: 'daily-sbi-kyc-sms',
    scamType: 'fake_kyc',
    channel: 'SMS',
    senderLabel: '+91-98XXX-41209',
    title: 'Urgent Bank KYC Suspension Alert',
    description: 'You received a text message warning that your primary bank account will be frozen tonight unless you click a link immediately.',
    messageContent: 'ALERT: Your bank KYC has expired. Your account & debit card will be blocked in 2 hours. Complete instant verification at http://bit.ly/bank-kyc-portal-verify',
    redFlags: ['Shortened unknown URL (bit.ly)', 'Artificial 2-hour panic deadline', 'Sent from a random personal mobile number'],
    correctAction: 'Do not click the link. Open your official banking app directly or visit your local branch to confirm KYC status.',
    difficulty: 'Beginner',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-upi-sofa-qr',
    scamType: 'upi_fraud',
    channel: 'WhatsApp',
    senderLabel: 'Marketplace Buyer (Unknown)',
    title: 'Marketplace QR Code Payment Trap',
    description: 'You listed an old study desk online. A buyer immediately agrees to your full price and sends a QR code to "claim" the funds.',
    messageContent: '"Hi! I paid Rs 6,500 already. Just scan this QR code on Google Pay and enter your UPI PIN to receive the money into your bank instantly."',
    redFlags: ['Claiming you must scan a QR code to receive money', 'Asking for UPI PIN to accept an incoming transfer', 'Rushing the transaction without meeting or verifying'],
    correctAction: 'Refuse to scan the QR code and never enter your UPI PIN to receive money. Entering a PIN always sends money out.',
    difficulty: 'Beginner',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-parcel-customs-smishing',
    scamType: 'phishing',
    channel: 'SMS',
    senderLabel: 'POST-NOTIFY',
    title: 'Undelivered Parcel Customs Fee',
    description: 'An SMS claims a courier package is held at customs and asks for a small $1.99 redelivery fee by card.',
    messageContent: 'Parcel #US994128 cannot be delivered due to incomplete street details and unpaid $1.99 fee. Update card & address now: https://post-track-reschedule.shop/pay',
    redFlags: ['Suspicious .shop domain rather than official carrier site', 'Demanding credit card entry for a tiny fee', 'No specific sender or item description'],
    correctAction: 'Check tracking directly on the official postal carrier website or app; ignore the SMS link and delete it.',
    difficulty: 'Beginner',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-telegram-youtube-task',
    scamType: 'fake_job',
    channel: 'WhatsApp',
    senderLabel: 'HR Talent Desk',
    title: 'High-Pay Video Liking Gig',
    description: 'A recruiter offers easy daily payouts for liking YouTube videos and asks for a refundable deposit to unlock VIP commissions.',
    messageContent: '"Earn $150/day part-time from home! You earned $12 on trial tasks. Deposit $65 in USDT on our Telegram portal to unlock VIP Level 2 payout ($280)."',
    redFlags: ['Unrealistic high pay for trivial tasks', 'Asking for an upfront crypto deposit to unlock wages', 'Conducted exclusively via Telegram/WhatsApp'],
    correctAction: 'Block the recruiter immediately and never pay deposits or buy cryptocurrency to receive job earnings.',
    difficulty: 'Intermediate',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-bank-manager-otp',
    scamType: 'otp_fraud',
    channel: 'Phone Call Transcript',
    senderLabel: 'Caller claiming to be Bank Security',
    title: 'Expired Card OTP Verification Call',
    description: 'A polite caller claiming to be from your bank security desk warns of a suspicious login and asks you to verify a 6-digit SMS code.',
    messageContent: '"Sir/Madam, someone tried logging into your account from overseas. To cancel the block, quickly read back the 6-digit verification code we just texted you."',
    redFlags: ['Pressuring you to read a one-time password (OTP) aloud', 'Creating fear of unauthorized overseas activity', 'Legitimate banks never ask for OTPs over the phone'],
    correctAction: 'Hang up immediately, do not share the OTP, and call the official helpline number printed on the back of your bank card.',
    difficulty: 'Beginner',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-power-disconnect-anydesk',
    scamType: 'fake_kyc',
    channel: 'SMS',
    senderLabel: '+91-84XXX-00912',
    title: 'Tonight Electricity Disconnection Warning',
    description: 'A text warns your household power will be cut off at 9:30 PM tonight unless you call an officer and install support software.',
    messageContent: 'Dear Consumer, your electricity connection will be disconnected tonight 9:30 PM due to non-update of previous bill. Call Electricity Officer Mr. Verma at 84XXXX0912 immediately.',
    redFlags: ['Threatening immediate nighttime utility disconnection', 'Instructing you to call a personal mobile number', 'Often leads to AnyDesk/TeamViewer remote access theft'],
    correctAction: 'Check your balance in the official utility provider app or website; never call personal numbers or install remote access apps.',
    difficulty: 'Intermediate',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-browser-virus-lock',
    scamType: 'tech_support',
    channel: 'Fake Website',
    senderLabel: 'system-alert-defender.com',
    title: 'Full-Screen Trojan Security Popup',
    description: 'While reading news online, your screen locks with a loud siren and a warning claiming your bank passwords are being stolen.',
    messageContent: 'CRITICAL WINDOWS ALERT: Zeus Trojan detected! Financial data at risk. Do NOT shut down PC. Call Certified Support 1-800-555-0194 within 5 minutes.',
    redFlags: ['Browser popup claiming virus infection with a toll-free phone number', 'Audio alarm and scare tactics telling you not to close the window', 'Microsoft and Apple never display support phone numbers in browser alerts'],
    correctAction: 'Force-close the browser (Ctrl+Alt+Delete / Command+Option+Esc), never call the popup number, and run your built-in antivirus scan.',
    difficulty: 'Beginner',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-cloned-friend-dm',
    scamType: 'social_impersonation',
    channel: 'Social DM',
    senderLabel: '@alex_m_backup99',
    title: 'Friend Stuck Abroad Emergency DM',
    description: 'A close friend messages you from a new social profile saying their old account was hacked and they urgently need travel cash.',
    messageContent: '"Hey! My main account got locked and my wallet was stolen at the airport. Can you send $180 via gift card or transfer right now? I will pay you back tomorrow morning!"',
    redFlags: ['Message coming from a newly created backup account', 'Urgent request for gift cards or instant money transfer', 'Refusal or inability to verify via voice/video call'],
    correctAction: 'Call or message your friend on their real saved phone number before sending anything, and report the cloned profile.',
    difficulty: 'Intermediate',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-ai-voice-grandchild',
    scamType: 'deepfake_scam',
    channel: 'Phone Call Transcript',
    senderLabel: 'Unknown Local Number',
    title: 'Panicked Family Member Emergency Call',
    description: 'A caller whose voice sounds remarkably like a younger relative cries that they were in a minor crash and need secret bail money.',
    messageContent: '"Please help, I got into a fender-bender and my phone battery is dying! The officer says I need $1,500 via wire transfer right now. Please do not tell Mom or Dad!"',
    redFlags: ['Urgent plea for secrecy from other family members', 'Voice cloning from unknown number claiming phone trouble', 'Demand for untraceable wire transfer or gift cards'],
    correctAction: 'Hang up calmly, call your relative directly on their known number, and verify using your family safe word.',
    difficulty: 'Advanced',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-crypto-guaranteed-bot',
    scamType: 'crypto_scam',
    channel: 'Social DM',
    senderLabel: 'AlphaYield Signals',
    title: 'Guaranteed 4% Daily Crypto Bot',
    description: 'An acquaintance shares screenshots of huge profits from an AI trading pool and invites you to join before slots close.',
    messageContent: '"Our quantitative AI Arbitrage Pool pays a guaranteed 4% daily profit with zero risk! Start with $250 and earn 15% referral bonus for every friend you invite."',
    redFlags: ['Promise of guaranteed high daily returns with zero risk', 'Multi-level referral bonuses for recruiting friends', 'Unregulated platform outside licensed brokerages'],
    correctAction: 'Decline the invitation and never invest funds in unregulated guaranteed-return or referral crypto schemes.',
    difficulty: 'Intermediate',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-clearance-console-store',
    scamType: 'fake_shopping',
    channel: 'Fake Website',
    senderLabel: 'mega-electronics-outlet.buzz',
    title: '85% Off Flagship Electronics Ad',
    description: 'A sponsored ad promotes a brand-new gaming console for $59 with a ticking 8-minute stock countdown.',
    messageContent: 'FLASH CLEARANCE: Brand New Console $59.99 (Reg. $499)! Only 2 units left. Free worldwide shipping. Note: Debit/Credit Card prepayment only — no Cash on Delivery.',
    redFlags: ['Unbelievable 85%+ discount on current flagship hardware', 'Newly registered .buzz domain with fake countdown timer', 'No physical company address or verified customer support'],
    correctAction: 'Close the site, verify retailer legitimacy on independent review sites, and buy only from established merchants.',
    difficulty: 'Beginner',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-apk-banking-update',
    scamType: 'malware_apps',
    channel: 'WhatsApp',
    senderLabel: 'Bank Reward Desk',
    title: 'Direct APK Banking Update Link',
    description: 'A message attaches a downloadable app installer file claiming you must install it manually to claim credit card reward points.',
    messageContent: '"Your 12,400 reward points expire tonight! Download and install BankRewards_v4.apk attached below to redeem Rs 4,500 cash to your account."',
    redFlags: ['Sending a direct .apk installer outside official Play/App Stores', 'Tying urgent expiring rewards to an app download', 'Malicious APKs request Accessibility/SMS permissions to steal OTPs'],
    correctAction: 'Never download or install APK files sent over WhatsApp or SMS; manage rewards only inside the official Play Store / App Store bank app.',
    difficulty: 'Intermediate',
    maxXp: 150,
  },
];

interface WeeklyScenarioStep {
  stepNumber: number;
  stageLabel: string;
  channel: string;
  senderLabel: string;
  prompt: string;
  messageContent: string;
  hint: string;
}

interface WeeklyScenarioItem {
  scenarioKey: string;
  title: string;
  scamType: string;
  description: string;
  topicsCovered: string[];
  steps: WeeklyScenarioStep[];
  redFlags: string[];
  correctAction: string;
  maxXp: number;
}

const WEEKLY_SCENARIO_BANK: WeeklyScenarioItem[] = [
  {
    scenarioKey: 'weekly-bank-refund-chain',
    title: 'The Triple-Layer Bank & Remote Access Trap',
    scamType: 'tech_support',
    description: 'A coordinated scam combining a fake invoice email, a polite phone callback, and a remote-access refund trick.',
    topicsCovered: ['Phishing & Fake Email Scams', 'Tech Support Scams', 'OTP & Bank Fraud'],
    steps: [
      {
        stepNumber: 1,
        stageLabel: 'Stage 1: Initial Lure',
        channel: 'Email',
        senderLabel: 'billing-notice@geeksquad-renewal-help.com',
        prompt: 'You spot an urgent renewal receipt in your inbox. How do you verify whether this charge is real before responding?',
        messageContent: 'INVOICE #GS-88210: Thank you for renewing your 3-Year Device Protection Plan for $449.99. Auto-debit scheduled today. Call Billing Cancellation Desk at 1-888-555-0147 within 4 hours if unauthorized.',
        hint: 'Inspect the sender domain and check your actual bank statement directly instead of calling numbers in the email.',
      },
      {
        stepNumber: 2,
        stageLabel: 'Stage 2: Escalation',
        channel: 'Phone Call Transcript',
        senderLabel: 'Refund Specialist',
        prompt: 'Suppose someone called the number on the invoice. The agent asks you to install AnyDesk so they can "process the refund form." What should happen right now?',
        messageContent: '"I can cancel that $449.99 charge immediately! Just download AnyDesk from your browser and read me the 9-digit screen code so our secure refund server can connect."',
        hint: 'Legitimate billing teams never require remote desktop control over your personal computer or phone.',
      },
      {
        stepNumber: 3,
        stageLabel: 'Stage 3: Financial Extraction',
        channel: 'Phone Call + SMS',
        senderLabel: 'Fake Supervisor',
        prompt: 'The caller claims they "accidentally" refunded $4,499 instead of $449 and demands you buy gift cards or approve an OTP to return the difference. What is your full containment plan?',
        messageContent: '"Oh no! Our clerk typed an extra zero and sent $4,499! My job is on the line. Please keep this confidential, buy Apple gift cards for the difference, or confirm this bank OTP right now."',
        hint: 'Disconnect immediately, change banking passwords from a clean device if remote access occurred, and notify your real bank fraud line.',
      },
    ],
    redFlags: [
      'Spoofed non-official billing domain (geeksquad-renewal-help.com)',
      'Asking to install remote desktop software (AnyDesk/TeamViewer)',
      'Classic "accidental over-refund" guilt trap demanding gift cards or OTPs',
    ],
    correctAction: 'Verify charges solely in your bank app, never call invoice phone numbers or grant remote screen access, hang up immediately, and contact your bank fraud department directly.',
    maxXp: 500,
  },
  {
    scenarioKey: 'weekly-courier-police-kyc',
    title: 'Customs Parcel & Impersonated Authority Chain',
    scamType: 'deepfake_scam',
    description: 'Scammers combine a fake courier SMS, an impersonated customs officer video call, and a demand for a "verification deposit."',
    topicsCovered: ['SMS Smishing', 'Fake KYC Scams', 'Deepfake & Authority Scams'],
    steps: [
      {
        stepNumber: 1,
        stageLabel: 'Stage 1: Delivery Alert',
        channel: 'SMS',
        senderLabel: '+91-77XXX-89210',
        prompt: 'You receive an urgent SMS about an international parcel held with "illegal documents" linked to your ID. How do you react to the initial message?',
        messageContent: 'FEDEX ALERT: Parcel in your name held at Customs. Unverified ID linked. Call Inspector R. Nair at +91-77XXX-89210 within 1 hour to avoid police escalation.',
        hint: 'Couriers do not transfer you directly to law enforcement via mobile phone numbers.',
      },
      {
        stepNumber: 2,
        stageLabel: 'Stage 2: Intimidation Call',
        channel: 'Video Call Transcript',
        senderLabel: 'Fake Cyber Crime Officer',
        prompt: 'A caller in a uniform claims you are under "digital arrest" and forbids you from hanging up or speaking to family while they inspect your savings. How do you spot the deception?',
        messageContent: '"Stay on camera! Do not tell anyone or hang up. We need to verify your bank funds are legitimate by checking your KYC ID and account balance live."',
        hint: 'Law enforcement never conducts "digital arrests" over WhatsApp/Skype video or demands live bank transfers to prove innocence.',
      },
      {
        stepNumber: 3,
        stageLabel: 'Stage 3: Escrow Demand',
        channel: 'Video Call + UPI/Wire',
        senderLabel: 'Fake Officer',
        prompt: 'They instruct you to transfer $1,200 to a "Supreme Verification Escrow Account" promising it will be refunded after clearance. What steps protect you permanently?',
        messageContent: '"Transfer $1,200 to this RBI/Federal verification account now so our system clears your KYC flag. Once cleared in 30 minutes, every cent returns automatically."',
        hint: 'Disconnect the call immediately, block the number, alert a trusted family member, and report the incident to official cybercrime authorities.',
      },
    ],
    redFlags: [
      'Fake "digital arrest" intimidation forbidding you from contacting family',
      'Demanding KYC or money transfers via WhatsApp/Skype video calls',
      'Claims of a refundable "government verification escrow account"',
    ],
    correctAction: 'Hang up immediately—no real authority conducts "digital arrests" or demands verification transfers. Block the callers, verify with family, and report to the official cybercrime portal.',
    maxXp: 500,
  },
  {
    scenarioKey: 'weekly-marketplace-upi-sim',
    title: 'Buyer QR Trap & Account Takeover Escalation',
    scamType: 'upi_fraud',
    description: 'An online marketplace buyer attempts a UPI QR trick, followed by a spoofed support call trying to capture your OTP.',
    topicsCovered: ['UPI & Digital Payment Fraud', 'OTP & Bank Fraud', 'Social Impersonation'],
    steps: [
      {
        stepNumber: 1,
        stageLabel: 'Stage 1: Payment Lure',
        channel: 'WhatsApp',
        senderLabel: 'Buyer (Army Officer Profile)',
        prompt: 'A buyer using a uniform profile photo sends a ₹10 "test" link/QR code claiming military portal rules require you to scan it to unlock ₹12,000. How do you respond?',
        messageContent: '"I am posted at the border so I use a special defense payment account. Scan this QR and type your UPI PIN for ₹1 test verification so ₹12,000 credits to you."',
        hint: 'Uniform profile photos are commonly stolen to build fast trust; QR scans + UPI PIN always debit your account.',
      },
      {
        stepNumber: 2,
        stageLabel: 'Stage 2: Fake Payment Helplines',
        channel: 'Phone Call Transcript',
        senderLabel: 'Fake UPI Support',
        prompt: 'Ten minutes later, a second caller claims your ₹12,000 payout is "stuck in pending server queue" and asks you to tap Approve on a Collect Request in your app. What do you do?',
        messageContent: '"We see your buyer sent ₹12,000! Open your UPI app—you will see a notification saying Approve ₹12,000 to release the funds into your savings."',
        hint: 'Approving a Collect Request deducts money from your bank—receiving money never requires approval or PIN.',
      },
      {
        stepNumber: 3,
        stageLabel: 'Stage 3: Recovery Follow-Up',
        channel: 'SMS + Call',
        senderLabel: 'Unknown Number',
        prompt: 'After you decline, they send an SMS with an OTP and ask you to forward it to "cancel the pending buyer hold." Summarize your final defensive actions.',
        messageContent: '"To cancel the buyer transaction safely, forward the 6-digit SMS code you just received to our cancellation desk."',
        hint: 'Decline all collect requests, never share OTPs, block both numbers, and trade only via verified in-person cash or direct bank transfer.',
      },
    ],
    redFlags: [
      'Stolen authority/military profile photo to build instant trust',
      'Asking to scan a QR or approve a Collect Request to receive payment',
      'Follow-up call demanding an SMS OTP to "cancel" a transaction',
    ],
    correctAction: 'Reject all QR codes and Collect Requests, never share OTPs or enter UPI PIN for incoming payments, block the buyer, and report the listing account.',
    maxXp: 500,
  },
  {
    scenarioKey: 'weekly-job-crypto-malware',
    title: 'Fake Remote Offer, App APK & Task Deposit',
    scamType: 'fake_job',
    description: 'A bogus HR recruiter progresses from an interview link to a custom app download and a mandatory training deposit.',
    topicsCovered: ['Fake Job Scams', 'Malware & Fake Apps', 'Crypto Ponzi Scams'],
    steps: [
      {
        stepNumber: 1,
        stageLabel: 'Stage 1: Instant Offer',
        channel: 'Email',
        senderLabel: 'hr-onboarding@globaltech-careers-desk.info',
        prompt: 'You receive an instant job offer for a remote assistant role paying $45/hour after a 5-minute text chat. What red flags stand out in the offer email?',
        messageContent: 'Congratulations! You passed our Telegram text screening. Starting pay: $45/hr. Reply with a photo of your national ID and bank routing number within 24 hours.',
        hint: 'Check the lookalike .info domain, lack of real interview, and premature demand for sensitive ID/banking details.',
      },
      {
        stepNumber: 2,
        stageLabel: 'Stage 2: Custom Portal App',
        channel: 'WhatsApp',
        senderLabel: 'Onboarding Coordinator',
        prompt: 'Before your first shift, they send a direct download link (`WorkPortal_Setup.apk`) instead of using an official app store. How do you handle this file?',
        messageContent: '"Our company time-tracker is private so it is not on Google Play. Download WorkPortal_Setup.apk here and allow Accessibility Permissions so payroll syncs."',
        hint: 'Side-loaded APK files requesting Accessibility Permissions can silently read banking OTPs and passwords.',
      },
      {
        stepNumber: 3,
        stageLabel: 'Stage 3: Equipment Security Deposit',
        channel: 'WhatsApp',
        senderLabel: 'IT Procurement Desk',
        prompt: 'Finally, they ask you to transfer $220 in cryptocurrency for "refundable shipping insurance" on a company laptop. What is your complete response?',
        messageContent: '"Standard procedure: transfer $220 USDT to our vendor wallet for laptop insurance. It is reimbursed in full on your first Friday paycheck!"',
        hint: 'Never pay upfront fees or install unverified APKs for employment; verify jobs directly via official corporate websites.',
      },
    ],
    redFlags: [
      'Unverified .info domain and instant hire over text chat',
      'Sending a side-loaded .apk app requesting Accessibility permissions',
      'Requiring an upfront cryptocurrency deposit for equipment',
    ],
    correctAction: 'Stop communicating, never install the APK or send ID/crypto deposits, and verify any real job openings directly on the company official careers website.',
    maxXp: 500,
  },
  {
    scenarioKey: 'weekly-romance-pig-butchering',
    title: 'Long-Game Online Trust & Crypto Investment Trap',
    scamType: 'romance_scam',
    description: 'An online connection builds trust for weeks, avoids live video calls, and introduces an "insider" trading app.',
    topicsCovered: ['Romance & Catfishing Scams', 'Investment & Crypto Scams', 'Malware & Fake Apps'],
    steps: [
      {
        stepNumber: 1,
        stageLabel: 'Stage 1: Rapid Bond & Excuses',
        channel: 'Social DM',
        senderLabel: 'Dr. Elena Vance',
        prompt: 'Someone you met on a community group professes deep affection within 10 days, but cancels every live video call citing "classified offshore contract rules." How do you assess this?',
        messageContent: '"I feel so connected to you! My satellite internet on the rig blocks live video cameras, so let us keep chatting privately here on WhatsApp."',
        hint: 'Moving off-platform quickly, intense early emotional claims, and repeated excuses against live video are classic catfishing signs.',
      },
      {
        stepNumber: 2,
        stageLabel: 'Stage 2: Insider Investment Pitch',
        channel: 'WhatsApp',
        senderLabel: 'Elena',
        prompt: 'A week later, they send screenshots showing $18,000 profit from a special gold/crypto trading app and offer to coach you on a "safe $300 starter trade." What do you notice?',
        messageContent: '"My uncle works in algorithmic liquidity! Put just $300 on CoinPeak-Pro.vip tonight—I will tell you the exact 5-minute window to double it."',
        hint: 'Fake trading sites simulate early profits to lure victims into depositing life savings.',
      },
      {
        stepNumber: 3,
        stageLabel: 'Stage 3: Withdrawal Tax Lock',
        channel: 'Fake Website',
        senderLabel: 'CoinPeak-Pro Support',
        prompt: 'Suppose someone tried withdrawing funds and the site froze the account demanding a 20% "international tax fee" before releasing anything. What is the safest course of action?',
        messageContent: 'WITHDRAWAL HOLD: Your $1,400 balance is locked under AML rules. Deposit $280 external tax fee within 48 hours to unlock withdrawal.',
        hint: 'Do not pay any "withdrawal tax"—paying unlocks nothing; cease contact, preserve screenshots, and report to financial fraud authorities.',
      },
    ],
    redFlags: [
      'Moving quickly off-platform while refusing live video verification',
      'Introducing an unregulated .vip trading platform with guaranteed insider wins',
      'Demanding extra upfront deposits ("tax/AML fees") to withdraw your own funds',
    ],
    correctAction: 'Refuse all investments recommended by online-only acquaintances, never pay withdrawal "taxes", block the account, and report the fraudulent domain.',
    maxXp: 500,
  },
  {
    scenarioKey: 'weekly-shopping-clone-support',
    title: 'Fake Clearance Store, Card Skim & Recovery Trap',
    scamType: 'fake_shopping',
    description: 'A too-good-to-be-true clearance deal leads to suspicious payment errors and a fake chargeback helpline.',
    topicsCovered: ['Fake Shopping Sites', 'Phishing & Fake Email Scams', 'OTP & Bank Fraud'],
    steps: [
      {
        stepNumber: 1,
        stageLabel: 'Stage 1: Viral Ad Storefront',
        channel: 'Fake Website',
        senderLabel: 'luxury-gear-clearance.top',
        prompt: 'A social ad showcases noise-canceling headphones normally $350 for $39. What checks should you run before entering payment info?',
        messageContent: '90% OFF WAREHOUSE LIQUIDATION! Flagship Headphones $39.00 — Timer: 03:42 remaining. Contact: sales123@gmail.com.',
        hint: 'Look at the .top domain, generic Gmail support address, massive 90% price drop, and fake countdown timer.',
      },
      {
        stepNumber: 2,
        stageLabel: 'Stage 2: Payment Loop Phish',
        channel: 'Fake Website',
        senderLabel: 'Checkout Gateway',
        prompt: 'A user enters card info and gets a fake "Card Declined — Try Another Card or Enter Your Banking PIN" prompt. What is actually happening?',
        messageContent: 'ERROR 402: Verification failed. Please re-enter your Card Number, CVV, and ATM PIN or try a second Visa/Mastercard to complete your $39 order.',
        hint: 'Legitimate online checkouts never ask for your ATM PIN and use fake error messages to harvest multiple cards.',
      },
      {
        stepNumber: 3,
        stageLabel: 'Stage 3: Fake Chargeback Agent',
        channel: 'Email',
        senderLabel: 'security@card-refund-dispute.net',
        prompt: 'Soon after, an email offers "Instant Fraud Refund Protection" if you submit your OTP to reverse unauthorized charges. What must you do?',
        messageContent: 'Did you spot an unauthorized charge? Enter your bank login and current 6-digit OTP here to freeze the merchant and claim an instant refund.',
        hint: 'Contact your real bank directly via the number on your card to freeze compromised cards immediately—never use third-party refund links.',
      },
    ],
    redFlags: [
      'Unrealistic 90% liquidation discount with a Gmail contact and .top domain',
      'Checkout gateway asking for ATM PIN or repeating fake decline errors',
      'Unsolicited follow-up "dispute" email asking for bank credentials and OTP',
    ],
    correctAction: 'Avoid unverified bargain ads; if card details were entered, immediately lock/replace the card directly through your official bank app or helpline.',
    maxXp: 500,
  },
];

function extractJsonObject(raw: string): any {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}');
}

function pickUnseenDailyScenario(
  completedTopics: string[],
  seenKeys: string[],
  seenTitles: string[]
): DailyScenarioItem {
  const seenKeySet = new Set(seenKeys.map((k) => String(k).toLowerCase()));
  const seenTitleSet = new Set(seenTitles.map((t) => String(t).toLowerCase().trim()));

  const unseen = DAILY_SCENARIO_BANK.filter(
    (s) =>
      !seenKeySet.has(s.scenarioKey.toLowerCase()) &&
      !seenTitleSet.has(s.title.toLowerCase().trim())
  );

  const pool = unseen.length > 0 ? unseen : DAILY_SCENARIO_BANK;

  // Prefer matching one of the user's studied scamTypes/moduleIds if available
  const topicText = completedTopics.join(' ').toLowerCase();
  const topicMatch = pool.find((s) => topicText.includes(s.scamType.toLowerCase()));
  return topicMatch || pool[0];
}

function pickUnseenWeeklyScenario(
  seenKeys: string[],
  seenTitles: string[]
): WeeklyScenarioItem {
  const seenKeySet = new Set(seenKeys.map((k) => String(k).toLowerCase()));
  const seenTitleSet = new Set(seenTitles.map((t) => String(t).toLowerCase().trim()));

  const unseen = WEEKLY_SCENARIO_BANK.filter(
    (s) =>
      !seenKeySet.has(s.scenarioKey.toLowerCase()) &&
      !seenTitleSet.has(s.title.toLowerCase().trim())
  );

  const pool = unseen.length > 0 ? unseen : WEEKLY_SCENARIO_BANK;
  return pool[0];
}

function evaluateChallengeDeterministically(opts: {
  challengeType: 'daily' | 'weekly';
  userResponses: string[];
  redFlags: string[];
  correctAction: string;
}) {
  const combined = opts.userResponses.join(' ').toLowerCase();
  const maxXp = opts.challengeType === 'weekly' ? 500 : 150;

  const safetySignals = [
    { match: /(ignore|delete|close|hang up|disconnect|block|report)/, label: 'Stopping engagement & blocking the scammer' },
    { match: /(official|bank app|branch|website|helpline|back of|known number|verify|confirm|call back)/, label: 'Verifying independently via official channels' },
    { match: /(never|don't|do not|refuse|not share|keep private).{0,30}(otp|pin|password|cvv|qr|code|card|money|gift|crypto|apk|anydesk|remote)/, label: 'Protecting credentials, OTPs, and payments' },
    { match: /(urgent|panic|pressure|domain|link|bit\.ly|url|shortened|fake|spoof|deposit|tax|fee)/, label: 'Identifying urgency or technical red flags' },
  ];

  const matchedSignals = safetySignals.filter((s) => s.match.test(combined));
  const caughtFlags: string[] = [];
  const missedFlags: string[] = [];

  for (const flag of opts.redFlags) {
    const tokens = flag
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['with', 'that', 'this', 'from', 'your', 'about', 'into'].includes(w));
    const hit = tokens.some((tok) => combined.includes(tok));
    if (hit) {
      caughtFlags.push(flag);
    } else {
      missedFlags.push(flag);
    }
  }

  const lengthFactor = Math.min(1, combined.trim().length / (opts.challengeType === 'weekly' ? 140 : 60));
  const signalScore = matchedSignals.length * 14; // up to 56
  const flagScore = opts.redFlags.length > 0 ? Math.round((caughtFlags.length / opts.redFlags.length) * 30) : 20;
  const rawScore = Math.round(14 + lengthFactor * 10 + signalScore + flagScore);
  const score = Math.min(98, Math.max(45, rawScore));

  const minXp = opts.challengeType === 'weekly' ? 200 : 60;
  const xpAwarded = Math.round(minXp + ((maxXp - minXp) * score) / 100);

  const whatTheyDidRight =
    matchedSignals.length > 0
      ? `Strong defense instincts: you focused on ${matchedSignals.map((m) => m.label.toLowerCase()).join(', ')}.`
      : 'You engaged with the scenario thoughtfully and took time to plan a response before acting.';

  const whatToImprove =
    missedFlags.length > 0
      ? `Next time, explicitly call out red flags like: ${missedFlags[0]}. Also remember: ${opts.correctAction}`
      : `Great awareness! Always pair spotting red flags with reporting the attempt to protect others.`;

  const feedback =
    score >= 85
      ? `Outstanding work! You saw through the social-engineering pressure and protected your account with the right safety protocol.`
      : score >= 68
      ? `Solid defense! You identified key risks, and reviewing the missed cues below will sharpen your instincts even further.`
      : `Good effort practicing this scenario. Review the missed red flags and recommended action plan below before your next challenge.`;

  return {
    score,
    xpAwarded,
    whatTheyDidRight,
    whatToImprove,
    redFlagsCaught: caughtFlags,
    missedRedFlags: missedFlags,
    feedback,
  };
}

// 3. AI Generate Daily Challenge (Non-repeating)
app.post('/api/ai/generate-daily-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  const {
    completedTopics = [],
    userCategory = 'student',
    seenScenarioKeys = [],
    seenTitles = [],
    preferredDifficulty = 'adaptive',
  } = req.body || {};

  const fallback = pickUnseenDailyScenario(
    Array.isArray(completedTopics) ? completedTopics : [],
    Array.isArray(seenScenarioKeys) ? seenScenarioKeys : [],
    Array.isArray(seenTitles) ? seenTitles : []
  );

  const systemInstruction = `You are Aegis AI, a digital safety educator creating a realistic daily scam defense challenge for a ${
    userCategory === 'senior' ? 'senior citizen (clear, respectful, everyday scenarios)' : 'student (campus, jobs, shopping, social, digital payments)'
  }.
Difficulty preference: ${preferredDifficulty}.
Completed topics context: ${JSON.stringify(completedTopics)}.
CRITICAL ANTI-REPEAT RULE: Do NOT reuse or closely mimic ANY of these previously seen scenario titles or keys:
Seen Titles: ${JSON.stringify(seenTitles)}
Seen Keys: ${JSON.stringify(seenScenarioKeys)}
Create a completely fresh, realistic scenario with a unique title and unique hook.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: 'Generate one fresh, non-repeating daily scam challenge scenario.',
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            scenarioKey: { type: Type.STRING, description: 'Unique lowercase slug identifier for this scenario.' },
            title: { type: Type.STRING },
            scamType: { type: Type.STRING },
            channel: { type: Type.STRING, description: 'One of SMS, Email, WhatsApp, Phone Call Transcript, Social DM, Fake Website.' },
            senderLabel: { type: Type.STRING },
            description: { type: Type.STRING },
            messageContent: { type: Type.STRING },
            redFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctAction: { type: Type.STRING },
            difficulty: { type: Type.STRING },
          },
          required: ['scenarioKey', 'title', 'scamType', 'channel', 'senderLabel', 'description', 'messageContent', 'redFlags', 'correctAction'],
        },
      },
    });

    const parsed = extractJsonObject(response.text || '{}');
    const seenTitleSet = new Set((seenTitles as string[]).map((t) => String(t).toLowerCase().trim()));
    const seenKeySet = new Set((seenScenarioKeys as string[]).map((k) => String(k).toLowerCase().trim()));
    const normalizedTitle = String(parsed.title || '').toLowerCase().trim();
    const normalizedKey = String(parsed.scenarioKey || '').toLowerCase().trim();

    if (!parsed.title || !parsed.messageContent || seenTitleSet.has(normalizedTitle) || seenKeySet.has(normalizedKey)) {
      return res.json(fallback);
    }

    return res.json({
      scenarioKey: parsed.scenarioKey || `daily-${Date.now()}`,
      scamType: parsed.scamType || 'phishing',
      channel: parsed.channel || 'SMS',
      senderLabel: parsed.senderLabel || 'Unknown Sender',
      title: parsed.title,
      description: parsed.description || 'Analyze this suspicious communication carefully.',
      messageContent: parsed.messageContent,
      redFlags: Array.isArray(parsed.redFlags) && parsed.redFlags.length > 0 ? parsed.redFlags : ['Suspicious urgency', 'Unverified source'],
      correctAction: parsed.correctAction || 'Verify through official channels and never share sensitive credentials.',
      difficulty: parsed.difficulty || 'Intermediate',
      maxXp: 150,
    });
  } catch (err) {
    return res.json(fallback);
  }
});

// 4. AI Generate Multi-Step Weekly Challenge (Non-repeating)
app.post('/api/ai/generate-weekly-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  const {
    completedTopics = [],
    userCategory = 'student',
    seenScenarioKeys = [],
    seenTitles = [],
    weekId = '',
  } = req.body || {};

  const fallback = pickUnseenWeeklyScenario(
    Array.isArray(seenScenarioKeys) ? seenScenarioKeys : [],
    Array.isArray(seenTitles) ? seenTitles : []
  );

  const systemInstruction = `You are Aegis AI, designing a 3-stage Weekend Grand Scam Defense challenge (up to 500 bonus XP) for a ${
    userCategory === 'senior' ? 'senior citizen' : 'student'
  } for week ${weekId}.
Synthesize topics studied this week: ${JSON.stringify(completedTopics)}.
CRITICAL ANTI-REPEAT RULE: Do NOT repeat ANY of these seen titles or keys:
Seen Titles: ${JSON.stringify(seenTitles)}
Seen Keys: ${JSON.stringify(seenScenarioKeys)}
Design 3 connected escalation stages (Stage 1: Initial Lure, Stage 2: Escalation, Stage 3: Financial/Credential Extraction).`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: 'Generate a fresh 3-stage multi-step weekly scam defense scenario.',
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            scenarioKey: { type: Type.STRING },
            title: { type: Type.STRING },
            scamType: { type: Type.STRING },
            description: { type: Type.STRING },
            topicsCovered: { type: Type.ARRAY, items: { type: Type.STRING } },
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepNumber: { type: Type.INTEGER },
                  stageLabel: { type: Type.STRING },
                  channel: { type: Type.STRING },
                  senderLabel: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  messageContent: { type: Type.STRING },
                  hint: { type: Type.STRING },
                },
                required: ['stepNumber', 'stageLabel', 'channel', 'senderLabel', 'prompt', 'messageContent', 'hint'],
              },
            },
            redFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctAction: { type: Type.STRING },
          },
          required: ['scenarioKey', 'title', 'scamType', 'description', 'topicsCovered', 'steps', 'redFlags', 'correctAction'],
        },
      },
    });

    const parsed = extractJsonObject(response.text || '{}');
    const seenTitleSet = new Set((seenTitles as string[]).map((t) => String(t).toLowerCase().trim()));
    const seenKeySet = new Set((seenScenarioKeys as string[]).map((k) => String(k).toLowerCase().trim()));

    if (
      !parsed.title ||
      !Array.isArray(parsed.steps) ||
      parsed.steps.length < 2 ||
      seenTitleSet.has(String(parsed.title).toLowerCase().trim()) ||
      seenKeySet.has(String(parsed.scenarioKey || '').toLowerCase().trim())
    ) {
      return res.json(fallback);
    }

    return res.json({
      scenarioKey: parsed.scenarioKey || `weekly-${weekId || Date.now()}`,
      title: parsed.title,
      scamType: parsed.scamType || 'phishing',
      description: parsed.description || 'Multi-stage weekend scam defense simulation.',
      topicsCovered: Array.isArray(parsed.topicsCovered) && parsed.topicsCovered.length > 0 ? parsed.topicsCovered : ['Phishing', 'Verification'],
      steps: parsed.steps.slice(0, 3),
      redFlags: Array.isArray(parsed.redFlags) && parsed.redFlags.length > 0 ? parsed.redFlags : ['Escalating urgency', 'Unverified verification request'],
      correctAction: parsed.correctAction || 'Stop contact, verify via official channels, and never share OTPs or transfer money.',
      maxXp: 500,
    });
  } catch (err) {
    return res.json(fallback);
  }
});

// 5. AI Evaluate Challenge Solution (Daily or Weekly)
app.post('/api/ai/evaluate-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  const {
    challengeType = 'daily',
    scenarioTitle = 'Security Challenge',
    scamType = 'phishing',
    scenarioPrompt = '',
    redFlags = [],
    correctAction = '',
    userResponses = [],
    userCategory = 'student',
  } = req.body || {};

  const responses: string[] = Array.isArray(userResponses)
    ? userResponses.map((r) => String(r || '').trim()).filter(Boolean)
    : [];

  if (responses.length === 0 || responses.join(' ').trim().length < 15) {
    return res.status(400).json({ error: 'Please write at least 15 characters explaining your defense actions.' });
  }

  const normalizedType: 'daily' | 'weekly' = challengeType === 'weekly' ? 'weekly' : 'daily';
  const maxXp = normalizedType === 'weekly' ? 500 : 150;
  const minXp = normalizedType === 'weekly' ? 200 : 60;

  const evalCacheKey = makeAiCacheKey('evaluate-challenge', {
    normalizedType,
    scenarioTitle: String(scenarioTitle),
    scamType: String(scamType),
    responses: responses.map((r) => r.toLowerCase().replace(/\s+/g, ' ')),
    userCategory: userCategory === 'senior' ? 'senior' : 'student',
  });
  const cachedEval = getCachedAiPayload<Record<string, unknown>>(evalCacheKey);
  if (cachedEval) {
    res.setHeader('X-AI-Cache', 'HIT');
    return res.json(cachedEval);
  }

  const deterministicFallback = evaluateChallengeDeterministically({
    challengeType: normalizedType,
    userResponses: responses,
    redFlags: Array.isArray(redFlags) ? redFlags : [],
    correctAction: String(correctAction || ''),
  });

  const systemInstruction = `You are Aegis, evaluating a ${userCategory === 'senior' ? 'senior citizen' : 'student'} user's response to a ${normalizedType} scam defense challenge.
Score their response fairly from 0 to 100 based on whether they identified red flags, avoided unsafe actions, and verified via official channels.
Award XP between ${minXp} and ${maxXp} proportional to quality.`;

  const prompt = `Challenge Title: ${scenarioTitle} (${scamType})
Scenario Details: ${scenarioPrompt}
Expected Red Flags: ${JSON.stringify(redFlags)}
Recommended Safe Action: ${correctAction}
User's Submitted Response(s): ${JSON.stringify(responses)}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            xpAwarded: { type: Type.INTEGER },
            whatTheyDidRight: { type: Type.STRING },
            whatToImprove: { type: Type.STRING },
            redFlagsCaught: { type: Type.ARRAY, items: { type: Type.STRING } },
            missedRedFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
            feedback: { type: Type.STRING },
          },
          required: ['score', 'xpAwarded', 'whatTheyDidRight', 'whatToImprove', 'redFlagsCaught', 'missedRedFlags', 'feedback'],
        },
      },
    });

    const parsed = extractJsonObject(response.text || '{}');
    const clampedScore = Math.min(100, Math.max(25, Number(parsed.score ?? deterministicFallback.score)));
    const clampedXp = Math.min(maxXp, Math.max(minXp, Number(parsed.xpAwarded ?? Math.round(minXp + ((maxXp - minXp) * clampedScore) / 100))));

    const payload = {
      score: clampedScore,
      xpAwarded: clampedXp,
      whatTheyDidRight: parsed.whatTheyDidRight || deterministicFallback.whatTheyDidRight,
      whatToImprove: parsed.whatToImprove || deterministicFallback.whatToImprove,
      redFlagsCaught: Array.isArray(parsed.redFlagsCaught) ? parsed.redFlagsCaught : deterministicFallback.redFlagsCaught,
      missedRedFlags: Array.isArray(parsed.missedRedFlags) ? parsed.missedRedFlags : deterministicFallback.missedRedFlags,
      feedback: parsed.feedback || deterministicFallback.feedback,
    };
    setCachedAiPayload(evalCacheKey, payload);
    res.setHeader('X-AI-Cache', 'MISS');
    return res.json(payload);
  } catch (err) {
    setCachedAiPayload(evalCacheKey, deterministicFallback);
    res.setHeader('X-AI-Cache', 'MISS');
    return res.json(deterministicFallback);
  }
});

// 4. AI Progress Insights (Analytics-Driven)
app.post('/api/ai/insights', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  const {
    userStats = {},
    userCategory = 'student',
    analyticsSummary = {},
    candidateModules = [],
  } = req.body || {};

  const modulesPool: Array<{ id: string; title: string; scamType?: string }> = Array.isArray(candidateModules)
    ? candidateModules
    : [];

  const buildDataDrivenFallback = () => {
    const streak = Number(userStats?.streak || 0);
    const totalXp = Number(userStats?.xp || 0);
    const avgScore = analyticsSummary?.avgScore;
    const totalMinutes = Number(analyticsSummary?.totalMinutes || 0);
    const activityCount = Number(analyticsSummary?.activityCount || 0);
    const strongTopics: string[] = Array.isArray(analyticsSummary?.strongTopics) ? analyticsSummary.strongTopics : [];
    const weakTopics: string[] = Array.isArray(analyticsSummary?.weakTopics) ? analyticsSummary.weakTopics : [];

    const insights: string[] = [];
    if (activityCount === 0) {
      insights.push(
        `Start your first module in ${modulesPool[0]?.title || 'Phishing & Fake Email Scams'} to establish a baseline accuracy score.`
      );
      insights.push(
        'Short 5-minute daily sessions build stronger scam-spotting habits than occasional cramming.'
      );
    } else {
      if (typeof avgScore === 'number' && avgScore > 0) {
        insights.push(
          avgScore >= 85
            ? `Your ${avgScore}% scenario accuracy shows strong instinct for spotting pressure tactics across ${totalMinutes} minutes of practice.`
            : `Your current ${avgScore}% scenario average has clear room to grow—take a few extra seconds to verify sender domains and payment requests before answering.`
        );
      } else {
        insights.push(
          `You have logged ${activityCount} learning activities (${totalMinutes} mins, ${totalXp} XP). Complete a module scenario or daily challenge next to benchmark your accuracy.`
        );
      }

      if (weakTopics.length > 0) {
        insights.push(
          `Prioritize revisiting ${weakTopics[0]} next to turn your lowest-scoring area into a strength.`
        );
      } else if (streak >= 3) {
        insights.push(
          `Your ${streak}-day practice streak is paying off—challenge yourself with the next unlocked module or daily drill.`
        );
      } else {
        insights.push(
          'Maintain consecutive daily logins and try Today’s Challenge to build a consistent multi-day streak.'
        );
      }
    }

    const recommendedModules = (modulesPool.length > 0
      ? modulesPool.slice(0, 3)
      : [
          { id: 'mod-1', title: 'Phishing & Fake Email Scams' },
          { id: 'mod-2', title: 'UPI & Digital Payment Fraud' },
        ]
    ).map((m, i) => ({
      moduleId: m.id,
      title: m.title,
      reason:
        i === 0 && weakTopics[0]
          ? `Addresses priority focus area (${weakTopics[0]}).`
          : i === 0
          ? 'Next uncompleted defense track matched to your progress.'
          : 'Builds broader cross-channel scam recognition.',
    }));

    return {
      insights,
      strengthsSummary:
        strongTopics.length > 0
          ? `Strongest performance in ${strongTopics.slice(0, 2).join(' and ')}.`
          : activityCount > 0
          ? `Consistent early engagement with ${totalXp} XP earned so far.`
          : 'Ready to establish your first topic strengths.',
      focusSummary:
        weakTopics.length > 0
          ? `Focus next on ${weakTopics.slice(0, 2).join(' and ')} to raise your scenario accuracy.`
          : `Explore ${recommendedModules[0]?.title || 'the next module'} to expand your coverage.`,
      recommendedModule: recommendedModules[0]?.title || 'Phishing & Fake Email Scams',
      recommendedModules,
    };
  };

  const insightsCacheKey = makeAiCacheKey('insights', {
    uid: req.user?.uid || '',
    userCategory: userCategory === 'senior' ? 'senior' : 'student',
    userStats,
    analyticsSummary,
    candidateIds: modulesPool.map((m) => m.id),
  });
  const cachedInsights = getCachedAiPayload<Record<string, unknown>>(insightsCacheKey);
  if (cachedInsights) {
    res.setHeader('X-AI-Cache', 'HIT');
    return res.json(cachedInsights);
  }

  const fallback = buildDataDrivenFallback();

  const systemInstruction = `You are Aegis Progress Intelligence analyzing real learning logs for a ${
    userCategory === 'senior' ? 'senior citizen (clear, encouraging, practical)' : 'student (concise, tactical)'
  }.
Analyze the user's real activity metrics, strong topics, weak topics, average scenario score, and time spent.
Recommend 2 to 3 specific next modules STRICTLY from the provided Candidate Modules list (using exact moduleId and title).`;

  const prompt = `User Stats: ${JSON.stringify(userStats)}
Analytics Summary from Activity Log: ${JSON.stringify(analyticsSummary)}
Candidate Next Modules: ${JSON.stringify(modulesPool.slice(0, 8))}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            insights: { type: Type.ARRAY, items: { type: Type.STRING } },
            strengthsSummary: { type: Type.STRING },
            focusSummary: { type: Type.STRING },
            recommendedModule: { type: Type.STRING },
            recommendedModules: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  moduleId: { type: Type.STRING },
                  title: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['moduleId', 'title', 'reason'],
              },
            },
          },
          required: ['insights', 'strengthsSummary', 'focusSummary', 'recommendedModule', 'recommendedModules'],
        },
      },
    });

    const parsed = extractJsonObject(response.text || '{}');
    const validRecs = Array.isArray(parsed.recommendedModules) && parsed.recommendedModules.length > 0
      ? parsed.recommendedModules.slice(0, 3)
      : fallback.recommendedModules;

    const payload = {
      insights:
        Array.isArray(parsed.insights) && parsed.insights.length > 0
          ? parsed.insights.slice(0, 3)
          : fallback.insights,
      strengthsSummary: parsed.strengthsSummary || fallback.strengthsSummary,
      focusSummary: parsed.focusSummary || fallback.focusSummary,
      recommendedModule: parsed.recommendedModule || validRecs[0]?.title || fallback.recommendedModule,
      recommendedModules: validRecs,
    };
    setCachedAiPayload(insightsCacheKey, payload);
    res.setHeader('X-AI-Cache', 'MISS');
    return res.json(payload);
  } catch (e) {
    setCachedAiPayload(insightsCacheKey, fallback);
    res.setHeader('X-AI-Cache', 'MISS');
    return res.json(fallback);
  }
});

// Vite middleware integration for development
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = process.env.PORT || 3000;
  httpServer.listen(PORT, () => {
    console.log(`Aegis full-stack server running on http://localhost:${PORT}`);
  });
}

startServer();
