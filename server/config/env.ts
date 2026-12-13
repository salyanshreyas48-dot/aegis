/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

dotenv.config({ path: path.resolve(rootDir, '.env'), quiet: true });

export const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../firebase-applet-config.json'), 'utf8')
);

export const demoAiSamples = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../data/demo-ai-samples.json'), 'utf8')
);

export const MAX_AI_ANSWER_CHARS = 2000;

export function isDemoBypassAllowed(): boolean {
  if (process.env.ALLOW_DEMO === 'false') return false;
  return true;
}

export function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || '').trim();
}

export function isGeminiKeyPresent(): boolean {
  return getGeminiApiKey().length > 0;
}

// Initialize Firebase Admin safely using modular SDK
export const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId,
    });

// Lazily initialize Gemini AI SDK so missing keys do not emit noisy warnings on boot
// and always reflect the current environment variable.
let cachedAiClient: GoogleGenAI | null = null;
let cachedAiKey = '';

export function getAiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 20_000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}
