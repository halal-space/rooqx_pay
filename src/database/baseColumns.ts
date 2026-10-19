import { timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * @description Standard columns shared across all database entities.
 * @summary Enforces consistent UUID primary keys and UTC timezone-aware timestamps.
 */
export const baseColumns = {
  // Primary key using PostgreSQL's built-in gen_random_uuid() to guarantee uniqueness.
  id: uuid('id').defaultRandom().primaryKey(),

  // Immutable audit timestamp stored with timezone (timestamptz) in UTC.
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
    .defaultNow()
    .notNull(),

  // Application-level updated hook; refreshes timestamp automatically on Drizzle mutations.
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};
