/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ApiErrorShape {
  code: string;
  message: string;
  retryAfterSec: number | null;
}

export class ApiClientError extends Error {
  code: string;
  retryAfterSec: number | null;
  status: number;

  constructor(params: { code: string; message: string; retryAfterSec: number | null; status: number }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.code = params.code;
    this.retryAfterSec = params.retryAfterSec;
    this.status = params.status;
  }
}

export function isAiConfigErrorCode(code?: string | null): boolean {
  return (
    code === 'AI_NOT_CONFIGURED' ||
    code === 'AI_CONFIG_ERROR' ||
    code === 'AI_MODEL_NOT_FOUND'
  );
}

export function formatAiBusyMessage(
  kind: 'evaluation' | 'scenario' | 'insights',
  retryAfterSec?: number | null,
  code?: string | null
): string {
  if (isAiConfigErrorCode(code)) {
    if (kind === 'scenario') {
      return "AI is temporarily unavailable. Here's a backup scenario for now.";
    }
    if (kind === 'insights') {
      return "AI is temporarily unavailable. Here's a rule-based summary from your stats.";
    }
    return "AI is temporarily unavailable. Here's basic feedback for now.";
  }

  const waitSec = typeof retryAfterSec === 'number' && retryAfterSec > 0 ? Math.ceil(retryAfterSec) : 30;
  if (kind === 'scenario') {
    return `The AI coach is busy. Here's a backup scenario, or try again in ${waitSec}s.`;
  }
  if (kind === 'insights') {
    return `The AI coach is busy. Here's a rule-based summary from your stats, or try again in ${waitSec}s.`;
  }
  return `The AI coach is busy. Here's basic feedback, or try again in ${waitSec}s.`;
}

export function getFriendlyErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again in a moment.'
): string {
  if (err instanceof ApiClientError) {
    return err.message || fallback;
  }
  if (err && typeof err === 'object') {
    const anyErr = err as Record<string, any>;
    if (anyErr.name === 'AbortError' || anyErr.code === 'NETWORK_TIMEOUT') {
      return 'The request took too long. Please try again in 30s.';
    }
    const rawCode = typeof anyErr.code === 'string' ? anyErr.code.toLowerCase() : '';
    const rawMsg = typeof anyErr.message === 'string' ? anyErr.message.trim() : '';
    if (
      rawCode === 'unavailable' ||
      rawCode.endsWith('/unavailable') ||
      /client is offline|failed to get document|code=unavailable|could not reach cloud firestore/i.test(rawMsg)
    ) {
      return 'You appear to be offline or unable to reach the database. Check your connection and try Retry.';
    }
    const isTechnical =
      !rawMsg ||
      rawMsg.length > 220 ||
      /failed to fetch|networkerror|load failed|firebase|firestore|permission|stack|typeerror|syntaxerror|unexpected token|<!doctype|<html|\b(500|502|503|504|401|403|404)\b/i.test(
        rawMsg
      );
    if (!isTechnical) {
      return rawMsg;
    }
    if (/failed to fetch|networkerror|load failed|offline/i.test(rawMsg)) {
      return 'Could not reach the server. Check your connection and try again.';
    }
  }
  return fallback;
}

function parseRetryAfterHeader(res: Response): number | null {
  const raw = res.headers.get('Retry-After');
  if (!raw) return null;
  const num = Number(raw.trim());
  if (Number.isFinite(num) && num > 0) {
    return Math.min(300, Math.ceil(num));
  }
  const dateMs = Date.parse(raw);
  if (!Number.isNaN(dateMs)) {
    const delta = Math.ceil((dateMs - Date.now()) / 1000);
    if (delta > 0) return Math.min(300, delta);
  }
  return null;
}

export async function parseApiErrorResponse(
  res: Response,
  defaultMessage = 'The AI coach is busy right now. Please try again in 30s.'
): Promise<ApiClientError> {
  const headerRetry = parseRetryAfterHeader(res);
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  const retryAfterSec =
    typeof body?.retryAfterSec === 'number' && body.retryAfterSec > 0
      ? Math.ceil(body.retryAfterSec)
      : headerRetry;

  const code = typeof body?.code === 'string' && body.code ? body.code : `HTTP_${res.status}`;
  let message =
    typeof body?.message === 'string' && body.message.trim()
      ? body.message.trim()
      : typeof body?.error === 'string' && body.error.trim()
      ? body.error.trim()
      : defaultMessage;

  if (isAiConfigErrorCode(code)) {
    message = 'AI is temporarily unavailable.';
  } else if (res.status === 429 && retryAfterSec) {
    message = `The AI coach is busy right now. Please try again in ${retryAfterSec}s.`;
  } else if (res.status >= 500 && !body?.message) {
    message = retryAfterSec
      ? `AI is temporarily unavailable. Please try again in ${retryAfterSec}s.`
      : defaultMessage;
  }

  return new ApiClientError({
    code,
    message,
    retryAfterSec: retryAfterSec ?? null,
    status: res.status,
  });
}

