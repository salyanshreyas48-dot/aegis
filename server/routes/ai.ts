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
import { runGeminiDiagnostic } from '../services/geminiClient.ts';
import { sendApiError } from '../utils/apiError.ts';

export const aiRouter = Router();

// Safe server-side diagnostic (logged-in real users only; zero user data, zero API key in output)
aiRouter.get('/diagnostic', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user?.uid || req.user.isDemo) {
    return sendApiError(res, 403, {
      code: 'FORBIDDEN',
      message: 'Signed-in account required to run AI diagnostics.',
      retryAfterSec: null,
    });
  }
  try {
    res.setHeader('Cache-Control', 'no-store');
    const report = await runGeminiDiagnostic();
    console.log(
      '[ai-diagnostic]',
      JSON.stringify({
        keyPresent: report.keyPresent,
        nodeEnv: report.nodeEnv,
        activeModel: report.activeModel,
        fallbackModels: report.fallbackModels,
        listModelsOk: report.listModels.ok,
        listModelsStatus: report.listModels.httpStatus,
        probes: report.configuredModelProbes.map((p) => ({
          model: p.model,
          ok: p.ok,
          httpStatus: p.httpStatus,
          errorCode: p.errorCode,
        })),
      })
    );
    return res.json(report);
  } catch (err: any) {
    console.error('[ai-route-error]', JSON.stringify({ route: 'diagnostic', code: err?.code || 'INTERNAL_ERROR' }));
    return sendApiError(res, 500, {
      code: 'DIAGNOSTIC_FAILED',
      message: 'AI is temporarily unavailable.',
      retryAfterSec: null,
    });
  }
});

function applyFallbackHeaders(res: Response, payload: Record<string, unknown>, operation = 'ai') {
  if (payload.isFallback === true) {
    res.setHeader('X-AI-Fallback', 'true');
    res.setHeader('X-AI-Mode', 'basic');
    res.setHeader('Cache-Control', 'no-store');
    if (typeof payload.retryAfterSec === 'number' && payload.retryAfterSec > 0) {
      res.setHeader('Retry-After', String(Math.ceil(payload.retryAfterSec)));
    }
    console.warn(
      '[aegis-ai-fallback]',
      JSON.stringify({
        operation,
        code: typeof payload.code === 'string' ? payload.code : 'UNKNOWN',
        retryAfterSec: typeof payload.retryAfterSec === 'number' ? payload.retryAfterSec : null,
      })
    );
  }
}

// 2. AI Evaluate Scenario Response (with per-user, per-scenario, per-answer response caching for genuine AI responses only)
aiRouter.post('/evaluate-scenario', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.user?.uid;
    if (!uid) {
      return sendApiError(res, 401, {
        code: 'UNAUTHORIZED',
        message: 'Please sign in again to continue.',
        retryAfterSec: null,
      });
    }

    const { scamType, scenarioPrompt, userAnswer, userCategory, scenarioKey } = req.body || {};
    if (!scenarioPrompt || !userAnswer) {
      return sendApiError(res, 400, {
        code: 'VALIDATION_ERROR',
        message: 'Please enter a response before submitting.',
        retryAfterSec: null,
      });
    }

    const trimmedAnswer = String(userAnswer).trim();
    if (trimmedAnswer.length < 15) {
      return sendApiError(res, 400, {
        code: 'VALIDATION_ERROR',
        message: 'Please write at least 15 characters explaining your safety actions.',
        retryAfterSec: null,
      });
    }
    if (trimmedAnswer.length > MAX_AI_ANSWER_CHARS) {
      return sendApiError(res, 400, {
        code: 'VALIDATION_ERROR',
        message: `Answer exceeds the ${MAX_AI_ANSWER_CHARS}-character limit.`,
        retryAfterSec: null,
      });
    }

    if (req.user?.isDemo) {
      res.setHeader('X-AI-Mode', 'demo');
      return res.json(demoAiSamples.evaluateScenario);
    }

    const { payload, cacheStatus } = await evaluateScenarioResponse({
      uid,
      scamType,
      scenarioPrompt,
      userAnswer: trimmedAnswer,
      userCategory,
      scenarioKey,
    });
    res.setHeader('X-AI-Cache', payload.isFallback ? 'BYPASS' : cacheStatus);
    applyFallbackHeaders(res, payload, 'evaluate-scenario');
    return res.json(payload);
  } catch (err: any) {
    console.error('[ai-route-error]', JSON.stringify({ route: 'evaluate-scenario', code: err?.code || 'INTERNAL_ERROR' }));
    return sendApiError(res, 503, {
      code: 'AI_UNAVAILABLE',
      message: 'The AI coach is busy right now. Please try again in 30s.',
      retryAfterSec: 30,
    });
  }
});

