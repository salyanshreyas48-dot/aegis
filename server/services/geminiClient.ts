/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { GenerateContentConfig, GenerateContentResponse } from '@google/genai';
import { getAiClient, getGeminiApiKey, isGeminiKeyPresent } from '../config/env.ts';

export const DEFAULT_PRIMARY_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_FALLBACK_GEMINI_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
] as const;

const PREFERRED_TEXT_MODEL_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-4-hydrogen',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];

const EXCLUDED_MODEL_PATTERNS =
  /gemini-1\.|gemini-2\.0|gemini-2\.5|^gemini-pro$|embedding|imagen|veo|tts|transcribe|audio|image|live|lyria|genie|omni|nano-banana|antigravity|robotics|computer-use|deep-research|aqa|gemma/i;

export const GEMINI_TIMEOUT_MS = 20_000;
export const GEMINI_MAX_RETRIES = 2; // up to 3 total attempts on primary model for transient errors
export const CIRCUIT_FAILURE_THRESHOLD = 3;
export const CIRCUIT_COOLDOWN_MS = 60_000;

export type GeminiFailureCode =
  | 'AI_CIRCUIT_OPEN'
  | 'AI_RATE_LIMITED'
  | 'AI_TIMEOUT'
  | 'AI_UPSTREAM_UNAVAILABLE'
  | 'AI_NETWORK_ERROR'
  | 'AI_NOT_CONFIGURED'
  | 'AI_CONFIG_ERROR'
  | 'AI_MODEL_NOT_FOUND'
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
  countsTowardBreaker: boolean;
  retryAfterSec?: number;
}

// Active model chain resolved at startup (and refreshable if ListModels was unreachable at boot)
let activePrimaryModel: string = DEFAULT_PRIMARY_GEMINI_MODEL;
let activeFallbackModels: string[] = [...DEFAULT_FALLBACK_GEMINI_MODELS];
let modelResolutionSource: 'default' | 'list_models' = 'default';
let resolvedForApiKey = '';

export function getActiveModelConfig(): {
  primaryModel: string;
  fallbackModels: string[];
  modelChain: string[];
  source: 'default' | 'list_models';
} {
  const modelChain = Array.from(new Set([activePrimaryModel, ...activeFallbackModels].filter(Boolean)));
  return {
    primaryModel: modelChain[0] || DEFAULT_PRIMARY_GEMINI_MODEL,
    fallbackModels: modelChain.slice(1, 3),
    modelChain: modelChain.slice(0, 3),
    source: modelResolutionSource,
  };
}

function scrubSecret(text: string, secret?: string): string {
  if (!text) return '';
  let clean = text;
  if (secret && secret.length >= 6) {
    clean = clean.split(secret).join('[REDACTED]');
  }
  return clean.replace(/AIza[0-9A-Za-z\-_]{16,}/g, '[REDACTED]');
}

function isEligibleTextModelId(modelId: string): boolean {
  if (!modelId || !modelId.toLowerCase().startsWith('gemini')) return false;
  return !EXCLUDED_MODEL_PATTERNS.test(modelId);
}

export interface ListModelsOutcome {
  ok: boolean;
  httpStatus: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  generateContentModels: string[];
  eligibleTextModels: string[];
}

