import { NextFunction, Request, Response, Router } from 'express';
import { and, asc, count, eq } from 'drizzle-orm';
import multer from 'multer';
import { AppDatabase } from '../db/index.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { generateEntityId } from '../utils/crypto.ts';
import {
  ALLOWED_DOCUMENT_EXTENSIONS_LABEL,
  deleteRequestResultFile,
  detectMimeFromBuffer,
  MAX_DOCUMENT_SIZE_BYTES,
  sanitizeOriginalFilename,
  saveRequestResultFile,
} from '../utils/fileStorage.ts';
import {
  findRequestDetailById,
  listAdminRequests,
  mapRequestRowToDto,
} from '../utils/requestMapper.ts';
import {
  requestResultDocuments,
  requestStatusLogs,
  serviceCategories,
  serviceRequests,
  serviceRequirements,
  services,
  targetUnits,
  users,
} from '../db/schema.ts';
import type {
  KatalogLayanan,
  RequestStatus,
  ServiceFieldErrors,
  ServicePayload,
} from '../../src/types/index.ts';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function isPgUniqueError(err: unknown): boolean {
  return (
    err instanceof Error && (err as { code?: string }).code === '23505'
  );
}

function isPgForeignKeyError(err: unknown): boolean {
  return (
    err instanceof Error && (err as { code?: string }).code === '23503'
  );
}

