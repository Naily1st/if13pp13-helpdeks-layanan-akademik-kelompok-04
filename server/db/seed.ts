import 'dotenv/config';
import { count } from 'drizzle-orm';
import { AppDatabase, closeDb, getDb, runMigrations } from './index.ts';
import {
  serviceCategories,
  serviceRequirements,
  services,
  targetUnits,
  users,
} from './schema.ts';
import { generateSalt, hashPassword } from '../utils/crypto.ts';

const SEED_CATEGORIES = [
  {
    id: 'cat-surat-keterangan',
    nama: 'Surat Keterangan',
    slug: 'surat-keterangan',
    createdAt: new Date('2026-10-21T07:00:00.000Z'),
  },
  {
    id: 'cat-transkrip-nilai',
    nama: 'Transkrip & Nilai',
    slug: 'transkrip-nilai',
    createdAt: new Date('2026-10-21T07:00:00.000Z'),
  },
  {
    id: 'cat-status-mahasiswa',
    nama: 'Status Mahasiswa',
    slug: 'status-mahasiswa',
    createdAt: new Date('2026-10-21T07:00:00.000Z'),
  },
  {
    id: 'cat-administrasi-legalisir',
    nama: 'Administrasi & Legalisir',
    slug: 'administrasi-legalisir',
    createdAt: new Date('2026-10-21T07:00:00.000Z'),
  },
];

const SEED_TARGET_UNITS = [
  {
    id: 'unit-baa',
    nama: 'Direktorat Akademik (BAA)',
    kode: 'BAA',
    createdAt: new Date('2026-10-21T07:00:00.000Z'),
  },
  {
    id: 'unit-fakultas-prodi',
    nama: 'Fakultas & Program Studi',
    kode: 'FAK-PRODI',
    createdAt: new Date('2026-10-21T07:00:00.000Z'),
  },
  {
    id: 'unit-kemahasiswaan',
    nama: 'Bagian Kemahasiswaan',
    kode: 'KEMAHASISWAAN',
    createdAt: new Date('2026-10-21T07:00:00.000Z'),
  },
];

const SEED_SERVICES = [
  {
    id: 'surat-keterangan-aktif-kuliah',
    nama: 'Surat Keterangan Aktif Kuliah',
    categoryId: 'cat-surat-keterangan',
    targetUnitId: 'unit-baa',
    deskripsi:
      'Penerbitan surat keterangan resmi yang menyatakan mahasiswa berstatus aktif pada semester berjalan untuk keperluan beasiswa, tunjangan orang tua, atau administrasi eksternal.',
    persyaratan: [
      'Scan Kartu Tanda Mahasiswa (KTM) aktif',
      'Bukti pembayaran UKT semester berjalan',
      'Surat pengantar permohonan',
    ],
    createdAt: new Date('2026-10-21T08:00:00.000Z'),
  },
  {
    id: 'transkrip-nilai-sementara',
    nama: 'Transkrip Nilai Sementara',
    categoryId: 'cat-transkrip-nilai',
    targetUnitId: 'unit-fakultas-prodi',
    deskripsi:
      'Pencetakan rekapitulasi nilai mata kuliah yang telah ditempuh mahasiswa hingga semester terakhir sebagai lampiran pendaftaran magang, studi independen, atau beasiswa.',
    persyaratan: [
      'Scan KTM aktif',
      'Kartu Rencana Studi (KRS) semester berjalan',
    ],
    createdAt: new Date('2026-10-21T08:05:00.000Z'),
  },
  {
    id: 'pengajuan-cuti-akademik',
    nama: 'Pengajuan Cuti Akademik',
    categoryId: 'cat-status-mahasiswa',
    targetUnitId: 'unit-baa',
    deskripsi:
      'Permohonan berhenti sementara dari kegiatan perkuliahan selama satu atau dua semester dengan persetujuan Dosen Wali dan pimpinan fakultas sesuai kalender akademik UISI.',
    persyaratan: [
      'Surat permohonan cuti bertanda tangan orang tua/wali',
      'Surat keterangan bebas tanggungan keuangan',
      'Lembar persetujuan Dosen Wali',
    ],
    createdAt: new Date('2026-10-21T08:10:00.000Z'),
  },
  {
    id: 'legalisir-dokumen-akademik',
    nama: 'Legalisir Dokumen Akademik',
    categoryId: 'cat-administrasi-legalisir',
    targetUnitId: 'unit-baa',
    deskripsi:
      'Pengesahan salinan dokumen akademik resmi seperti transkrip nilai, surat keterangan lulus, atau ijazah untuk kebutuhan instansi maupun rekrutmen.',
    persyaratan: [
      'Scan dokumen asli yang akan dilegalisir',
      'Scan KTM atau identitas diri yang masih berlaku',
    ],
    createdAt: new Date('2026-10-21T08:15:00.000Z'),
  },
  {
    id: 'surat-rekomendasi-beasiswa',
    nama: 'Surat Rekomendasi Beasiswa',
    categoryId: 'cat-surat-keterangan',
    targetUnitId: 'unit-kemahasiswaan',
    deskripsi:
      'Penerbitan surat rekomendasi resmi dari institusi bagi mahasiswa aktif yang mendaftar program beasiswa internal maupun eksternal.',
    persyaratan: [
      'Scan KTM aktif',
      'Transkrip nilai semester terakhir',
      'Bukti pendaftaran atau informasi program beasiswa tujuan',
    ],
    createdAt: new Date('2026-10-21T08:20:00.000Z'),
  },
];