export async function fetchListModels(): Promise<ListModelsOutcome> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      httpStatus: null,
      errorCode: 'AI_NOT_CONFIGURED',
      errorMessage: 'GEMINI_API_KEY is not set in server environment.',
      generateContentModels: [],
      eligibleTextModels: [],
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
      method: 'GET',
      headers: {
        'x-goog-api-key': apiKey,
        'User-Agent': 'aistudio-build',
      },
      signal: controller.signal,
    });

    const data: any = await res.json().catch(() => null);

    if (!res.ok) {
      return {
        ok: false,
        httpStatus: res.status,
        errorCode: String(data?.error?.status || `HTTP_${res.status}`),
        errorMessage: scrubSecret(String(data?.error?.message || res.statusText || 'ListModels failed'), apiKey),
        generateContentModels: [],
        eligibleTextModels: [],
      };
    }

    const rawModels: any[] = Array.isArray(data?.models) ? data.models : [];
    const generateContentModels = rawModels
      .filter(
        (m) =>
          Array.isArray(m?.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
      )
      .map((m) => String(m?.name || '').replace(/^models\//, ''))
      .filter(Boolean);

    const eligibleTextModels = generateContentModels.filter(isEligibleTextModelId);

    return {
      ok: true,
      httpStatus: res.status,
      errorCode: null,
      errorMessage: null,
      generateContentModels,
      eligibleTextModels,
    };
  } catch (err: any) {
    const isTimeout = err?.name === 'AbortError';
    return {
      ok: false,
      httpStatus: isTimeout ? 504 : null,
      errorCode: isTimeout ? 'AI_TIMEOUT' : String(err?.code || 'NETWORK_ERROR'),
      errorMessage: scrubSecret(String(err?.message || 'Failed to reach ListModels endpoint'), apiKey),
      generateContentModels: [],
      eligibleTextModels: [],
    };
  } finally {
    clearTimeout(timer);
  }
}

function selectModelChainFromList(eligibleTextModels: string[]): {
  primaryModel: string;
  fallbackModels: string[];
} {
  const availableSet = new Set(eligibleTextModels);
  const picked: string[] = [];

  const envOverride = String(process.env.GEMINI_MODEL || '').trim().replace(/^models\//, '');
  if (envOverride && availableSet.has(envOverride)) {
    picked.push(envOverride);
  }

  for (const candidate of PREFERRED_TEXT_MODEL_ORDER) {
    if (availableSet.has(candidate) && !picked.includes(candidate)) {
      picked.push(candidate);
    }
    if (picked.length >= 3) break;
  }

  for (const modelId of eligibleTextModels) {
    if (!picked.includes(modelId)) {
      picked.push(modelId);
    }
    if (picked.length >= 3) break;
  }

  if (picked.length === 0) {
    return {
      primaryModel: DEFAULT_PRIMARY_GEMINI_MODEL,
      fallbackModels: [...DEFAULT_FALLBACK_GEMINI_MODELS],
    };
  }

  const primaryModel = picked[0];
  const fallbacks = picked.slice(1, 3);
  if (fallbacks.length < 2) {
    for (const def of DEFAULT_FALLBACK_GEMINI_MODELS) {
      if (def !== primaryModel && !fallbacks.includes(def)) {
        fallbacks.push(def);
      }
      if (fallbacks.length >= 2) break;
    }
  }

  return {
    primaryModel,
    fallbackModels: fallbacks.slice(0, 2),
  };
}

export async function resolveModelsFromKeyIfNeeded(force = false): Promise<void> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    modelResolutionSource = 'default';
    resolvedForApiKey = '';
    return;
  }
  if (!force && resolvedForApiKey === apiKey) {
    return;
  }

  const listResult = await fetchListModels();
  if (listResult.ok && listResult.eligibleTextModels.length > 0) {
    const selected = selectModelChainFromList(listResult.eligibleTextModels);
    activePrimaryModel = selected.primaryModel;
    activeFallbackModels = selected.fallbackModels;
    modelResolutionSource = 'list_models';
    resolvedForApiKey = apiKey;
  } else if (!listResult.ok) {
    console.warn(
      '[gemini-list-models]',
      JSON.stringify({
        httpStatus: listResult.httpStatus,
        errorCode: listResult.errorCode,
      })
    );
  }
}

export async function initializeGeminiStartup(): Promise<void> {
  const keyPresent = isGeminiKeyPresent();
  if (keyPresent) {
    await resolveModelsFromKeyIfNeeded(true);
  }
  const { primaryModel, fallbackModels, source } = getActiveModelConfig();
  console.log(
    `[aegis-ai-startup] keyPresent=${keyPresent} activeModel=${primaryModel} fallbackModels=${fallbackModels.join(',')} source=${source}`
  );
}

