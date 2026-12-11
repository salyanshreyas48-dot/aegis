/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Request, Response, NextFunction } from 'express';
import { getAuth } from 'firebase-admin/auth';
import { adminApp, isDemoBypassAllowed } from '../config/env.ts';

// Auth Middleware: verify Firebase ID token and extract uid
export interface AuthenticatedRequest extends Request {
  user?: { uid: string; email?: string; isDemo?: boolean };
}

export async function verifyAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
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
  } catch (error) {
    console.error('Token verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
}
