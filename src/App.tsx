import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { LoginPage } from './pages/LoginPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { MahasiswaDashboard } from './pages/MahasiswaDashboard';
import { MahasiswaCatalogPage } from './pages/MahasiswaCatalogPage';
import { MahasiswaRequestsPage } from './pages/MahasiswaRequestsPage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
import { ServiceRequestFormPage } from './pages/ServiceRequestFormPage';
import { RequestConfirmationPage } from './pages/RequestConfirmationPage';
import { UserRole } from './types';

function getHomeRouteForRole(role: UserRole): string {
  return role === 'superadmin' ? '/admin' : '/mahasiswa';
}

function BootstrapLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F9F8F7] px-6">
      <p className="text-sm font-medium text-stone-500">
        Memuat Sistem Layanan Akademik UISI...
      </p>
    </div>
  );
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isReady, currentUser } = useApp();
  if (!isReady) {
    return <BootstrapLoading />;
  }
  if (currentUser) {
    return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
  }
  return <>{children}</>;
}

function ProtectedRoleRoute({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactNode;
}) {
  const { isReady, currentUser } = useApp();

  if (!isReady) {
    return <BootstrapLoading />;
  }

  if (!currentUser) {
    const loginPath = allowedRole === 'superadmin' ? '/admin/login' : '/login';
    return (
      <Navigate
        to={loginPath}
        replace
        state={{
          authRequiredMessage:
            'Silakan masuk terlebih dahulu untuk mengakses halaman tersebut.',
        }}
      />
    );
  }

  if (currentUser.role !== allowedRole) {
    const accessDeniedMessage =
      allowedRole === 'superadmin'
        ? 'Akses ditolak. Akun Mahasiswa tidak memiliki hak akses untuk membuka halaman Dashboard Superadmin.'
        : 'Akses ditolak. Halaman tersebut hanya dapat diakses oleh akun dengan peran Mahasiswa.';

    return (
      <Navigate
        to={getHomeRouteForRole(currentUser.role)}
        replace
        state={{ accessDeniedMessage }}
      />
    );
  }

  return <>{children}</>;
}

function DefaultRedirect() {
  const { isReady, currentUser } = useApp();
  if (!isReady) {
    return <BootstrapLoading />;
  }
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/admin/login"
            element={
              <PublicOnlyRoute>
                <AdminLoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoleRoute allowedRole="superadmin">
                <AdminDashboard />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/mahasiswa"
            element={
              <ProtectedRoleRoute allowedRole="mahasiswa">
                <MahasiswaDashboard />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/mahasiswa/katalog"
            element={
              <ProtectedRoleRoute allowedRole="mahasiswa">
                <MahasiswaCatalogPage />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/mahasiswa/layanan/:id"
            element={
              <ProtectedRoleRoute allowedRole="mahasiswa">
                <ServiceDetailPage />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/mahasiswa/layanan/:id/ajukan"
            element={
              <ProtectedRoleRoute allowedRole="mahasiswa">
                <ServiceRequestFormPage />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/mahasiswa/permohonan"
            element={
              <ProtectedRoleRoute allowedRole="mahasiswa">
                <MahasiswaRequestsPage />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/mahasiswa/permohonan/:id"
            element={
              <ProtectedRoleRoute allowedRole="mahasiswa">
                <RequestConfirmationPage />
              </ProtectedRoleRoute>
            }
          />
          <Route path="*" element={<DefaultRedirect />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
