import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import * as storage from '../services/storage';
import { UisiLogo } from '../components/UisiLogo';
import { AdminSummary } from '../types';

type AdminMenuKey = 'ringkasan' | 'permohonan';

interface AdminLocationState {
  accessDeniedMessage?: string;
}

export function AdminDashboard() {
  const { currentUser, services, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state as AdminLocationState | null) ?? null;

  const [activeMenu, setActiveMenu] = useState<AdminMenuKey>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string | null>(
    navState?.accessDeniedMessage ?? null
  );

  useEffect(() => {
    let cancelled = false;
    storage.getAdminSummary().then((res) => {
      if (!cancelled && res.success && res.data) {
        setSummary(res.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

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

  const navItems: {
    key: AdminMenuKey;
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    {
      key: 'ringkasan',
      label: 'Ringkasan',
      icon: LayoutDashboard,
    },
    {
      key: 'permohonan',
      label: 'Pengelolaan Permohonan',
      icon: ClipboardList,
    },
  ];

  const activeNav = navItems.find((item) => item.key === activeMenu)!;

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const handleSelectMenu = (key: AdminMenuKey) => {
    setActiveMenu(key);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#F9F8F7]">
      {/* Backdrop Mobile */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-stone-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Superadmin */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-stone-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-stone-200 px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <UisiLogo variant="light" size={34} />
            <span className="truncate text-sm font-bold tracking-tight text-stone-900 whitespace-nowrap">
              Layanan Akademik UISI
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu samping"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Menu Superadmin">
          <p className="px-3 pb-2 text-xs font-medium text-stone-400">
            Panel Superadmin
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectMenu(item.key)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-uisi-50 text-uisi-800 font-semibold'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-uisi-800' : 'text-stone-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 px-5 py-4 text-xs text-stone-500">
          <p className="truncate font-semibold text-stone-800">
            {currentUser?.nama}
          </p>
          <p className="mt-0.5 truncate text-stone-500">{currentUser?.email}</p>
        </div>
      </aside>

      {/* Area Konten */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header Kontekstual */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-stone-200 bg-white px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-stone-400 sm:inline whitespace-nowrap">
                Dashboard Superadmin
              </span>
              <span className="hidden text-stone-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-stone-900">
                {activeNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden text-sm text-stone-600 md:inline whitespace-nowrap">
              {currentUser?.nama}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </header>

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

          {activeMenu === 'ringkasan' ? (
            <div className="space-y-8">
              {/* Header Ringkasan */}
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-stone-900">
                  Dashboard Superadmin
                </h1>
                <p className="mt-1 text-sm text-stone-500">
                  Ringkasan akun administrator, data katalog layanan aktif, dan
                  kerangka modul pengelolaan permohonan untuk sprint berikutnya.
                </p>
              </div>

              {/* Informasi Akun & Ringkasan Katalog */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Informasi Akun Superadmin */}
                <section
                  aria-label="Informasi akun Superadmin"
                  className="rounded-xl border border-stone-200 bg-white p-6 lg:col-span-5"
                >
                  <h2 className="text-base font-semibold text-stone-900">
                    Informasi Akun Superadmin
                  </h2>
                  <p className="mt-1 text-xs text-stone-500">
                    Sesi terautentikasi dengan hak akses khusus Superadmin.
                  </p>

                  <dl className="mt-5 divide-y divide-stone-100 text-sm">
                    <div className="py-3">
                      <dt className="text-xs font-medium text-stone-500">
                        Nama Akun
                      </dt>
                      <dd className="mt-1 font-semibold text-stone-900">
                        {currentUser?.nama}
                      </dd>
                    </div>
                    <div className="py-3">
                      <dt className="text-xs font-medium text-stone-500">
                        Alamat Email
                      </dt>
                      <dd className="mt-1 font-mono text-sm text-stone-800">
                        {currentUser?.email}
                      </dd>
                    </div>
                    <div className="pt-3">
                      <dt className="text-xs font-medium text-stone-500">
                        Peran Sistem
                      </dt>
                      <dd className="mt-1 font-semibold text-uisi-800">
                        Superadmin
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* Ringkasan Jumlah Layanan Aktif */}
                <section
                  aria-label="Ringkasan katalog layanan aktif"
                  className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-6 lg:col-span-7"
                >
                  <div>
                    <h2 className="text-base font-semibold text-stone-900">
                      Ringkasan Katalog Layanan Aktif
                    </h2>
                    <p className="mt-1 text-xs text-stone-500">
                      Jumlah layanan akademik yang saat ini tampil pada Katalog
                      Layanan Mahasiswa.
                    </p>

                    <div className="mt-5 grid grid-cols-2 divide-y divide-stone-200 border-y border-stone-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                      <div className="py-4 pr-4 sm:pr-5">
                        <p className="text-xs font-medium text-stone-500">
                          Layanan Aktif
                        </p>
                        <p className="mt-1.5 font-mono text-3xl font-bold text-uisi-800 tabular-nums">
                          {summary?.activeServices ?? services.length}
                        </p>
                      </div>
                      <div className="py-4 pl-4 sm:px-5">
                        <p className="text-xs font-medium text-stone-500">
                          Kategori Layanan
                        </p>
                        <p className="mt-1.5 font-mono text-3xl font-bold text-stone-900 tabular-nums">
                          {summary?.categoriesCount ?? uniqueCategoriesCount}
                        </p>
                      </div>
                      <div className="py-4 pr-4 sm:px-5">
                        <p className="text-xs font-medium text-stone-500">
                          Unit Penyelenggara
                        </p>
                        <p className="mt-1.5 font-mono text-3xl font-bold text-stone-900 tabular-nums">
                          {summary?.unitsCount ?? uniqueUnitsCount}
                        </p>
                      </div>
                      <div className="py-4 pl-4 sm:pl-5">
                        <p className="text-xs font-medium text-stone-500">
                          Mahasiswa Terdaftar
                        </p>
                        <p className="mt-1.5 font-mono text-3xl font-bold text-stone-900 tabular-nums">
                          {summary?.registeredStudents ?? '-'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Daftar Singkat Layanan Aktif (Read-Only) */}
                  <div className="mt-5">
                    <p className="text-xs font-semibold text-stone-700">
                      Daftar Layanan Tersedia Saat Ini
                    </p>
                    <ul className="mt-2 divide-y divide-stone-100 text-sm">
                      {services.map((srv, idx) => (
                        <li
                          key={srv.id}
                          className="flex items-center justify-between gap-4 py-2"
                        >
                          <span className="truncate text-stone-800">
                            <span className="mr-2 font-mono text-xs text-stone-400 tabular-nums">
                              {idx + 1}.
                            </span>
                            {srv.nama}
                          </span>
                          <span className="text-xs text-stone-500 whitespace-nowrap shrink-0">
                            {srv.unitTujuan}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              </div>

              {/* Kerangka Pengelolaan Permohonan */}
              <section
                aria-label="Kerangka menu pengelolaan permohonan"
                className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="max-w-2xl">
                  <h2 className="text-base font-semibold text-stone-900">
                    Pengelolaan Permohonan
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600">
                    Kerangka menu untuk meninjau dan memproses permohonan layanan
                    mahasiswa telah disiapkan pada panel Superadmin dan akan
                    diaktifkan pada sprint pengembangan berikutnya.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectMenu('permohonan')}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-uisi-800 transition-colors hover:border-uisi-800/40 hover:bg-uisi-50 whitespace-nowrap shrink-0"
                >
                  Lihat Kerangka Menu
                </button>
              </section>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-stone-900">
                  Pengelolaan Permohonan
                </h1>
                <p className="mt-1 text-sm text-stone-500">
                  Halaman kerangka untuk manajemen antrean permohonan layanan
                  akademik mahasiswa.
                </p>
              </div>

              <section className="rounded-xl border border-stone-200 bg-white px-6 py-12 text-center sm:px-10">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-uisi-50 text-uisi-800">
                  <ClipboardList className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-stone-900">
                  Modul Pengelolaan Permohonan Siap untuk Sprint Berikutnya
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-stone-600">
                  Pada Sprint 1, ruang kerja ini disediakan sebagai kerangka
                  navigasi terproteksi bagi peran Superadmin. Fitur penerimaan
                  permohonan, verifikasi dokumen persyaratan, dan pembaruan
                  status layanan akan diimplementasikan pada sprint berikutnya.
                </p>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => handleSelectMenu('ringkasan')}
                    className="rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-uisi-900 whitespace-nowrap"
                  >
                    Kembali ke Ringkasan
                  </button>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
