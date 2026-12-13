/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { GenerateContentConfig, GenerateContentResponse } from '@google/genai';
import { ai } from '../config/env.ts';

export const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_TIMEOUT_MS = 20_000;
export const GEMINI_MAX_RETRIES = 2; // up to 3 total attempts (initial + 2 retries)
export const CIRCUIT_FAILURE_THRESHOLD = 3;
export const CIRCUIT_COOLDOWN_MS = 60_000;

export type GeminiFailureCode =
  | 'AI_CIRCUIT_OPEN'
  | 'AI_RATE_LIMITED'
  | 'AI_TIMEOUT'
  | 'AI_UPSTREAM_UNAVAILABLE'
  | 'AI_NETWORK_ERROR'
  | 'AI_NOT_CONFIGURED'
  | 'AI_BAD_RESPONSE';

export interface GeminiCallSuccess {
  ok: true;
  response: GenerateContentResponse;
  modelUsed: string;
}

export interface GeminiCallFailure {
  ok: false;
  code: GeminiFailureCode;
  status?: number;
  retryAfterSec: number;
}

export type GeminiCallResult = GeminiCallSuccess | GeminiCallFailure;

interface ClassifiedError {
  code: GeminiFailureCode;
  status?: number;
  retryable: boolean;
  tryFallbackModel: boolean;
  retryAfterSec?: number;
}

// In-memory circuit breaker state (resets on healthy response)
let consecutiveFailures = 0;
let circuitOpenUntil = 0;
let halfOpenProbeInFlight = false;

export function getGeminiCircuitState(): {
  isOpen: boolean;
  retryAfterSec: number;
  consecutiveFailures: number;
} {
  const now = Date.now();
  if (circuitOpenUntil > now) {
    return {
      isOpen: true,
      retryAfterSec: Math.max(1, Math.ceil((circuitOpenUntil - now) / 1000)),
      consecutiveFailures,
    };
  }
  return {
    isOpen: false,
    retryAfterSec: 0,
    consecutiveFailures,
  };
}

function recordSuccess(): void {
  consecutiveFailures = 0;
  circuitOpenUntil = 0;
}

function recordFailure(wasHalfOpenProbe: boolean, minRetryAfterSec?: number): number {
  consecutiveFailures += 1;
  if (wasHalfOpenProbe || consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD) {
    const cooldownMs = Math.max(CIRCUIT_COOLDOWN_MS, (minRetryAfterSec || 0) * 1000);
    circuitOpenUntil = Date.now() + cooldownMs;
    const retryAfterSec = Math.max(1, Math.ceil(cooldownMs / 1000));
    console.warn(
      '[gemini-circuit]',
      JSON.stringify({
        event: 'circuit_opened',
        consecutiveFailures,
        retryAfterSec,
      })
    );
    return retryAfterSec;
  }
  return Math.max(15, minRetryAfterSec || 30);
}

function readHeaderValue(headers: unknown, name: string): string | undefined {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  if (typeof (headers as { get?: unknown }).get === 'function') {
    const val = (headers as { get: (k: string) => string | null }).get(name) ??
      (headers as { get: (k: string) => string | null }).get(target);
    return val ?? undefined;
  }
  if (typeof headers === 'object') {
    for (const [k, v] of Object.entries(headers as Record<string, unknown>)) {
      if (k.toLowerCase() === target && typeof v === 'string') {
        return v;
      }
    }
  }
  return undefined;
}

export function parseRetryAfterSec(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.min(300, Math.max(1, Math.ceil(raw)));
  }
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Numeric seconds (e.g., "30" or "30s")
  const secMatch = trimmed.match(/^(\d+(?:\.\d+)?)s?$/i);
  if (secMatch) {
    const parsed = Number(secMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(300, Math.max(1, Math.ceil(parsed)));
    }
  }

  // HTTP-date format
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    const deltaSec = Math.ceil((dateMs - Date.now()) / 1000);
    if (deltaSec > 0) {
      return Math.min(300, Math.max(1, deltaSec));
    }
  }

  return undefined;
}

function extractRetryAfterFromError(err: any): number | undefined {
  const headerVal =
    readHeaderValue(err?.headers, 'retry-after') ??
    readHeaderValue(err?.response?.headers, 'retry-after') ??
    readHeaderValue(err?.cause?.headers, 'retry-after');
  const fromHeader = parseRetryAfterSec(headerVal);
  if (fromHeader) return fromHeader;

  if (typeof err?.retryAfterSec === 'number') {
    return parseRetryAfterSec(err.retryAfterSec);
  }

  // Google API RetryInfo detail check (if present without exposing prompt text)
  const details = Array.isArray(err?.details) ? err.details : [];
  for (const detail of details) {
    if (detail?.retryDelay) {
      const parsed = parseRetryAfterSec(detail.retryDelay);
      if (parsed) return parsed;
    }
  }

  return undefined;
}

