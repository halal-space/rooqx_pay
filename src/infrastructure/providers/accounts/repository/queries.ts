import { Inject, Injectable } from '@nestjs/common';
import { DRIZZLE } from '../../../../database/database.constant';
import type { DrizzleDB } from '../../../../database/database.module';
import { merchantProviderAccounts } from './merchant-accounts.schema';
import { and, eq } from 'drizzle-orm';
import { ProviderAuthError } from '../../contracts/provider-errors';
import { ProviderCredentials } from '../../contracts/provider-types';
import { EncryptionService } from '../../../encryption/encryption.service';
import { ConnectAccountInput } from '../merchant-accounts.service';

export interface ResolvedMerchantAccount {
  merchantAccountId: string;
  credentials: ProviderCredentials;
}
@Injectable()
export class MerchantAccountQueries {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: DrizzleDB,
  ) {}

  async getAccount(
    organizationId: string,
    environment: 'test' | 'live',
    provider = 'paystack',
  ) {
    const [account] = await this.db
      .select()
      .from(merchantProviderAccounts)
      .where(
        and(
          eq(merchantProviderAccounts.organizationId, organizationId),
          eq(merchantProviderAccounts.environment, environment),
          eq(merchantProviderAccounts.provider, provider),
          eq(merchantProviderAccounts.status, 'active'),
        ),
      )
      .limit(1);

    return account;
  }

  async getAccountById(id: string, organizationId?: string) {
    const conditions = [eq(merchantProviderAccounts.id, id)];
    if (organizationId) {
      conditions.push(
        eq(merchantProviderAccounts.organizationId, organizationId),
      );
    }

    const [account] = await this.db
      .select()
      .from(merchantProviderAccounts)
      .where(and(...conditions))
      .limit(1);

    return account;
  }

  /**
   * Creates a new active merchant account connection.
   */
  async createMerchantAccount(
    input: ConnectAccountInput,
    provider: string,
    encryptedSecretKey: string,
  ) {
    const [record] = await this.db
      .insert(merchantProviderAccounts)
      .values({
        organizationId: input.organizationId,
        projectId: input.projectId,
        provider,
        environment: input.environment,
        encryptedSecretKey,
        publicKey: input.publicKey,
        providerMerchantId: input.providerMerchantId,
        status: 'active',
      })
      .returning();

    return record;
  }

  /**
   * Replaces an existing merchant connection:
   * 1. Deactivates and marks the previous connection as 'revoked' so it is never used for new payments.
   * 2. Inserts a brand new connection row with a new immutable UUID.
   * Preserves historical payment integrity so historical payments referencing the old merchantAccountId
   * continue to resolve and decrypt the exact credentials of the connection that authorized them.
   */
  async replaceMerchantAccount(
    existingAccountId: string,
    input: ConnectAccountInput,
    provider: string,
    encryptedSecretKey: string,
  ) {
    return await this.db.transaction(async (tx) => {
      // Deactivate existing connection for new payments while preserving historical audit & credentials
      await tx
        .update(merchantProviderAccounts)
        .set({
          status: 'revoked',
          updatedAt: new Date(),
        })
        .where(eq(merchantProviderAccounts.id, existingAccountId));

      // Create new connection row with new immutable ID
      const [newRecord] = await tx
        .insert(merchantProviderAccounts)
        .values({
          organizationId: input.organizationId,
          projectId: input.projectId,
          provider,
          environment: input.environment,
          encryptedSecretKey,
          publicKey: input.publicKey,
          providerMerchantId: input.providerMerchantId,
          status: 'active',
        })
        .returning();

      return newRecord;
    });
  }

  async storeandUpdateMerchantAccount(
    input: ConnectAccountInput,
    provider: string,
    encryptedSecretKey: string,
  ) {
    const existing = await this.getAccount(
      input.organizationId,
      input.environment,
      provider,
    );
    if (existing) {
      return this.replaceMerchantAccount(
        existing.id,
        input,
        provider,
        encryptedSecretKey,
      );
    }
    return this.createMerchantAccount(input, provider, encryptedSecretKey);
  }
}
