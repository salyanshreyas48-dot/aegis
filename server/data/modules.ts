/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// 15 Comprehensive Scam Modules & Lessons Data (3 lessons each, Indian context, helpline 1930 / cybercrime.gov.in)
export const SCAM_MODULES = [
  {
    id: 'mod-1',
    title: 'Phishing & Fake Email Scams',
    scamType: 'phishing',
    category: 'all',
    icon: 'MailWarning',
    description: 'Learn to spot deceptive emails and messages impersonating banks, government portals, or utility services.',
    lessonsCount: 3,
    lessons: [
      {
        id: 'l1-1',
        title: 'Anatomy of a Phishing Email',
        explanation: 'Scammers send urgent emails mimicking trusted financial institutions with slight domain spelling errors (e.g., support@sbi-update-kyc.com).',
        redFlags: ['Artificial countdown timers or urgent suspension warnings', 'Generic greetings instead of your registered name', 'Mismatched sender domain', 'Suspicious external login links'],
        examples: ['"Your bank account will be suspended in 2 hours! Click here to verify KYC immediately."'],
        dosAndDonts: {
          dos: ['Inspect sender email headers carefully', 'Navigate directly to official banking portals via bookmarks', 'Report suspicious messages to national helpline 1930'],
          donts: ['Never click links in unexpected security alerts', 'Never reply with passwords, UPI PINs, or OTPs']
        }
      },
      {
        id: 'l1-2',
        title: 'Spear Phishing & Targeted Lures',
        explanation: 'Advanced attackers research your name, workplace, or recent purchases to craft hyper-personalized deception.',
        redFlags: ['Mentions specific internal projects or personal details', 'Appears to come from senior management or HR directors', 'Asks for urgent wire transfers or gift cards'],
        examples: ['"Hi [Name], I am in an urgent meeting right now. Can you purchase 5 digital gift cards for client gifts?"'],
        dosAndDonts: {
          dos: ['Verify requests via a secondary trusted channel (phone call)', 'Check for subtle sender spoofing'],
          donts: ['Do not trust display names blindly without verification']
        }
      },
      {
        id: 'l1-3',
        title: 'SMS Smishing & Fake Delivery Alerts',
        explanation: 'Phishing via text message with tracking numbers, courier delivery alerts, or power bill disconnection warnings.',
        redFlags: ['Shortened URLs (bit.ly, tinyurl)', 'Demands immediate fee payment to release a delivery or prevent power cut'],
        examples: ['"Courier: Your package could not be delivered due to address error. Update at bit.ly/delivery-fix"'],
        dosAndDonts: {
          dos: ['Check tracking numbers inside official carrier apps', 'Block and report spam numbers'],
          donts: ['Never click carrier or utility SMS links']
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
    description: 'Understand QR code traps, collect request scams, and fake payment app screenshots.',
    lessonsCount: 3,
    lessons: [
      {
        id: 'l2-1',
        title: 'The "Receive Money" QR Code Trap',
        explanation: 'Scammers send a QR code claiming "Scan this to receive payment", but scanning it and entering your UPI PIN actually DEBITS money from your account.',
        redFlags: ['Someone buying your item asks you to scan a QR code to RECEIVE money', 'Requests UPI PIN for receiving funds'],
        examples: ['"I am buying your sofa on an online marketplace. Scan this QR code to get ₹10,000 instantly in your bank."'],
        dosAndDonts: {
          dos: ['Remember: Entering a UPI PIN is ALWAYS for SENDING money, never receiving', 'Ask buyers to transfer funds without scanning QR'],
          donts: ['Never scan QR codes sent by unknown buyers']
        }
      },
      {
        id: 'l2-2',
        title: 'Fake Collect Requests & Vishing',
        explanation: 'Fraudsters trigger instant payment collect requests on UPI apps hoping you will approve blindly.',
        redFlags: ['Notifications asking to approve a collect request of ₹X', 'Callers claiming to be customer support'],
        examples: ['"Sir, your electricity refund is pending. Approve the collect request on your UPI app to get your money."'],
        dosAndDonts: {
          dos: ['Check who is requesting money before entering PIN', 'Reject unknown collect requests immediately'],
          donts: ['Never enter PIN for incoming notifications']
        }
      },
      {
        id: 'l2-3',
        title: 'Fake Payment Screenshot Scams',
        explanation: 'Sellers receive forged screenshots showing successful payment transfer on popular UPI apps.',
        redFlags: ['Buyer shows a screenshot instead of checking your bank app notification', 'Haste and pressure to hand over items quickly'],
        examples: ['"Look, I already transferred ₹5,000, see the screenshot. Hand over the laptop now!"'],
        dosAndDonts: {
          dos: ['Always verify money in your own bank account or app', 'Wait for official bank SMS confirmation'],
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
        examples: ['"Earn ₹10,000 daily by liking videos! First task free, deposit ₹2,000 to unlock gold tier."'],
        dosAndDonts: {
          dos: ['Verify employers on official corporate sites', 'Remember legitimate employers never charge money for training or jobs'],
          donts: ['Never send cryptocurrency or bank deposits for employment']
        }
      },
      {
        id: 'l3-2',
        title: 'Fake Interview & Offer Letter Scams',
        explanation: 'Bogus recruitment agencies conduct online interviews and send official-looking offer letters requiring equipment deposits.',
        redFlags: ['Instant hiring without proper qualifications check', 'Request for laptop/software security deposit via bank transfer'],
        examples: ['"You are hired as Senior Data Analyst! Transfer ₹15,000 for courier shipping of company laptop."'],
        dosAndDonts: {
          dos: ['Check official company domain email addresses', 'Confirm HR contact through official corporate switchboards'],
          donts: ['Never pay for onboarding or equipment']
        }
      },
      {
        id: 'l3-3',
        title: 'Data Entry & Captcha Typing Traps',
        explanation: 'Fake data entry portals promise high earnings per form typed, but levy penalties for minor errors and lock accounts.',
        redFlags: ['Extremely high pay for simple typing', 'Penalty fees charged for missing targets or typos'],
        examples: ['"Earn ₹50 per captcha typed! 10,000 captchas available. Pay ₹2,500 activation fee."'],
        dosAndDonts: {
          dos: ['Research freelance platforms and independent reviews', 'Verify client credentials'],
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l4-1',
        title: 'The "You Won ₹5,00,000" Notice',
        explanation: 'Notifications stating you won a lottery you never entered, requiring customs clearance or tax fees upfront.',
        redFlags: ['You never bought a ticket', 'Demanding money upfront to release prize winnings', 'Informal WhatsApp PDFs with government seals'],
        examples: ['"Congratulations! Your mobile number won ₹5,00,000 in the National Lucky Draw. Pay ₹5,000 processing fee."'],
        dosAndDonts: {
          dos: ['Remember: You cannot win a lottery you did not enter', 'Report fraudulent numbers to 1930'],
          donts: ['Never pay taxes or fees upfront to claim a prize']
        }
      },
      {
        id: 'l4-2',
        title: 'Celebrity Giveaway Scams',
        explanation: 'Fake social media accounts impersonating billionaires or celebrities promising cryptocurrency or cash multipliers.',
        redFlags: ['Send crypto to get double back giveaway events', 'Newly created handles with verification badge tricks'],
        examples: ['"I am giving away ₹1,00,000 to my followers! Send ₹5,000 to this UPI ID to verify your wallet and receive ₹20,000."'],
        dosAndDonts: {
          dos: ['Check official verified handles and blue checkmark authenticity', 'Understand zero-sum giveaway logic'],
          donts: ['Never send money to double your funds']
        }
      },
      {
        id: 'l4-3',
        title: 'Sim Card Lucky Draw Scams',
        explanation: 'SMS claiming your SIM card was selected for a major telecom cash reward.',
        redFlags: ['Callers asking you to buy gift cards or transfer money to claim SIM rewards'],
        examples: ['"Your mobile operator selected your number for ₹25,000 cash reward. Call manager immediately."'],
        dosAndDonts: {
          dos: ['Contact official telecom customer service via app', 'Ignore unsolicited reward texts'],
          donts: ['Do not call random numbers claiming lucky draws']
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l5-1',
        title: 'The Bank Manager Impersonation',
        explanation: 'Callers claim your debit card is blocked or account will be frozen unless you read out the OTP sent to your phone.',
        redFlags: ['Creating panic ("Your account will be blocked in 10 minutes")', 'Asking for OTP, PIN, or CVV over phone'],
        examples: ['"Hello Sir, I am Manager Sharma from the bank head office. Your ATM card is expired. Read the 6-digit OTP to renew it."'],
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
      },
      {
        id: 'l5-3',
        title: 'Credit Card Reward Point Traps',
        explanation: 'Callers claiming credit card reward points are expiring today and asking for card details to convert them to cash.',
        redFlags: ['Urgent expiry warnings', 'Asking for card number, expiry, and CVV/OTP'],
        examples: ['"Your credit card has 15,000 reward points expiring tonight. Share OTP to redeem ₹15,000 cashback."'],
        dosAndDonts: {
          dos: ['Redeem rewards only inside official banking apps', 'Verify reward balance securely'],
          donts: ['Never disclose card CVV or OTP over phone calls']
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l6-1',
        title: 'The Overseas Professional Impersonator',
        explanation: 'Scammers create attractive fake profiles on dating apps, build intense emotional bonds over weeks, and then invent crises.',
        redFlags: ['Refuses video calls or meeting in person due to overseas deployment or emergency travel', 'Quickly professes deep love', 'Requests money for customs, medical emergency, or visa'],
        examples: ['"Darling, my medical equipment shipment is stuck at customs. Can you wire ₹50,000 so I can visit you?"'],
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
        examples: ['"Invest ₹50,000 in my trading platform. Look how much profit I made this week!"'],
        dosAndDonts: {
          dos: ['Verify investment platforms with official financial regulators', 'Recognize romance-investment crossover traps'],
          donts: ['Never invest money based on advice from online romantic partners']
        }
      },
      {
        id: 'l6-3',
        title: 'Supportive Safety & Evidence Preservation',
        explanation: 'If you or someone you know has experienced romance fraud, remember it is not your fault. Fraudsters are skilled manipulators.',
        redFlags: ['Shame or hesitation to report due to emotional distress'],
        examples: ['"Remember: Support is available at 1930 and cybercrime.gov.in. Preserve all chat logs and transaction records."'],
        dosAndDonts: {
          dos: ['Reach out to trusted family members and official cyber cell (1930)', 'Save chat screenshots and transaction IDs'],
          donts: ['Do not blame yourself or delete communication records']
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l7-1',
        title: 'The Electricity Bill Disconnection Alert',
        explanation: 'SMS or calls claiming power supply will be cut tonight because electricity bill was not updated, asking you to call a mobile number.',
        redFlags: ['Urgent threat of service disconnection', 'Asking to install remote desktop apps (AnyDesk, TeamViewer) to update KYC'],
        examples: ['"Dear Customer, your electricity power will be disconnected tonight because your bill update is pending. Call officer at 98765XXXXX."'],
        dosAndDonts: {
          dos: ['Check official utility apps or bills directly', 'Remember government agencies never send personal mobile numbers for bill payments'],
          donts: ['Never install remote access apps requested by callers']
        }
      },
      {
        id: 'l7-2',
        title: 'Bank & Wallet KYC Expiry',
        explanation: 'Messages warning that digital payment wallets or bank accounts will be blocked unless KYC is verified immediately.',
        redFlags: ['Links to third-party APK downloader sites', 'Demanding Aadhaar/PAN photos via WhatsApp'],
        examples: ['"Your wallet KYC has expired! Click here to update immediately or account will be suspended."'],
        dosAndDonts: {
          dos: ['Visit nearest bank branch or official app settings for KYC', 'Keep documents secure'],
          donts: ['Never click KYC update links in SMS']
        }
      },
      {
        id: 'l7-3',
        title: 'PAN Card & Aadhaar Linkage Traps',
        explanation: 'Fake alerts claiming PAN card is deactivated due to missing Aadhaar linkage.',
        redFlags: ['Demanding fee payment to link Aadhaar and PAN online via unverified links'],
        examples: ['"Your PAN card is deactivated. Pay ₹199 processing fee to link Aadhaar instantly."'],
        dosAndDonts: {
          dos: ['Use official government portals (incometax.gov.in)', 'Verify directly through official channels'],
          donts: ['Do not click SMS links for Aadhaar-PAN linkage']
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l8-1',
        title: 'The Browser Freeze & Toll-Free Alert',
        explanation: 'Web browsers suddenly display flashing red screens with loud audio claiming "Security Alert: Trojan Virus Detected! Call Support."',
        redFlags: ['Browser locked in full-screen mode with fake virus warnings', 'Demanding credit card payment for lifetime virus removal'],
        examples: ['"WARNING: Virus detected on your PC! Call certified support immediately at toll-free number."'],
        dosAndDonts: {
          dos: ['Force close browser via Task Manager (Ctrl+Alt+Delete)', 'Remember major software companies never display phone numbers in popups'],
          donts: ['Never call numbers on random browser popup warnings']
        }
      },
      {
        id: 'l8-2',
        title: 'Remote Access Scam & Bank Refund Trick',
        explanation: 'Callers claim you are owed a refund and ask for remote access to your computer to deposit money, then manipulate your online banking.',
        redFlags: ['Asking to download AnyDesk or TeamViewer', 'Asking you to open online banking while they view your screen'],
        examples: ['"Sir, you were charged extra by mistake. We will refund it. Open your bank account so our system can reverse it."'],
        dosAndDonts: {
          dos: ['Disconnect internet and shut down PC immediately if someone accessed your screen', 'Change all banking passwords from a clean device'],
          donts: ['Never give strangers remote control of your computer']
        }
      },
      {
        id: 'l8-3',
        title: 'Fake Antivirus Renewal Subscriptions',
        explanation: 'Emails claiming your antivirus subscription auto-renewed for ₹9,999, asking you to call a cancellation number.',
        redFlags: ['Urgent cancellation charges', 'Asking for bank login credentials to process refunds'],
        examples: ['"Invoice: Antivirus subscription renewed for ₹9,999. Call support to cancel charge."'],
        dosAndDonts: {
          dos: ['Check your official bank statement and antivirus account settings', 'Ignore fake renewal emails'],
          donts: ['Do not call numbers listed in suspicious invoice emails']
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l9-1',
        title: 'Guaranteed Daily Returns & MLM Schemes',
        explanation: 'Schemes promising daily or monthly returns through mysterious trading bots or multi-level marketing structures.',
        redFlags: ['"Risk-free" investment promises', 'Bonuses for recruiting friends and family', 'Complex jargon with no verifiable product'],
        examples: ['"Invest ₹50,000 in our AI Cloud Trading Bot and receive ₹2,000 guaranteed every single day!"'],
        dosAndDonts: {
          dos: ['Remember: High return ALWAYS means high risk. If it sounds too good to be true, it is a scam.', 'Consult SEBI-registered financial advisors'],
          donts: ['Never invest in unregulated schemes']
        }
      },
      {
        id: 'l9-2',
        title: 'Rug Pulls & Fake Token Listings',
        explanation: 'Developers launch new meme or utility tokens, pump prices with hype, and then disappear with all liquidity.',
        redFlags: ['Anonymous founders', 'Locked withdrawal functions in smart contract code', 'Aggressive social media hype'],
        examples: ['"New Crypto Token launching! 100x gains guaranteed by end of week. Buy now on decentralized exchange."'],
        dosAndDonts: {
          dos: ['Research token audits and developer team credentials', 'Use reputable, licensed exchanges'],
          donts: ['Do not FOMO into unverified tokens']
        }
      },
      {
        id: 'l9-3',
        title: 'Forex Trading Signal Scams',
        explanation: 'Social media groups promising 100% accurate forex trading signals for a monthly subscription fee.',
        redFlags: ['Screenshots of massive luxury profits', 'Pressuring you to deposit funds into obscure broker sites'],
        examples: ['"Join our VIP Forex Signal Group. Guaranteed 95% win rate on currency trades."'],
        dosAndDonts: {
          dos: ['Trade only with SEBI/RBI regulated financial brokers', 'Understand forex market risks'],
          donts: ['Never trust social media signal groups promising guaranteed wins']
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l10-1',
        title: 'The Cloned Friend Account',
        explanation: 'Scammers copy profile photos and names of your friends on social media, message you claiming they are in an emergency and need money urgently.',
        redFlags: ['Messaging from a "new account" saying "My old account got hacked"', 'Asking for money via UPI, gift cards, or crypto'],
        examples: ['"Hey! I am stuck in an emergency and lost my wallet. Can you send ₹10,000 via UPI urgently?"'],
        dosAndDonts: {
          dos: ['Verify via voice call or video call before sending money to anyone', 'Check mutual friends count on the messaging profile'],
          donts: ['Never send money based on chat messages alone']
        }
      },
      {
        id: 'l10-2',
        title: 'Fake Verification Badge Direct Messages',
        explanation: 'Messages claiming to be social media support stating your account will be deleted unless you verify credentials.',
        redFlags: ['Threats of permanent account deletion', 'Links to phishing login forms resembling social networks'],
        examples: ['"Support: Your account violated rules. Click here within 24 hours to verify or your account will be permanently disabled."'],
        dosAndDonts: {
          dos: ['Check official notification settings inside app settings', 'Recognize official communications'],
          donts: ['Never enter passwords on external links sent via DM']
        }
      },
      {
        id: 'l10-3',
        title: 'Fake Job Recommendation DMs',
        explanation: 'Unsolicited direct messages from recruiters offering high-paying part-time roles.',
        redFlags: ['Approaching via direct messages on Instagram or WhatsApp without application'],
        examples: ['"Hello, I found your profile. We have a part-time job paying ₹5,000/day. Message me on Telegram."'],
        dosAndDonts: {
          dos: ['Ignore unsolicited job offers via direct messaging', 'Verify recruitment channels'],
          donts: ['Do not engage with recruiters messaging on random chat apps']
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l11-1',
        title: 'Too-Good-To-Be-True Clearance Sales',
        explanation: 'Ads on social media showcasing brand-name electronics or designer apparel at 90% off clearance prices.',
        redFlags: ['Domain names ending in strange extensions (.shop, .buzz)', 'No physical address or customer service phone number', 'Cash on Delivery not available (prepay only)'],
        examples: ['"Brand-name Smartphone on clearance sale for only ₹1,999! Limited stock available today!"'],
        dosAndDonts: {
          dos: ['Check store reviews on independent consumer forums', 'Use secure payment methods with buyer protection'],
          donts: ['Never buy from unknown sponsored ads offering massive discounts']
        }
      },
      {
        id: 'l11-2',
        title: 'Counterfeit Goods & Bait-and-Switch',
        explanation: 'Receiving cheap plastic items or worthless knock-offs instead of ordered goods, with no recourse for returns.',
        redFlags: ['Extremely low prices', 'Vague contact emails'],
        examples: ['"Ordered professional camera lens, received a plastic toy lens cap after 4 weeks of waiting."'],
        dosAndDonts: {
          dos: ['Shop from established, reputable retailers', 'Check return and refund policies'],
          donts: ['Avoid unverified pop-up e-commerce stores']
        }
      },
      {
        id: 'l11-3',
        title: 'Fake Tracking & Customs Fee SMS',
        explanation: 'SMS claiming an international parcel is held at customs and requiring a small delivery fee payment via link.',
        redFlags: ['Demanding ₹50 customs clearance fee via online payment link'],
        examples: ['"International Parcel held at Customs. Pay ₹50 delivery clearance fee at bit.ly/customs-pay"'],
        dosAndDonts: {
          dos: ['Check tracking inside official postal service apps', 'Verify courier details'],
          donts: ['Never pay customs fees through unverified SMS links']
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
    description: 'Recognize predatory lending apps that steal contact lists and blackmail borrowers.',
    lessonsCount: 3,
    lessons: [
      {
        id: 'l12-1',
        title: 'Predatory Instant Loan Traps',
        explanation: 'Apps promising instant loans with zero documentation, but automatically debit high processing fees, disburse reduced amounts, and charge exorbitant weekly interest.',
        redFlags: ['Demanding access to smartphone contacts, photos, and media storage', 'Extremely short repayment terms (7 days)'],
        examples: ['"Instant ₹10,000 loan credited! Pay back ₹15,000 in 7 days or we message your entire contact list."'],
        dosAndDonts: {
          dos: ['Only borrow from RBI-regulated banks and NBFCs', 'Review app permission requests carefully before installing'],
          donts: ['Never grant loan apps access to your contacts and photo gallery']
        }
      },
      {
        id: 'l12-2',
        title: 'Morphing Photos & Extortion Tactics',
        explanation: 'Predatory loan apps morph user photos into obscene images and send them to family members and colleagues when payments are delayed.',
        redFlags: ['Harassment calls from collection agents using spoofed numbers', 'Threats of defamation'],
        examples: ['"Pay ₹20,000 immediately or we will send your morphed photos to your boss and parents."'],
        dosAndDonts: {
          dos: ['Report cybercrime authorities (1930 / cybercrime.gov.in) immediately', 'Block and document all blackmail evidence'],
          donts: ['Do not succumb to extortion payments; report them']
        }
      },
      {
        id: 'l12-3',
        title: 'Supportive Guidance & Legal Protection',
        explanation: 'If you are facing harassment from illegal loan apps, remember that RBI guidelines strictly prohibit abusive recovery tactics. You are protected.',
        redFlags: ['Threats of police action from illegal collection agents'],
        examples: ['"Illegal loan app agents have no legal standing to harass you. Report them immediately to 1930."'],
        dosAndDonts: {
          dos: ['File a complaint on cybercrime.gov.in or call 1930', 'Inform family members and block abusive numbers'],
          donts: ['Do not isolate yourself or pay blackmailers']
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
    description: 'Handle online blackmail attempts safely and securely without panic, preserving evidence and getting help.',
    lessonsCount: 3,
    lessons: [
      {
        id: 'l13-1',
        title: 'The Webcam Blackmail Trap',
        explanation: 'Scammers befriend victims on video chat platforms, record private moments, and threaten to share them with friends unless paid.',
        redFlags: ['Strangers pushing for video chats on external apps', 'Demanding money transfers via UPI or cryptocurrency'],
        examples: ['"We recorded your video! Send ₹50,000 or we upload it to your social media connections."'],
        dosAndDonts: {
          dos: ['Deactivate accounts, block scammers immediately, and preserve evidence for law enforcement', 'Remember paying scammers never stops blackmail—report to 1930'],
          donts: ['Never engage in compromising video chats with strangers online']
        }
      },
      {
        id: 'l13-2',
        title: 'Supportive Steps & Non-Judgmental Help',
        explanation: 'Experiencing extortion is distressing, but you are not alone. Law enforcement and cyber cells handle these cases confidentially.',
        redFlags: ['Feelings of shame preventing victims from seeking help'],
        examples: ['"Support is available. Call 1930 or visit cybercrime.gov.in for confidential assistance."'],
        dosAndDonts: {
          dos: ['Talk to a trusted person or professional counselor', 'Keep records of all communication and payment demands'],
          donts: ['Do not panic, negotiate, or pay money']
        }
      },
      {
        id: 'l13-3',
        title: 'Preserving Evidence & Reporting',
        explanation: 'How to safely capture screenshots of chats, profile links, transaction IDs, and phone numbers without alerting the perpetrator.',
        redFlags: ['Deleting evidence out of panic'],
        examples: ['"Take screenshots of user IDs, chat timestamps, and UPI handles before blocking."'],
        dosAndDonts: {
          dos: ['Save screenshots and report directly to cybercrime.gov.in', 'Preserve URLs and chat logs'],
          donts: ['Do not delete evidence before filing a report']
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
    description: 'Identify AI-generated audio and video impersonating family members or executives in distress.',
    lessonsCount: 3,
    lessons: [
      {
        id: 'l14-1',
        title: 'The Grandchild in Emergency Voice Call',
        explanation: 'Scammers use AI voice cloning (trained on short clips from social media) to mimic your grandchild claiming they had an accident and need bail money.',
        redFlags: ['Caller sounds panicked and insists on secrecy ("Do not call mom")', 'Asks for money via UPI, gift cards, or wire transfer'],
        examples: ['"Grandma, I had a car crash! I am in police custody. Please wire ₹50,000 for my lawyer right now!"'],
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
        examples: ['"Executive video calls finance team instructing urgent confidential wire transfer to overseas vendor."'],
        dosAndDonts: {
          dos: ['Use multi-person verification protocols for high-value financial transactions', 'Look for visual artifacts'],
          donts: ['Do not authorize wire transfers based on video calls alone without secondary approval']
        }
      },
      {
        id: 'l14-3',
        title: 'Defensive Verification Protocols',
        explanation: 'How to ask verification questions that AI deepfakes cannot answer correctly in real-time.',
        redFlags: ['Callers dodging personal verification questions'],
        examples: ['"Ask the caller: What is the name of our family pet or what did we discuss yesterday?"'],
        dosAndDonts: {
          dos: ['Ask specific shared memory questions', 'Verify through independent callback'],
          donts: ['Do not trust voice or video alone without verification']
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
    lessonsCount: 3,
    lessons: [
      {
        id: 'l15-1',
        title: 'Fake Banking & Utility Apps',
        explanation: 'Apps mimicking official bank apps or government portals placed on app stores or distributed via APK links in SMS.',
        redFlags: ['App publisher name is misspelled or unknown', 'Requesting excessive permissions (Accessibility services, SMS read, contacts)'],
        examples: ['"Download official bank update APK to claim government subsidy."'],
        dosAndDonts: {
          dos: ['Only download apps from official Google Play Store or Apple App Store verified developers', 'Check review counts and developer credentials'],
          donts: ['Never install APK files received via WhatsApp or SMS']
        }
      },
      {
        id: 'l15-2',
        title: 'Malicious Screen Sharing Apps',
        explanation: 'Fraudsters trick users into installing screen sharing tools under the guise of customer support or tax refunds.',
        redFlags: ['Callers instructing you to download unverified remote assistance apps'],
        examples: ['"Install this support app so we can process your income tax refund directly."'],
        dosAndDonts: {
          dos: ['Keep phone operating systems updated', 'Review installed apps periodically'],
          donts: ['Never install remote sharing apps at the behest of callers']
        }
      },
      {
        id: 'l15-3',
        title: 'Spyware & Notification Permission Abuse',
        explanation: 'Apps requesting permission to read notifications, allowing attackers to intercept banking OTP SMS messages.',
        redFlags: ['Apps requesting notification listener permissions without reason'],
        examples: ['"Flashlight app requests permission to read your incoming notifications and SMS."'],
        dosAndDonts: {
          dos: ['Check app permissions in phone settings and revoke unnecessary access', 'Uninstall unused apps'],
          donts: ['Do not grant SMS or notification permissions to utility/entertainment apps']
        }
      }
    ]
  }
];
