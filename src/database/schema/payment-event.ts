import { pgTable, varchar, uuid, jsonb, index } from 'drizzle-orm/pg-core';
import { baseColumns } from '../baseColumns';
// Adjust this import path depending on where your payments schema is saved:
import { payments } from '../../money-movement/payments/repository/schema/payments.schema.';

/**
 * @description Append-only payment lifecycle event log.
 * @summary Immutable audit trail tracking every payment state transition, source trigger, and correlation ID.
 */
export const paymentEvents = pgTable(
  'payment_events',
  {
    // UUID primary key, createdAt, and updatedAt timestamps.
    ...baseColumns,

    // Foreign key to the parent payment; restrict delete ensures financial audit history cannot be dropped.
    paymentId: uuid('payment_id')
      .references(() => payments.id, { onDelete: 'restrict' })
      .notNull(),

    // Domain event name (e.g., 'payment.initialized', 'payment.processing', 'payment.succeeded', 'payment.failed').
    eventType: varchar('event_type', { length: 100 }).notNull(),

    // The status prior to this transition (nullable for initial creation).
    fromStatus: varchar('from_status', { length: 50 }),

    // The new authoritative status after this transition.
    toStatus: varchar('to_status', { length: 50 }).notNull(),

    // Trigger origin of the event (e.g., 'api', 'paystack_webhook', 'worker', 'reconciliation').
    source: varchar('source', { length: 50 }).notNull(),

    // Distributed trace/request ID (e.g., x-pay-id) correlating this event across logs and services.
    correlationId: varchar('correlation_id', { length: 255 }),

    // Structured metadata dictionary (e.g., gateway message, error reasons, or provider reference).
    metadata: jsonb('metadata'),
  },
  (table) => [
    // Performance: Fast query for a payment's complete chronological audit timeline.
    index('idx_payment_events_payment_id').on(table.paymentId),

    // Performance: Filter events by type for reporting and downstream event dispatching.
    index('idx_payment_events_type').on(table.eventType),

    // Performance: Fast time-range querying for audit logs and reconciliation runs.
    index('idx_payment_events_created_at').on(table.createdAt),
  ],
);

// Inferred TypeScript types for queries and inserts.
export type PaymentEvent = typeof paymentEvents.$inferSelect;
export type NewPaymentEvent = typeof paymentEvents.$inferInsert;
