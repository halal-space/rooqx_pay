import { Injectable, Inject, Logger } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from './database.constant';
import type { DrizzleDB } from './database.module';

// The transaction client type
export type DrizzleTransaction = Parameters<
  Parameters<DrizzleDB['transaction']>[0]
>[0];

@Injectable()
export class DatabaseService {
  private readonly logger = new Logger(DatabaseService.name);

  constructor(@Inject(DRIZZLE) public readonly db: DrizzleDB) {}

  // RELIABILITY: Quick ping to check if database connection is alive
  async isHealthy(): Promise<boolean> {
    try {
      await this.db.execute(sql`SELECT 1`);
      return true;
    } catch (error) {
      this.logger.error('Database connection lost', error);
      return false;
    }
  }

  //for transactiontion ACID (all or noting)

  /**
   *
   * how to use in code
   * // Inside your PaymentService:
   * await this.dbService.transaction(async (tx) => {
   * // Step 1: Record the transaction
   * await tx.insert(transactions).values({
   * reference: 'REF-12345',
   * amount: 50000,
   * customerEmail: 'user@example.com',
   * });

   * // Step 2: Update customer wallet/balance
   * await tx.update(customers).set({ ... });

   * // If ANY line throws an error here, Step 1 is AUTOMATICALLY UNDONE!
   * });
   *
   * @param callback how
   * @returns
   */
  async transaction<T>(
    callback: (tx: DrizzleTransaction) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(callback);
  }
}
