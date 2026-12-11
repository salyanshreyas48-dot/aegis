/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router, type Response } from 'express';
import { SCAM_MODULES } from '../data/modules.ts';
import { verifyAuth, type AuthenticatedRequest } from '../middleware/auth.ts';

export const modulesRouter = Router();

// 1. Get Modules
modulesRouter.get('/', verifyAuth, (_req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.json(SCAM_MODULES);
});
