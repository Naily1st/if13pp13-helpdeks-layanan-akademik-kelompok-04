import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as schema from './schema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../..');

export type AppDatabase = NodePgDatabase<typeof schema>;

const DEFAULT_DATABASE_URL =
  'postgresql://uisi_admin:uisi_secret_2026@localhost:5432/uisi_academic';

let poolInstance: Pool | null = null;
let dbInstance: AppDatabase | null = null;

export function getDatabaseUrl(): string {
  const configured = process.env.DATABASE_URL?.trim();
  return configured || DEFAULT_DATABASE_URL;
}

export function createDatabaseConnection(connectionString?: string): {
  pool: Pool;
  db: AppDatabase;
} {
  const url = connectionString ?? getDatabaseUrl();
  const pool = new Pool({
    connectionString: url,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  const db = drizzle(pool, { schema });
  return { pool, db };
}

export async function runMigrations(
  targetDb: AppDatabase,
  options?: { migrationsSchema?: string }
): Promise<void> {
  const migrationsFolder = path.resolve(PROJECT_ROOT, 'drizzle');
  await migrate(targetDb, {
    migrationsFolder,
    ...(options?.migrationsSchema
      ? { migrationsSchema: options.migrationsSchema }
      : {}),
  });
}

export function getDb(): AppDatabase {
  if (!dbInstance) {
    const conn = createDatabaseConnection();
    poolInstance = conn.pool;
    dbInstance = conn.db;
  }
  return dbInstance;
}

export async function closeDb(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
    dbInstance = null;
  }
}
