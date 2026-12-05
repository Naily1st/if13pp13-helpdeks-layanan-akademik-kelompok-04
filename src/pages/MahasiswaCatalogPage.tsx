import { MahasiswaHeader } from '../components/mahasiswa/MahasiswaHeader';
import { CatalogReadOnly } from '../components/mahasiswa/CatalogReadOnly';

export function MahasiswaCatalogPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F9F8F7]">
      <MahasiswaHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 lg:px-8">
        <CatalogReadOnly />
      </main>
    </div>
  );
}
