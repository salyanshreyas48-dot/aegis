/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// 15+ Comprehensive Scam Modules & Lessons Data
export const SCAM_MODULES = [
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
