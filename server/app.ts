import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express, { Express, NextFunction, Request, Response } from 'express';
import { AppDatabase, getDb } from './db/index.ts';
import { attachCurrentUser } from './middleware/auth.ts';
import { createAdminRouter } from './routes/admin.ts';
import { createAuthRouter } from './routes/auth.ts';
import { createRequestsRouter } from './routes/requests.ts';
import { createServicesRouter } from './routes/services.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

export function createApp(customDb?: AppDatabase): Express {
  const db = customDb ?? getDb();
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Middleware pembaca sesi pengguna
  app.use(attachCurrentUser(db));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        service: 'Sistem Layanan Akademik UISI API',
        sprint: 'Sprint 1 (EP-01)',
        status: 'ok',
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Rute REST API
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/services', createServicesRouter(db));
  app.use('/api/requests', createRequestsRouter(db));
  app.use('/api/admin', createAdminRouter(db));

  // Handler 404 khusus rute /api/* yang tidak dikenal
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      error: 'Endpoint API tidak ditemukan.',
    });
  });

  // Penyajian berkas statis frontend pada mode produksi (jika dist/ tersedia)
  if (process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  // Penanganan error terpusat
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({
      success: false,
      error: 'Terjadi kesalahan internal pada server.',
    });
  });

  return app;
}
