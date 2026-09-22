import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../config/environment.types';
import type { PaymentProvider } from '../../domain/payment-provider';
import type {
  CreateSellerAccountRequest,
  InitializePaymentRequest,
  InitializedPayment,
  PaymentTransaction,
  ProviderTransactionStatus,
  RefundPaymentRequest,
  RefundResult,
  SellerAccount,
} from '../../domain/payment-provider.types';
import { PaymentProviderError } from './paystack.errors';
import type {
  PaystackInitializedTransaction,
  PaystackRefund,
  PaystackResponse,
  PaystackSubaccount,
  PaystackTransaction,
} from './paystack.types';

export const HTTP_FETCH = Symbol('HTTP_FETCH');
export type FetchFunction = typeof fetch;

@Injectable()
export class PaystackProvider implements PaymentProvider {
  private readonly baseUrl: string;
  private readonly secretKey: string;
  private readonly timeoutMs: number;

  constructor(
    config: ConfigService<Environment, true>,
    @Inject(HTTP_FETCH) private readonly fetchImplementation: FetchFunction,
  ) {
    this.baseUrl = config.get('paystack.baseUrl', { infer: true }).replace(/\/$/, '');
    this.secretKey = config.get('paystack.secretKey', { infer: true });
    this.timeoutMs = config.get('paystack.timeoutMs', { infer: true });
  }

  async initializePayment(request: InitializePaymentRequest): Promise<InitializedPayment> {
    const data = await this.request<PaystackInitializedTransaction>('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: request.customerEmail,
        amount: request.amountMinor,
        currency: request.currency,
        reference: request.reference,
        callback_url: request.callbackUrl,
        metadata: request.metadata,
        subaccount: request.sellerAccountCode,
        transaction_charge: request.platformFeeMinor,
      }),
    });

    return {
      authorizationUrl: data.authorization_url,
      checkoutToken: data.access_code,
      providerReference: data.reference,
    };
  }

  async verifyPayment(reference: string): Promise<PaymentTransaction> {
    return this.getTransaction(reference);
  }

  async getTransaction(reference: string): Promise<PaymentTransaction> {
    const data = await this.request<PaystackTransaction>(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    );

    return {
      amountMinor: data.amount,
      currency: data.currency,
      paidAt: data.paid_at ? new Date(data.paid_at) : null,
      providerId: String(data.id),
      providerReference: data.reference,
      status: this.normalizeStatus(data.status),
    };
  }

  async refundPayment(request: RefundPaymentRequest): Promise<RefundResult> {
    const data = await this.request<PaystackRefund>('/refund', {
      method: 'POST',
      body: JSON.stringify({
        transaction: request.providerReference,
        amount: request.amountMinor,
      }),
    });

    return { providerRefundId: String(data.id), status: data.status };
  }

  async createSellerAccount(request: CreateSellerAccountRequest): Promise<SellerAccount> {
    const data = await this.request<PaystackSubaccount>('/subaccount', {
      method: 'POST',
      body: JSON.stringify({
        business_name: request.businessName,
        settlement_bank: request.bankCode,
        account_number: request.accountNumber,
        percentage_charge: request.percentageCharge,
      }),
    });

    return { providerAccountCode: data.subaccount_code };
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    try {
      const response = await this.fetchImplementation(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
          ...init.headers,
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      const payload = (await response.json()) as PaystackResponse<T>;
      if (!response.ok || !payload.status) {
        throw new PaymentProviderError(
          payload.message || 'Payment provider rejected the request',
          'REJECTED',
          response.status >= 500,
        );
      }

      if (payload.data === undefined || payload.data === null) {
        throw new PaymentProviderError('Payment provider returned no data', 'INVALID_RESPONSE', false);
      }

      return payload.data;
    } catch (error) {
      if (error instanceof PaymentProviderError) throw error;
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new PaymentProviderError('Payment provider request timed out', 'TIMEOUT', true, {
          cause: error,
        });
      }
      throw new PaymentProviderError('Payment provider request failed', 'NETWORK', true, {
        cause: error,
      });
    }
  }

  private normalizeStatus(status: string): ProviderTransactionStatus {
    const knownStatuses: ProviderTransactionStatus[] = [
      'pending',
      'processing',
      'success',
      'failed',
      'abandoned',
      'reversed',
    ];
    return knownStatuses.includes(status as ProviderTransactionStatus)
      ? (status as ProviderTransactionStatus)
      : 'unknown';
  }
}
