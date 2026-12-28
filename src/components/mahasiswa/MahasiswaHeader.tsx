import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UisiLogo } from '../UisiLogo';

export function MahasiswaHeader() {
  const { currentUser, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const isDashboardActive = location.pathname === '/mahasiswa';
  const isCatalogActive =
    location.pathname === '/mahasiswa/katalog' ||
    location.pathname.startsWith('/mahasiswa/layanan/');
  const isRequestsActive = location.pathname.startsWith('/mahasiswa/permohonan');

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6 lg:px-8">
        {/* Zona 1: Brand Resmi UISI */}
        <Link
          to="/mahasiswa"
          className="flex items-center gap-3 shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-uisi-800"
        >
          <UisiLogo variant="light" size={38} />
          <span className="text-base font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0">
            Layanan Akademik UISI
          </span>
        </Link>

        {/* Zona 2: Navigasi Mahasiswa (Dashboard & Katalog Layanan) */}
        <nav
          aria-label="Navigasi Mahasiswa"
          className="hidden items-center gap-7 sm:flex"
        >
          <Link
            to="/mahasiswa"
            className={`relative py-5 text-sm transition-colors whitespace-nowrap shrink-0 ${
              isDashboardActive
                ? 'font-semibold text-uisi-800'
                : 'font-medium text-stone-600 hover:text-stone-900'
            }`}
          >
            Dashboard
            {isDashboardActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-uisi-800"
              />
            )}
          </Link>

          <Link
            to="/mahasiswa/katalog"
            className={`relative py-5 text-sm transition-colors whitespace-nowrap shrink-0 ${
              isCatalogActive
                ? 'font-semibold text-uisi-800'
                : 'font-medium text-stone-600 hover:text-stone-900'
            }`}
          >
            Katalog Layanan
            {isCatalogActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-uisi-800"
              />
            )}
          </Link>

          <Link
            to="/mahasiswa/permohonan"
            className={`relative py-5 text-sm transition-colors whitespace-nowrap shrink-0 ${
              isRequestsActive
                ? 'font-semibold text-uisi-800'
                : 'font-medium text-stone-600 hover:text-stone-900'
            }`}
          >
            Permohonan Saya
            {isRequestsActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-uisi-800"
              />
            )}
          </Link>
        </nav>

        {/* Zona 3: Identitas Singkat & Tombol Keluar */}
        <div className="flex items-center gap-4 shrink-0">
          {currentUser && (
            <span className="hidden text-sm text-stone-600 md:inline whitespace-nowrap">
              {currentUser.nama}
              {currentUser.nim ? (
                <span className="ml-2 font-mono text-xs text-stone-400 tabular-nums">
                  ({currentUser.nim})
                </span>
              ) : null}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </div>

      {/* Navigasi Ringkas Layar Kecil */}
      <nav
        aria-label="Navigasi Mobile Mahasiswa"
        className="flex border-t border-stone-200 px-6 sm:hidden"
      >
        <Link
          to="/mahasiswa"
          className={`flex-1 py-3 text-center text-sm whitespace-nowrap ${
            isDashboardActive
              ? 'border-b-2 border-uisi-800 font-semibold text-uisi-800'
              : 'font-medium text-stone-600'
          }`}
        >
          Dashboard
        </Link>
        <Link
          to="/mahasiswa/katalog"
          className={`flex-1 py-3 text-center text-sm whitespace-nowrap ${
            isCatalogActive
              ? 'border-b-2 border-uisi-800 font-semibold text-uisi-800'
              : 'font-medium text-stone-600'
          }`}
        >
          Katalog Layanan
        </Link>
        <Link
          to="/mahasiswa/permohonan"
          className={`flex-1 py-3 text-center text-sm whitespace-nowrap ${
            isRequestsActive
              ? 'border-b-2 border-uisi-800 font-semibold text-uisi-800'
              : 'font-medium text-stone-600'
          }`}
        >
          Permohonan
        </Link>
      </nav>
    </header>
  );
}
