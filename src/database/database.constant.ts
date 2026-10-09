/**
 * @description Dependency injection tokens for database infrastructure.
 */
// Injection token for Drizzle ORM instance.
export const DRIZZLE = 'DRIZZLE_CONNECTION';

// Injection token for raw pg.Pool connection pool.
export const PG_POOL = 'PG_CONNECTION_POOL';
