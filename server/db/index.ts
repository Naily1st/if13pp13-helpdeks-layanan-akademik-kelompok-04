import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { BetterSQLite3Database, drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from './schema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../..');

export type AppDatabase = BetterSQLite3Database<typeof schema>;

let sqliteInstance: Database.Database | null = null;
let dbInstance: AppDatabase | null = null;

export function getDatabasePath(): string {
  const configured = process.env.DATABASE_URL?.trim();
  if (configured === ':memory:') {
    return ':memory:';
  }
  const relOrAbs = configured || './data/uisi_academic.sqlite';
  return path.isAbsolute(relOrAbs)
    ? relOrAbs
    : path.resolve(PROJECT_ROOT, relOrAbs);
}

export function createDatabaseConnection(dbFilePath?: string): {
  sqlite: Database.Database;
  db: AppDatabase;
} {
  const resolvedPath = dbFilePath ?? getDatabasePath();

  if (resolvedPath !== ':memory:') {
    const dir = path.dirname(resolvedPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const sqlite = new Database(resolvedPath);
  // Aktifkan WAL untuk konkurensi baca/tulis dan wajibkan penegakan Foreign Key di SQLite
  if (resolvedPath !== ':memory:') {
    sqlite.pragma('journal_mode = WAL');
  }
  sqlite.pragma('foreign_keys = ON');

  const db = drizzle(sqlite, { schema });
  return { sqlite, db };
}

export function runMigrations(targetDb: AppDatabase): void {
  const migrationsFolder = path.resolve(PROJECT_ROOT, 'drizzle');
  migrate(targetDb, { migrationsFolder });
}

export function getDb(): AppDatabase {
  if (!dbInstance) {
    const conn = createDatabaseConnection();
    sqliteInstance = conn.sqlite;
    dbInstance = conn.db;
  }
  return dbInstance;
}

export function closeDb(): void {
  if (sqliteInstance) {
    sqliteInstance.close();
    sqliteInstance = null;
    dbInstance = null;
  }
}