function mapAdminServiceDto(row: {
  id: string;
  nama: string;
  categoryId: string;
  targetUnitId: string;
  deskripsi: string;
  isActive: boolean;
  createdAt: Date;
  category: { nama: string };
  targetUnit: { nama: string };
  requirements: Array<{ deskripsi: string; urutan: number }>;
}): KatalogLayanan {
  return {
    id: row.id,
    nama: row.nama,
    kategori: row.category.nama,
    categoryId: row.categoryId,
    unitTujuan: row.targetUnit.nama,
    targetUnitId: row.targetUnitId,
    deskripsi: row.deskripsi,
    persyaratan: [...row.requirements]
      .sort((a, b) => a.urutan - b.urutan)
      .map((r) => r.deskripsi),
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

function validateServiceBody(body: Partial<ServicePayload>): {
  cleaned: ServicePayload;
  fieldErrors: ServiceFieldErrors;
} {
  const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
  const categoryId =
    typeof body.categoryId === 'string' ? body.categoryId.trim() : '';
  const targetUnitId =
    typeof body.targetUnitId === 'string' ? body.targetUnitId.trim() : '';
  const deskripsi =
    typeof body.deskripsi === 'string' ? body.deskripsi.trim() : '';
  const rawReqs = Array.isArray(body.persyaratan) ? body.persyaratan : [];
  const persyaratan = rawReqs
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);

  const fieldErrors: ServiceFieldErrors = {};

  if (!nama) {
    fieldErrors.nama = 'Nama layanan wajib diisi.';
  } else if (nama.length < 3) {
    fieldErrors.nama = 'Nama layanan minimal terdiri dari 3 karakter.';
  }

  if (!categoryId) {
    fieldErrors.categoryId = 'Kategori layanan wajib dipilih.';
  }

  if (!targetUnitId) {
    fieldErrors.targetUnitId = 'Unit tujuan penyelenggara wajib dipilih.';
  }

  if (!deskripsi) {
    fieldErrors.deskripsi = 'Deskripsi layanan wajib diisi.';
  } else if (deskripsi.length < 10) {
    fieldErrors.deskripsi = 'Deskripsi layanan minimal terdiri dari 10 karakter.';
  }

  if (persyaratan.length === 0) {
    fieldErrors.persyaratan =
      'Minimal terdapat 1 persyaratan dokumen untuk layanan ini.';
  }

  return {
    cleaned: {
      nama,
      categoryId,
      targetUnitId,
      deskripsi,
      persyaratan,
    },
    fieldErrors,
  };
}

export function createAdminRouter(db: AppDatabase): Router {
  const router = Router();

  const uploadResultMiddleware = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_DOCUMENT_SIZE_BYTES,
      files: 1,
    },
  });

  function handleResultFileUpload(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    uploadResultMiddleware.single('file')(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          success: false,
          error: 'Ukuran dokumen hasil melebihi batas maksimal 5 MB.',
        });
        return;
      }
      if (err instanceof multer.MulterError) {
        res.status(400).json({
          success: false,
          error: `Gagal memproses dokumen hasil (${err.message}).`,
        });
        return;
      }
      next(err);
    });
  }

  // Hanya dapat diakses oleh sesi terautentikasi dengan role 'superadmin' ([PB-02] & [IMP-03])
  router.use(requireAuth, requireRole('superadmin'));

  /**
   * GET /api/admin/summary
   * Mengambil ringkasan metrik sistem dari database PostgreSQL khusus untuk Dashboard Superadmin.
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

  /* ==========================================================================
   * [PB-07] / [IMP-18]: MANAJEMEN MASTER KATEGORI LAYANAN
   * ======================================================================== */

  router.get('/categories', async (_req, res, next) => {
    try {
      const rows = await db.query.serviceCategories.findMany({
        orderBy: [asc(serviceCategories.nama)],
      });
      res.json({
        success: true,
        data: rows.map((r) => ({
          id: r.id,
          nama: r.nama,
          slug: r.slug,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/categories', async (req, res, next) => {
    try {
      const nama =
        typeof req.body?.nama === 'string' ? req.body.nama.trim() : '';
      if (!nama || nama.length < 2) {
        res.status(400).json({
          success: false,
          error: 'Nama kategori minimal terdiri dari 2 karakter.',
        });
        return;
      }

      const slug = slugify(nama) || generateEntityId('cat');
      const id = `cat-${slug}`.slice(0, 64);

      try {
        await db.insert(serviceCategories).values({
          id,
          nama,
          slug,
          createdAt: new Date(),
        });
      } catch (err) {
        if (isPgUniqueError(err)) {
          res.status(409).json({
            success: false,
            error: 'Kategori dengan nama tersebut sudah ada.',
          });
          return;
        }
        throw err;
      }

      const created = await db.query.serviceCategories.findFirst({
        where: eq(serviceCategories.id, id),
      });

      res.status(201).json({
        success: true,
        data: {
          id: created!.id,
          nama: created!.nama,
          slug: created!.slug,
          createdAt: created!.createdAt.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/categories/:id', async (req, res, next) => {
    try {
      const id = req.params.id?.trim();
      const nama =
        typeof req.body?.nama === 'string' ? req.body.nama.trim() : '';
      if (!id || !nama || nama.length < 2) {
        res.status(400).json({
          success: false,
          error: 'Nama kategori minimal terdiri dari 2 karakter.',
        });
        return;
      }

      const existing = await db.query.serviceCategories.findFirst({
        where: eq(serviceCategories.id, id),
      });
      if (!existing) {
        res.status(404).json({
          success: false,
          error: 'Kategori layanan tidak ditemukan.',
        });
        return;
      }

      const slug = slugify(nama) || existing.slug;
      try {
        await db
          .update(serviceCategories)
          .set({ nama, slug })
          .where(eq(serviceCategories.id, id));
      } catch (err) {
        if (isPgUniqueError(err)) {
          res.status(409).json({
            success: false,
            error: 'Nama kategori sudah digunakan oleh kategori lain.',
          });
          return;
        }
        throw err;
      }

      res.json({
        success: true,
        data: {
          id,
          nama,
          slug,
          createdAt: existing.createdAt.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/categories/:id', async (req, res, next) => {
    try {
      const id = req.params.id?.trim();
      if (!id) {
        res.status(400).json({ success: false, error: 'ID kategori wajib diisi.' });
        return;
      }

      const [{ usedCount }] = await db
        .select({ usedCount: count() })
        .from(services)
        .where(eq(services.categoryId, id));

      if (Number(usedCount) > 0) {
        res.status(409).json({
          success: false,
          error:
            'Kategori tidak dapat dihapus karena masih digunakan oleh layanan aktif/terarsip.',
        });
        return;
      }

      const deleted = await db
        .delete(serviceCategories)
        .where(eq(serviceCategories.id, id))
        .returning({ id: serviceCategories.id });

      if (deleted.length === 0) {
        res.status(404).json({
          success: false,
          error: 'Kategori layanan tidak ditemukan.',
        });
        return;
      }

      res.json({ success: true });
    } catch (err) {
      if (isPgForeignKeyError(err)) {
        res.status(409).json({
          success: false,
          error: 'Kategori masih digunakan oleh layanan di katalog.',
        });
        return;
      }
      next(err);
    }
  });

  /* ==========================================================================
   * [PB-07] / [IMP-18]: MANAJEMEN MASTER UNIT TUJUAN PENYELENGGARA
   * ======================================================================== */

  router.get('/units', async (_req, res, next) => {
    try {
      const rows = await db.query.targetUnits.findMany({
        orderBy: [asc(targetUnits.nama)],
      });
      res.json({
        success: true,
        data: rows.map((r) => ({
          id: r.id,
          nama: r.nama,
          kode: r.kode,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/units', async (req, res, next) => {
    try {
      const nama =
        typeof req.body?.nama === 'string' ? req.body.nama.trim() : '';
      const kode =
        typeof req.body?.kode === 'string'
          ? req.body.kode.trim().toUpperCase()
          : '';

      if (!nama || nama.length < 2 || !kode) {
        res.status(400).json({
          success: false,
          error: 'Nama unit tujuan dan kode unit wajib diisi.',
        });
        return;
      }

      const id = `unit-${slugify(kode) || generateEntityId('u')}`.slice(0, 64);
      try {
        await db.insert(targetUnits).values({
          id,
          nama,
          kode,
          createdAt: new Date(),
        });
      } catch (err) {
        if (isPgUniqueError(err)) {
          res.status(409).json({
            success: false,
            error: 'Nama atau kode unit tujuan sudah terdaftar.',
          });
          return;
        }
        throw err;
      }

      const created = await db.query.targetUnits.findFirst({
        where: eq(targetUnits.id, id),
      });

      res.status(201).json({
        success: true,
        data: {
          id: created!.id,
          nama: created!.nama,
          kode: created!.kode,
          createdAt: created!.createdAt.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/units/:id', async (req, res, next) => {
    try {
      const id = req.params.id?.trim();
      const nama =
        typeof req.body?.nama === 'string' ? req.body.nama.trim() : '';
      const kode =
        typeof req.body?.kode === 'string'
          ? req.body.kode.trim().toUpperCase()
          : '';

      if (!id || !nama || !kode) {
        res.status(400).json({
          success: false,
          error: 'Nama unit tujuan dan kode unit wajib diisi.',
        });
        return;
      }

      const existing = await db.query.targetUnits.findFirst({
        where: eq(targetUnits.id, id),
      });
      if (!existing) {
        res.status(404).json({
          success: false,
          error: 'Unit tujuan tidak ditemukan.',
        });
        return;
      }

      try {
        await db
          .update(targetUnits)
          .set({ nama, kode })
          .where(eq(targetUnits.id, id));
      } catch (err) {
        if (isPgUniqueError(err)) {
          res.status(409).json({
            success: false,
            error: 'Nama atau kode unit tujuan sudah digunakan unit lain.',
          });
          return;
        }
        throw err;
      }

      res.json({
        success: true,
        data: {
          id,
          nama,
          kode,
          createdAt: existing.createdAt.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/units/:id', async (req, res, next) => {
    try {
      const id = req.params.id?.trim();
      if (!id) {
        res.status(400).json({ success: false, error: 'ID unit wajib diisi.' });
        return;
      }

      const [{ usedCount }] = await db
        .select({ usedCount: count() })
        .from(services)
        .where(eq(services.targetUnitId, id));

      if (Number(usedCount) > 0) {
        res.status(409).json({
          success: false,
          error:
            'Unit tujuan tidak dapat dihapus karena masih digunakan oleh layanan di katalog.',
        });
        return;
      }

      const deleted = await db
        .delete(targetUnits)
        .where(eq(targetUnits.id, id))
        .returning({ id: targetUnits.id });

      if (deleted.length === 0) {
        res.status(404).json({
          success: false,
          error: 'Unit tujuan tidak ditemukan.',
        });
        return;
      }

      res.json({ success: true });
    } catch (err) {
      if (isPgForeignKeyError(err)) {
        res.status(409).json({
          success: false,
          error: 'Unit tujuan masih digunakan oleh layanan di katalog.',
        });
        return;
      }
      next(err);
    }
  });

  /* ==========================================================================
   * [PB-07] / [IMP-17]: CRUD KATALOG LAYANAN AKADEMIK OLEH SUPERADMIN
   * ======================================================================== */

  router.get('/services', async (_req, res, next) => {
    try {
      const rows = await db.query.services.findMany({
        where: eq(services.isActive, true),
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
        data: rows.map(mapAdminServiceDto),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/services', async (req, res, next) => {
    try {
      const { cleaned, fieldErrors } = validateServiceBody(req.body ?? {});
      if (Object.keys(fieldErrors).length > 0) {
        res.status(400).json({
          success: false,
          error: 'Mohon periksa kembali isian formulir layanan.',
          fieldErrors,
        });
        return;
      }

      const [categoryExists, unitExists] = await Promise.all([
        db.query.serviceCategories.findFirst({
          where: eq(serviceCategories.id, cleaned.categoryId),
        }),
        db.query.targetUnits.findFirst({
          where: eq(targetUnits.id, cleaned.targetUnitId),
        }),
      ]);

      if (!categoryExists || !unitExists) {
        res.status(400).json({
          success: false,
          error: 'Kategori atau unit tujuan yang dipilih tidak ditemukan.',
        });
        return;
      }

      const baseSlug = slugify(cleaned.nama) || generateEntityId('srv');
      const existingBySlug = await db.query.services.findFirst({
        where: eq(services.id, baseSlug),
      });
      const serviceId = existingBySlug
        ? `${baseSlug.slice(0, 80)}-${generateEntityId('s').slice(-4)}`
        : baseSlug.slice(0, 100);

      const now = new Date();
      await db.transaction(async (tx) => {
        await tx.insert(services).values({
          id: serviceId,
          nama: cleaned.nama,
          categoryId: cleaned.categoryId,
          targetUnitId: cleaned.targetUnitId,
          deskripsi: cleaned.deskripsi,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(serviceRequirements).values(
          cleaned.persyaratan.map((desc, idx) => ({
            serviceId,
            deskripsi: desc,
            urutan: idx + 1,
          }))
        );
      });

      const created = await db.query.services.findFirst({
        where: eq(services.id, serviceId),
        with: {
          category: true,
          targetUnit: true,
          requirements: {
            orderBy: [asc(serviceRequirements.urutan)],
          },
        },
      });

      res.status(201).json({
        success: true,
        data: mapAdminServiceDto(created!),
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/services/:id', async (req, res, next) => {
    try {
      const id = req.params.id?.trim();
      if (!id) {
        res.status(400).json({ success: false, error: 'ID layanan wajib diisi.' });
        return;
      }

      const existing = await db.query.services.findFirst({
        where: and(eq(services.id, id), eq(services.isActive, true)),
      });
      if (!existing) {
        res.status(404).json({
          success: false,
          error: 'Layanan akademik tidak ditemukan.',
        });
        return;
      }

      const { cleaned, fieldErrors } = validateServiceBody(req.body ?? {});
      if (Object.keys(fieldErrors).length > 0) {
        res.status(400).json({
          success: false,
          error: 'Mohon periksa kembali isian formulir layanan.',
          fieldErrors,
        });
        return;
      }

      const [categoryExists, unitExists] = await Promise.all([
        db.query.serviceCategories.findFirst({
          where: eq(serviceCategories.id, cleaned.categoryId),
        }),
        db.query.targetUnits.findFirst({
          where: eq(targetUnits.id, cleaned.targetUnitId),
        }),
      ]);

      if (!categoryExists || !unitExists) {
        res.status(400).json({
          success: false,
          error: 'Kategori atau unit tujuan yang dipilih tidak ditemukan.',
        });
        return;
      }

      await db.transaction(async (tx) => {
        await tx
          .update(services)
          .set({
            nama: cleaned.nama,
            categoryId: cleaned.categoryId,
            targetUnitId: cleaned.targetUnitId,
            deskripsi: cleaned.deskripsi,
            updatedAt: new Date(),
          })
          .where(eq(services.id, id));

        await tx
          .delete(serviceRequirements)
          .where(eq(serviceRequirements.serviceId, id));

        await tx.insert(serviceRequirements).values(
          cleaned.persyaratan.map((desc, idx) => ({
            serviceId: id,
            deskripsi: desc,
            urutan: idx + 1,
          }))
        );
      });

      const updated = await db.query.services.findFirst({
        where: eq(services.id, id),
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
        data: mapAdminServiceDto(updated!),
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/services/:id', async (req, res, next) => {
    try {
      const id = req.params.id?.trim();
      if (!id) {
        res.status(400).json({ success: false, error: 'ID layanan wajib diisi.' });
        return;
      }

      const existing = await db.query.services.findFirst({
        where: and(eq(services.id, id), eq(services.isActive, true)),
      });
      if (!existing) {
        res.status(404).json({
          success: false,
          error: 'Layanan akademik tidak ditemukan.',
        });
        return;
      }

      const [{ requestCount }] = await db
        .select({ requestCount: count() })
        .from(serviceRequests)
        .where(eq(serviceRequests.serviceId, id));

      if (Number(requestCount) > 0) {
        // Soft delete agar integritas Foreign Key pada histori permohonan mahasiswa tetap terjaga
        await db
          .update(services)
          .set({ isActive: false, updatedAt: new Date() })
          .where(eq(services.id, id));

        res.json({
          success: true,
          data: { mode: 'archived' },
        });
        return;
      }

      await db.delete(services).where(eq(services.id, id));
      res.json({
        success: true,
        data: { mode: 'deleted' },
      });
    } catch (err) {
      next(err);
    }
  });

  /* ==========================================================================
   * [PB-08] & [PB-09]: VERIFIKASI, PENGELOLAAN PER UNIT, & STATUS PERMOHONAN
   * ======================================================================== */

  const VALID_STATUSES: ReadonlySet<RequestStatus> = new Set([
    'submitted',
    'in_review',
    'revision_needed',
    'approved',
    'rejected',
    'completed',
  ]);

  const ADMIN_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
    submitted: ['in_review', 'revision_needed', 'approved', 'rejected'],
    in_review: ['revision_needed', 'approved', 'rejected', 'completed'],
    revision_needed: ['in_review', 'approved', 'rejected'],
    approved: ['completed', 'revision_needed'],
    rejected: [],
    completed: [],
  };

  /**
   * GET /api/admin/requests
   * [PB-08] / [IMP-19] / [IMP-22] Daftar seluruh permohonan masuk dengan filter
   * berdasarkan unit tujuan (`?unitTujuanId=`), status (`?status=`), dan pencarian (`?search=`).
   */
  router.get('/requests', async (req, res, next) => {
    try {
      const rawStatus =
        typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const statusFilter =
        rawStatus &&
        rawStatus !== 'ALL' &&
        VALID_STATUSES.has(rawStatus as RequestStatus)
          ? (rawStatus as RequestStatus)
          : undefined;
      const unitTujuanId =
        typeof req.query.unitTujuanId === 'string'
          ? req.query.unitTujuanId.trim()
          : undefined;
      const search =
        typeof req.query.search === 'string'
          ? req.query.search.trim()
          : undefined;

      const list = await listAdminRequests(db, {
        status: statusFilter,
        unitTujuanId,
        search,
      });

      res.json({
        success: true,
        data: list,
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * PATCH /api/admin/requests/:id/status
   * [PB-08] & [PB-09] ([IMP-21], [IMP-24], [IMP-25], [INT-04])
   * Memperbarui status verifikasi permohonan & mencatat riwayat perubahan status ke PostgreSQL.
   */
  router.patch('/requests/:id/status', async (req, res, next) => {
    try {
      const requestId = req.params.id?.trim();
      const nextStatusRaw =
        typeof req.body?.status === 'string' ? req.body.status.trim() : '';
      const catatan =
        typeof req.body?.catatan === 'string' ? req.body.catatan.trim() : '';

      if (!requestId || !VALID_STATUSES.has(nextStatusRaw as RequestStatus)) {
        res.status(400).json({
          success: false,
          error: 'Status permohonan yang dipilih tidak valid.',
        });
        return;
      }

      const nextStatus = nextStatusRaw as RequestStatus;
      const existing = await db.query.serviceRequests.findFirst({
        where: eq(serviceRequests.id, requestId),
      });

      if (!existing) {
        res.status(404).json({
          success: false,
          error: 'Data permohonan tidak ditemukan.',
        });
        return;
      }

      const allowedNext = ADMIN_TRANSITIONS[existing.status] ?? [];
      if (!allowedNext.includes(nextStatus)) {
        res.status(400).json({
          success: false,
          error: `Perubahan status dari "${existing.status}" ke "${nextStatus}" tidak diizinkan.`,
        });
        return;
      }

      if (
        (nextStatus === 'rejected' || nextStatus === 'revision_needed') &&
        catatan.length < 5
      ) {
        res.status(400).json({
          success: false,
          error:
            'Catatan alasan wajib diisi (minimal 5 karakter) saat menolak atau meminta perbaikan dokumen.',
        });
        return;
      }

      const defaultNoteMap: Record<RequestStatus, string> = {
        submitted: 'Permohonan diajukan kembali.',
        in_review: 'Berkas permohonan sedang diverifikasi oleh Superadmin.',
        revision_needed: 'Superadmin meminta perbaikan dokumen persyaratan.',
        approved: 'Permohonan layanan telah disetujui oleh Superadmin.',
        rejected: 'Permohonan layanan ditolak oleh Superadmin.',
        completed: 'Permohonan layanan telah selesai diproses.',
      };

      const now = new Date();
      await db.transaction(async (tx) => {
        await tx
          .update(serviceRequests)
          .set({
            status: nextStatus,
            updatedAt: now,
          })
          .where(eq(serviceRequests.id, requestId));

        await tx.insert(requestStatusLogs).values({
          requestId,
          changedByUserId: req.currentUser!.id,
          status: nextStatus,
          catatan: catatan || defaultNoteMap[nextStatus],
          createdAt: now,
        });
      });

      const updated = await findRequestDetailById(db, requestId);
      res.json({
        success: true,
        data: mapRequestRowToDto(updated!),
      });
    } catch (err) {
      next(err);
    }
  });

  /* ==========================================================================
   * [PB-10] / [IMP-26] & [IMP-28]: PENERBITAN DOKUMEN HASIL LAYANAN
   * ======================================================================== */

  /**
   * POST /api/admin/requests/:id/result-documents
   * Superadmin mengunggah dokumen hasil layanan untuk permohonan yang disetujui/selesai.
   */
  router.post(
    '/requests/:id/result-documents',
    handleResultFileUpload,
    async (req, res, next) => {
      let savedRequestId: string | null = null;
      let savedStoredName: string | null = null;

      try {
        const requestId = req.params.id?.trim();
        if (!requestId) {
          res.status(400).json({
            success: false,
            error: 'ID permohonan wajib disertakan.',
          });
          return;
        }

        const existing = await db.query.serviceRequests.findFirst({
          where: eq(serviceRequests.id, requestId),
        });

        if (!existing) {
          res.status(404).json({
            success: false,
            error: 'Data permohonan tidak ditemukan.',
          });
          return;
        }

        if (existing.status !== 'approved' && existing.status !== 'completed') {
          res.status(400).json({
            success: false,
            error:
              'Dokumen hasil layanan hanya dapat diterbitkan untuk permohonan berstatus Disetujui atau Selesai.',
          });
          return;
        }

        const file = req.file;
        if (!file || !file.buffer || file.buffer.length === 0) {
          res.status(400).json({
            success: false,
            error: 'Berkas dokumen hasil layanan wajib dipilih.',
          });
          return;
        }

        if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
          res.status(400).json({
            success: false,
            error: 'Ukuran dokumen hasil melebihi batas maksimal 5 MB.',
          });
          return;
        }

        const detected = detectMimeFromBuffer(file.buffer);
        if (!detected) {
          res.status(400).json({
            success: false,
            error: `Format berkas tidak valid. Hanya menerima ${ALLOWED_DOCUMENT_EXTENSIONS_LABEL}.`,
          });
          return;
        }

        const rawTitle =
          typeof req.body?.title === 'string' ? req.body.title.trim() : '';
        const title = (rawTitle || 'Dokumen Hasil Layanan Resmi').slice(0, 255);
        const originalName = sanitizeOriginalFilename(file.originalname);

        const docId = generateEntityId('res');
        const { storedName } = await saveRequestResultFile(
          existing.id,
          docId,
          detected.extension,
          file.buffer
        );
        savedRequestId = existing.id;
        savedStoredName = storedName;

        const now = new Date();
        await db.transaction(async (tx) => {
          await tx.insert(requestResultDocuments).values({
            id: docId,
            requestId: existing.id,
            title,
            originalName,
            storedName,
            mimeType: detected.mimeType,
            sizeBytes: file.size,
            uploadedByUserId: req.currentUser!.id,
            createdAt: now,
          });

          if (existing.status === 'approved') {
            await tx
              .update(serviceRequests)
              .set({
                status: 'completed',
                updatedAt: now,
              })
              .where(eq(serviceRequests.id, existing.id));

            await tx.insert(requestStatusLogs).values({
              requestId: existing.id,
              changedByUserId: req.currentUser!.id,
              status: 'completed',
              catatan: `Dokumen hasil layanan "${title}" telah diterbitkan dan siap diunduh oleh mahasiswa.`,
              createdAt: now,
            });
          }
        });

        const updated = await findRequestDetailById(db, existing.id);
        res.status(201).json({
          success: true,
          data: mapRequestRowToDto(updated!),
        });
      } catch (err) {
        if (savedRequestId && savedStoredName) {
          await deleteRequestResultFile(savedRequestId, savedStoredName);
        }
        next(err);
      }
    }
  );

  router.delete(
    '/requests/:id/result-documents/:docId',
    async (req, res, next) => {
      try {
        const requestId = req.params.id?.trim();
        const docId = req.params.docId?.trim();

        const docRow = await db.query.requestResultDocuments.findFirst({
          where: and(
            eq(requestResultDocuments.id, docId),
            eq(requestResultDocuments.requestId, requestId)
          ),
        });

        if (!docRow) {
          res.status(404).json({
            success: false,
            error: 'Dokumen hasil layanan tidak ditemukan.',
          });
          return;
        }

        await db
          .delete(requestResultDocuments)
          .where(eq(requestResultDocuments.id, docRow.id));
        await deleteRequestResultFile(requestId, docRow.storedName);

        const updated = await findRequestDetailById(db, requestId);
        res.json({
          success: true,
          data: mapRequestRowToDto(updated!),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
