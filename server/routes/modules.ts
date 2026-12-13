/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router, type Response, type Request } from 'express';
import { SCAM_MODULES } from '../data/modules.ts';
import { verifyAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { apiIpLimiter } from '../middleware/rateLimit.ts';

export const publicModulesRouter = Router();
publicModulesRouter.get('/', apiIpLimiter, (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  const metadataOnly = SCAM_MODULES.map((m) => ({
    id: m.id,
    title: m.title,
    scamType: m.scamType,
    category: m.category,
    icon: m.icon,
    description: m.description,
    lessonsCount: m.lessonsCount,
  }));
  res.json(metadataOnly);
});

export const modulesRouter = Router();
modulesRouter.get('/', verifyAuth, (_req: AuthenticatedRequest, res: Response) => {
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.json(SCAM_MODULES);
});