export interface DiagnosticModelProbe {
  model: string;
  ok: boolean;
  httpStatus: number | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export interface GeminiDiagnosticReport {
  keyPresent: boolean;
  nodeEnv: string;
  activeModel: string;
  fallbackModels: string[];
  resolutionSource: 'default' | 'list_models';
  listModels: ListModelsOutcome;
  configuredModelProbes: DiagnosticModelProbe[];
}

async function probeSingleModelRest(model: string, apiKey: string): Promise<DiagnosticModelProbe> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'User-Agent': 'aistudio-build',
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
        generationConfig: { maxOutputTokens: 8 },
      }),
      signal: controller.signal,
    });

    const data: any = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        model,
        ok: false,
        httpStatus: res.status,
        errorCode: String(data?.error?.status || `HTTP_${res.status}`),
        errorMessage: scrubSecret(String(data?.error?.message || res.statusText || 'Request failed'), apiKey),
      };
    }

    return {
      model,
      ok: true,
      httpStatus: res.status,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err: any) {
    const isTimeout = err?.name === 'AbortError';
    return {
      model,
      ok: false,
      httpStatus: isTimeout ? 504 : null,
      errorCode: isTimeout ? 'AI_TIMEOUT' : String(err?.code || 'NETWORK_ERROR'),
      errorMessage: scrubSecret(String(err?.message || 'Probe failed'), apiKey),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function runGeminiDiagnostic(): Promise<GeminiDiagnosticReport> {
  const keyPresent = isGeminiKeyPresent();
  const apiKey = getGeminiApiKey();

  if (keyPresent) {
    await resolveModelsFromKeyIfNeeded(true);
  }

  const { primaryModel, fallbackModels, modelChain, source } = getActiveModelConfig();
  const listModels = await fetchListModels();

  const configuredModelProbes: DiagnosticModelProbe[] = [];
  if (keyPresent) {
    for (const model of modelChain) {
      configuredModelProbes.push(await probeSingleModelRest(model, apiKey));
    }
  } else {
    for (const model of modelChain) {
      configuredModelProbes.push({
        model,
        ok: false,
        httpStatus: null,
        errorCode: 'AI_NOT_CONFIGURED',
        errorMessage: 'GEMINI_API_KEY is not set in server environment.',
      });
    }
  }

  return {
    keyPresent,
    nodeEnv: process.env.NODE_ENV || 'development',
    activeModel: primaryModel,
    fallbackModels,
    resolutionSource: source,
    listModels,
    configuredModelProbes,
  };
}

// In-memory circuit breaker state (opens ONLY on 429, 5xx, timeouts, or network errors)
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

  const secMatch = trimmed.match(/^(\d+(?:\.\d+)?)s?$/i);
  if (secMatch) {
    const parsed = Number(secMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(300, Math.max(1, Math.ceil(parsed)));
    }
  }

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
      countsTowardBreaker: true,
      retryAfterSec,
    };
  }

  if (status === 429) {
    return {
      code: 'AI_RATE_LIMITED',
      status: 429,
      retryable: true,
      tryFallbackModel: true,
      countsTowardBreaker: true,
      retryAfterSec: retryAfterSec || 30,
    };
  }

  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return {
      code: 'AI_UPSTREAM_UNAVAILABLE',
      status,
      retryable: true,
      tryFallbackModel: true,
      countsTowardBreaker: true,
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
      countsTowardBreaker: true,
      retryAfterSec,
    };
  }

  if (errCode === 'AI_EMPTY_RESPONSE') {
    return {
      code: 'AI_BAD_RESPONSE',
      status: 502,
      retryable: true,
      tryFallbackModel: true,
      countsTowardBreaker: false,
      retryAfterSec,
    };
  }

  // Configuration errors (invalid key, 400, 401, 403, 404) must NEVER trip the circuit breaker
  if (/api key not valid|api_key_invalid|invalid api key/i.test(rawMsg) || status === 401) {
    return {
      code: 'AI_NOT_CONFIGURED',
      status: status || 401,
      retryable: false,
      tryFallbackModel: false,
      countsTowardBreaker: false,
      retryAfterSec: 60,
    };
  }

  if (status === 400 || status === 403) {
    return {
      code: 'AI_CONFIG_ERROR',
      status,
      retryable: false,
      tryFallbackModel: false,
      countsTowardBreaker: false,
      retryAfterSec: 60,
    };
  }

  if (status === 404) {
    return {
      code: 'AI_MODEL_NOT_FOUND',
      status: 404,
      retryable: false,
      tryFallbackModel: true,
      countsTowardBreaker: false,
      retryAfterSec: 60,
    };
  }

  if (status && status >= 400 && status < 500) {
    return {
      code: 'AI_CONFIG_ERROR',
      status,
      retryable: false,
      tryFallbackModel: false,
      countsTowardBreaker: false,
      retryAfterSec: 60,
    };
  }

  return {
    code: 'AI_UPSTREAM_UNAVAILABLE',
    status: status || 503,
    retryable: false,
    tryFallbackModel: true,
    countsTowardBreaker: true,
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
  phase: 'retry' | 'fallback_model' | 'give_up' | 'circuit_skip' | 'config_error';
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
    const sdkCall = getAiClient().models.generateContent({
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

let loggedMissingKeyOnce = false;

export async function callGeminiWithResilience(params: {
  operation: string;
  contents: string;
  config: GenerateContentConfig;
}): Promise<GeminiCallResult> {
  const { operation, contents, config } = params;

  if (!isGeminiKeyPresent()) {
    const { primaryModel } = getActiveModelConfig();
    if (!loggedMissingKeyOnce) {
      loggedMissingKeyOnce = true;
      console.log(
        '[aegis-ai-fallback]',
        JSON.stringify({
          operation,
          model: primaryModel,
          code: 'AI_NOT_CONFIGURED',
          mode: 'basic_fallback',
        })
      );
    }
    return { ok: false, code: 'AI_NOT_CONFIGURED', retryAfterSec: 60 };
  }

  await resolveModelsFromKeyIfNeeded(false);
  const { primaryModel, fallbackModels } = getActiveModelConfig();

  const now = Date.now();
  const isHalfOpenWindow = circuitOpenUntil > 0 && now >= circuitOpenUntil;

  if (circuitOpenUntil > now || (isHalfOpenWindow && halfOpenProbeInFlight)) {
    const remainingSec =
      circuitOpenUntil > now
        ? Math.max(1, Math.ceil((circuitOpenUntil - now) / 1000))
        : 15;
    logSafeGeminiError({
      operation,
      model: primaryModel,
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
    countsTowardBreaker: true,
  };

  try {
    // 1. Primary model with fast failover to fallback models on timeouts or rate limits
    for (let attempt = 0; attempt <= GEMINI_MAX_RETRIES; attempt++) {
      try {
        const response = await callSingleGeminiAttempt({
          model: primaryModel,
          contents,
          config,
        });
        recordSuccess();
        return { ok: true, response, modelUsed: primaryModel };
      } catch (err) {
        lastClassified = classifyGeminiError(err);

        const longRetryWait = Boolean(lastClassified.retryAfterSec && lastClassified.retryAfterSec > 5);
        const shouldFailOverImmediately =
          fallbackModels.length > 0 &&
          (lastClassified.code === 'AI_TIMEOUT' ||
            lastClassified.code === 'AI_RATE_LIMITED' ||
            lastClassified.code === 'AI_MODEL_NOT_FOUND');
        const canRetryPrimary =
          lastClassified.retryable &&
          attempt < GEMINI_MAX_RETRIES &&
          !longRetryWait &&
          !shouldFailOverImmediately;

        logSafeGeminiError({
          operation,
          model: primaryModel,
          attempt: attempt + 1,
          code: lastClassified.code,
          status: lastClassified.status,
          retryAfterSec: lastClassified.retryAfterSec,
          phase: canRetryPrimary
            ? 'retry'
            : lastClassified.tryFallbackModel && fallbackModels.length > 0
            ? 'fallback_model'
            : lastClassified.countsTowardBreaker
            ? 'give_up'
            : 'config_error',
        });

        if (!canRetryPrimary) {
          break;
        }

        const waitMs = computeBackoffWithJitterMs(attempt, lastClassified.retryAfterSec);
        await sleep(waitMs);
      }
    }

    // 2. Fallback chain of up to two valid models (when failure is eligible for fallback)
    if (lastClassified.tryFallbackModel) {
      for (let idx = 0; idx < fallbackModels.length; idx++) {
        const fallbackModel = fallbackModels[idx];
        try {
          const fallbackResponse = await callSingleGeminiAttempt({
            model: fallbackModel,
            contents,
            config,
          });
          recordSuccess();
          return { ok: true, response: fallbackResponse, modelUsed: fallbackModel };
        } catch (fallbackErr) {
          lastClassified = classifyGeminiError(fallbackErr);
          const hasNextFallback = lastClassified.tryFallbackModel && idx < fallbackModels.length - 1;
          logSafeGeminiError({
            operation,
            model: fallbackModel,
            attempt: idx + 1,
            code: lastClassified.code,
            status: lastClassified.status,
            retryAfterSec: lastClassified.retryAfterSec,
            phase: hasNextFallback
              ? 'fallback_model'
              : lastClassified.countsTowardBreaker
              ? 'give_up'
              : 'config_error',
          });
          if (!lastClassified.tryFallbackModel) {
            break;
          }
        }
      }
    }

    // 3. Open circuit breaker ONLY for 429, 5xx, timeouts, or network errors.
    //    Configuration errors (invalid key, 400, 403, 404) and AI_BAD_RESPONSE never count toward the breaker.
    if (lastClassified.countsTowardBreaker) {
      const retryAfterSec = recordFailure(isHalfOpenWindow, lastClassified.retryAfterSec);
      return {
        ok: false,
        code: lastClassified.code,
        status: lastClassified.status,
        retryAfterSec,
      };
    }

    return {
      ok: false,
      code: lastClassified.code,
      status: lastClassified.status,
      retryAfterSec: lastClassified.retryAfterSec || 60,
    };
  } finally {
    if (isHalfOpenWindow) {
      halfOpenProbeInFlight = false;
    }
  }
}
