/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createHash } from 'crypto';

// Bounded TTL cache for AI responses (prevents redundant Gemini calls on identical retries/reloads)
export const AI_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const AI_CACHE_MAX_ENTRIES = 400;
const aiResponseCache = new Map<string, { expiresAt: number; payload: unknown }>();

export function hashAiValue(value: unknown): string {
  return createHash('sha256')
    .update(typeof value === 'string' ? value : JSON.stringify(value))
    .digest('hex');
}

export function makeAiCacheKey(namespace: string, payload: unknown): string {
  const hash = hashAiValue(payload);
  return `${namespace}:${hash}`;
}

export function getCachedAiPayload<T>(key: string): T | null {
  const entry = aiResponseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    aiResponseCache.delete(key);
    return null;
  }
  return entry.payload as T;
}

export function setCachedAiPayload(key: string, payload: unknown): void {
  if (
    !payload ||
    (typeof payload === 'object' &&
      ((payload as Record<string, unknown>).isFallback === true ||
        (payload as Record<string, unknown>).feedbackMode === 'basic' ||
        Boolean((payload as Record<string, unknown>).error)))
  ) {
    return;
  }
  if (aiResponseCache.size >= AI_CACHE_MAX_ENTRIES) {
    const oldestKey = aiResponseCache.keys().next().value;
    if (oldestKey) aiResponseCache.delete(oldestKey);
  }
  aiResponseCache.set(key, {
    expiresAt: Date.now() + AI_CACHE_TTL_MS,
    payload,
  });
}
