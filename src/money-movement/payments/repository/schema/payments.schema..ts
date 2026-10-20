import {
  pgTable,
  text,
  varchar,
  bigint,
  timestamp,
  jsonb,
  pgEnum,
  index,
  uuid,
  foreignKey,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { baseColumns } from '../../../../database/baseColumns';
import { tenantColumns } from '../../../../database/tenantColumns';
import { organizations } from '../../../../database/schema/organizations';
import { merchantProviderAccounts } from '../../../../infrastructure/providers/accounts/repository/merchant-accounts.schema';

// Payment lifecycle status enum representing authoritative business state.
export const paymentStatusEnum = pgEnum('payment_status', [
  'pending', // Initialized, waiting for customer to authorize.
  'processing', // Customer submitted payment; rail verification in progress.
  'succeeded', // Funds successfully settled on provider rail.
  'failed', // Terminal failure (e.g. card declined, expired session).
  'cancelled', // Explicitly cancelled by user or merchant.
  'disputed', // Financial discrepancy or chargeback; requires reconciliation/review.
]);

/**
 * @description Authoritative payment records table.
 * @summary Single source of truth for payment status, customer email, and monetary values.
 */
export const payments = pgTable(
  'payments',
  {
    // Internal UUID primary key and audit timestamps (timestamptz).
    ...baseColumns,

    // Public payment reference (e.g., 'RqxPAY-01J...') exposed to clients and checkout URLs.
    reference: varchar('reference', { length: 100 }).notNull().unique(),

    // Merchant organization ownership; restrict delete prevents accidental accounting deletion.
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'restrict' })
      .notNull(),

    // Optional project boundary if merchant isolates data per application.
    projectId: tenantColumns.projectId,

    // Merchant BYOK connection account used to route this payment.
    merchantAccountId: uuid('merchant_account_id')
      .references(() => merchantProviderAccounts.id, { onDelete: 'restrict' })
      .notNull(),

    // Amount stored in minor units (kobo/cents) as 64-bit bigint; floats are strictly forbidden.
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),

    // Standard 3-letter ISO-4217 currency code (defaults to NGN).
    currency: varchar('currency', { length: 3 }).default('NGN').notNull(),

    // Authoritative payment lifecycle state.
    status: paymentStatusEnum('status').default('pending').notNull(),

    // Payer's email address for receipting and provider checkout initialization.
    customerEmail: varchar('customer_email', { length: 255 }).notNull(),

    // Optional business description (e.g., 'Pro Plan - Monthly Subscription').
    description: text('description'),

    environment: varchar('environment', { length: 20 }).notNull(),

    // Exact timestamp when payment was confirmed settled by provider rail.
    paidAt: timestamp('paid_at', { withTimezone: true, mode: 'date' }),

    // Custom merchant metadata dictionary stored as JSONB for auditability.
    metadata: jsonb('metadata'),
  },
  (table) => [
    // Fast tenant lookups and filtering by payment status on merchant dashboards.
    index('idx_payments_org_status').on(table.organizationId, table.status),
    // Fast lookup for customer receipt/billing history queries.
    index('idx_payments_customer_email').on(table.customerEmail),
    index('idx_payments_org_env').on(table.organizationId, table.environment),

    // Positive monetary amount constraint: amounts must be positive integers
    check('ck_payments_amount_positive', sql`${table.amountMinor} > 0`),

    // Environment rail restriction: strictly 'test' or 'live'
    check(
      'ck_payments_environment',
      sql`${table.environment} IN ('test', 'live')`,
    ),

    // Composite foreign key: guarantees the merchant account belongs to the payment's organization
    foreignKey({
      columns: [table.merchantAccountId, table.organizationId],
      foreignColumns: [
        merchantProviderAccounts.id,
        merchantProviderAccounts.organizationId,
      ],
      name: 'fk_payments_merchant_org',
    }).onDelete('restrict'),
  ],
);

// Inferred TypeScript types for queries and inserts.
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
