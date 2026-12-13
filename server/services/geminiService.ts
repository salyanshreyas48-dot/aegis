/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Type } from '@google/genai';
import {
  getCachedAiPayload,
  hashAiValue,
  makeAiCacheKey,
  setCachedAiPayload,
} from './aiCache.ts';
import {
  evaluateChallengeDeterministically,
  evaluateWithBasicRubric,
  pickUnseenDailyScenario,
  pickUnseenWeeklyScenario,
} from '../data/challenges.ts';
import { callGeminiWithResilience } from './geminiClient.ts';

export function extractJsonObject(raw: string): any {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}');
}

export async function evaluateScenarioResponse(params: {
  uid: string;
  scamType?: string;
  scenarioPrompt: string;
  userAnswer: string;
  userCategory?: string;
  scenarioKey?: string;
}): Promise<{ payload: Record<string, unknown>; cacheStatus: 'HIT' | 'MISS' }> {
  const { uid, scamType, scenarioPrompt, userAnswer, userCategory, scenarioKey } = params;

  const normalizedCategory = userCategory === 'senior' ? 'senior' : 'student';
  const resolvedScenarioKey =
    String(scenarioKey || '').trim() ||
    `${String(scamType || 'scenario').trim()}:${hashAiValue(String(scenarioPrompt))}`;
  const normalizedAnswer = String(userAnswer).trim().replace(/\s+/g, ' ').toLowerCase();
  const answerHash = hashAiValue(normalizedAnswer);
  const cacheKey = `evaluate-scenario:${uid}:${resolvedScenarioKey}:${normalizedCategory}:${answerHash}`;

  const cached = getCachedAiPayload<Record<string, unknown>>(cacheKey);
  if (cached && cached.isFallback !== true) {
    return { payload: cached, cacheStatus: 'HIT' };
  }

  const buildFallback = (retryAfterSec: number, code: string) => {
    const rubricEval = evaluateWithBasicRubric({
      challengeType: 'scenario',
      scamType,
      userResponses: [userAnswer],
    });
    return {
      ...rubricEval,
      isFallback: true,
      feedbackMode: 'basic',
      code,
      retryAfterSec,
    };
  };

  const systemInstruction = `You are Aegis, an expert digital safety educator training ${
    userCategory === 'senior' ? 'senior citizens' : 'students'
  } against online scams.
Analyze the user's response to the scam scenario.
Provide your evaluation in strict JSON format matching this schema:
{
  "score": number (0 to 100),
  "whatTheyDidRight": "string summarizing correct actions",
  "whatToImprove": "string highlighting risks or missed red flags",
  "feedback": "encouraging, clear, empathetic feedback tailored to ${
    userCategory === 'senior' ? 'seniors with gentle clear guidance' : 'students with sharp practical insights'
  }",
  "xpAwarded": number (40 to 150)
}`;

  const prompt = `Scam Type: ${scamType}
Scenario: ${scenarioPrompt}
User's Response: ${userAnswer}`;

  const callResult = await callGeminiWithResilience({
    operation: 'evaluateScenario',
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.INTEGER },
          whatTheyDidRight: { type: Type.STRING },
          whatToImprove: { type: Type.STRING },
          feedback: { type: Type.STRING },
          xpAwarded: { type: Type.INTEGER },
        },
        required: ['score', 'whatTheyDidRight', 'whatToImprove', 'feedback', 'xpAwarded'],
      },
    },
  });

  if (!callResult.ok) {
    return {
      payload: buildFallback(callResult.retryAfterSec, callResult.code),
      cacheStatus: 'MISS',
    };
  }

  try {
    const parsed = extractJsonObject(callResult.response.text || '{}');
    if (
      typeof parsed.score !== 'number' &&
      !parsed.feedback &&
      !parsed.whatTheyDidRight
    ) {
      throw new Error('Malformed evaluation JSON');
    }
    const clampedScore = Math.min(100, Math.max(0, Math.round(Number(parsed.score ?? 75))));
    const clampedXp = Math.min(150, Math.max(1, Math.round(Number(parsed.xpAwarded ?? 90))));
    const result = {
      score: clampedScore,
      whatTheyDidRight: String(parsed.whatTheyDidRight || '').trim() || 'You reviewed the scenario carefully.',
      whatToImprove:
        String(parsed.whatToImprove || '').trim() ||
        'Always verify unexpected requests through official channels.',
      feedback: String(parsed.feedback || '').trim() || 'Good work practicing your scam defense.',
      xpAwarded: clampedXp,
      isFallback: false,
      feedbackMode: 'ai',
    };
    setCachedAiPayload(cacheKey, result);
    return { payload: result, cacheStatus: 'MISS' };
  } catch {
    console.warn('[gemini-resilience]', JSON.stringify({ operation: 'evaluateScenario', code: 'AI_BAD_RESPONSE', phase: 'give_up' }));
    return {
      payload: buildFallback(30, 'AI_BAD_RESPONSE'),
      cacheStatus: 'MISS',
    };
  }
}

