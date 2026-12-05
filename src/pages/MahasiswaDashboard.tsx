import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MahasiswaHeader } from '../components/mahasiswa/MahasiswaHeader';

interface DashboardLocationState {
  accessDeniedMessage?: string;
}

export function MahasiswaDashboard() {
  const { currentUser, services } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const navState = (location.state as DashboardLocationState | null) ?? null;

  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string | null>(
    navState?.accessDeniedMessage ?? null
  );

  useEffect(() => {
    if (navState?.accessDeniedMessage) {
      setAccessDeniedMessage(navState.accessDeniedMessage);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [navState?.accessDeniedMessage, location.pathname, navigate]);

  const uniqueCategoriesCount = useMemo(
    () => new Set(services.map((s) => s.kategori)).size,
    [services]
  );

  const uniqueUnitsCount = useMemo(
    () => new Set(services.map((s) => s.unitTujuan)).size,
    [services]
  );

  const featuredServices = useMemo(() => services.slice(0, 4), [services]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F9F8F7]">
      <MahasiswaHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 lg:px-8">
        {accessDeniedMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{accessDeniedMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setAccessDeniedMessage(null)}
              aria-label="Tutup pemberitahuan"
              className="rounded p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="space-y-8">
          {/* Sapaan & Aksi Cepat */}
          <div className="flex flex-col gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-stone-500">
                Dashboard Mahasiswa · Sistem Layanan Akademik UISI
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
                Selamat datang, {currentUser?.nama}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-stone-500">
                Akses informasi lengkap mengenai layanan administrasi akademik
                UISI, unit penyelenggara, serta dokumen persyaratan yang perlu
                dipersiapkan.
              </p>
            </div>

            <Link
              to="/mahasiswa/katalog"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-uisi-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-uisi-800 whitespace-nowrap shrink-0"
            >
              Buka Katalog Layanan
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Ringkasan Identitas & Ringkasan Katalog */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Ringkasan Identitas Mahasiswa */}
            <section
              aria-label="Ringkasan identitas mahasiswa"
              className="rounded-xl border border-stone-200 bg-white p-6 lg:col-span-5"
            >
              <h2 className="text-base font-semibold text-stone-900">
                Identitas Mahasiswa
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Informasi akun mahasiswa yang sedang aktif pada sesi ini.
              </p>

              <dl className="mt-5 divide-y divide-stone-100 text-sm">
                <div className="py-3">
                  <dt className="text-xs font-medium text-stone-500">
                    Nama Lengkap
                  </dt>
                  <dd className="mt-1 font-semibold text-stone-900">
                    {currentUser?.nama}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs font-medium text-stone-500">NIM</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-stone-900 tabular-nums">
                    {currentUser?.nim ?? '-'}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs font-medium text-stone-500">
                    Program Studi
                  </dt>
                  <dd className="mt-1 font-medium text-stone-900">
                    {currentUser?.prodi ?? '-'}
                  </dd>
                </div>
                <div className="pt-3">
                  <dt className="text-xs font-medium text-stone-500">
                    Alamat Email
                  </dt>
                  <dd className="mt-1 break-all text-stone-700">
                    {currentUser?.email}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Ringkasan Katalog Layanan Tersedia */}
            <section
              aria-label="Ringkasan katalog layanan tersedia"
              className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-6 lg:col-span-7"
            >
              <div>
                <h2 className="text-base font-semibold text-stone-900">
                  Pusat Informasi Katalog Layanan
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  Ringkasan layanan akademik UISI yang informasinya tersedia
                  untuk dipelajari sebelum pengajuan.
                </p>

                <div className="mt-5 grid grid-cols-1 divide-y divide-stone-200 border-y border-stone-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  <div className="py-4 sm:pr-5">
                    <p className="text-xs font-medium text-stone-500">
                      Layanan Tersedia
                    </p>
                    <p className="mt-1.5 font-mono text-3xl font-bold text-uisi-800 tabular-nums">
                      {services.length}
                    </p>
                  </div>
                  <div className="py-4 sm:px-5">
                    <p className="text-xs font-medium text-stone-500">
                      Kategori Layanan
                    </p>
                    <p className="mt-1.5 font-mono text-3xl font-bold text-stone-900 tabular-nums">
                      {uniqueCategoriesCount}
                    </p>
                  </div>
                  <div className="py-4 sm:pl-5">
                    <p className="text-xs font-medium text-stone-500">
                      Unit Tujuan
                    </p>
                    <p className="mt-1.5 font-mono text-3xl font-bold text-stone-900 tabular-nums">
                      {uniqueUnitsCount}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-stone-500">
                  Pilih layanan pada katalog untuk memeriksa rincian persyaratan
                  dan unit tujuan penyelenggara.
                </p>
                <Link
                  to="/mahasiswa/katalog"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-uisi-800 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                >
                  Jelajahi Katalog Lengkap
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </section>
          </div>

          {/* Daftar Layanan Ringkas */}
          <section
            aria-label="Daftar layanan akademik ringkas"
            className="space-y-4"
          >
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-stone-900">
                  Layanan Akademik Tersedia
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Cuplikan layanan yang paling sering dibutuhkan mahasiswa UISI.
                </p>
              </div>

              <Link
                to="/mahasiswa/katalog"
                className="text-sm font-semibold text-uisi-800 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                Lihat Semua ({services.length})
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {featuredServices.map((srv) => (
                <article
                  key={srv.id}
                  className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 transition-colors hover:border-stone-300"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-500">
                      <span className="text-uisi-800">{srv.kategori}</span>
                      <span aria-hidden="true">·</span>
                      <span>{srv.unitTujuan}</span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-stone-900">
                      {srv.nama}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-stone-600">
                      {srv.deskripsi}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-4 border-t border-stone-100 pt-4">
                    <span className="font-mono text-xs text-stone-500 tabular-nums">
                      {srv.persyaratan.length} persyaratan dokumen
                    </span>
                    <Link
                      to={`/mahasiswa/layanan/${srv.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-uisi-800 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                    >
                      Lihat Detail
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
