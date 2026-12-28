import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

/**
 * ============================================================================
 * [DB-01] SKEMA TABEL PENGGUNA & SESI AUTENTIKASI — POSTGRESQL (PB-01 & PB-02)
 * ============================================================================
 */

export const userRoleEnum = pgEnum('user_role', ['mahasiswa', 'superadmin']);
export const requestStatusEnum = pgEnum('request_status', [
  'submitted',
  'in_review',
  'revision_needed',
  'approved',
  'rejected',
  'completed',
]);

export const users = pgTable(
  'users',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    nama: varchar('nama', { length: 255 }).notNull(),
    nim: varchar('nim', { length: 32 }),
    prodi: varchar('prodi', { length: 120 }),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    passwordSalt: varchar('password_salt', { length: 64 }).notNull(),
    role: userRoleEnum('role').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    uniqueIndex('users_nim_unique').on(table.nim),
    index('users_role_idx').on(table.role),
  ]
);

export const sessions = pgTable(
  'sessions',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    userId: varchar('user_id', { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    index('sessions_user_id_idx').on(table.userId),
  ]
);

/**
 * ============================================================================
 * [DB-02] SKEMA DATABASE KATALOG LAYANAN AKADEMIK 3NF — POSTGRESQL (PB-03)
 * ============================================================================
 */

export const serviceCategories = pgTable(
  'service_categories',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    nama: varchar('nama', { length: 120 }).notNull(),
    slug: varchar('slug', { length: 120 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('service_categories_nama_unique').on(table.nama),
    uniqueIndex('service_categories_slug_unique').on(table.slug),
  ]
);

export const targetUnits = pgTable(
  'target_units',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    nama: varchar('nama', { length: 150 }).notNull(),
    kode: varchar('kode', { length: 40 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('target_units_nama_unique').on(table.nama),
    uniqueIndex('target_units_kode_unique').on(table.kode),
  ]
);

export const services = pgTable(
  'services',
  {
    id: varchar('id', { length: 100 }).primaryKey(),
    nama: varchar('nama', { length: 200 }).notNull(),
    categoryId: varchar('category_id', { length: 64 })
      .notNull()
      .references(() => serviceCategories.id, {
        onDelete: 'restrict',
        onUpdate: 'cascade',
      }),
    targetUnitId: varchar('target_unit_id', { length: 64 })
      .notNull()
      .references(() => targetUnits.id, {
        onDelete: 'restrict',
        onUpdate: 'cascade',
      }),
    deskripsi: text('deskripsi').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('services_category_id_idx').on(table.categoryId),
    index('services_target_unit_id_idx').on(table.targetUnitId),
    index('services_is_active_idx').on(table.isActive),
  ]
);

export const serviceRequirements = pgTable(
  'service_requirements',
  {
    id: serial('id').primaryKey(),
    serviceId: varchar('service_id', { length: 100 })
      .notNull()
      .references(() => services.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    deskripsi: text('deskripsi').notNull(),
    urutan: integer('urutan').notNull(),
  },
  (table) => [index('service_requirements_service_id_idx').on(table.serviceId)]
);

/**
 * ============================================================================
 * [DB-03] SKEMA DATABASE PERMOHONAN LAYANAN & RIWAYAT STATUS (PB-04 / EP-02)
 * ============================================================================
 */

export const serviceRequests = pgTable(
  'service_requests',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    ticketNumber: varchar('ticket_number', { length: 32 }).notNull(),
    userId: varchar('user_id', { length: 64 })
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    serviceId: varchar('service_id', { length: 100 })
      .notNull()
      .references(() => services.id, {
        onDelete: 'restrict',
        onUpdate: 'cascade',
      }),
    status: requestStatusEnum('status').notNull().default('submitted'),
    keperluan: text('keperluan').notNull(),
    semester: varchar('semester', { length: 50 }).notNull(),
    noHp: varchar('no_hp', { length: 30 }).notNull(),
    catatanTambahan: text('catatan_tambahan'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('service_requests_ticket_number_unique').on(table.ticketNumber),
    index('service_requests_user_id_idx').on(table.userId),
    index('service_requests_service_id_idx').on(table.serviceId),
    index('service_requests_status_idx').on(table.status),
    index('service_requests_created_at_idx').on(table.createdAt),
  ]
);

/**
 * [PB-06] Tabel sequence per tahun untuk menjamin nomor tiket unik & berurutan
 * secara atomik pada transaksi PostgreSQL (NFR-03).
 */
export const ticketSequences = pgTable('ticket_sequences', {
  year: integer('year').primaryKey(),
  lastNumber: integer('last_number').notNull().default(0),
});

export const requestStatusLogs = pgTable(
  'request_status_logs',
  {
    id: serial('id').primaryKey(),
    requestId: varchar('request_id', { length: 64 })
      .notNull()
      .references(() => serviceRequests.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    changedByUserId: varchar('changed_by_user_id', { length: 64 })
      .notNull()
      .references(() => users.id, {
        onDelete: 'restrict',
        onUpdate: 'cascade',
      }),
    status: requestStatusEnum('status').notNull(),
    catatan: text('catatan'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('request_status_logs_request_id_idx').on(table.requestId)]
);

/**
 * ============================================================================
 * [PB-05] SKEMA DOKUMEN PERSYARATAN PERMOHONAN (FR-05 & NFR-01)
 * ============================================================================
 */

export const requestDocuments = pgTable(
  'request_documents',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    requestId: varchar('request_id', { length: 64 })
      .notNull()
      .references(() => serviceRequests.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    requirementLabel: varchar('requirement_label', { length: 255 }).notNull(),
    originalName: varchar('original_name', { length: 255 }).notNull(),
    storedName: varchar('stored_name', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedByUserId: varchar('uploaded_by_user_id', { length: 64 })
      .notNull()
      .references(() => users.id, {
        onDelete: 'restrict',
        onUpdate: 'cascade',
      }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('request_documents_request_id_idx').on(table.requestId)]
);

/**
 * ============================================================================
 * [PB-10] SKEMA DOKUMEN HASIL LAYANAN TERBITAN SUPERADMIN (FR-10 & NFR-01)
 * ============================================================================
 */

export const requestResultDocuments = pgTable(
  'request_result_documents',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    requestId: varchar('request_id', { length: 64 })
      .notNull()
      .references(() => serviceRequests.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    title: varchar('title', { length: 255 }).notNull(),
    originalName: varchar('original_name', { length: 255 }).notNull(),
    storedName: varchar('stored_name', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedByUserId: varchar('uploaded_by_user_id', { length: 64 })
      .notNull()
      .references(() => users.id, {
        onDelete: 'restrict',
        onUpdate: 'cascade',
      }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('request_result_documents_request_id_idx').on(table.requestId)]
);

/**
 * ============================================================================
 * RELASI ORM (DRIZZLE RELATIONS)
 * ============================================================================
 */

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  serviceRequests: many(serviceRequests),
  statusChanges: many(requestStatusLogs),
  uploadedDocuments: many(requestDocuments),
  issuedResultDocuments: many(requestResultDocuments),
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
  requests: many(serviceRequests),
}));

export const serviceRequestsRelations = relations(
  serviceRequests,
  ({ one, many }) => ({
    user: one(users, {
      fields: [serviceRequests.userId],
      references: [users.id],
    }),
    service: one(services, {
      fields: [serviceRequests.serviceId],
      references: [services.id],
    }),
    statusLogs: many(requestStatusLogs),
    documents: many(requestDocuments),
    resultDocuments: many(requestResultDocuments),
  })
);

export const requestResultDocumentsRelations = relations(
  requestResultDocuments,
  ({ one }) => ({
    request: one(serviceRequests, {
      fields: [requestResultDocuments.requestId],
      references: [serviceRequests.id],
    }),
    uploadedBy: one(users, {
      fields: [requestResultDocuments.uploadedByUserId],
      references: [users.id],
    }),
  })
);

export const requestDocumentsRelations = relations(
  requestDocuments,
  ({ one }) => ({
    request: one(serviceRequests, {
      fields: [requestDocuments.requestId],
      references: [serviceRequests.id],
    }),
    uploadedBy: one(users, {
      fields: [requestDocuments.uploadedByUserId],
      references: [users.id],
    }),
  })
);

export const requestStatusLogsRelations = relations(
  requestStatusLogs,
  ({ one }) => ({
    request: one(serviceRequests, {
      fields: [requestStatusLogs.requestId],
      references: [serviceRequests.id],
    }),
    changedBy: one(users, {
      fields: [requestStatusLogs.changedByUserId],
      references: [users.id],
    }),
  })
);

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
export type DbServiceRequest = typeof serviceRequests.$inferSelect;
export type DbRequestStatusLog = typeof requestStatusLogs.$inferSelect;
export type DbRequestDocument = typeof requestDocuments.$inferSelect;
export type DbRequestResultDocument = typeof requestResultDocuments.$inferSelect;
