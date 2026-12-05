import { relations } from 'drizzle-orm';
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/**
 * ============================================================================
 * [DB-01] SKEMA TABEL PENGGUNA & SESI AUTENTIKASI (PB-01 & PB-02)
 * ============================================================================
 */

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    nama: text('nama').notNull(),
    nim: text('nim'),
    prodi: text('prodi'),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    passwordSalt: text('password_salt').notNull(),
    role: text('role', { enum: ['mahasiswa', 'superadmin'] }).notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    uniqueIndex('users_nim_unique').on(table.nim),
    index('users_role_idx').on(table.role),
  ]
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    tokenHash: text('token_hash').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    index('sessions_user_id_idx').on(table.userId),
  ]
);

/**
 * ============================================================================
 * [DB-02] SKEMA DATABASE KATALOG LAYANAN AKADEMIK TERSTRUKTUR 3NF (PB-03)
 * ============================================================================
 */

export const serviceCategories = sqliteTable(
  'service_categories',
  {
    id: text('id').primaryKey(),
    nama: text('nama').notNull(),
    slug: text('slug').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('service_categories_nama_unique').on(table.nama),
    uniqueIndex('service_categories_slug_unique').on(table.slug),
  ]
);

export const targetUnits = sqliteTable(
  'target_units',
  {
    id: text('id').primaryKey(),
    nama: text('nama').notNull(),
    kode: text('kode').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('target_units_nama_unique').on(table.nama),
    uniqueIndex('target_units_kode_unique').on(table.kode),
  ]
);

export const services = sqliteTable(
  'services',
  {
    id: text('id').primaryKey(),
    nama: text('nama').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => serviceCategories.id, { onDelete: 'restrict' }),
    targetUnitId: text('target_unit_id')
      .notNull()
      .references(() => targetUnits.id, { onDelete: 'restrict' }),
    deskripsi: text('deskripsi').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('services_category_id_idx').on(table.categoryId),
    index('services_target_unit_id_idx').on(table.targetUnitId),
    index('services_is_active_idx').on(table.isActive),
  ]
);

export const serviceRequirements = sqliteTable(
  'service_requirements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    serviceId: text('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    deskripsi: text('deskripsi').notNull(),
    urutan: integer('urutan').notNull(),
  },
  (table) => [index('service_requirements_service_id_idx').on(table.serviceId)]
);

/**
 * ============================================================================
 * RELASI ORM (DRIZZLE RELATIONS)
 * ============================================================================
 */

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const serviceCategoriesRelations = relations(
  serviceCategories,
  ({ many }) => ({
    services: many(services),
  })
);

export const targetUnitsRelations = relations(targetUnits, ({ many }) => ({
  services: many(services),
}));

export const servicesRelations = relations(services, ({ one, many }) => ({
  category: one(serviceCategories, {
    fields: [services.categoryId],
    references: [serviceCategories.id],
  }),
  targetUnit: one(targetUnits, {
    fields: [services.targetUnitId],
    references: [targetUnits.id],
  }),
  requirements: many(serviceRequirements),
}));

export const serviceRequirementsRelations = relations(
  serviceRequirements,
  ({ one }) => ({
    service: one(services, {
      fields: [serviceRequirements.serviceId],
      references: [services.id],
    }),
  })
);

export type DbUser = typeof users.$inferSelect;
export type NewDbUser = typeof users.$inferInsert;
export type DbSession = typeof sessions.$inferSelect;
export type DbService = typeof services.$inferSelect;
