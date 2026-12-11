# Aegis — Digital Scam Defense Trainer

Aegis is an interactive digital safety and scam-defense learning platform tailored for students and senior citizens, featuring guided curriculum modules, daily and multi-stage weekly scenario challenges, weekly leaderboards, progress analytics, and personalized AI feedback.

## Project Structure

- `server/` — Express backend (`config/`, `middleware/`, `routes/`, `services/`, `data/`, `index.ts`)
- `src/` — React + TypeScript + Tailwind CSS frontend (`config/`, `types/`, `services/`, `hooks/`, `utils/`, `views/`, `components/`)
- `docs/` — Documentation and screenshots
- `firestore.rules` — Firestore security rules
- `firebase-applet-config.json` — Firebase project configuration
- `.env.example` — Environment variable template

## Environment Variables

Copy `.env.example` and configure as needed:

- `GEMINI_API_KEY` — Server-side Google Gemini API key
- `FIREBASE_PROJECT_ID` — Optional override for Firebase Admin project ID
- `ALLOW_DEMO` — Set to `true` to enable Demo Guest mode (`false` by default in production)

## Scripts

- `npm run dev` — Start development server on port 3000 (`tsx server.ts`)
- `npm run build` — Build frontend bundle with Vite
- `npm run start` — Start production server (`node server.ts`)
- `npm run lint` — Type-check with `tsc --noEmit`
