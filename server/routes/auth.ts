import { Router } from 'express';
import { and, eq, lt } from 'drizzle-orm';
import { AppDatabase } from '../db/index.ts';
import { sessions, users } from '../db/schema.ts';
import {
  clearSessionCookie,
  SESSION_DURATION_MS,
  setSessionCookie,
  toSessionUserDto,
} from '../middleware/auth.ts';
import {
  createLoginRateLimiter,
  LoginRateLimiterOptions,
} from '../middleware/rateLimit.ts';
import {
  generateEntityId,
  generateSalt,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../utils/crypto.ts';
import type {
  RegisterFieldErrors,
  RegisterPayload,
  UserRole,
} from '../../src/types/index.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_REGEX = /^\d{8,15}$/;

function isSqliteUniqueConstraintError(err: unknown): err is Error & {
  code?: string;
} {
  if (!(err instanceof Error)) return false;
  const code = (err as { code?: string }).code;
  return (
    code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    /UNIQUE constraint failed/i.test(err.message)
  );
}

export function createAuthRouter(
  db: AppDatabase,
  rateLimitOptions?: LoginRateLimiterOptions
): Router {
  const router = Router();
  const loginLimiter = createLoginRateLimiter(rateLimitOptions);

  /**
   * GET /api/auth/me
   * Memeriksa sesi pengguna yang sedang aktif.
   */
  router.get('/me', (req, res) => {
    res.json({
      success: true,
      data: req.currentUser ?? null,
    });
  });

  /**
   * POST /api/auth/register
   * [PB-01] & [IMP-02] Registrasi mandiri akun Mahasiswa dengan validasi server-side,
   * penanganan constraint unik SQLite, dan penyimpanan password scrypt + per-user salt.
   */
  router.post('/register', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Partial<RegisterPayload>;

      const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
      const nim = typeof body.nim === 'string' ? body.nim.trim() : '';
      const prodi = typeof body.prodi === 'string' ? body.prodi.trim() : '';
      const email =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const confirmPassword =
        typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

      const fieldErrors: RegisterFieldErrors = {};

      if (!nama) {
        fieldErrors.nama = 'Nama lengkap wajib diisi.';
      } else if (nama.length < 2) {
        fieldErrors.nama = 'Nama lengkap minimal terdiri dari 2 karakter.';
      }

      if (!nim) {
        fieldErrors.nim = 'NIM wajib diisi.';
      } else if (!NIM_REGEX.test(nim)) {
        fieldErrors.nim = 'NIM harus berupa 8 hingga 15 digit angka.';
      }

      if (!prodi) {
        fieldErrors.prodi = 'Program studi wajib diisi.';
      }

      if (!email) {
        fieldErrors.email = 'Alamat email wajib diisi.';
      } else if (!EMAIL_REGEX.test(email)) {
        fieldErrors.email = 'Format alamat email tidak valid.';
      }

      if (!password || password.trim().length === 0) {
        fieldErrors.password = 'Password wajib diisi.';
      } else if (password.length < 6) {
        fieldErrors.password = 'Password minimal terdiri dari 6 karakter.';
      }

      if (!confirmPassword) {
        fieldErrors.confirmPassword = 'Konfirmasi password wajib diisi.';
      } else if (password && confirmPassword !== password) {
        fieldErrors.confirmPassword =
          'Konfirmasi password tidak cocok dengan password.';
      }

      if (Object.keys(fieldErrors).length > 0) {
        res.status(400).json({
          success: false,
          error: 'Mohon periksa kembali isian formulir registrasi Anda.',
          fieldErrors,
        });
        return;
      }

      const [existingByEmail, existingByNim] = await Promise.all([
        db.query.users.findFirst({
          where: eq(users.email, email),
        }),
        db.query.users.findFirst({
          where: eq(users.nim, nim),
        }),
      ]);

      if (existingByEmail) {
        fieldErrors.email = 'Alamat email sudah terdaftar. Gunakan email lain.';
      }
      if (existingByNim) {
        fieldErrors.nim = 'NIM sudah terdaftar pada akun lain.';
      }

      if (Object.keys(fieldErrors).length > 0) {
        res.status(409).json({
          success: false,
          error: 'Registrasi ditolak karena email atau NIM sudah terdaftar.',
          fieldErrors,
        });
        return;
      }

      const passwordSalt = generateSalt();
      const passwordHash = await hashPassword(password, passwordSalt);
      const nowIso = new Date().toISOString();

      const newUserId = generateEntityId('usr-mhs');
      try {
        await db.insert(users).values({
          id: newUserId,
          nama,
          nim,
          prodi,
          email,
          passwordHash,
          passwordSalt,
          role: 'mahasiswa',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      } catch (insertErr) {
        if (isSqliteUniqueConstraintError(insertErr)) {
          const raceFieldErrors: RegisterFieldErrors = {};
          if (insertErr.message.includes('users.email')) {
            raceFieldErrors.email =
              'Alamat email sudah terdaftar. Gunakan email lain.';
          }
          if (insertErr.message.includes('users.nim')) {
            raceFieldErrors.nim = 'NIM sudah terdaftar pada akun lain.';
          }
          res.status(409).json({
            success: false,
            error: 'Registrasi ditolak karena email atau NIM sudah terdaftar.',
            fieldErrors:
              Object.keys(raceFieldErrors).length > 0
                ? raceFieldErrors
                : undefined,
          });
          return;
        }
        throw insertErr;
      }

      const createdUser = await db.query.users.findFirst({
        where: eq(users.id, newUserId),
      });

      if (!createdUser) {
        res.status(500).json({
          success: false,
          error: 'Gagal mengambil data akun yang baru dibuat.',
        });
        return;
      }

      res.status(201).json({
        success: true,
        data: toSessionUserDto(createdUser),
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/auth/login
   * [PB-01], [PB-02], [IMP-02], [IMP-03], [NFR-01] Autentikasi berbasis role
   * disertai pembatasan percobaan gagal beruntun (anti brute-force).
   */
  router.post('/login', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as {
        email?: unknown;
        password?: unknown;
        expectedRole?: unknown;
      };

      const normalizedEmail =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const rawPassword = typeof body.password === 'string' ? body.password : '';
      const expectedRole: UserRole | undefined =
        body.expectedRole === 'mahasiswa' || body.expectedRole === 'superadmin'
          ? body.expectedRole
          : undefined;

      if (!normalizedEmail || !rawPassword.trim()) {
        res.status(400).json({
          success: false,
          error: 'Alamat email dan password wajib diisi.',
        });
        return;
      }

      const rateCheck = loginLimiter.check(req, normalizedEmail);
      if (rateCheck.blocked) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
        res.status(429).json({
          success: false,
          error: `Terlalu banyak percobaan login yang gagal. Silakan tunggu ${rateCheck.retryAfterSeconds} detik sebelum mencoba kembali.`,
        });
        return;
      }

      const foundUser = await db.query.users.findFirst({
        where: eq(users.email, normalizedEmail),
      });

      if (!foundUser) {
        loginLimiter.recordFailure(req, normalizedEmail);
        res.status(401).json({
          success: false,
          error: 'Email atau password salah.',
        });
        return;
      }

      const isPasswordValid = await verifyPassword(
        rawPassword,
        foundUser.passwordHash,
        foundUser.passwordSalt
      );

      if (!isPasswordValid) {
        loginLimiter.recordFailure(req, normalizedEmail);
        res.status(401).json({
          success: false,
          error: 'Email atau password salah.',
        });
        return;
      }

      if (expectedRole && foundUser.role !== expectedRole) {
        const mismatchMessage =
          expectedRole === 'mahasiswa'
            ? 'Akun ini terdaftar sebagai Superadmin. Silakan masuk melalui halaman Login Superadmin.'
            : 'Akses ditolak. Akun Mahasiswa tidak dapat masuk melalui halaman Login Superadmin.';

        res.status(403).json({
          success: false,
          error: mismatchMessage,
        });
        return;
      }

      loginLimiter.resetAccount(req, normalizedEmail);

      const now = new Date();
      const nowIso = now.toISOString();
      const expiresIso = new Date(
        now.getTime() + SESSION_DURATION_MS
      ).toISOString();

      // Bersihkan sesi kedaluwarsa milik pengguna ini
      await db
        .delete(sessions)
        .where(
          and(
            eq(sessions.userId, foundUser.id),
            lt(sessions.expiresAt, nowIso)
          )
        );

      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);

      await db.insert(sessions).values({
        id: generateEntityId('ses'),
        tokenHash,
        userId: foundUser.id,
        expiresAt: expiresIso,
        createdAt: nowIso,
      });

      setSessionCookie(res, rawToken);

      res.json({
        success: true,
        data: toSessionUserDto(foundUser),
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/auth/logout
   * Menghapus sesi aktif di database dan membersihkan HTTP-Only Cookie.
   */
  router.post('/logout', async (req, res, next) => {
    try {
      if (req.sessionId) {
        await db.delete(sessions).where(eq(sessions.id, req.sessionId));
      }
      clearSessionCookie(res);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
