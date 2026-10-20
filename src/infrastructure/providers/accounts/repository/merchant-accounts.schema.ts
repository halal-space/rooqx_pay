import {
  pgTable,
  text,
  varchar,
  unique,
  uniqueIndex,
  index,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { baseColumns } from '../../../../database/baseColumns';
import { tenantColumns } from '../../../../database/tenantColumns';
import { organizations } from '../../../../database/schema';

/**
 * @description Merchant provider accounts table storing Bring Your Own Key (BYOK) credentials.
 * @summary Maps an organization to its encrypted Paystack (or future provider) credentials per environment.
 */
export const merchantProviderAccounts = pgTable(
  'merchant_provider_accounts',
  {
    // Reusable id (uuid), createdAt (timestamptz), updatedAt (timestamptz).
    ...baseColumns,

    // Foreign key linking credentials to the owning merchant organization.
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'restrict' })
      .notNull(),

    // Optional project isolation if the merchant segregates credentials per application.
    projectId: tenantColumns.projectId,

    // Payment rail name (e.g., 'paystack', 'flutterwave').
    provider: varchar('provider', { length: 50 }).default('paystack').notNull(),

    // Environment rail ('test' or 'live') ensuring sandbox and production keys never mix.
    environment: varchar('environment', { length: 20 })
      .default('test')
      .notNull(),

    // AES-256-GCM encrypted secret API key; raw secrets are never stored in plaintext.
    encryptedSecretKey: text('encrypted_secret_key').notNull(),

    // Public API key (e.g., pk_test_...); safe for client-side / verification lookups.
    publicKey: varchar('public_key', { length: 255 }).notNull(),

    // Optional provider-assigned identifier (e.g., Paystack integration ID or subaccount code).
    providerMerchantId: varchar('provider_merchant_id', { length: 255 }),

    // Connection lifecycle status ('active', 'revoked', 'disabled').
    status: varchar('status', { length: 50 }).default('active').notNull(),
  },
  (table) => [
    // Enforces at most one active connection per provider per environment per organization.
    // Preserves historical revoked/replaced connections for immutable audit and historical verification.
    uniqueIndex('uq_active_merchant_provider_env')
      .on(table.organizationId, table.provider, table.environment)
      .where(sql`${table.status} = 'active'`),
    // Composite unique constraint enabling composite foreign key referencing from payments table.
    unique('uq_merchant_account_org').on(table.id, table.organizationId),
    // Performance: Fast lookup when resolving merchant credentials during payment creation.
    index('idx_merchant_provider_lookup').on(
      table.organizationId,
      table.environment,
    ),
  ],
);

// Inferred TypeScript types for queries and inserts.
export type MerchantProviderAccount =
  typeof merchantProviderAccounts.$inferSelect;
export type NewMerchantProviderAccount =
  typeof merchantProviderAccounts.$inferInsert;
