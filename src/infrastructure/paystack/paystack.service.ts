import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import axios, { AxiosError } from 'axios';
import { paystackConfig } from './shared/config/paystack.config';
import {
  PaymentProvider,
  PAYMENT_PROVIDER,
} from '../providers/contracts/payment-provider';
import {
  InitializePaymentRequest,
  InitializedPayment,
  VerifyPaymentRequest,
  VerifiedPaymentTransaction,
  ProviderCredentials,
  NormalizedTransactionStatus,
  initializedPaymentSchema,
  verifiedPaymentTransactionSchema,
} from '../providers/contracts/provider-types';
import {
  PaymentProviderError,
  ProviderAuthError,
  ProviderRateLimitError,
  ProviderTimeoutError,
} from '../providers/contracts/provider-errors';

@Injectable()
export class PaystackService implements PaymentProvider {
  private readonly logger = new Logger(PaystackService.name);
  private readonly provider = 'paystack';

  constructor(
    @Inject(paystackConfig.KEY)
    private readonly config: ConfigType<typeof paystackConfig>,
  ) {}

  /**
   * Initializes a Paystack checkout transaction using merchant's own credentials.
   */
  async initializePayment(
    request: InitializePaymentRequest,
    credentials: ProviderCredentials,
  ): Promise<InitializedPayment> {
    const url = `${this.config.base_url}/transaction/initialize`;

    try {
      const response = await axios.post(
        url,
        {
          reference: request.reference,
          amount: request.amountMinor, // Paystack expects integer minor units (kobo)
          email: request.customerEmail,
          currency: request.currency,
          callback_url: request.callbackUrl,
          metadata: request.metadata,
        },
        {
          headers: {
            Authorization: `Bearer ${credentials.secretKey}`, // Dynamic merchant secret key. remeber to decrypt this first tho
            'Content-Type': 'application/json',
          },
          timeout: this.config.timeout_ms,
        },
      );

      const data = response.data?.data;

      // Runtime schema validation ensures third-party API returned expected structure.
      return initializedPaymentSchema.parse({
        success: true,
        provider: this.provider,
        providerReference: data.reference,
        authorizationUrl: data.authorization_url,
        accessCode: data.access_code,
      });
    } catch (error) {
      throw this.handleAxiosError(
        error,
        'initializePayment',
        request.reference,
      );
    }
  }

  /**
   * Queries and verifies transaction status on Paystack rail.
   */
  async verifyPayment(
    request: VerifyPaymentRequest,
    credentials: ProviderCredentials,
  ): Promise<VerifiedPaymentTransaction> {
    const url = `${this.config.base_url}/transaction/verify/${encodeURIComponent(request.reference)}`;

    try {
      const response = await axios.get(url, {
        headers: {
          Authorization: `Bearer ${credentials.secretKey}`,
          'Content-Type': 'application/json',
        },
        timeout: this.config.timeout_ms,
      });

      const data = response.data?.data;

      // Runtime schema validation ensures verified data conforms to domain contract.
      return verifiedPaymentTransactionSchema.parse({
        providerReference: String(data.reference),
        providerTransactionId: String(data.id),
        status: this.mapPaystackStatus(data.status),
        amountMinor: Number(data.amount),
        currency: String(data.currency),
        channel: data.channel ?? undefined,
        gatewayResponse: data.gateway_response ?? undefined,
        paidAt: data.paid_at ? new Date(data.paid_at) : null,
        rawResponse: response.data,
      });
    } catch (error) {
      throw this.handleAxiosError(error, 'verifyPayment', request.reference);
    }
  }

  /**
   * Maps Paystack status strings to normalized domain transaction status.
   */
  private mapPaystackStatus(status: string): NormalizedTransactionStatus {
    switch (status?.toLowerCase()) {
      case 'success':
        return 'success';
      case 'failed':
        return 'failed';
      case 'abandoned':
        return 'abandoned';
      case 'reversed':
        return 'reversed';
      case 'ongoing':
      case 'processing':
      case 'pending':
        return 'processing';
      default:
        return 'unknown';
    }
  }

  /**
   * Translates Axios network/HTTP errors into standard domain error hierarchy.
   */
  private handleAxiosError(
    error: unknown,
    operation: string,
    reference: string,
  ): PaymentProviderError {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const message = error.response?.data?.message || error.message;

      // Log error with reference without leaking authorization headers or keys.
      this.logger.error(
        `Paystack ${operation} failed for ref [${reference}]: HTTP ${status} - ${message}`,
      );

      if (error.code === 'ECONNABORTED' || status === 504) {
        return new ProviderTimeoutError(
          `Paystack ${operation} timed out`,
          error,
        );
      }

      if (status === 401) {
        return new ProviderAuthError(
          'Invalid or expired Paystack credentials',
          error,
        );
      }

      if (status === 429) {
        return new ProviderRateLimitError('Paystack rate limit reached', error);
      }

      const isRetryable = status ? status >= 500 : true;
      return new PaymentProviderError(
        message,
        false,
        status && status >= 500 ? 'PROVIDER_DOWN' : 'INVALID_REQUEST',
        status,
        isRetryable,
        error,
      );
    }

    if (error instanceof PaymentProviderError) {
      return error;
    }

    return new PaymentProviderError(
      'Unexpected provider error occurred',
      false,
      'PROVIDER_DOWN',
      500,
      false,
      error,
    );
  }
}
