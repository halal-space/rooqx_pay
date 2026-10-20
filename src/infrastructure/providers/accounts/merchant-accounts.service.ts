import axios from 'axios';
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
  providerMerchantId?: string; // Informational provider merchant/subaccount ID metadata
  allowReplacement?: boolean; // Must be explicitly set to true to replace an active connection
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
   * Resolves and decrypts the merchant's credentials directly by merchant account ID.
   * Guarantees payment verification remains immutably bound to the original merchant account
   * that initiated the payment, even if the active organization credentials change or rotate.
   */
  async resolveCredentialsById(
    merchantAccountId: string,
    organizationId?: string,
  ): Promise<ResolvedMerchantAccount> {
    const account = await this.merchantAccountQueries.getAccountById(
      merchantAccountId,
      organizationId,
    );

    if (!account) {
      throw new ProviderAuthError(
        `Merchant provider account [${merchantAccountId}] not found${
          organizationId ? ` for organization [${organizationId}]` : ''
        }`,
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
   * Authenticates credentials with provider API and enforces a conservative connection replacement policy.
   */
  async connectAccount(input: ConnectAccountInput) {
    const provider = input.provider ?? 'paystack';

    // 1. Basic key format sanity check
    if (provider === 'paystack') {
      const expectedPrefix =
        input.environment === 'live' ? 'sk_live_' : 'sk_test_';
      if (!input.secretKey.startsWith(expectedPrefix)) {
        throw new ProviderAuthError(
          `Invalid Paystack secret key prefix for ${input.environment} mode (expected ${expectedPrefix})`,
        );
      }

      // 2. Strict FAIL-CLOSED verification against Paystack API.
      // Non-401 responses, including network failures, timeouts, and 5xx, must reject connection.
      try {
        await axios.get(
          'https://api.paystack.co/integration/payment_session_timeout',
          {
            headers: {
              Authorization: `Bearer ${input.secretKey}`,
            },
            timeout: 5000,
          },
        );
      } catch (err: unknown) {
        if (axios.isAxiosError(err)) {
          if (err.response?.status === 401 || err.response?.status === 403) {
            throw new ProviderAuthError(
              'Invalid Paystack credentials: authentication failed against Paystack API',
            );
          }
          throw new ProviderAuthError(
            `Paystack credential verification failed (HTTP ${err.response?.status ?? 'NETWORK_ERROR'}): ${err.message}`,
          );
        }
        throw new ProviderAuthError(
          `Paystack credential verification failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
        );
      }
    }

    // 3. Conservative connection-replacement policy:
    // Third-party API keys (like Paystack) cannot authoritatively prove same-merchant identity via API.
    // Therefore, do NOT allow silent in-place overwrite of an active connection.
    // Replacement requires explicit confirmation (allowReplacement: true) to safeguard historical reconciliation.
    const existing = await this.merchantAccountQueries.getAccount(
      input.organizationId,
      input.environment,
      provider,
    );

    if (existing && existing.status === 'active' && !input.allowReplacement) {
      throw new ProviderAuthError(
        `An active payment connection already exists for organization [${input.organizationId}] ` +
          `in ${input.environment} mode on rail [${provider}]. ` +
          `Automatic credential replacement is disallowed because provider API keys do not prove merchant account identity. ` +
          `To replace this connection, explicitly provide 'allowReplacement: true'.`,
      );
    }

    const encryptedSecretKey = this.encryptionService.encrypt(input.secretKey);

    let record;
    if (existing && input.allowReplacement) {
      this.logger.warn(
        `Merchant connection replacement explicitly authorized for org [${input.organizationId}] ` +
          `(${input.environment}) on [${provider}]. Archiving previous account ID [${existing.id}] as revoked and issuing new connection record.`,
      );
      record = await this.merchantAccountQueries.replaceMerchantAccount(
        existing.id,
        input,
        provider,
        encryptedSecretKey,
      );
    } else {
      record = await this.merchantAccountQueries.createMerchantAccount(
        input,
        provider,
        encryptedSecretKey,
      );
    }

    if (!record) {
      throw new ProviderInternalError(
        'Failed to store or replace merchant account',
      );
    }

    this.logger.log(
      `Connected ${provider} credentials for org [${input.organizationId}] (${input.environment}) with account ID [${record.id}]`,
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
