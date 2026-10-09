import { pgTable, varchar } from 'drizzle-orm/pg-core';
import { baseColumns } from '../baseColumns';

/**
 * @description Organizations table representing merchants/companies using Rooqx Pay.
 * @summary Root tenant entity owning projects, customers, billing accounts, and API keys.
 */
export const organizations = pgTable('organizations', {
  // Reusable id (uuid), createdAt (timestamptz), updatedAt (timestamptz).
  ...baseColumns,

  // Merchant display name (e.g., 'Acme Corp').
  name: varchar('name', { length: 255 }).notNull(),

  // Unique organization slug used for subdomain / tenant routing.
  slug: varchar('slug', { length: 100 }).notNull().unique(),

  // Account status flag; defaults to active.
  status: varchar('status', { length: 50 }).default('active').notNull(),
});

// Inferred TypeScript types for queries and inserts.
export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
