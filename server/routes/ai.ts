/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router, type Response } from 'express';
import { demoAiSamples, MAX_AI_ANSWER_CHARS } from '../config/env.ts';
import { verifyAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  evaluateChallengeResponse,
  evaluateScenarioResponse,
  generateDailyChallenge,
  generateProgressInsights,
  generateWeeklyChallenge,
} from '../services/geminiService.ts';

export const aiRouter = Router();

// 2. AI Evaluate Scenario Response (with per-user, per-scenario, per-answer response caching)
aiRouter.post('/evaluate-scenario', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.user?.uid;
  if (!uid) {
    return res.status(401).json({ error: 'Unauthorized: Missing user identity' });
  }

  const { scamType, scenarioPrompt, userAnswer, userCategory, scenarioKey } = req.body;
  if (!scenarioPrompt || !userAnswer) {
    return res.status(400).json({ error: 'Missing scenarioPrompt or userAnswer' });
  }

  const trimmedAnswer = String(userAnswer).trim();
  if (trimmedAnswer.length > MAX_AI_ANSWER_CHARS) {
    return res.status(400).json({ error: `Answer exceeds the ${MAX_AI_ANSWER_CHARS}-character limit.` });
  }

  if (req.user?.isDemo) {
    res.setHeader('X-AI-Mode', 'demo');
    return res.json(demoAiSamples.evaluateScenario);
  }

  const { payload, cacheStatus } = await evaluateScenarioResponse({
    uid,
    scamType,
    scenarioPrompt,
    userAnswer,
    userCategory,
    scenarioKey,
  });
  res.setHeader('X-AI-Cache', cacheStatus);
  return res.json(payload);
});

// 3. AI Generate Daily Challenge (Non-repeating)
aiRouter.post('/generate-daily-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.isDemo) {
    res.setHeader('X-AI-Mode', 'demo');
    return res.json(demoAiSamples.dailyChallenge);
  }

  const {
    completedTopics = [],
    userCategory = 'student',
    seenScenarioKeys = [],
    seenTitles = [],
    preferredDifficulty = 'adaptive',
  } = req.body || {};

  const challenge = await generateDailyChallenge({
    completedTopics,
    userCategory,
    seenScenarioKeys,
    seenTitles,
    preferredDifficulty,
  });
  return res.json(challenge);
});

// 4. AI Generate Multi-Step Weekly Challenge (Non-repeating)
aiRouter.post('/generate-weekly-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.isDemo) {
    res.setHeader('X-AI-Mode', 'demo');
    return res.json(demoAiSamples.weeklyChallenge);
  }

  const {
    completedTopics = [],
    userCategory = 'student',
    seenScenarioKeys = [],
    seenTitles = [],
    weekId = '',
  } = req.body || {};

  const challenge = await generateWeeklyChallenge({
    completedTopics,
    userCategory,
    seenScenarioKeys,
    seenTitles,
    weekId,
  });
  return res.json(challenge);
});

// 5. AI Evaluate Challenge Solution (Daily or Weekly)
aiRouter.post('/evaluate-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.user?.uid;
  if (!uid) {
    return res.status(401).json({ error: 'Unauthorized: Missing user identity' });
  }

  const {
    challengeType = 'daily',
    scenarioKey = '',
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
  if (
    responses.some((r) => r.length > MAX_AI_ANSWER_CHARS) ||
    responses.join(' ').length > MAX_AI_ANSWER_CHARS
  ) {
    return res.status(400).json({ error: `Answer exceeds the ${MAX_AI_ANSWER_CHARS}-character limit.` });
  }

  const normalizedType: 'daily' | 'weekly' = challengeType === 'weekly' ? 'weekly' : 'daily';

  if (req.user?.isDemo) {
    res.setHeader('X-AI-Mode', 'demo');
    return res.json(
      normalizedType === 'weekly'
        ? demoAiSamples.evaluateChallengeWeekly
        : demoAiSamples.evaluateChallengeDaily
    );
  }

  const { payload, cacheStatus } = await evaluateChallengeResponse({
    uid,
    normalizedType,
    scenarioKey,
    scenarioTitle,
    scamType,
    scenarioPrompt,
    redFlags,
    correctAction,
    responses,
    userCategory,
  });
  res.setHeader('X-AI-Cache', cacheStatus);
  return res.json(payload);
});

// 6. AI Progress Insights (Analytics-Driven)
aiRouter.post('/insights', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.user?.uid;
  if (!uid) {
    return res.status(401).json({ error: 'Unauthorized: Missing user identity' });
  }

  if (req.user?.isDemo) {
    res.setHeader('X-AI-Mode', 'demo');
    return res.json(demoAiSamples.insights);
  }

  const {
    userStats = {},
    userCategory = 'student',
    analyticsSummary = {},
    candidateModules = [],
  } = req.body || {};

  const { payload, cacheStatus } = await generateProgressInsights({
    uid,
    userStats,
    userCategory,
    analyticsSummary,
    candidateModules,
  });
  res.setHeader('X-AI-Cache', cacheStatus);
  return res.json(payload);
});
