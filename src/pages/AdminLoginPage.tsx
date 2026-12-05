import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UisiLogo } from '../components/UisiLogo';

interface AdminLoginLocationState {
  authRequiredMessage?: string;
}

export function AdminLoginPage() {
  const { loginSuperadmin } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state as AdminLoginLocationState | null) ?? null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [error, setError] = useState<string | null>(
    navState?.authRequiredMessage ?? null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      nextFieldErrors.email = 'Alamat email Superadmin wajib diisi.';
    }
    if (!password.trim()) {
      nextFieldErrors.password = 'Password wajib diisi.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const result = await loginSuperadmin(email, password);
      if (!result.success || !result.data) {
        setError(result.error ?? 'Email atau password salah.');
        return;
      }

      navigate('/admin', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAdmin = () => {
    setEmail('admin@uisi.ac.id');
    setPassword('admin123');
    setFieldErrors({});
    setError(null);
  };

  return (
    <div className="min-h-screen w-full bg-[#F9F8F7] lg:grid lg:grid-cols-12">
      {/* Panel Identitas Portal Administrator */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-charcoal-950 px-8 py-10 text-white lg:col-span-5 lg:px-12 lg:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-uisi-800"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        <div className="relative z-10 flex items-center gap-3.5">
          <UisiLogo variant="framed" size={48} />
          <div className="min-w-0">
            <span className="block text-sm font-semibold tracking-tight text-white">
              Universitas Internasional Semen Indonesia
            </span>
          </div>
        </div>

        <div className="relative z-10 my-12 max-w-md lg:my-0">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-uisi-100">
            <ShieldCheck className="h-4 w-4 text-uisi-700" />
            <span>Akses Terbatas Pengelola Sistem</span>
          </div>
          <h1
            className="mt-3 text-3xl font-bold leading-tight tracking-tight text-white lg:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Portal Login Superadmin
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-stone-300">
            Halaman autentikasi khusus Superadmin untuk mengakses Dashboard
            Superadmin Sistem Layanan Akademik UISI. Akun mahasiswa tidak dapat
            masuk melalui portal ini.
          </p>
        </div>

        <div className="relative z-10 border-t border-white/15 pt-5 text-xs text-stone-300">
          <span>Sistem Layanan Akademik UISI</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span>Otorisasi Berbasis Peran</span>
        </div>
      </aside>

      {/* Panel Form Masuk Superadmin */}
      <main className="flex flex-col justify-center bg-white px-6 py-12 sm:px-12 lg:col-span-7 lg:px-20">
        <div className="mx-auto w-full max-w-md">
          <div>
            <p className="text-xs font-semibold text-uisi-800">
              Administrator Akademik
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
              Masuk sebagai Superadmin
            </h2>
            <p className="mt-2 text-sm text-stone-500">
              Masukkan kredensial akun Superadmin yang berwenang untuk membuka
              panel administrator.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label
                htmlFor="admin-login-email"
                className="block text-sm font-medium text-stone-700"
              >
                Alamat Email Superadmin
              </label>
              <input
                id="admin-login-email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? 'admin-login-email-error' : undefined
                }
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                placeholder="admin@uisi.ac.id"
                className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:outline-none focus:ring-2 ${
                  fieldErrors.email
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
                    : 'border-stone-300 focus:border-uisi-800 focus:ring-uisi-800/15'
                }`}
              />
              {fieldErrors.email && (
                <p
                  id="admin-login-email-error"
                  className="mt-1.5 text-xs font-medium text-red-600"
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-login-password"
                className="block text-sm font-medium text-stone-700"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password
                      ? 'admin-login-password-error'
                      : undefined
                  }
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        password: undefined,
                      }));
                    }
                  }}
                  placeholder="Masukkan password Superadmin"
                  className={`block w-full rounded-lg border bg-white py-2.5 pl-3.5 pr-10 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:outline-none focus:ring-2 ${
                    fieldErrors.password
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
                      : 'border-stone-300 focus:border-uisi-800 focus:ring-uisi-800/15'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                  }
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-stone-400 transition-colors hover:text-stone-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p
                  id="admin-login-password-error"
                  className="mt-1.5 text-xs font-medium text-red-600"
                >
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-charcoal-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-charcoal-950 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-uisi-800"
            >
              {submitting ? 'Memverifikasi...' : 'Masuk sebagai Superadmin'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-stone-600">
            Bukan pengelola sistem?{' '}
            <Link
              to="/login"
              className="font-semibold text-uisi-800 underline-offset-4 hover:underline"
            >
              Kembali ke Login Mahasiswa
            </Link>
          </p>

          {/* Kotak Info Akun Demo Sintetis Superadmin */}
          <section
            aria-label="Informasi akun demo superadmin"
            className="mt-8 rounded-xl border border-stone-200 bg-[#F9F8F7] p-4"
          >
            <h3 className="text-xs font-semibold text-stone-800">
              Akun Demo Sintetis Superadmin
            </h3>
            <p className="mt-1 text-xs text-stone-500">
              Gunakan kredensial sintetis berikut untuk pengujian akses
              Superadmin.
            </p>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-stone-800">
                  Superadmin Akademik UISI
                </p>
                <p className="mt-0.5 truncate font-mono text-xs text-stone-600 tabular-nums">
                  admin@uisi.ac.id / admin123
                </p>
              </div>
              <button
                type="button"
                onClick={fillDemoAdmin}
                className="rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-uisi-800 transition-colors hover:border-uisi-800/30 hover:bg-uisi-50 whitespace-nowrap shrink-0"
              >
                Isi Form
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