// 3. AI Generate Daily Challenge (Non-repeating)
aiRouter.post('/generate-daily-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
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
    applyFallbackHeaders(res, challenge, 'generate-daily-challenge');
    return res.json(challenge);
  } catch (err: any) {
    console.error('[ai-route-error]', JSON.stringify({ route: 'generate-daily-challenge', code: err?.code || 'INTERNAL_ERROR' }));
    return sendApiError(res, 503, {
      code: 'AI_UNAVAILABLE',
      message: 'Unable to load a challenge right now. Please try again in 30s.',
      retryAfterSec: 30,
    });
  }
});

// 4. AI Generate Multi-Step Weekly Challenge (Non-repeating)
aiRouter.post('/generate-weekly-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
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
    applyFallbackHeaders(res, challenge, 'generate-weekly-challenge');
    return res.json(challenge);
  } catch (err: any) {
    console.error('[ai-route-error]', JSON.stringify({ route: 'generate-weekly-challenge', code: err?.code || 'INTERNAL_ERROR' }));
    return sendApiError(res, 503, {
      code: 'AI_UNAVAILABLE',
      message: 'Unable to load the weekend challenge right now. Please try again in 30s.',
      retryAfterSec: 30,
    });
  }
});

// 5. AI Evaluate Challenge Solution (Daily or Weekly)
aiRouter.post('/evaluate-challenge', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.user?.uid;
    if (!uid) {
      return sendApiError(res, 401, {
        code: 'UNAUTHORIZED',
        message: 'Please sign in again to continue.',
        retryAfterSec: null,
      });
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
      return sendApiError(res, 400, {
        code: 'VALIDATION_ERROR',
        message: 'Please write at least 15 characters explaining your defense actions.',
        retryAfterSec: null,
      });
    }
    if (
      responses.some((r) => r.length > MAX_AI_ANSWER_CHARS) ||
      responses.join(' ').length > MAX_AI_ANSWER_CHARS
    ) {
      return sendApiError(res, 400, {
        code: 'VALIDATION_ERROR',
        message: `Answer exceeds the ${MAX_AI_ANSWER_CHARS}-character limit.`,
        retryAfterSec: null,
      });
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
    res.setHeader('X-AI-Cache', payload.isFallback ? 'BYPASS' : cacheStatus);
    applyFallbackHeaders(res, payload, 'evaluate-challenge');
    return res.json(payload);
  } catch (err: any) {
    console.error('[ai-route-error]', JSON.stringify({ route: 'evaluate-challenge', code: err?.code || 'INTERNAL_ERROR' }));
    return sendApiError(res, 503, {
      code: 'AI_UNAVAILABLE',
      message: 'The AI coach is busy right now. Please try again in 30s.',
      retryAfterSec: 30,
    });
  }
});

// 6. AI Progress Insights (Analytics-Driven)
aiRouter.post('/insights', verifyAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.user?.uid;
    if (!uid) {
      return sendApiError(res, 401, {
        code: 'UNAUTHORIZED',
        message: 'Please sign in again to continue.',
        retryAfterSec: null,
      });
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
    res.setHeader('X-AI-Cache', payload.isFallback ? 'BYPASS' : cacheStatus);
    applyFallbackHeaders(res, payload, 'insights');
    return res.json(payload);
  } catch (err: any) {
    console.error('[ai-route-error]', JSON.stringify({ route: 'insights', code: err?.code || 'INTERNAL_ERROR' }));
    return sendApiError(res, 503, {
      code: 'AI_UNAVAILABLE',
      message: 'Unable to refresh progress insights right now. Please try again in 30s.',
      retryAfterSec: 30,
    });
  }
});