export async function generateDailyChallenge(params: {
  completedTopics?: string[];
  userCategory?: string;
  seenScenarioKeys?: string[];
  seenTitles?: string[];
  preferredDifficulty?: string;
}) {
  const {
    completedTopics = [],
    userCategory = 'student',
    seenScenarioKeys = [],
    seenTitles = [],
    preferredDifficulty = 'adaptive',
  } = params;

  const fallbackBase = pickUnseenDailyScenario(
    Array.isArray(completedTopics) ? completedTopics : [],
    Array.isArray(seenScenarioKeys) ? seenScenarioKeys : [],
    Array.isArray(seenTitles) ? seenTitles : []
  );

  const buildFallback = (retryAfterSec: number, code: string) => ({
    ...fallbackBase,
    isFallback: true,
    feedbackMode: 'basic',
    code,
    retryAfterSec,
  });

  const systemInstruction = `You are Aegis AI, a digital safety educator creating a realistic daily scam defense challenge for a ${
    userCategory === 'senior'
      ? 'senior citizen (clear, respectful, everyday scenarios)'
      : 'student (campus, jobs, shopping, social, digital payments)'
  }.
Difficulty preference: ${preferredDifficulty}.
Completed topics context: ${JSON.stringify(completedTopics)}.
CRITICAL ANTI-REPEAT RULE: Do NOT reuse or closely mimic ANY of these previously seen scenario titles or keys:
Seen Titles: ${JSON.stringify(seenTitles)}
Seen Keys: ${JSON.stringify(seenScenarioKeys)}
Create a completely fresh, realistic scenario with a unique title and unique hook.`;

  const callResult = await callGeminiWithResilience({
    operation: 'generateDailyChallenge',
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
        required: [
          'scenarioKey',
          'title',
          'scamType',
          'channel',
          'senderLabel',
          'description',
          'messageContent',
          'redFlags',
          'correctAction',
        ],
      },
    },
  });

  if (!callResult.ok) {
    return buildFallback(callResult.retryAfterSec, callResult.code);
  }

  try {
    const parsed = extractJsonObject(callResult.response.text || '{}');
    const seenTitleSet = new Set((seenTitles as string[]).map((t) => String(t).toLowerCase().trim()));
    const seenKeySet = new Set((seenScenarioKeys as string[]).map((k) => String(k).toLowerCase().trim()));
    const normalizedTitle = String(parsed.title || '').toLowerCase().trim();
    const normalizedKey = String(parsed.scenarioKey || '').toLowerCase().trim();

    if (
      !parsed.title ||
      !parsed.messageContent ||
      seenTitleSet.has(normalizedTitle) ||
      seenKeySet.has(normalizedKey)
    ) {
      return buildFallback(15, 'AI_DUPLICATE_FALLBACK');
    }

    return {
      scenarioKey: parsed.scenarioKey || `daily-${Date.now()}`,
      scamType: parsed.scamType || 'phishing',
      channel: parsed.channel || 'SMS',
      senderLabel: parsed.senderLabel || 'Unknown Sender',
      title: parsed.title,
      description: parsed.description || 'Analyze this suspicious communication carefully.',
      messageContent: parsed.messageContent,
      redFlags:
        Array.isArray(parsed.redFlags) && parsed.redFlags.length > 0
          ? parsed.redFlags
          : ['Suspicious urgency', 'Unverified source'],
      correctAction:
        parsed.correctAction || 'Verify through official channels and never share sensitive credentials.',
      difficulty: parsed.difficulty || 'Intermediate',
      maxXp: 150,
      isFallback: false,
      feedbackMode: 'ai',
    };
  } catch {
    console.warn('[gemini-resilience]', JSON.stringify({ operation: 'generateDailyChallenge', code: 'AI_BAD_RESPONSE', phase: 'give_up' }));
    return buildFallback(30, 'AI_BAD_RESPONSE');
  }
}

