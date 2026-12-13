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

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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

// Initialize Firebase Admin safely using modular SDK
export const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId,
    });

// Initialize Gemini AI SDK
export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    timeout: 20_000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});
