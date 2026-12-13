/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Request, Response, NextFunction } from 'express';
import { getAuth } from 'firebase-admin/auth';
import { adminApp } from '../config/env.ts';
import { sendApiError } from '../utils/apiError.ts';

// Auth Middleware: verify Firebase ID token and extract uid
export interface AuthenticatedRequest extends Request {
  user?: { uid: string; email?: string; isDemo?: boolean };
}

export async function verifyAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendApiError(res, 401, {
      code: 'UNAUTHORIZED',
      message: 'Your session has expired. Please sign in again.',
      retryAfterSec: null,
    });
  }
  const token = authHeader.split('Bearer ')[1];
  if (token && token.startsWith('demo-token')) {
    req.user = { uid: 'demo-user-123', email: 'guest@aegis.app', isDemo: true };
    return next();
  }
  try {
    const decodedToken = await getAuth(adminApp).verifyIdToken(token);
    req.user = { uid: decodedToken.uid, email: decodedToken.email, isDemo: false };
    next();
  } catch (error: any) {
    console.warn('Token verification failed:', error?.code || 'INVALID_TOKEN');
    return sendApiError(res, 401, {
      code: 'UNAUTHORIZED',
      message: 'Your session could not be verified. Please sign in again.',
      retryAfterSec: null,
    });
  }
}