export async function generateWeeklyChallenge(params: {
  completedTopics?: string[];
  userCategory?: string;
  seenScenarioKeys?: string[];
  seenTitles?: string[];
  weekId?: string;
}) {
  const {
    completedTopics = [],
    userCategory = 'student',
    seenScenarioKeys = [],
    seenTitles = [],
    weekId = '',
  } = params;

  const fallbackBase = pickUnseenWeeklyScenario(
    Array.isArray(seenScenarioKeys) ? seenScenarioKeys : [],
    Array.isArray(seenTitles) ? seenTitles : []
  );

  const buildFallback = (retryAfterSec: number, code: string) => ({
    ...fallbackBase,
    isFallback: true,
    feedbackMode: 'basic',
    code,
    retryAfterSec,
  });

  const systemInstruction = `You are Aegis AI, designing a 3-stage Weekend Grand Scam Defense challenge (up to 500 bonus XP) for a ${
    userCategory === 'senior' ? 'senior citizen' : 'student'
  } for week ${weekId}.
Synthesize topics studied this week: ${JSON.stringify(completedTopics)}.
CRITICAL ANTI-REPEAT RULE: Do NOT repeat ANY of these seen titles or keys:
Seen Titles: ${JSON.stringify(seenTitles)}
Seen Keys: ${JSON.stringify(seenScenarioKeys)}
Design 3 connected escalation stages (Stage 1: Initial Lure, Stage 2: Escalation, Stage 3: Financial/Credential Extraction).`;

  const callResult = await callGeminiWithResilience({
    operation: 'generateWeeklyChallenge',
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

  if (!callResult.ok) {
    return buildFallback(callResult.retryAfterSec, callResult.code);
  }

  try {
    const parsed = extractJsonObject(callResult.response.text || '{}');
    const seenTitleSet = new Set((seenTitles as string[]).map((t) => String(t).toLowerCase().trim()));
    const seenKeySet = new Set((seenScenarioKeys as string[]).map((k) => String(k).toLowerCase().trim()));

    if (
      !parsed.title ||
      !Array.isArray(parsed.steps) ||
      parsed.steps.length < 2 ||
      seenTitleSet.has(String(parsed.title).toLowerCase().trim()) ||
      seenKeySet.has(String(parsed.scenarioKey || '').toLowerCase().trim())
    ) {
      return buildFallback(15, 'AI_DUPLICATE_FALLBACK');
    }

    return {
      scenarioKey: parsed.scenarioKey || `weekly-${weekId || Date.now()}`,
      title: parsed.title,
      scamType: parsed.scamType || 'phishing',
      description: parsed.description || 'Multi-stage weekend scam defense simulation.',
      topicsCovered:
        Array.isArray(parsed.topicsCovered) && parsed.topicsCovered.length > 0
          ? parsed.topicsCovered
          : ['Phishing', 'Verification'],
      steps: parsed.steps.slice(0, 3),
      redFlags:
        Array.isArray(parsed.redFlags) && parsed.redFlags.length > 0
          ? parsed.redFlags
          : ['Escalating urgency', 'Unverified verification request'],
      correctAction:
        parsed.correctAction ||
        'Stop contact, verify via official channels, and never share OTPs or transfer money.',
      maxXp: 500,
      isFallback: false,
      feedbackMode: 'ai',
    };
  } catch {
    console.warn('[gemini-resilience]', JSON.stringify({ operation: 'generateWeeklyChallenge', code: 'AI_BAD_RESPONSE', phase: 'give_up' }));
    return buildFallback(30, 'AI_BAD_RESPONSE');
  }
}

export async function evaluateChallengeResponse(params: {
  uid: string;
  normalizedType: 'daily' | 'weekly';
  scenarioKey?: string;
  scenarioTitle?: string;
  scamType?: string;
  scenarioPrompt?: string;
  redFlags?: string[];
  correctAction?: string;
  responses: string[];
  userCategory?: string;
}): Promise<{ payload: Record<string, unknown>; cacheStatus: 'HIT' | 'MISS' }> {
  const {
    uid,
    normalizedType,
    scenarioKey = '',
    scenarioTitle = 'Security Challenge',
    scamType = 'phishing',
    scenarioPrompt = '',
    redFlags = [],
    correctAction = '',
    responses,
    userCategory = 'student',
  } = params;

  const normalizedCategory = userCategory === 'senior' ? 'senior' : 'student';
  const maxXp = normalizedType === 'weekly' ? 500 : 150;
  const minXp = normalizedType === 'weekly' ? 200 : 60;

  const resolvedScenarioKey =
    String(scenarioKey || '').trim() ||
    `${normalizedType}:${String(scamType || 'phishing').trim()}:${hashAiValue(`${scenarioTitle}:${scenarioPrompt}`)}`;
  const normalizedResponses = responses.map((r) => r.toLowerCase().replace(/\s+/g, ' '));
  const answerHash = hashAiValue(normalizedResponses);
  const evalCacheKey = `evaluate-challenge:${uid}:${resolvedScenarioKey}:${normalizedCategory}:${answerHash}`;
  const cachedEval = getCachedAiPayload<Record<string, unknown>>(evalCacheKey);
  if (cachedEval && cachedEval.isFallback !== true) {
    return { payload: cachedEval, cacheStatus: 'HIT' };
  }

  const deterministicFallback = evaluateChallengeDeterministically({
    challengeType: normalizedType,
    scamType,
    userResponses: responses,
    redFlags: Array.isArray(redFlags) ? redFlags : [],
    correctAction: String(correctAction || ''),
  });

  const buildFallback = (retryAfterSec: number, code: string) => ({
    ...deterministicFallback,
    isFallback: true,
    feedbackMode: 'basic',
    code,
    retryAfterSec,
  });

  const systemInstruction = `You are Aegis, evaluating a ${
    userCategory === 'senior' ? 'senior citizen' : 'student'
  } user's response to a ${normalizedType} scam defense challenge.
Score their response fairly from 0 to 100 based on whether they identified red flags, avoided unsafe actions, and verified via official channels.
Award XP between ${minXp} and ${maxXp} proportional to quality.`;

  const prompt = `Challenge Title: ${scenarioTitle} (${scamType})
Scenario Details: ${scenarioPrompt}
Expected Red Flags: ${JSON.stringify(redFlags)}
Recommended Safe Action: ${correctAction}
User's Submitted Response(s): ${JSON.stringify(responses)}`;

  const callResult = await callGeminiWithResilience({
    operation: 'evaluateChallenge',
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
        required: [
          'score',
          'xpAwarded',
          'whatTheyDidRight',
          'whatToImprove',
          'redFlagsCaught',
          'missedRedFlags',
          'feedback',
        ],
      },
    },
  });

  if (!callResult.ok) {
    return {
      payload: buildFallback(callResult.retryAfterSec, callResult.code),
      cacheStatus: 'MISS',
    };
  }

  try {
    const parsed = extractJsonObject(callResult.response.text || '{}');
    if (typeof parsed.score !== 'number' && !parsed.feedback) {
      throw new Error('Malformed challenge evaluation JSON');
    }
    const clampedScore = Math.min(100, Math.max(25, Math.round(Number(parsed.score ?? deterministicFallback.score))));
    const clampedXp = Math.min(
      maxXp,
      Math.max(minXp, Math.round(Number(parsed.xpAwarded ?? Math.round(minXp + ((maxXp - minXp) * clampedScore) / 100))))
    );

    const payload = {
      score: clampedScore,
      xpAwarded: clampedXp,
      whatTheyDidRight: parsed.whatTheyDidRight || deterministicFallback.whatTheyDidRight,
      whatToImprove: parsed.whatToImprove || deterministicFallback.whatToImprove,
      redFlagsCaught: Array.isArray(parsed.redFlagsCaught)
        ? parsed.redFlagsCaught
        : deterministicFallback.redFlagsCaught,
      missedRedFlags: Array.isArray(parsed.missedRedFlags)
        ? parsed.missedRedFlags
        : deterministicFallback.missedRedFlags,
      feedback: parsed.feedback || deterministicFallback.feedback,
      isFallback: false,
      feedbackMode: 'ai',
    };
    setCachedAiPayload(evalCacheKey, payload);
    return { payload, cacheStatus: 'MISS' };
  } catch {
    console.warn('[gemini-resilience]', JSON.stringify({ operation: 'evaluateChallenge', code: 'AI_BAD_RESPONSE', phase: 'give_up' }));
    return {
      payload: buildFallback(30, 'AI_BAD_RESPONSE'),
      cacheStatus: 'MISS',
    };
  }
}

