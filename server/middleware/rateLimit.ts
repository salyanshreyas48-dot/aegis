/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import rateLimit from 'express-rate-limit';
import type { AuthenticatedRequest } from './auth.ts';
import { sendApiError } from '../utils/apiError.ts';

export const apiIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, _next, options) => {
    const resetTime = (req as any).rateLimit?.resetTime as Date | undefined;
    const retryAfterSec = resetTime
      ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
      : Math.ceil(options.windowMs / 1000);
    return sendApiError(res, 429, {
      code: 'RATE_LIMITED',
      message: `Too many requests right now. Please try again in ${retryAfterSec}s.`,
      retryAfterSec,
    });
  },
});

export const aiRealUserLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req: AuthenticatedRequest) => !req.user || Boolean(req.user.isDemo),
  keyGenerator: (req: AuthenticatedRequest) => req.user?.uid || 'unknown',
  validate: { keyGeneratorIpFallback: false },
  handler: (req, res, _next, options) => {
    const resetTime = (req as any).rateLimit?.resetTime as Date | undefined;
    const retryAfterSec = resetTime
      ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
      : Math.ceil(options.windowMs / 1000);
    return sendApiError(res, 429, {
      code: 'AI_RATE_LIMITED',
      message: `The AI coach is busy right now. Please try again in ${retryAfterSec}s.`,
      retryAfterSec,
    });
  },
});
