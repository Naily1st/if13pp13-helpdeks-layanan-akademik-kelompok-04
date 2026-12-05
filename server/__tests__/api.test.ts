import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { createApp } from '../app.ts';
import {
  AppDatabase,
  createDatabaseConnection,
  runMigrations,
} from '../db/index.ts';
import { users } from '../db/schema.ts';
import { seedDatabase } from '../db/seed.ts';

let server: http.Server;
let baseUrl = '';
let db: AppDatabase;
let closeSqlite: () => void;

interface HttpTestResponse<T = unknown> {
  status: number;
  cookie: string | null;
  headers: Headers;
  json: {
    success: boolean;
    data?: T;
    error?: string;
    fieldErrors?: Record<string, string>;
  };
}

async function apiRequest<T = unknown>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string | null;
  } = {}
): Promise<HttpTestResponse<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.cookie) {
    headers.Cookie = options.cookie;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const setCookieHeader = res.headers.get('set-cookie');
  const cookiePair = setCookieHeader ? setCookieHeader.split(';')[0] : null;
  const json = (await res.json()) as HttpTestResponse<T>['json'];

  return {
    status: res.status,
    cookie: cookiePair,
    headers: res.headers,
    json,
  };
}

before(async () => {
  const conn = createDatabaseConnection(':memory:');
  db = conn.db;
  closeSqlite = () => conn.sqlite.close();

  runMigrations(db);
  await seedDatabase(db);

  const app = createApp(db);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  closeSqlite();
});

describe('[QA-01] PB-01: Registrasi, Login Mahasiswa, Validasi Input, dan Keamanan Password', () => {
  it('menolak registrasi apabila format NIM, email, password, atau konfirmasi tidak valid', async () => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        nama: '',
        nim: 'ABC123',
        prodi: '',
        email: 'bukan-email',
        password: '123',
        confirmPassword: '456',
      },
    });

    assert.equal(res.status, 400);
    assert.equal(res.json.success, false);
    assert.ok(res.json.fieldErrors?.nama);
    assert.ok(res.json.fieldErrors?.nim);
    assert.ok(res.json.fieldErrors?.prodi);
    assert.ok(res.json.fieldErrors?.email);
    assert.ok(res.json.fieldErrors?.password);
    assert.ok(res.json.fieldErrors?.confirmPassword);
  });

  it('berhasil mendaftarkan akun Mahasiswa baru dan menyimpan password dalam bentuk hash scrypt', async () => {
    const rawPassword = 'rahasiaMahasiswa99';
    const res = await apiRequest<{
      id: string;
      email: string;
      nim: string;
      role: string;
      passwordHash?: string;
    }>('/api/auth/register', {
      method: 'POST',
      body: {
        nama: 'Siti Rahmawati',
        nim: '3012310099',
        prodi: 'Informatika',
        email: 'Siti.Rahmawati@student.uisi.ac.id',
        password: rawPassword,
        confirmPassword: rawPassword,
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data?.email, 'siti.rahmawati@student.uisi.ac.id');
    assert.equal(res.json.data?.role, 'mahasiswa');
    assert.equal(res.json.data?.passwordHash, undefined);

    // Verifikasi langsung ke tabel `users` SQLite bahwa password tidak disimpan plain text
    const dbRecord = await db.query.users.findFirst({
      where: eq(users.email, 'siti.rahmawati@student.uisi.ac.id'),
    });
    assert.ok(dbRecord);
    assert.notEqual(dbRecord.passwordHash, rawPassword);
    assert.equal(dbRecord.passwordHash.length, 128); // 64-byte scrypt hex
    assert.equal(dbRecord.passwordSalt.length, 32); // 16-byte salt hex
  });

  it('menolak registrasi jika email atau NIM sudah terdaftar (409 Conflict)', async () => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        nama: 'Duplikat User',
        nim: '3012310099',
        prodi: 'Sistem Informasi',
        email: 'siti.rahmawati@student.uisi.ac.id',
        password: 'password123',
        confirmPassword: 'password123',
      },
    });

    assert.equal(res.status, 409);
    assert.equal(res.json.success, false);
    assert.ok(res.json.fieldErrors?.email);
    assert.ok(res.json.fieldErrors?.nim);
  });

  it('menolak login dengan password yang salah (401 Unauthorized)', async () => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'siti.rahmawati@student.uisi.ac.id',
        password: 'salahPassword',
        expectedRole: 'mahasiswa',
      },
    });

    assert.equal(res.status, 401);
    assert.equal(res.json.success, false);
  });

  it('berhasil login menggunakan akun Mahasiswa terdaftar dan menerbitkan HTTP-Only Cookie', async () => {
    const res = await apiRequest<{ email: string; role: string }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: {
          email: 'siti.rahmawati@student.uisi.ac.id',
          password: 'rahasiaMahasiswa99',
          expectedRole: 'mahasiswa',
        },
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data?.role, 'mahasiswa');
    assert.ok(res.cookie?.startsWith('uisi_sla_session='));
    assert.match(res.headers.get('set-cookie') ?? '', /HttpOnly/i);
  });
});