export async function generateProgressInsights(params: {
  uid: string;
  userStats?: Record<string, any>;
  userCategory?: string;
  analyticsSummary?: Record<string, any>;
  candidateModules?: Array<{ id: string; title: string; scamType?: string }>;
}): Promise<{ payload: Record<string, unknown>; cacheStatus: 'HIT' | 'MISS' }> {
  const {
    uid,
    userStats = {},
    userCategory = 'student',
    analyticsSummary = {},
    candidateModules = [],
  } = params;

  const modulesPool: Array<{ id: string; title: string; scamType?: string }> = Array.isArray(candidateModules)
    ? candidateModules
    : [];

  const buildDataDrivenFallback = (retryAfterSec?: number, code?: string) => {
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
      isFallback: true,
      feedbackMode: 'basic',
      ...(code ? { code } : {}),
      ...(retryAfterSec ? { retryAfterSec } : {}),
    };
  };

  const insightsCacheKey = makeAiCacheKey(`insights:${uid}`, {
    uid,
    userCategory: userCategory === 'senior' ? 'senior' : 'student',
    userStats,
    analyticsSummary,
    candidateIds: modulesPool.map((m) => m.id),
  });
  const cachedInsights = getCachedAiPayload<Record<string, unknown>>(insightsCacheKey);
  if (cachedInsights && cachedInsights.isFallback !== true) {
    return { payload: cachedInsights, cacheStatus: 'HIT' };
  }

  const systemInstruction = `You are Aegis Progress Intelligence analyzing real learning logs for a ${
    userCategory === 'senior' ? 'senior citizen (clear, encouraging, practical)' : 'student (concise, tactical)'
  }.
Analyze the user's real activity metrics, strong topics, weak topics, average scenario score, and time spent.
Recommend 2 to 3 specific next modules STRICTLY from the provided Candidate Modules list (using exact moduleId and title).`;

  const prompt = `User Stats: ${JSON.stringify(userStats)}
Analytics Summary from Activity Log: ${JSON.stringify(analyticsSummary)}
Candidate Next Modules: ${JSON.stringify(modulesPool.slice(0, 8))}`;

  const callResult = await callGeminiWithResilience({
    operation: 'generateProgressInsights',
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

  if (!callResult.ok) {
    return {
      payload: buildDataDrivenFallback(callResult.retryAfterSec, callResult.code),
      cacheStatus: 'MISS',
    };
  }

  try {
    const parsed = extractJsonObject(callResult.response.text || '{}');
    const ruleBase = buildDataDrivenFallback();
    const validRecs =
      Array.isArray(parsed.recommendedModules) && parsed.recommendedModules.length > 0
        ? parsed.recommendedModules.slice(0, 3)
        : ruleBase.recommendedModules;

    if (!Array.isArray(parsed.insights) || parsed.insights.length === 0) {
      throw new Error('Malformed insights JSON');
    }

    const payload = {
      insights: parsed.insights.slice(0, 3),
      strengthsSummary: parsed.strengthsSummary || ruleBase.strengthsSummary,
      focusSummary: parsed.focusSummary || ruleBase.focusSummary,
      recommendedModule: parsed.recommendedModule || validRecs[0]?.title || ruleBase.recommendedModule,
      recommendedModules: validRecs,
      isFallback: false,
      feedbackMode: 'ai',
    };
    setCachedAiPayload(insightsCacheKey, payload);
    return { payload, cacheStatus: 'MISS' };
  } catch {
    console.warn('[gemini-resilience]', JSON.stringify({ operation: 'generateProgressInsights', code: 'AI_BAD_RESPONSE', phase: 'give_up' }));
    return {
      payload: buildDataDrivenFallback(30, 'AI_BAD_RESPONSE'),
      cacheStatus: 'MISS',
    };
  }
}
