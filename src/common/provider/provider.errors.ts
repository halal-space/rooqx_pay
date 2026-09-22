/**
 * @description defines the error types for the payment provider
 */

export class PaymentProviderError extends Error {
  constructor(
    message: string,
    readonly code: 'TIMEOUT' | 'NETWORK' | 'REJECTED' | 'INVALID_RESPONSE',
    readonly retryable: boolean,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = PaymentProviderError.name;
  }
}
