/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import rateLimit from 'express-rate-limit';
import type { AuthenticatedRequest } from './auth.ts';

export const apiIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP. Please try again in a minute.' },
});

export const aiRealUserLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req: AuthenticatedRequest) => !req.user || Boolean(req.user.isDemo),
  keyGenerator: (req: AuthenticatedRequest) => req.user?.uid || 'unknown',
  validate: { keyGeneratorIpFallback: false },
  message: { error: 'AI rate limit exceeded (10 requests per minute). Please wait a moment and try again.' },
});
