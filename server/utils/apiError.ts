/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Response } from 'express';

export interface ApiErrorBody {
  code: string;
  message: string;
  retryAfterSec: number | null;
}

export function sendApiError(
  res: Response,
  status: number,
  params: { code: string; message: string; retryAfterSec?: number | null }
) {
  const retryAfterSec =
    typeof params.retryAfterSec === 'number' && Number.isFinite(params.retryAfterSec) && params.retryAfterSec > 0
      ? Math.ceil(params.retryAfterSec)
      : null;

  if (retryAfterSec !== null) {
    res.setHeader('Retry-After', String(retryAfterSec));
  }

  const body: ApiErrorBody = {
    code: params.code,
    message: params.message,
    retryAfterSec,
  };

  return res.status(status).json(body);
}
