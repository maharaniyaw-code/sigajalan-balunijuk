import cors from 'cors';
import express, { type Express } from 'express';
import path from 'path';
import { authRouter } from './routes/authRoutes.js';
import { laporanRouter } from './routes/laporanRoutes.js';
import { spatialRouter } from './routes/spatialRoutes.js';
import { createUploadRouter } from './routes/uploadRoutes.js';

export function configureApiApp(app: Express, uploadsDir: string): void {
  const allowedOrigins = new Set(
    [
      'http://localhost:5173',
      'http://localhost:3000',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:3000',
      ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : []),
      ...(process.env.APP_URL ? [process.env.APP_URL.trim()] : []),
    ].filter(Boolean)
  );

  app.use((req, res, next) => {
    const reqHost = req.headers.host;
    const forwardedHost =
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : undefined;

    return cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const isSameHost =
          (Boolean(reqHost) &&
            (origin === `https://${reqHost}` || origin === `http://${reqHost}`)) ||
          (Boolean(forwardedHost) &&
            (origin === `https://${forwardedHost}` || origin === `http://${forwardedHost}`));
        const isAiStudioOrigin = /^https:\/\/ais-(dev|pre)-[a-z0-9-]+(\.[a-z0-9-]+)?\.run\.app$/i.test(origin);

        if (allowedOrigins.has(origin) || isSameHost || isAiStudioOrigin) {
          callback(null, true);
        } else {
          callback(new Error('Origin tidak diizinkan oleh kebijakan CORS.'));
        }
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'Authorization'],
    })(req, res, next);
  });

  app.use(express.json({ limit: '2mb' }));
  app.use('/uploads', express.static(path.resolve(uploadsDir)));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'sigajalan-api' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/laporan', laporanRouter);
  app.use('/api/upload', createUploadRouter(uploadsDir));
  app.use('/api', spatialRouter);

  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan pada layanan API.';
    res.status(400).json({ error: message });
  });
}
