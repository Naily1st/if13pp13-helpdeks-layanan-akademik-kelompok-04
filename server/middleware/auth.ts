import { NextFunction, Request, Response } from 'express';
import { eq, lt } from 'drizzle-orm';
import { AppDatabase } from '../db/index.ts';
import { DbUser, sessions } from '../db/schema.ts';
import { hashSessionToken } from '../utils/crypto.ts';
import type { SessionUser, UserRole } from '../../src/types/index.ts';

export const SESSION_COOKIE_NAME = 'uisi_sla_session';
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

declare global {
  namespace Express {
    interface Request {
      currentUser?: SessionUser;
      sessionId?: string;
    }
  }
}

export function toSessionUserDto(user: DbUser): SessionUser {
  return {
    id: user.id,
    nama: user.nama,
    ...(user.nim ? { nim: user.nim } : {}),
    ...(user.prodi ? { prodi: user.prodi } : {}),
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function extractRawToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer.length > 0) {
      return bearer;
    }
  }

  return null;
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

export function setSessionCookie(res: Response, rawToken: string): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_DURATION_MS,
    path: '/',
  });
}

/**
 * Middleware pembaca sesi aktif dari database SQLite melalui Drizzle ORM.
 */
export function attachCurrentUser(db: AppDatabase) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawToken = extractRawToken(req);
      if (!rawToken) {
        next();
        return;
      }

      const tokenHash = hashSessionToken(rawToken);
      const foundSession = await db.query.sessions.findFirst({
        where: eq(sessions.tokenHash, tokenHash),
        with: {
          user: true,
        },
      });

      if (!foundSession || !foundSession.user) {
        clearSessionCookie(res);
        next();
        return;
      }

      const nowIso = new Date().toISOString();
      if (foundSession.expiresAt <= nowIso) {
        await db.delete(sessions).where(eq(sessions.id, foundSession.id));
        await db.delete(sessions).where(lt(sessions.expiresAt, nowIso));
        clearSessionCookie(res);
        next();
        return;
      }

      req.currentUser = toSessionUserDto(foundSession.user);
      req.sessionId = foundSession.id;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * [PB-02] & [NFR-01] Middleware wajib login untuk rute API terbatas.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.currentUser) {
    res.status(401).json({
      success: false,
      error:
        'Autentikasi diperlukan. Silakan masuk terlebih dahulu untuk mengakses sumber daya ini.',
    });
    return;
  }
  next();
}

/**
 * [IMP-03] & [NFR-01] Middleware pembatasan hak akses berbasis role (RBAC).
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      res.status(401).json({
        success: false,
        error:
          'Autentikasi diperlukan. Silakan masuk terlebih dahulu untuk mengakses sumber daya ini.',
      });
      return;
    }

    if (!allowedRoles.includes(req.currentUser.role)) {
      const message =
        allowedRoles.length === 1 && allowedRoles[0] === 'superadmin'
          ? 'Akses ditolak. Hanya peran Superadmin yang berwenang mengakses modul pengelolaan sistem.'
          : 'Akses ditolak. Akun Anda tidak memiliki hak akses untuk fitur ini.';

      res.status(403).json({
        success: false,
        error: message,
      });
      return;
    }

    next();
  };
}