export async function authorizedFetch(
  url: string,
  activeUser: any,
  options: RequestInit = {},
  timeoutMs = 95_000
): Promise<Response> {
  const getToken = async (forceRefresh = false) =>
    activeUser.uid.startsWith('demo-') ? 'demo-token-123' : await activeUser.getIdToken(forceRefresh);

  const fetchWithTimeout = async (token: string) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    if (options.signal) {
      if (options.signal.aborted) {
        controller.abort();
      } else {
        options.signal.addEventListener('abort', () => controller.abort(), { once: true });
      }
    }
    try {
      return await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new ApiClientError({
          code: 'NETWORK_TIMEOUT',
          message: 'The request timed out. Please try again in a moment.',
          retryAfterSec: 15,
          status: 504,
        });
      }
      throw new ApiClientError({
        code: 'NETWORK_ERROR',
        message: 'Could not reach the server. Check your connection and try again.',
        retryAfterSec: 15,
        status: 0,
      });
    } finally {
      window.clearTimeout(timer);
    }
  };

  let token = await getToken(false);
  let res = await fetchWithTimeout(token);

  if (res.status === 401 && !activeUser.uid.startsWith('demo-')) {
    token = await getToken(true);
    res = await fetchWithTimeout(token);
  }

  return res;
}

export async function fetchModulesCatalog(activeUser: any): Promise<any[]> {
  const res = await authorizedFetch('/api/modules', activeUser);
  if (!res.ok) {
    throw await parseApiErrorResponse(res, 'Unable to verify your learning session right now. Please retry.');
  }
  const modData = await res.json();
  return Array.isArray(modData) ? modData : [];
}

export async function evaluateScenarioApi(
  activeUser: any,
  payload: {
    scamType: string;
    scenarioPrompt: string;
    userAnswer: string;
    scenarioKey?: string;
    userCategory: 'student' | 'senior';
  }
): Promise<any> {
  const res = await authorizedFetch('/api/ai/evaluate-scenario', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw await parseApiErrorResponse(res, 'The AI coach is busy right now. Please try again in 30s.');
  }
  return await res.json();
}

export async function generateDailyChallengeApi(
  activeUser: any,
  payload: {
    completedTopics: string[];
    userCategory: 'student' | 'senior';
    seenScenarioKeys: string[];
    seenTitles: string[];
    preferredDifficulty: string;
  }
): Promise<any> {
  const res = await authorizedFetch('/api/ai/generate-daily-challenge', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw await parseApiErrorResponse(res, "Unable to load today's challenge right now. Please try again.");
  }
  return await res.json();
}

export async function generateWeeklyChallengeApi(
  activeUser: any,
  payload: {
    completedTopics: string[];
    userCategory: 'student' | 'senior';
    seenScenarioKeys: string[];
    seenTitles: string[];
    weekId: string;
  }
): Promise<any> {
  const res = await authorizedFetch('/api/ai/generate-weekly-challenge', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw await parseApiErrorResponse(res, 'Unable to load the weekend challenge right now. Please try again.');
  }
  return await res.json();
}

export async function evaluateChallengeApi(
  activeUser: any,
  payload: {
    challengeType: 'daily' | 'weekly';
    scenarioKey?: string;
    scenarioTitle: string;
    scamType: string;
    scenarioPrompt: string;
    redFlags: string[];
    correctAction: string;
    userResponses: string[];
    userCategory: 'student' | 'senior';
  }
): Promise<any> {
  const res = await authorizedFetch('/api/ai/evaluate-challenge', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw await parseApiErrorResponse(res, 'The AI coach is busy right now. Please try again in 30s.');
  }
  return await res.json();
}

export async function fetchProgressInsightsApi(
  activeUser: any,
  payload: {
    userStats: Record<string, any>;
    userCategory: string;
    analyticsSummary: Record<string, any>;
    candidateModules: Array<{ id: string; title: string; scamType?: string }>;
  },
  fetchFn: (url: string, user: any, options?: RequestInit) => Promise<Response> = authorizedFetch
): Promise<any> {
  const res = await fetchFn('/api/ai/insights', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw await parseApiErrorResponse(res, 'The AI coach is busy right now. Please try again in 30s.');
  }
  return await res.json();
}
