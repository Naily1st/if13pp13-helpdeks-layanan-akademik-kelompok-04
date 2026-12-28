import 'dotenv/config';
import { createApp } from './app.ts';
import { closeDb } from './db/index.ts';
import { initializeDatabase } from './db/seed.ts';

const PORT = Number(process.env.API_PORT || process.env.PORT || 3001);

async function startServer() {
  const db = await initializeDatabase();
  const app = createApp(db);

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[API] Server Backend Sistem Layanan Akademik UISI berjalan di http://localhost:${PORT}`
    );
  });

  const shutdown = () => {
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch(async (err) => {
  console.error('[API] Gagal menjalankan server backend:', err);
  await closeDb();
  process.exit(1);
});
