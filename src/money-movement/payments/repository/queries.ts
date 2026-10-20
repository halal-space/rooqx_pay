import { Inject, Injectable } from '@nestjs/common';
import { and, eq, desc } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constant';
import type { DrizzleDB } from '../../../database/database.module';
import { payments, Payment, NewPayment } from './schema/payments.schema.'; // Adjust to your schema file name
import {
  providerTransactions,
  NewProviderTransaction,
} from '../../../database/schema/provider-transactions';
import {
  paymentEvents,
  NewPaymentEvent,
} from '../../../database/schema/payment-event';

@Injectable()
export class PaymentQueries {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: DrizzleDB,
  ) {}

  /**
   * Tenant-isolated payment lookup by public reference.
   */
  async getPayment(
    reference: string,
    organizationId: string,
  ): Promise<Payment | undefined> {
    const [payment] = await this.db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.reference, reference),
          eq(payments.organizationId, organizationId),
        ),
      )
      .limit(1);

    return payment;
  }

  /**
   * Retrieves the latest external provider transaction attempt for a payment.
   */
  async getLatestProviderTransaction(
    paymentId: string,
  ): Promise<typeof providerTransactions.$inferSelect | undefined> {
    const [tx] = await this.db
      .select()
      .from(providerTransactions)
      .where(eq(providerTransactions.paymentId, paymentId))
      .orderBy(desc(providerTransactions.createdAt))
      .limit(1);

    return tx;
  }

  /**
   * Inserts initial authoritative payment record.
   */
  async createPayment(values: NewPayment): Promise<Payment> {
    const [payment] = await this.db.insert(payments).values(values).returning();

    return payment as Payment;
  }

  /**
   * Appends an immutable payment lifecycle event.
   */
  async createPaymentEvent(values: NewPaymentEvent): Promise<void> {
    await this.db.insert(paymentEvents).values(values);
  }

  /**
   * Logs a physical external provider transaction attempt.
   */
  async createProviderTransaction(
    values: NewProviderTransaction,
  ): Promise<void> {
    await this.db.insert(providerTransactions).values(values);
  }

  /**
   * Updates physical provider transaction attempt outcome.
   */
  async updateProviderTransaction(
    paymentId: string,
    providerReference: string,
    data: {
      providerTransactionId?: string;
      status:
        | 'pending'
        | 'processing'
        | 'success'
        | 'failed'
        | 'abandoned'
        | 'reversed'
        | 'unknown';
      channel?: string;
      gatewayResponse?: string;
      paidAt?: Date | null;
      rawResponse?: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.db
      .update(providerTransactions)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(providerTransactions.paymentId, paymentId),
          eq(providerTransactions.providerReference, providerReference),
        ),
      );
  }

  /**
   * Transitions payment lifecycle status and sets paid timestamp.
   */
  async updatePaymentStatus(
    paymentId: string,
    status: 'pending' | 'processing' | 'succeeded' | 'failed' | 'cancelled',
    paidAt?: Date | null,
  ): Promise<Payment> {
    const [updated] = await this.db
      .update(payments)
      .set({
        status,
        paidAt: paidAt ?? (status === 'succeeded' ? new Date() : null),
        updatedAt: new Date(),
      })
      .where(eq(payments.id, paymentId))
      .returning();

    return updated as Payment;
  }
}
