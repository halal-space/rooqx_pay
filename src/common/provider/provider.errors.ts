/**
 * @description defines the error types for the payment provider
 */

export class PaymentProviderError extends Error {
  // did it this way cuz error always mean sucess is false so we jus set a parment false
  readonly success: boolean = false; 
  constructor(
    message: string,
    readonly code: string, //TODO add this later on: 'TIMEOUT' | 'NETWORK' | 'REJECTED' | 'INVALID_RESPONSE' | "DUPLICATE_TRANSACTION_REFERENCE" | "INVALID_KEY",
    readonly type: string, //TODO add this later on too
    readonly retryable: boolean,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = PaymentProviderError.name;
  }
}