function extractStatusCode(err: any): number | undefined {
  const candidates = [err?.status, err?.statusCode, err?.response?.status, err?.cause?.status];
  for (const val of candidates) {
    if (typeof val === 'number' && Number.isInteger(val) && val >= 100 && val <= 599) {
      return val;
    }
  }
  const codeOrName = String(err?.code || err?.message || '');
  const match = codeOrName.match(/\b(429|500|502|503|504|400|401|403|404)\b/);
  return match ? Number(match[1]) : undefined;
}

function classifyGeminiError(err: any): ClassifiedError {
  const status = extractStatusCode(err);
  const retryAfterSec = extractRetryAfterFromError(err);
  const errName = String(err?.name || '');
  const errCode = String(err?.code || err?.cause?.code || '');
  const rawMsg = String(err?.message || '');

  if (errName === 'AbortError' || errCode === 'AI_TIMEOUT' || /timeout|timed out|aborted/i.test(rawMsg)) {
    return {
      code: 'AI_TIMEOUT',
      status: 504,
      retryable: true,
      tryFallbackModel: true,
      retryAfterSec,
    };
  }

  if (status === 429) {
    return {
      code: 'AI_RATE_LIMITED',
      status: 429,
      retryable: true,
      tryFallbackModel: true,
      retryAfterSec: retryAfterSec || 30,
    };
  }

  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return {
      code: 'AI_UPSTREAM_UNAVAILABLE',
      status,
      retryable: true,
      tryFallbackModel: true,
      retryAfterSec,
    };
  }

  const networkCodes = new Set([
    'ECONNRESET',
    'ETIMEDOUT',
    'EAI_AGAIN',
    'ENOTFOUND',
    'ECONNREFUSED',
    'EPIPE',
    'UND_ERR_CONNECT_TIMEOUT',
    'UND_ERR_HEADERS_TIMEOUT',
    'UND_ERR_SOCKET',
  ]);
  if (networkCodes.has(errCode) || /fetch failed|network|socket hang up|econn|etimedout/i.test(rawMsg)) {
    return {
      code: 'AI_NETWORK_ERROR',
      status: 503,
      retryable: true,
      tryFallbackModel: true,
      retryAfterSec,
    };
  }

  if (errCode === 'AI_EMPTY_RESPONSE') {
    return {
      code: 'AI_BAD_RESPONSE',
      status: 502,
      retryable: true,
      tryFallbackModel: true,
      retryAfterSec,
    };
  }

  // Non-retryable auth/permission failures shouldn't waste retries
  if (status === 401 || status === 403 || /api key not valid/i.test(rawMsg)) {
    return {
      code: 'AI_NOT_CONFIGURED',
      status: status || 401,
      retryable: false,
      tryFallbackModel: false,
      retryAfterSec: 60,
    };
  }

  if (status === 404) {
    // Model unavailable -> try fallback model right away
    return {
      code: 'AI_UPSTREAM_UNAVAILABLE',
      status: 404,
      retryable: false,
      tryFallbackModel: true,
      retryAfterSec,
    };
  }

  return {
    code: 'AI_UPSTREAM_UNAVAILABLE',
    status: status || 503,
    retryable: false,
    tryFallbackModel: true,
    retryAfterSec,
  };
}

// PII-free, answer-free structured error logger
function logSafeGeminiError(details: {
  operation: string;
  model: string;
  attempt: number;
  code: GeminiFailureCode;
  status?: number;
  retryAfterSec?: number;
  phase: 'retry' | 'fallback_model' | 'give_up' | 'circuit_skip';
}): void {
  console.warn('[gemini-resilience]', JSON.stringify(details));
}

