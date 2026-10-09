import {
  InitializePaymentRequest,
  InitializedPayment,
  VerifyPaymentRequest,
  VerifiedPaymentTransaction,
  ProviderCredentials,
} from './provider-types';

// Dependency injection token for the active payment provider adapter.
export const PAYMENT_PROVIDER = 'PAYMENT_PROVIDER';

/**
 * @description Common contract all payment provider adapters must implement.
 * @summary Every method receives merchant credentials dynamically to support BYOK multi-tenancy.
 */
export interface PaymentProvider {
  /**
   * Initializes a payment session on the external rail.
   */
  initializePayment(
    request: InitializePaymentRequest,
    credentials: ProviderCredentials,
  ): Promise<InitializedPayment>;

  /**
   * Queries and verifies transaction status on the external rail.
   */
  verifyPayment(
    request: VerifyPaymentRequest,
    credentials: ProviderCredentials,
  ): Promise<VerifiedPaymentTransaction>;
}