describe('[QA-02] PB-02: Autentikasi dan Pembatasan Hak Akses Berdasarkan Role (NFR-01)', () => {
  it('menolak pengguna yang belum login saat mengakses katalog maupun ringkasan Superadmin (401)', async () => {
    const catalogRes = await apiRequest('/api/services');
    assert.equal(catalogRes.status, 401);

    const adminRes = await apiRequest('/api/admin/summary');
    assert.equal(adminRes.status, 401);
  });

  it('menolak akun Mahasiswa yang mencoba masuk melalui portal Login Superadmin (403)', async () => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'budi@student.uisi.ac.id',
        password: 'mahasiswa123',
        expectedRole: 'superadmin',
      },
    });

    assert.equal(res.status, 403);
    assert.equal(res.json.success, false);
  });

  it('menolak akun Superadmin yang mencoba masuk melalui portal Login Mahasiswa (403)', async () => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'admin@uisi.ac.id',
        password: 'admin123',
        expectedRole: 'mahasiswa',
      },
    });

    assert.equal(res.status, 403);
    assert.equal(res.json.success, false);
  });

  it('menolak sesi Mahasiswa saat mencoba mengakses endpoint pengelolaan Superadmin (403)', async () => {
    const loginMhs = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'budi@student.uisi.ac.id',
        password: 'mahasiswa123',
        expectedRole: 'mahasiswa',
      },
    });
    assert.equal(loginMhs.status, 200);

    const adminSummaryRes = await apiRequest('/api/admin/summary', {
      cookie: loginMhs.cookie,
    });
    assert.equal(adminSummaryRes.status, 403);
    assert.equal(adminSummaryRes.json.success, false);
  });

  it('mengizinkan Superadmin mengakses ringkasan sistem dan mencabut sesi setelah logout', async () => {
    const loginAdmin = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'admin@uisi.ac.id',
        password: 'admin123',
        expectedRole: 'superadmin',
      },
    });
    assert.equal(loginAdmin.status, 200);
    assert.ok(loginAdmin.cookie);

    const summaryRes = await apiRequest<{
      activeServices: number;
      categoriesCount: number;
      unitsCount: number;
      registeredStudents: number;
    }>('/api/admin/summary', {
      cookie: loginAdmin.cookie,
    });

    assert.equal(summaryRes.status, 200);
    assert.equal(summaryRes.json.success, true);
    assert.equal(summaryRes.json.data?.activeServices, 5);
    assert.equal(summaryRes.json.data?.categoriesCount, 4);
    assert.equal(summaryRes.json.data?.unitsCount, 3);
    assert.equal(summaryRes.json.data?.registeredStudents, 2); // Budi + Siti

    const logoutRes = await apiRequest('/api/auth/logout', {
      method: 'POST',
      cookie: loginAdmin.cookie,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await apiRequest('/api/admin/summary', {
      cookie: loginAdmin.cookie,
    });
    assert.equal(afterLogoutRes.status, 401);
  });

  it('memblokir percobaan brute-force login beruntun pada satu akun (429 Too Many Requests)', async () => {
    const targetEmail = 'bruteforce.target@student.uisi.ac.id';

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const failRes = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: {
          email: targetEmail,
          password: `wrong-pass-${attempt}`,
          expectedRole: 'mahasiswa',
        },
      });
      assert.equal(failRes.status, 401);
    }

    const blockedRes = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: targetEmail,
        password: 'wrong-pass-6',
        expectedRole: 'mahasiswa',
      },
    });

    assert.equal(blockedRes.status, 429);
    assert.equal(blockedRes.json.success, false);
    assert.ok(blockedRes.headers.get('retry-after'));
  });
});