function computeBackoffWithJitterMs(attemptIndex: number, retryAfterSec?: number): number {
  const baseMs = 600 * Math.pow(2, attemptIndex); // 600ms, 1200ms
  const jitterMs = Math.floor(Math.random() * 400);
  const computed = baseMs + jitterMs;
  if (retryAfterSec && retryAfterSec > 0) {
    return Math.max(computed, retryAfterSec * 1000);
  }
  return computed;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callSingleGeminiAttempt(params: {
  model: string;
  contents: string;
  config: GenerateContentConfig;
}): Promise<GenerateContentResponse> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      const timeoutErr = new Error('Gemini request timed out after 20s') as Error & { code?: string };
      timeoutErr.code = 'AI_TIMEOUT';
      reject(timeoutErr);
    }, GEMINI_TIMEOUT_MS);
  });

  try {
    const sdkCall = ai.models.generateContent({
      model: params.model,
      contents: params.contents,
      config: {
        ...params.config,
        abortSignal: controller.signal,
        httpOptions: {
          ...(params.config.httpOptions || {}),
          timeout: GEMINI_TIMEOUT_MS,
        },
      },
    });

    const response = await Promise.race([sdkCall, timeoutPromise]);
    if (!response || !String(response.text || '').trim()) {
      const emptyErr = new Error('Empty response from Gemini') as Error & { code?: string };
      emptyErr.code = 'AI_EMPTY_RESPONSE';
      throw emptyErr;
    }
    return response;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function callGeminiWithResilience(params: {
  operation: string;
  contents: string;
  config: GenerateContentConfig;
}): Promise<GeminiCallResult> {
  const { operation, contents, config } = params;

  if (!process.env.GEMINI_API_KEY?.trim()) {
    logSafeGeminiError({
      operation,
      model: PRIMARY_GEMINI_MODEL,
      attempt: 0,
      code: 'AI_NOT_CONFIGURED',
      retryAfterSec: 60,
      phase: 'give_up',
    });
    return { ok: false, code: 'AI_NOT_CONFIGURED', retryAfterSec: 60 };
  }

  const now = Date.now();
  const isHalfOpenWindow = circuitOpenUntil > 0 && now >= circuitOpenUntil;

  if (circuitOpenUntil > now || (isHalfOpenWindow && halfOpenProbeInFlight)) {
    const remainingSec =
      circuitOpenUntil > now
        ? Math.max(1, Math.ceil((circuitOpenUntil - now) / 1000))
        : 15;
    logSafeGeminiError({
      operation,
      model: PRIMARY_GEMINI_MODEL,
      attempt: 0,
      code: 'AI_CIRCUIT_OPEN',
      retryAfterSec: remainingSec,
      phase: 'circuit_skip',
    });
    return {
      ok: false,
      code: 'AI_CIRCUIT_OPEN',
      status: 503,
      retryAfterSec: remainingSec,
    };
  }

  if (isHalfOpenWindow) {
    halfOpenProbeInFlight = true;
  }

  let lastClassified: ClassifiedError = {
    code: 'AI_UPSTREAM_UNAVAILABLE',
    retryable: false,
    tryFallbackModel: true,
  };

  try {
    // 1. Primary model with up to 2 retries (max 3 attempts)
    for (let attempt = 0; attempt <= GEMINI_MAX_RETRIES; attempt++) {
      try {
        const response = await callSingleGeminiAttempt({
          model: PRIMARY_GEMINI_MODEL,
          contents,
          config,
        });
        recordSuccess();
        return { ok: true, response, modelUsed: PRIMARY_GEMINI_MODEL };
      } catch (err) {
        lastClassified = classifyGeminiError(err);

        // If Retry-After asks to wait > 5s, skip inline sleeping and immediately try fallback model
        const longRetryWait = Boolean(lastClassified.retryAfterSec && lastClassified.retryAfterSec > 5);
        const canRetryPrimary =
          lastClassified.retryable && attempt < GEMINI_MAX_RETRIES && !longRetryWait;

        logSafeGeminiError({
          operation,
          model: PRIMARY_GEMINI_MODEL,
          attempt: attempt + 1,
          code: lastClassified.code,
          status: lastClassified.status,
          retryAfterSec: lastClassified.retryAfterSec,
          phase: canRetryPrimary ? 'retry' : 'fallback_model',
        });

        if (!canRetryPrimary) {
          break;
        }

        const waitMs = computeBackoffWithJitterMs(attempt, lastClassified.retryAfterSec);
        await sleep(waitMs);
      }
    }

    // 2. Try Flash-Lite fallback model before giving up (unless non-retryable auth failure)
    if (lastClassified.tryFallbackModel) {
      try {
        const fallbackResponse = await callSingleGeminiAttempt({
          model: FALLBACK_GEMINI_MODEL,
          contents,
          config,
        });
        recordSuccess();
        return { ok: true, response: fallbackResponse, modelUsed: FALLBACK_GEMINI_MODEL };
      } catch (fallbackErr) {
        lastClassified = classifyGeminiError(fallbackErr);
        logSafeGeminiError({
          operation,
          model: FALLBACK_GEMINI_MODEL,
          attempt: 1,
          code: lastClassified.code,
          status: lastClassified.status,
          retryAfterSec: lastClassified.retryAfterSec,
          phase: 'give_up',
        });
      }
    }

    // 3. Record failure toward 60s circuit breaker cooldown
    const retryAfterSec = recordFailure(isHalfOpenWindow, lastClassified.retryAfterSec);
    return {
      ok: false,
      code: lastClassified.code,
      status: lastClassified.status,
      retryAfterSec,
    };
  } finally {
    if (isHalfOpenWindow) {
      halfOpenProbeInFlight = false;
    }
  }
}
