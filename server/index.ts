/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import './config/env.ts';
import { verifyAuth } from './middleware/auth.ts';
import { apiIpLimiter, aiRealUserLimiter } from './middleware/rateLimit.ts';
import { modulesRouter, publicModulesRouter } from './routes/modules.ts';
import { aiRouter } from './routes/ai.ts';
import { initializeGeminiStartup } from './services/geminiClient.ts';
import { sendApiError } from './utils/apiError.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '20kb' }));
app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return sendApiError(res, 413, {
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Your submission is too large. Please shorten it and try again.',
      retryAfterSec: null,
    });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return sendApiError(res, 400, {
      code: 'INVALID_JSON',
      message: 'Invalid request format. Please refresh and try again.',
      retryAfterSec: null,
    });
  }
  next(err);
});

app.use('/api', apiIpLimiter);
app.use('/api/ai', verifyAuth, aiRealUserLimiter);

// API Routes
app.use('/api/public/modules', publicModulesRouter);
app.use('/api/modules', modulesRouter);
app.use('/api/ai', aiRouter);
app.use('/api', (_req: Request, res: Response) => {
  return sendApiError(res, 404, {
    code: 'NOT_FOUND',
    message: 'Requested endpoint was not found.',
    retryAfterSec: null,
  });
});
app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[api-unhandled-error]', JSON.stringify({ status: err?.status || 500, code: err?.code || 'INTERNAL_ERROR' }));
  return sendApiError(res, 500, {
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong on the server. Please try again in 30s.',
    retryAfterSec: 30,
  });
});

// Vite middleware integration for development
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    if (hmrDisabled) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) return next();
          const code = transformed.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled */'
          );
          res.setHeader('Content-Type', 'application/javascript');
          return res.send(code);
        } catch (err) {
          return next(err);
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(rootDir, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(rootDir, 'dist', 'index.html'));
    });
  }

  await initializeGeminiStartup();

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Aegis full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
