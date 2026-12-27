import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import * as storage from '../services/storage';
import {
  CreateRequestFieldErrors,
  CreateServiceRequestPayload,
  KatalogLayanan,
  RegisterPayload,
  RequestDocumentDto,
  ServiceRequestDto,
  ServiceResult,
  SessionUser,
} from '../types';

interface AppContextValue {
  isReady: boolean;
  currentUser: SessionUser | null;
  services: KatalogLayanan[];
  loginMahasiswa: (
    email: string,
    password: string
  ) => Promise<ServiceResult<SessionUser>>;
  loginSuperadmin: (
    email: string,
    password: string
  ) => Promise<ServiceResult<SessionUser>>;
  logout: () => Promise<void>;
  registerMahasiswa: (
    payload: RegisterPayload
  ) => Promise<ServiceResult<SessionUser>>;
  getServiceById: (id: string) => KatalogLayanan | undefined;
  fetchServiceById: (id: string) => Promise<KatalogLayanan | undefined>;
  queryServices: (params?: {
    search?: string;
    kategori?: string;
    unitTujuan?: string;
  }) => Promise<KatalogLayanan[]>;
  createServiceRequest: (
    payload: CreateServiceRequestPayload
  ) => Promise<ServiceResult<ServiceRequestDto, CreateRequestFieldErrors>>;
  getMyRequests: () => Promise<ServiceRequestDto[]>;
  getRequestById: (id: string) => Promise<ServiceResult<ServiceRequestDto>>;
  uploadRequestDocument: (
    requestId: string,
    file: File,
    requirementLabel: string
  ) => Promise<ServiceResult<RequestDocumentDto>>;
  deleteRequestDocument: (
    requestId: string,
    docId: string
  ) => Promise<ServiceResult>;
  refreshServices: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [services, setServices] = useState<KatalogLayanan[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      await storage.initializeStorage();
      const user = await storage.getCurrentUser();
      const catalog = user ? await storage.getServices() : [];

      if (!cancelled) {
        setCurrentUser(user);
        setServices(catalog);
        setIsReady(true);
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoginMahasiswa = useCallback(
    async (email: string, password: string) => {
      const result = await storage.loginByRole(email, password, 'mahasiswa');
      if (result.success && result.data) {
        setCurrentUser(result.data);
        const latestServices = await storage.getServices();
        setServices(latestServices);
      }
      return result;
    },
    []
  );

  const handleLoginSuperadmin = useCallback(
    async (email: string, password: string) => {
      const result = await storage.loginByRole(email, password, 'superadmin');
      if (result.success && result.data) {
        setCurrentUser(result.data);
        const latestServices = await storage.getServices();
        setServices(latestServices);
      }
      return result;
    },
    []
  );

  const handleLogout = useCallback(async () => {
    await storage.logout();
    setCurrentUser(null);
    setServices([]);
  }, []);

  const handleRegister = useCallback(async (payload: RegisterPayload) => {
    return storage.registerMahasiswa(payload);
  }, []);

  const handleGetServiceById = useCallback(
    (id: string) => services.find((item) => item.id === id),
    [services]
  );

  const handleFetchServiceById = useCallback(async (id: string) => {
    const detail = await storage.getServiceById(id);
    if (detail) {
      setServices((prev) => {
        const exists = prev.some((item) => item.id === detail.id);
        if (!exists) return [...prev, detail];
        return prev.map((item) => (item.id === detail.id ? detail : item));
      });
    }
    return detail;
  }, []);

  const handleQueryServices = useCallback(
    async (params?: {
      search?: string;
      kategori?: string;
      unitTujuan?: string;
    }) => {
      return storage.getServices(params);
    },
    []
  );

  const handleCreateServiceRequest = useCallback(
    async (payload: CreateServiceRequestPayload) => {
      return storage.createServiceRequest(payload);
    },
    []
  );

  const handleGetMyRequests = useCallback(async () => {
    return storage.getMyRequests();
  }, []);

  const handleGetRequestById = useCallback(async (id: string) => {
    return storage.getRequestById(id);
  }, []);

  const handleUploadRequestDocument = useCallback(
    async (requestId: string, file: File, requirementLabel: string) => {
      return storage.uploadRequestDocument(requestId, file, requirementLabel);
    },
    []
  );

  const handleDeleteRequestDocument = useCallback(
    async (requestId: string, docId: string) => {
      return storage.deleteRequestDocument(requestId, docId);
    },
    []
  );

  const handleRefreshServices = useCallback(async () => {
    const latest = await storage.getServices();
    setServices(latest);
  }, []);

  return (
    <AppContext.Provider
      value={{
        isReady,
        currentUser,
        services,
        loginMahasiswa: handleLoginMahasiswa,
        loginSuperadmin: handleLoginSuperadmin,
        logout: handleLogout,
        registerMahasiswa: handleRegister,
        getServiceById: handleGetServiceById,
        fetchServiceById: handleFetchServiceById,
        queryServices: handleQueryServices,
        createServiceRequest: handleCreateServiceRequest,
        getMyRequests: handleGetMyRequests,
        getRequestById: handleGetRequestById,
        uploadRequestDocument: handleUploadRequestDocument,
        deleteRequestDocument: handleDeleteRequestDocument,
        refreshServices: handleRefreshServices,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp harus digunakan di dalam AppProvider.');
  }
  return ctx;
}
