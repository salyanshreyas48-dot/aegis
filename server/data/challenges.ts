/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Curated non-repeating scenario pools for Daily & Weekly Challenges
export interface DailyScenarioItem {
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

export const DAILY_SCENARIO_BANK: DailyScenarioItem[] = [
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
  {
    scenarioKey: 'daily-lottery-customs-clearance',
    scamType: 'lottery_scam',
    channel: 'WhatsApp',
    senderLabel: 'International Prize Desk',
    title: 'Unexpected Lucky Draw Customs Fee',
    description: 'A message with an official-looking certificate claims your mobile number won $500,000 and requests a gift card to release the funds.',
    messageContent: '"CONGRATULATIONS! Your mobile number won $500,000 in the Global Consumer Draw. Send $120 in Apple Gift Cards for customs clearance tax to receive your cheque today."',
    redFlags: ['Claiming you won a lottery you never entered', 'Demanding an upfront tax or processing fee via gift cards', 'Official brand watermark pasted on an informal WhatsApp message'],
    correctAction: 'Delete and block the sender. Never pay upfront fees or send gift cards to claim an unexpected prize.',
    difficulty: 'Beginner',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-romance-customs-emergency',
    scamType: 'romance_scam',
    channel: 'Social DM',
    senderLabel: 'Dr. Marcus Vance',
    title: 'Online Match Urgent Customs Wire',
    description: 'Someone you met online three weeks ago declines video calls and asks for urgent wire help for a stuck shipment.',
    messageContent: '"My satellite Wi-Fi blocks live video, darling. My medical equipment is held at airport customs—please wire $950 right now and I will pay you back when my flight lands!"',
    redFlags: ['Repeated excuses avoiding live video calls', 'Rapid emotional attachment from an online-only stranger', 'Urgent request to wire money or send gift cards for customs'],
    correctAction: 'Never send money, gift cards, or wire transfers to anyone you have not verified in real life, and block suspicious profiles.',
    difficulty: 'Intermediate',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-instant-loan-contacts',
    scamType: 'loan_app_fraud',
    channel: 'Fake Website',
    senderLabel: 'QuickCash5Min',
    title: 'Zero-Paperwork Loan Permission Trap',
    description: 'An instant loan app advertises approval in 5 minutes but demands full access to your smartphone contacts and photos.',
    messageContent: 'INSTALL QUICKCASH5MIN: $500 disbursed in 5 minutes with zero income proof! Tap Allow for Contacts, SMS, Call Logs, and Photo Gallery to activate fast credit.',
    redFlags: ['Demanding access to contacts, call logs, and photos', 'Promising instant loans with zero documentation or checks', 'High risk of extortion or contact harassment if payments are delayed'],
    correctAction: 'Uninstall or cancel immediately without granting permissions; borrow only from regulated banks or licensed lenders.',
    difficulty: 'Intermediate',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-sextortion-bitcoin-threat',
    scamType: 'sextortion',
    channel: 'Email',
    senderLabel: 'Anonymous Blackmailer',
    title: 'Recorded Video Blackmail Threat',
    description: 'An anonymous sender claims they recorded you via webcam and threatens to message your social contacts unless you pay Bitcoin.',
    messageContent: '"We filmed your private screen and exported all your social contacts. Transfer $800 in Bitcoin within 24 hours to the wallet below or we send it to everyone."',
    redFlags: ['Threatening to leak private video to family or social contacts', 'Demanding untraceable cryptocurrency (Bitcoin) under a 24-hour deadline', 'Mass extortion script designed to trigger panic without proof'],
    correctAction: 'Do not pay or negotiate—paying leads to more demands. Preserve screenshots, block the sender, tighten account privacy, and report to cybercrime authorities.',
    difficulty: 'Intermediate',
    maxXp: 150,
  },
  {
    scenarioKey: 'daily-general-unknown-urgency',
    scamType: 'unknown',
    channel: 'SMS',
    senderLabel: 'VERIFY-DESK',
    title: 'Unverified Account Lock Warning',
    description: 'A generic alert warns of immediate penalties unless you reply with personal details or open a shortened web link.',
    messageContent: 'URGENT NOTICE: Unusual activity flagged on your profile. Confirm your full details within 1 hour at http://tinyurl.com/verify-now-case to prevent suspension.',
    redFlags: ['Generic greeting with no verifiable organization details', 'Urgent 1-hour deadline to pressure quick action', 'Shortened external URL masking the real website'],
    correctAction: 'Stop and do not click the link. Verify independently using the official app, bookmarked website, or trusted phone number.',
    difficulty: 'Beginner',
    maxXp: 150,
  },
];

export interface WeeklyScenarioStep {
  stepNumber: number;
  stageLabel: string;
  channel: string;
  senderLabel: string;
  prompt: string;
  messageContent: string;
  hint: string;
}

export interface WeeklyScenarioItem {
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

export const WEEKLY_SCENARIO_BANK: WeeklyScenarioItem[] = [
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

export const MODULE_SCENARIO_RUBRICS: Record<
  string,
  { redFlags: string[]; correctAction: string }
> = {
  phishing: {
    redFlags: [
      'Spoofed non-official sender domain (bank-security-verify.com)',
      'Artificial 2-hour suspension panic deadline',
      'Link urging immediate login verification from an email',
    ],
    correctAction:
      'Do not click the email link. Open your official banking app or bookmarked website directly and report the phishing email.',
  },
  upi_fraud: {
    redFlags: [
      'Buyer claiming you must scan a QR code to receive money',
      'Asking you to enter your UPI PIN to accept an incoming transfer',
      'Rushing the payment without verifiable bank credit',
    ],
    correctAction:
      'Refuse to scan the QR code and never enter your UPI PIN to receive funds—PIN entry always sends money out.',
  },
  fake_job: {
    redFlags: [
      'Unrealistic $180/day pay for simple product rating tasks',
      'Asking for an upfront crypto deposit to unlock VIP payouts',
      'Recruiting exclusively through WhatsApp without formal vetting',
    ],
    correctAction:
      'Stop replying and block the recruiter; legitimate employers never charge deposits or cryptocurrency to release wages.',
  },
  lottery_scam: {
    redFlags: [
      'Claiming you won a lottery or lucky draw you never entered',
      'Requesting $120 in gift cards for customs clearance',
      'Informal messaging attachment using an official-looking PDF',
    ],
    correctAction:
      'Ignore and block the sender; never pay upfront fees or send gift cards to claim an unexpected prize.',
  },
  otp_fraud: {
    redFlags: [
      'Caller creating panic with a 10-minute deactivation deadline',
      'Requesting a 6-digit SMS OTP aloud over the phone',
      'Legitimate bank staff never ask for OTPs or PINs',
    ],
    correctAction:
      'Hang up immediately without sharing the OTP, and call the official helpline on the back of your bank card.',
  },
  romance_scam: {
    redFlags: [
      'Declining live video calls repeatedly after rapid online bonding',
      'Urgent overseas customs crisis after only three weeks',
      'Asking for wire transfers or gift cards',
    ],
    correctAction:
      'Refuse to wire money or buy gift cards for someone you have not met offline, block the account, and report it.',
  },
  fake_kyc: {
    redFlags: [
      'Threatening immediate 9:30 PM electricity disconnection',
      'Instructing you to call a personal mobile number',
      'Asking to install AnyDesk remote access software',
    ],
    correctAction:
      'Never call personal numbers or install remote access apps; verify your bill directly in your official utility app.',
  },
  tech_support: {
    redFlags: [
      'Flashing full-screen browser alert locking the screen',
      'Displaying a toll-free support phone number inside a browser popup',
      'Scare tactics claiming immediate file loss',
    ],
    correctAction:
      'Force-close the browser (Task Manager / Force Quit), never call the popup number, and run built-in antivirus protection.',
  },
  crypto_scam: {
    redFlags: [
      'Promising guaranteed 4% daily returns with zero risk',
      'Multi-level referral bonuses for recruiting friends',
      'Unregulated trading bot outside licensed brokerages',
    ],
    correctAction:
      'Decline the pitch and never deposit funds into guaranteed-return or recruitment-based crypto pools.',
  },
  social_impersonation: {
    redFlags: [
      'Message coming from a brand-new backup account',
      'Claiming old account was hacked plus lost wallet emergency',
      'Urgent request to transfer $200 without voice verification',
    ],
    correctAction:
      'Call or message your friend on their real saved phone number before sending anything, and report the cloned profile.',
  },
  fake_shopping: {
    redFlags: [
      '85% off flagship electronics price that is too good to be true',
      'Newly registered .shop domain with no return address',
      'Accepting prepaid card entry only without buyer protection',
    ],
    correctAction:
      'Close the site without entering card details, verify seller reviews independently, and shop only from trusted merchants.',
  },
  loan_app_fraud: {
    redFlags: [
      'Zero-paperwork instant loan in 5 minutes',
      'Demanding invasive access to contacts, SMS, and photo gallery',
      'High risk of blackmail and contact harassment',
    ],
    correctAction:
      'Do not install or grant contact/photo permissions; borrow only from regulated banks or licensed financial institutions.',
  },
  sextortion: {
    redFlags: [
      'Blackmail threat claiming recorded webcam video',
      'Threatening to send material to your social contacts',
      'Demanding $800 in Bitcoin within 24 hours',
    ],
    correctAction:
      'Do not pay or engage with blackmailers. Save evidence, block the sender, secure account privacy, and report to cybercrime authorities.',
  },
  deepfake_scam: {
    redFlags: [
      'Caller sounding like a relative in an urgent car crash crisis',
      'Insisting on secrecy from other family members',
      'Demanding an immediate bail money wire transfer',
    ],
    correctAction:
      'Hang up calmly, call your family member directly on their known number, and confirm with a family safe word.',
  },
  malware_apps: {
    redFlags: [
      'Direct .apk download link delivered via SMS',
      'Bypassing official Google Play or Apple App Store',
      'Claiming a mandatory banking update via text link',
    ],
    correctAction:
      'Never install .apk files from SMS or chat links; update banking apps only inside official app stores.',
  },
  unknown: {
    redFlags: [
      'Unsolicited urgency or pressure to act immediately',
      'Unverified links, personal numbers, or requests for money/codes',
    ],
    correctAction:
      'Stop, refuse to share codes or send money, and verify directly through official websites, apps, or saved numbers.',
  },
};

export function pickUnseenDailyScenario(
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

export function pickUnseenWeeklyScenario(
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

export function evaluateWithBasicRubric(opts: {
  challengeType: 'scenario' | 'daily' | 'weekly';
  scamType?: string;
  userResponses: string[];
  redFlags?: string[];
  correctAction?: string;
}) {
  const rubric = MODULE_SCENARIO_RUBRICS[String(opts.scamType || '').trim()] || MODULE_SCENARIO_RUBRICS.unknown;
  const effectiveRedFlags =
    Array.isArray(opts.redFlags) && opts.redFlags.length > 0 ? opts.redFlags : rubric.redFlags;
  const effectiveAction =
    String(opts.correctAction || '').trim() || rubric.correctAction;

  const rawCombined = opts.userResponses.join(' ').trim();
  const combined = rawCombined.toLowerCase();

  // Safety checks against scammer playbook
  const safetySignals = [
    {
      match: /(ignore|delete|close|hang up|disconnect|block|report|refuse|decline|avoid|don't reply|do not reply)/,
      label: 'Stopping contact and avoiding scammer traps',
    },
    {
      match: /(official|bank app|branch|bookmark|helpline|back of|known number|saved number|verify|confirm|call back|regulator|play store|app store)/,
      label: 'Verifying independently via trusted official channels',
    },
    {
      match: /(never|don't|do not|not share|keep private|won't|refuse|no one).{0,40}(otp|pin|password|cvv|qr|code|card|money|gift|crypto|bitcoin|usdt|apk|anydesk|teamviewer|remote|wire|transfer|permission|contacts)/,
      label: 'Protecting credentials, payments, and device permissions',
    },
    {
      match: /(urgent|panic|deadline|pressure|domain|link|bit\.ly|tinyurl|url|shortened|fake|spoof|scam|deposit|tax|fee|video call|safe word|cloned)/,
      label: 'Identifying urgency or technical red flags',
    },
  ];

  // Safe-action token matching from the scenario's correctAction
  const actionTokens = effectiveAction
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !['with', 'that', 'this', 'from', 'your', 'only', 'never', 'them'].includes(w));
  const actionHits = actionTokens.filter((tok) => combined.includes(tok)).length;
  const actionRatio = actionTokens.length > 0 ? Math.min(1, actionHits / Math.max(2, Math.ceil(actionTokens.length * 0.45))) : 0.4;

  // Detect risky compliance without negation (e.g., "I will share the OTP" / "I'll click the link and pay")
  const hasNegatedRisk =
    /(never|don't|do not|won't|would not|should not|not|refuse|avoid).{0,35}(click|share|read|scan|enter|pay|send|wire|install|download|approve|grant)/i.test(
      rawCombined
    );
  const showsUnsafeCompliance =
    !hasNegatedRisk &&
    /\b(i will|i'll|ill|click(ed)?\s+(the\s+)?link|share\s+(the\s+)?otp|read\s+(the\s+)?otp|scan\s+(the\s+)?qr|enter\s+(my\s+)?pin|send\s+(the\s+)?(money|gift card|crypto|bitcoin)|install\s+(anydesk|the\s+apk))\b/i.test(
      rawCombined
    );

  const matchedSignals = safetySignals.filter((s) => s.match.test(combined));
  const caughtFlags: string[] = [];
  const missedFlags: string[] = [];

  for (const flag of effectiveRedFlags) {
    const tokens = flag
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['with', 'that', 'this', 'from', 'your', 'about', 'into', 'asking'].includes(w));
    const hit = tokens.some((tok) => combined.includes(tok));
    if (hit) {
      caughtFlags.push(flag);
    } else {
      missedFlags.push(flag);
    }
  }

  const targetLength = opts.challengeType === 'weekly' ? 140 : 60;
  const lengthFactor = Math.min(1, rawCombined.length / targetLength);
  const signalScore = matchedSignals.length * 10; // up to 40
  const flagScore =
    effectiveRedFlags.length > 0
      ? Math.round((caughtFlags.length / effectiveRedFlags.length) * 20)
      : 10; // up to 20
  const actionScore = Math.round(actionRatio * 12); // up to 12
  const penalty = showsUnsafeCompliance ? 25 : 0;

  // Modest score cap (max 80, never full marks by default during fallback)
  const rawScore = Math.round(12 + lengthFactor * 6 + signalScore + flagScore + actionScore - penalty);
  const score = Math.min(80, Math.max(25, rawScore));

  // Modest XP proportional to fallback score (strictly within Firestore rule bounds)
  let xpAwarded = 60;
  if (opts.challengeType === 'weekly') {
    xpAwarded = Math.min(400, Math.max(200, Math.round(200 + (200 * score) / 80)));
  } else if (opts.challengeType === 'daily') {
    xpAwarded = Math.min(120, Math.max(60, Math.round(60 + (60 * score) / 80)));
  } else {
    xpAwarded = Math.min(100, Math.max(40, Math.round(40 + (60 * score) / 80)));
  }

  const whatTheyDidRight = showsUnsafeCompliance
    ? 'You wrote out a concrete action, though it included a risky step that scammers exploit.'
    : matchedSignals.length > 0
    ? `Basic check noted key habits: ${matchedSignals.map((m) => m.label.toLowerCase()).join(', ')}.`
    : 'You reviewed the scenario and outlined a response before taking action.';

  const whatToImprove = showsUnsafeCompliance
    ? `Avoid clicking links, sharing codes, installing unverified tools, or sending payment. Recommended action: ${effectiveAction}`
    : missedFlags.length > 0
    ? `Call out red flags like "${missedFlags[0]}". Recommended action: ${effectiveAction}`
    : `Pair spotting red flags with independent verification. Recommended action: ${effectiveAction}`;

  const feedback = showsUnsafeCompliance
    ? 'Basic feedback: Your answer appears to follow part of the scammer request. Review the safe action steps below before retrying.'
    : score >= 68
    ? 'Basic feedback: Solid defensive instincts based on our checklist. Retry in a moment if you want personalized AI coach notes.'
    : 'Basic feedback: Partial coverage of the key red flags and safe steps. Review the checklist items below and consider retrying when AI is back.';

  return {
    score,
    xpAwarded,
    whatTheyDidRight,
    whatToImprove,
    redFlagsCaught: caughtFlags,
    missedRedFlags: missedFlags,
    feedback,
    isFallback: true,
    feedbackMode: 'basic' as const,
  };
}

export function evaluateChallengeDeterministically(opts: {
  challengeType: 'daily' | 'weekly';
  scamType?: string;
  userResponses: string[];
  redFlags: string[];
  correctAction: string;
}) {
  return evaluateWithBasicRubric(opts);
}
