# Aegis — Advanced Digital Scam Defense & Cybersecurity Trainer

Aegis is a production-grade, immersive cybersecurity and scam-defense learning platform designed to empower students and senior citizens with practical scam-spotting skills. Powered by advanced AI scenario simulations, structured curriculum modules, real-time weekly leaderboards, and community-driven threat reports, Aegis serves as a personal digital shield.

---

## Key Features

1. **Dual Learning Tracks (Student & Senior Citizen Modes)**:
   - Tailored interfaces with adjustable typography, high contrast, gentle pacing, and age-appropriate scam category emphasis (UPI/bank fraud vs. crypto/social media scams).
2. **Comprehensive Curriculum (15+ Modules)**:
   - Covers Phishing, UPI Fraud, Fake Jobs, Lottery Scams, OTP Fraud, Romance Scams, Fake KYC, Tech Support Pop-ups, Crypto Schemes, Social Impersonation, Fake Shopping, Loan App Fraud, Sextortion, Deepfake Voice Scams, and Malware Apps.
3. **Interactive AI Scenario Trainer**:
   - Practice realistic scam encounters evaluated dynamically by Google Gemini with constructive scoring and instant XP rewards.
4. **Community Defense Feed**:
   - Share real-world scam attempts, read verified community reports, upvote helpful insights, and flag suspicious submissions safely with strict Firestore rules.
5. **Weekly Leaderboards & Challenges**:
   - Compete in weekly defender rankings, maintain active learning streaks, and tackle daily or multi-stage weekly security challenges.
6. **Public Defender Profiles**:
   - View peer defender profiles, badges earned, completed modules, and recent public reports with granular privacy visibility controls.
7. **Professional Visual Design System**:
   - Built with Tailwind CSS, supporting seamless Light and Dark themes, reduced-motion preferences, responsive mobile layouts, and optimized local WebP/SVG vector imagery.

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Vite, Lucide Icons.
- **Backend**: Node.js, Express, TypeScript (`tsx`).
- **Database & Auth**: Firebase Firestore & Firebase Auth with secure rule sets.
- **AI Integration**: `@google/genai` SDK for interactive scam scenario simulations and personalized coaching.

---

## Project Structure

- `server/` — Express API server (`config/`, `middleware/`, `routes/`, `services/`, `data/`, `index.ts`)
- `src/` — React SPA frontend (`config/`, `types/`, `services/`, `hooks/`, `utils/`, `views/`, `components/`)
- `public/images/` — Optimized local WebP and SVG vector illustration assets
- `firestore.rules` — Production-grade Firestore security rules
- `firebase-applet-config.json` — Firebase project configuration
- `package.json` — Scripts and dependency management

---

## Local Development & Scripts

- `npm run dev` — Start full-stack development server on port 3000 (`tsx server.ts`)
- `npm run build` — Compile frontend bundle with Vite (`vite build`)
- `npm run start` — Run production server (`node server.ts`)
- `npm run lint` — Verify TypeScript type safety (`tsc --noEmit`)
