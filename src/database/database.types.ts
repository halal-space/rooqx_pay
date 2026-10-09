import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

/**
 * @description Inferred Drizzle database client type bound to the full schema.
 */
export type DrizzleDB = NodePgDatabase<typeof schema>;

/**
 * @description Inferred Drizzle transaction client type for atomic operations.
 */
export type DrizzleTransaction = Parameters<
  Parameters<DrizzleDB['transaction']>[0]
>[0];