describe('[QA-03] PB-03: Katalog Layanan Akademik & Integrasi Database', () => {
  let studentCookie: string | null = null;

  before(async () => {
    const login = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'budi@student.uisi.ac.id',
        password: 'mahasiswa123',
        expectedRole: 'mahasiswa',
      },
    });
    studentCookie = login.cookie;
  });

  it('menampilkan seluruh katalog layanan beserta kategori, deskripsi, persyaratan, dan unit tujuan', async () => {
    const res = await apiRequest<
      Array<{
        id: string;
        nama: string;
        kategori: string;
        unitTujuan: string;
        deskripsi: string;
        persyaratan: string[];
      }>
    >('/api/services', {
      cookie: studentCookie,
    });

    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data?.length, 5);

    const first = res.json.data?.[0];
    assert.ok(first?.nama);
    assert.ok(first?.kategori);
    assert.ok(first?.unitTujuan);
    assert.ok(first?.deskripsi);
    assert.ok(Array.isArray(first?.persyaratan) && first.persyaratan.length > 0);
  });

  it('mendukung pemfilteran katalog berdasarkan kategori, unit tujuan, dan kata kunci pencarian', async () => {
    const res = await apiRequest<Array<{ id: string; nama: string }>>(
      '/api/services?kategori=Surat+Keterangan&unitTujuan=Bagian+Kemahasiswaan&search=beasiswa',
      {
        cookie: studentCookie,
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.json.data?.length, 1);
    assert.equal(res.json.data?.[0]?.id, 'surat-rekomendasi-beasiswa');

    // Pencarian teks yang hanya berada di tabel relasi `service_requirements` & keamanan karakter wildcard `%`
    const reqSearchRes = await apiRequest<Array<{ id: string }>>(
      '/api/services?search=Kartu+Rencana+Studi',
      {
        cookie: studentCookie,
      }
    );
    assert.equal(reqSearchRes.status, 200);
    assert.equal(reqSearchRes.json.data?.length, 1);
    assert.equal(reqSearchRes.json.data?.[0]?.id, 'transkrip-nilai-sementara');

    const wildcardRes = await apiRequest<Array<{ id: string }>>(
      '/api/services?search=%25%25%25',
      {
        cookie: studentCookie,
      }
    );
    assert.equal(wildcardRes.status, 200);
    assert.equal(wildcardRes.json.data?.length, 0);
  });

  it('mengambil detail layanan berdasarkan ID (200) dan mengembalikan 404 untuk ID tidak dikenal', async () => {
    const detailRes = await apiRequest<{
      id: string;
      nama: string;
      persyaratan: string[];
    }>('/api/services/surat-keterangan-aktif-kuliah', {
      cookie: studentCookie,
    });

    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.json.data?.nama, 'Surat Keterangan Aktif Kuliah');
    assert.equal(detailRes.json.data?.persyaratan.length, 3);

    const notFoundRes = await apiRequest('/api/services/layanan-tidak-ada', {
      cookie: studentCookie,
    });
    assert.equal(notFoundRes.status, 404);
  });
});
