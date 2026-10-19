/**
 * Strict union of machine-readable error codes across all payment rails.
 */
export type ProviderErrorCode =
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'AUTHENTICATION_ERROR'
  | 'RATE_LIMIT_EXCEEDED'
  | 'DECLINED'
  | 'INVALID_REQUEST'
  | 'PROVIDER_DOWN'
  | 'INTERNAL_ERROR';

/**
 * @description Standard base error for all payment provider exceptions.
 */
export class PaymentProviderError extends Error {
  constructor(
    message: string,
    public readonly success: false, // it an error so success would alway be flase

    // Machine-readable code guaranteed to be one of the known provider error types.
    public readonly code: ProviderErrorCode,
    // HTTP status code from the provider API (e.g., 401, 429, 502).
    public readonly statusCode?: number,
    // Whether background workers can safely retry this operation.
    public readonly isRetryable: boolean = false,
    // Preserves the original raw Axios/network error for internal debug logging.
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'PaymentProviderError';
  }
}

/**
 * Thrown when provider API requests exceed socket/gateway timeout limits.
 */
export class ProviderTimeoutError extends PaymentProviderError {
  constructor(message = 'Payment provider request timed out', cause?: unknown) {
    super(message, false, 'TIMEOUT', 504, true, cause);
    this.name = 'ProviderTimeoutError';
  }
}
export class ProviderInternalError extends PaymentProviderError {
  constructor(message = 'Payment provider internal error', cause?: unknown) {
    super(message, false, 'INTERNAL_ERROR', 500, true, cause);
    this.name = 'ProviderInternalError';
  }
}
/**
 * Thrown when merchant API keys are invalid, revoked, or unauthorized.
 */
export class ProviderAuthError extends PaymentProviderError {
  constructor(
    message = 'Invalid or expired merchant credentials',
    cause?: unknown,
  ) {
    super(message, false, 'AUTHENTICATION_ERROR', 401, false, cause);
    this.name = 'ProviderAuthError';
  }
}

/**
 * Thrown when rate limits (HTTP 429) are hit on the provider rail.
 */
export class ProviderRateLimitError extends PaymentProviderError {
  constructor(
    message = 'Payment provider rate limit exceeded',
    cause?: unknown,
  ) {
    super(message, false, 'RATE_LIMIT_EXCEEDED', 429, true, cause);
    this.name = 'ProviderRateLimitError';
  }
}
