import { Router } from 'express';
import { count, eq } from 'drizzle-orm';
import { AppDatabase } from '../db/index.ts';
import {
  serviceCategories,
  services,
  targetUnits,
  users,
} from '../db/schema.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

export function createAdminRouter(db: AppDatabase): Router {
  const router = Router();

  // Hanya dapat diakses oleh sesi terautentikasi dengan role 'superadmin' ([PB-02] & [IMP-03])
  router.use(requireAuth, requireRole('superadmin'));

  /**
   * GET /api/admin/summary
   * Mengambil ringkasan metrik sistem dari database SQLite khusus untuk Dashboard Superadmin.
   */
  router.get('/summary', async (_req, res, next) => {
    try {
      const [
        [{ activeServices }],
        [{ categoriesCount }],
        [{ unitsCount }],
        [{ registeredStudents }],
      ] = await Promise.all([
        db
          .select({ activeServices: count() })
          .from(services)
          .where(eq(services.isActive, true)),
        db.select({ categoriesCount: count() }).from(serviceCategories),
        db.select({ unitsCount: count() }).from(targetUnits),
        db
          .select({ registeredStudents: count() })
          .from(users)
          .where(eq(users.role, 'mahasiswa')),
      ]);

      res.json({
        success: true,
        data: {
          activeServices: Number(activeServices),
          categoriesCount: Number(categoriesCount),
          unitsCount: Number(unitsCount),
          registeredStudents: Number(registeredStudents),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
