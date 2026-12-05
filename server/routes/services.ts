import { Router } from 'express';
import { and, asc, eq, exists, inArray, or, SQL, sql } from 'drizzle-orm';
import { AppDatabase } from '../db/index.ts';
import {
  serviceCategories,
  serviceRequirements,
  services,
  targetUnits,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import type { KatalogLayanan } from '../../src/types/index.ts';

function escapeSqliteLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function mapServiceRowToDto(row: {
  id: string;
  nama: string;
  deskripsi: string;
  createdAt: string;
  category: { nama: string };
  targetUnit: { nama: string };
  requirements: { deskripsi: string; urutan: number }[];
}): KatalogLayanan {
  return {
    id: row.id,
    nama: row.nama,
    kategori: row.category.nama,
    unitTujuan: row.targetUnit.nama,
    deskripsi: row.deskripsi,
    persyaratan: [...row.requirements]
      .sort((a, b) => a.urutan - b.urutan)
      .map((reqItem) => reqItem.deskripsi),
    createdAt: row.createdAt,
  };
}

export function createServicesRouter(db: AppDatabase): Router {
  const router = Router();

  // Seluruh endpoint katalog memerlukan pengguna yang sudah login ([PB-02] & [NFR-01])
  router.use(requireAuth);

  /**
   * GET /api/services
   * [PB-03] & [IMP-05] Mengambil daftar katalog layanan akademik beserta
   * relasi kategori, unit tujuan, dan persyaratan langsung melalui query SQL
   * terparameterisasi pada SQLite (Drizzle ORM).
   * Mendukung filter query SQL: ?search=, ?kategori=, dan ?unitTujuan=.
   */
  router.get('/', async (req, res, next) => {
    try {
      const search =
        typeof req.query.search === 'string'
          ? req.query.search.trim().toLowerCase()
          : '';
      const kategori =
        typeof req.query.kategori === 'string' ? req.query.kategori.trim() : '';
      const unitTujuan =
        typeof req.query.unitTujuan === 'string'
          ? req.query.unitTujuan.trim()
          : '';

      const conditions: SQL[] = [eq(services.isActive, true)];

      if (kategori && kategori !== 'ALL') {
        conditions.push(
          inArray(
            services.categoryId,
            db
              .select({ id: serviceCategories.id })
              .from(serviceCategories)
              .where(eq(serviceCategories.nama, kategori))
          )
        );
      }

      if (unitTujuan && unitTujuan !== 'ALL') {
        conditions.push(
          inArray(
            services.targetUnitId,
            db
              .select({ id: targetUnits.id })
              .from(targetUnits)
              .where(eq(targetUnits.nama, unitTujuan))
          )
        );
      }

      if (search) {
        const likePattern = `%${escapeSqliteLike(search)}%`;
        const searchCondition = or(
          sql<boolean>`lower(${services.nama}) LIKE ${likePattern} ESCAPE '\\'`,
          sql<boolean>`lower(${services.deskripsi}) LIKE ${likePattern} ESCAPE '\\'`,
          inArray(
            services.categoryId,
            db
              .select({ id: serviceCategories.id })
              .from(serviceCategories)
              .where(
                sql<boolean>`lower(${serviceCategories.nama}) LIKE ${likePattern} ESCAPE '\\'`
              )
          ),
          inArray(
            services.targetUnitId,
            db
              .select({ id: targetUnits.id })
              .from(targetUnits)
              .where(
                sql<boolean>`lower(${targetUnits.nama}) LIKE ${likePattern} ESCAPE '\\'`
              )
          ),
          exists(
            db
              .select({ one: sql`1` })
              .from(serviceRequirements)
              .where(
                and(
                  eq(serviceRequirements.serviceId, services.id),
                  sql<boolean>`lower(${serviceRequirements.deskripsi}) LIKE ${likePattern} ESCAPE '\\'`
                )
              )
          )
        );

        if (searchCondition) {
          conditions.push(searchCondition);
        }
      }

      const rows = await db.query.services.findMany({
        where: and(...conditions),
        orderBy: [asc(services.createdAt)],
        with: {
          category: true,
          targetUnit: true,
          requirements: {
            orderBy: [asc(serviceRequirements.urutan)],
          },
        },
      });

      res.json({
        success: true,
        data: rows.map(mapServiceRowToDto),
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/services/:id
   * [PB-03] & [IMP-05] Mengambil detail satu layanan akademik berdasarkan ID.
   */
  router.get('/:id', async (req, res, next) => {
    try {
      const serviceId = req.params.id?.trim();
      if (!serviceId) {
        res.status(400).json({
          success: false,
          error: 'ID layanan wajib disertakan.',
        });
        return;
      }

      const row = await db.query.services.findFirst({
        where: and(eq(services.id, serviceId), eq(services.isActive, true)),
        with: {
          category: true,
          targetUnit: true,
          requirements: {
            orderBy: [asc(serviceRequirements.urutan)],
          },
        },
      });

      if (!row) {
        res.status(404).json({
          success: false,
          error: 'Layanan akademik dengan ID tersebut tidak ditemukan.',
        });
        return;
      }

      res.json({
        success: true,
        data: mapServiceRowToDto(row),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
