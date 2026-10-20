import {
  pgTable,
  text,
  varchar,
  bigint,
  timestamp,
  jsonb,
  pgEnum,
  index,
  unique,
  uuid,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { baseColumns } from '../baseColumns';
import { payments } from '../../money-movement/payments/repository/schema/payments.schema.';
import { merchantProviderAccounts } from '../../infrastructure/providers/accounts/repository/merchant-accounts.schema';

// Provider attempt status enum matching rail outcomes.
export const providerTransactionStatusEnum = pgEnum(
  'provider_transaction_status',
  [
    'pending', // Initiated with provider API.
    'processing', // Provider reported transaction is in flight.
    'success', // Confirmed successful by provider.
    'failed', // Terminal rail decline.
    'abandoned', // Customer closed checkout modal without paying.
    'reversed', // Charge was reversed or refunded by rail.
    'unknown', // Timeout/network failure; state must be verified later.
  ],
);

/**
 * @description Provider transactions table logging physical external provider attempts.
 * @summary Tracks external Paystack references, attempt responses, and rail status per attempt.
 */
export const providerTransactions = pgTable(
  'provider_transactions',
  {
    // Internal UUID primary key and audit timestamps.
    ...baseColumns,

    // Parent logical payment record; restrict delete protects historical audit log.
    paymentId: uuid('payment_id')
      .references(() => payments.id, { onDelete: 'restrict' })
      .notNull(),

    // Merchant BYOK account connection used for this attempt.
    merchantAccountId: uuid('merchant_account_id')
      .references(() => merchantProviderAccounts.id, { onDelete: 'restrict' })
      .notNull(),

    // Underlying payment rail name (e.g., 'paystack').
    provider: varchar('provider', { length: 50 }).default('paystack').notNull(),

    // Public transaction reference sent to/from the provider.
    providerReference: varchar('provider_reference', { length: 255 }).notNull(),

    // Provider's internal transaction ID (e.g. Paystack numeric transaction ID).
    providerTransactionId: varchar('provider_transaction_id', { length: 255 }),

    // Physical transaction attempt status reported by the provider.
    status: providerTransactionStatusEnum('status')
      .default('pending')
      .notNull(),

    // Minor-unit amount authorized on the external rail.
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),

    // 3-letter currency code.
    currency: varchar('currency', { length: 3 }).default('NGN').notNull(),

    // Payment channel used on the provider checkout (e.g., 'card', 'bank_transfer', 'ussd').
    channel: varchar('channel', { length: 50 }),

    // Provider gateway message (e.g., 'Approved', 'Insufficient Funds').
    gatewayResponse: text('gateway_response'),

    // Rail timestamp when charge settled.
    paidAt: timestamp('paid_at', { withTimezone: true, mode: 'date' }),

    // Complete raw JSON response received from provider API for immutable auditing.
    rawResponse: jsonb('raw_response'),
  },
  (table) => [
    // Guarantees each provider reference is unique to prevent duplicate processing.
    unique('uq_provider_reference').on(table.provider, table.providerReference),
    // Performance: Fast webhook and verification lookup by provider reference.
    index('idx_provider_tx_reference').on(table.providerReference),
    // Fast lookup of all attempts belonging to a logical payment.
    index('idx_provider_tx_payment').on(table.paymentId),
    // Positive monetary amount constraint
    check('ck_provider_tx_amount_positive', sql`${table.amountMinor} > 0`),
  ],
);

// Inferred TypeScript types for queries and inserts.
export type ProviderTransaction = typeof providerTransactions.$inferSelect;
export type NewProviderTransaction = typeof providerTransactions.$inferInsert;
