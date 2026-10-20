import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constant';
import type { DrizzleDB } from '../../../database/database.module';
import { merchantProviderAccounts } from './repository/merchant-accounts.schema';
import { EncryptionService } from '../../encryption/encryption.service';
import {
  ProviderAuthError,
  ProviderInternalError,
} from '../contracts/provider-errors';
import { ProviderCredentials } from '../contracts/provider-types';
import {
  MerchantAccountQueries,
  ResolvedMerchantAccount,
} from './repository/queries';

export interface ConnectAccountInput {
  organizationId: string;
  projectId?: string;
  provider?: string;
  environment: 'test' | 'live';
  secretKey: string; // paystack or flutter or stripe secretkey
  publicKey: string; // paystack or flutter or stripe publickey
  providerMerchantId?: string; // paystack or flutter or stripe merchantid
}

@Injectable()
export class MerchantAccountsService {
  private readonly logger = new Logger(MerchantAccountsService.name);

  constructor(
    private readonly encryptionService: EncryptionService,
    private readonly merchantAccountQueries: MerchantAccountQueries,
  ) {}

  /**
   * Resolves and decrypts the merchant's credentials in memory.
   */
  async resolveCredentials(
    organizationId: string,
    environment: 'test' | 'live',
    provider = 'paystack',
  ): Promise<ResolvedMerchantAccount> {
    const account = await this.merchantAccountQueries.getAccount(
      organizationId,
      environment,
      provider,
    );

    if (!account) {
      throw new ProviderAuthError(
        `No payment credentials configured for organization [${organizationId}] in ${environment} mode`,
      );
    }

    if (account.status !== 'active') {
      throw new ProviderAuthError(
        `Payment provider account for organization [${organizationId}] is currently ${account.status}`,
      );
    }

    // Decrypt in memory; plaintext key is never stored in DB or logged
    const secretKey = this.encryptionService.decrypt(
      account.encryptedSecretKey,
    );

    return {
      merchantAccountId: account.id,
      credentials: {
        secretKey,
        publicKey: account.publicKey,
        environment: account.environment as 'test' | 'live',
      },
    };
  }

  /**
   * Stores or updates encrypted merchant credentials.
   */
  async connectAccount(input: ConnectAccountInput) {
    const provider = input.provider ?? 'paystack';

    // Basic key sanity check
    if (provider === 'paystack') {
      const expectedPrefix =
        input.environment === 'live' ? 'sk_live_' : 'sk_test_';
      if (!input.secretKey.startsWith(expectedPrefix)) {
        throw new ProviderAuthError(
          `Invalid Paystack secret key prefix for ${input.environment} mode (expected ${expectedPrefix})`,
        );
      }
    }

    // Identity protection safeguard:
    // If an account already exists, verify that this is a key rotation for the SAME merchant account.
    // Overwriting credentials with a different merchant identity breaks historical payment verification.
    const existing = await this.merchantAccountQueries.getAccount(
      input.organizationId,
      input.environment,
      provider,
    );

    if (existing && existing.publicKey !== input.publicKey) {
      throw new ProviderAuthError(
        `Cannot replace merchant connection with a different merchant account. ` +
          `Public key mismatch (expected: ${existing.publicKey}, received: ${input.publicKey}). ` +
          `Historical payment verification requires preserving the original merchant identity.`,
      );
    }

    const encryptedSecretKey = this.encryptionService.encrypt(input.secretKey);

    const record =
      await this.merchantAccountQueries.storeandUpdateMerchantAccount(
        input,
        provider,
        encryptedSecretKey,
      );
    if (!record) {
      throw new ProviderInternalError(
        'Failed to store or update merchant account',
      );
    }

    this.logger.log(
      `Connected ${provider} credentials for org [${input.organizationId}] (${input.environment})`,
    );

    // Return safe summary without sensitive ciphertext or keys
    return {
      id: record.id,
      organizationId: record.organizationId,
      provider: record.provider,
      environment: record.environment,
      publicKey: record.publicKey,
      status: record.status,
    };
  }
}
