import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UisiLogo } from '../components/UisiLogo';
import { RegisterFieldErrors } from '../types';

export function RegisterPage() {
  const { registerMahasiswa } = useApp();
  const navigate = useNavigate();

  const [nama, setNama] = useState('');
  const [nim, setNim] = useState('');
  const [prodi, setProdi] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const clearFieldError = (field: keyof RegisterFieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const result = await registerMahasiswa({
        nama,
        nim,
        prodi,
        email,
        password,
        confirmPassword,
      });

      if (!result.success) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(
          result.error ??
            'Pendaftaran gagal. Periksa kembali isian formulir Anda.'
        );
        return;
      }

      setFieldErrors({});
      navigate('/login', {
        replace: true,
        state: {
          registeredEmail: email.trim().toLowerCase(),
          message:
            'Pendaftaran akun mahasiswa berhasil. Silakan masuk menggunakan email dan password Anda.',
        },
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (hasError?: string) =>
    `mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
        : 'border-stone-300 focus:border-uisi-800 focus:ring-uisi-800/15'
    }`;

  return (
    <div className="min-h-screen w-full bg-[#F9F8F7] lg:grid lg:grid-cols-12">
      {/* Panel Identitas Institusi */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-charcoal-900 px-8 py-10 text-white lg:col-span-5 lg:px-12 lg:py-14">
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
            backgroundSize: '40px 40px',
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
          <p className="text-sm font-medium text-uisi-100">
            Registrasi Mandiri Mahasiswa
          </p>
          <h1
            className="mt-3 text-3xl font-bold leading-tight tracking-tight text-white lg:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Sistem Layanan Akademik UISI
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-stone-300">
            Buat akun mahasiswa Anda untuk mengakses dashboard mahasiswa dan
            melihat katalog layanan akademik beserta persyaratan resminya.
          </p>
        </div>

        <div className="relative z-10 border-t border-white/15 pt-5 text-xs text-stone-300">
          <span>Direktorat Akademik (BAA)</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span>Gresik, Jawa Timur</span>
        </div>
      </aside>

      {/* Panel Form Registrasi */}
      <main className="flex flex-col justify-center bg-white px-6 py-10 sm:px-12 lg:col-span-7 lg:px-20">
        <div className="mx-auto w-full max-w-md">
          <div>
            <p className="text-xs font-semibold text-uisi-800">
              Pendaftaran Mahasiswa Baru
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
              Daftar Akun Mahasiswa
            </h2>
            <p className="mt-2 text-sm text-stone-500">
              Lengkapi seluruh kolom berikut. Akun yang didaftarkan otomatis
              terdaftar dengan peran Mahasiswa.
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="reg-nama"
                className="block text-sm font-medium text-stone-700"
              >
                Nama Lengkap <span className="text-uisi-800">*</span>
              </label>
              <input
                id="reg-nama"
                type="text"
                required
                aria-invalid={Boolean(fieldErrors.nama)}
                aria-describedby={fieldErrors.nama ? 'reg-nama-error' : undefined}
                value={nama}
                onChange={(e) => {
                  setNama(e.target.value);
                  clearFieldError('nama');
                }}
                placeholder="Contoh: Siti Rahmawati"
                className={inputClass(fieldErrors.nama)}
              />
              {fieldErrors.nama && (
                <p
                  id="reg-nama-error"
                  className="mt-1.5 text-xs font-medium text-red-600"
                >
                  {fieldErrors.nama}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-nim"
                  className="block text-sm font-medium text-stone-700"
                >
                  NIM <span className="text-uisi-800">*</span>
                </label>
                <input
                  id="reg-nim"
                  type="text"
                  required
                  aria-invalid={Boolean(fieldErrors.nim)}
                  aria-describedby={
                    fieldErrors.nim ? 'reg-nim-error' : undefined
                  }
                  value={nim}
                  onChange={(e) => {
                    setNim(e.target.value);
                    clearFieldError('nim');
                  }}
                  placeholder="3012310002"
                  className={`${inputClass(fieldErrors.nim)} font-mono tabular-nums placeholder:font-sans`}
                />
                {fieldErrors.nim && (
                  <p
                    id="reg-nim-error"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {fieldErrors.nim}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-prodi"
                  className="block text-sm font-medium text-stone-700"
                >
                  Program Studi <span className="text-uisi-800">*</span>
                </label>
                <input
                  id="reg-prodi"
                  type="text"
                  required
                  aria-invalid={Boolean(fieldErrors.prodi)}
                  aria-describedby={
                    fieldErrors.prodi ? 'reg-prodi-error' : undefined
                  }
                  value={prodi}
                  onChange={(e) => {
                    setProdi(e.target.value);
                    clearFieldError('prodi');
                  }}
                  placeholder="Contoh: Sistem Informasi"
                  className={inputClass(fieldErrors.prodi)}
                />
                {fieldErrors.prodi && (
                  <p
                    id="reg-prodi-error"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {fieldErrors.prodi}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-sm font-medium text-stone-700"
              >
                Alamat Email <span className="text-uisi-800">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? 'reg-email-error' : undefined
                }
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError('email');
                }}
                placeholder="nama@student.uisi.ac.id"
                className={inputClass(fieldErrors.email)}
              />
              {fieldErrors.email && (
                <p
                  id="reg-email-error"
                  className="mt-1.5 text-xs font-medium text-red-600"
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-medium text-stone-700"
                >
                  Password <span className="text-uisi-800">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password ? 'reg-password-error' : undefined
                    }
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                    }}
                    placeholder="Minimal 6 karakter"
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
                      showPassword
                        ? 'Sembunyikan password'
                        : 'Tampilkan password'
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
                    id="reg-password-error"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="block text-sm font-medium text-stone-700"
                >
                  Konfirmasi Password <span className="text-uisi-800">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={
                      fieldErrors.confirmPassword
                        ? 'reg-confirm-password-error'
                        : undefined
                    }
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearFieldError('confirmPassword');
                    }}
                    placeholder="Ulangi password"
                    className={`block w-full rounded-lg border bg-white py-2.5 pl-3.5 pr-10 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:outline-none focus:ring-2 ${
                      fieldErrors.confirmPassword
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
                        : 'border-stone-300 focus:border-uisi-800 focus:ring-uisi-800/15'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? 'Sembunyikan konfirmasi password'
                        : 'Tampilkan konfirmasi password'
                    }
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-stone-400 transition-colors hover:text-stone-600"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p
                    id="reg-confirm-password-error"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-uisi-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-uisi-800"
            >
              {submitting ? 'Memproses Pendaftaran...' : 'Daftar Akun Mahasiswa'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-stone-600">
            Sudah memiliki akun mahasiswa?{' '}
            <Link
              to="/login"
              className="font-semibold text-uisi-800 underline-offset-4 hover:underline"
            >
              Masuk di sini
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