/**
 * Mengisi data awal sintetis (akun demo & katalog layanan UISI) ke PostgreSQL secara idempoten.
 */
export async function seedDatabase(targetDb?: AppDatabase): Promise<void> {
  const db = targetDb ?? getDb();

  const [{ totalUsers }] = await db
    .select({ totalUsers: count() })
    .from(users);

  if (Number(totalUsers) === 0) {
    const adminSalt = generateSalt();
    const adminHash = await hashPassword('admin123', adminSalt);

    const studentSalt = generateSalt();
    const studentHash = await hashPassword('mahasiswa123', studentSalt);

    await db
      .insert(users)
      .values([
        {
          id: 'usr-admin-01',
          nama: 'Superadmin Akademik UISI',
          nim: null,
          prodi: null,
          email: 'admin@uisi.ac.id',
          passwordHash: adminHash,
          passwordSalt: adminSalt,
          role: 'superadmin',
          createdAt: new Date('2026-10-21T07:00:00.000Z'),
          updatedAt: new Date('2026-10-21T07:00:00.000Z'),
        },
        {
          id: 'usr-mhs-01',
          nama: 'Budi Santoso',
          nim: '3012310001',
          prodi: 'Informatika',
          email: 'budi@student.uisi.ac.id',
          passwordHash: studentHash,
          passwordSalt: studentSalt,
          role: 'mahasiswa',
          createdAt: new Date('2026-10-21T07:30:00.000Z'),
          updatedAt: new Date('2026-10-21T07:30:00.000Z'),
        },
      ])
      .onConflictDoNothing();
  }

  const [{ totalServices }] = await db
    .select({ totalServices: count() })
    .from(services);

  if (Number(totalServices) === 0) {
    await db
      .insert(serviceCategories)
      .values(SEED_CATEGORIES)
      .onConflictDoNothing();

    await db
      .insert(targetUnits)
      .values(SEED_TARGET_UNITS)
      .onConflictDoNothing();

    for (const item of SEED_SERVICES) {
      await db
        .insert(services)
        .values({
          id: item.id,
          nama: item.nama,
          categoryId: item.categoryId,
          targetUnitId: item.targetUnitId,
          deskripsi: item.deskripsi,
          isActive: true,
          createdAt: item.createdAt,
          updatedAt: item.createdAt,
        })
        .onConflictDoNothing();

      const reqRows = item.persyaratan.map((deskripsi, idx) => ({
        serviceId: item.id,
        deskripsi,
        urutan: idx + 1,
      }));
      await db.insert(serviceRequirements).values(reqRows);
    }
  }
}

export async function initializeDatabase(
  targetDb?: AppDatabase
): Promise<AppDatabase> {
  const db = targetDb ?? getDb();
  await runMigrations(db);
  await seedDatabase(db);
  return db;
}

const isDirectExecution =
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('server/db/seed.ts');

if (isDirectExecution) {
  initializeDatabase()
    .then(async () => {
      console.log(
        '[DB] Migrasi PostgreSQL & seeding data awal Sistem Layanan Akademik UISI berhasil.'
      );
      await closeDb();
    })
    .catch(async (err) => {
      console.error('[DB] Gagal menginisialisasi database PostgreSQL:', err);
      await closeDb();
      process.exit(1);
    });
}
