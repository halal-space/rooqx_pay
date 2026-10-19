import { Injectable, Inject, Logger, OnModuleInit } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from './database.constant';
import type { DrizzleDB } from './database.module';

// Type helper extracting the Drizzle transaction client type.
export type DrizzleTransaction = Parameters<
  Parameters<DrizzleDB['transaction']>[0]
>[0];

@Injectable()
export class DatabaseService implements OnModuleInit {
  private readonly logger = new Logger(DatabaseService.name);

  constructor(@Inject(DRIZZLE) public readonly db: DrizzleDB) {}

  // Runs on bootstrap; fails fast if PostgreSQL credentials or connection are broken.
  async onModuleInit() {
    const healthy = await this.isHealthy();
    if (!healthy) {
      throw new Error(
        'Database connection failed during application bootstrap',
      );
    }
    this.logger.log('Database connected successfully');
  }

  // Quick ping query to verify database liveness.
  async isHealthy(): Promise<boolean> {
    try {
      await this.db.execute(sql`SELECT 1`);
      return true;
    } catch (error) {
      this.logger.error('Database connection lost', error);
      return false;
    }
  }

  // Wraps operations in an ACID transaction block; rolls back automatically on error.
  async transaction<T>(
    callback: (tx: DrizzleTransaction) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(callback);
  }
}
