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

  async storeandUpdateMerchantAccount(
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
      .onConflictDoUpdate({
        target: [
          merchantProviderAccounts.organizationId,
          merchantProviderAccounts.provider,
          merchantProviderAccounts.environment,
        ],
        set: {
          encryptedSecretKey,
          publicKey: input.publicKey,
          providerMerchantId: input.providerMerchantId,
          status: 'active',
          updatedAt: new Date(),
        },
      })
      .returning();

    return record;
  }
}
