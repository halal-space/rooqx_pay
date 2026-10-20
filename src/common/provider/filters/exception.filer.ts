import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  PaymentProviderError,
  ProviderErrorCode,
} from '../../../infrastructure/providers/contracts/provider-errors';

/**
 * @Catch(PaymentProviderError)
 * This decorator tells NestJS: "Only trigger this filter when a PaymentProviderError
 * (or any error extending it) is thrown anywhere in the application."
 */
@Catch(PaymentProviderError)
export class PaymentProviderExceptionFilter implements ExceptionFilter {
  // Built-in NestJS Logger for tracking production errors with timestamps & context
  private readonly logger = new Logger(PaymentProviderExceptionFilter.name);

  /**
   * The core method required by the ExceptionFilter interface.
   *
   * @param exception - The actual PaymentProviderError instance that was thrown.
   * @param host - ArgumentsHost gives us access to the current execution context
   *               (HTTP, WebSockets, or Microservices).
   */
  catch(exception: PaymentProviderError, host: ArgumentsHost): void {
    // 1. Switch context to HTTP (since we are building a REST API)
    const ctx = host.switchToHttp();

    // 2. Extract underlying Express Response and Request objects
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // 3. Map our business/domain error code to the appropriate HTTP status code
    const status =
      exception.statusCode && exception.statusCode >= 400 && exception.statusCode < 600
        ? exception.statusCode
        : this.mapErrorCodeToHttpStatus(exception.code);

    // 4. Log the error internally for monitoring/debugging (Sentry, Datadog, terminal)
    // NOTE: We log the error message and path, but NEVER log credit card details, request headers, or secret keys!
    this.logger.warn(
      `[${request.method}] ${request.url} - Payment Error [${exception.code}]: ${exception.message}`,
    );

    // 5. Send back a clean, consistent, unified JSON response to the client without exposing internal error causes
    response.status(status).json({
      // success: Explicit boolean indicator for the frontend/client
      success: exception.success,

      // statusCode: Mirrors the HTTP status in the response body for easier client parsing
      statusCode: status,

      // message: Human-readable error message explaining what failed
      message: exception.message,

      // code: Domain-specific machine-readable string (e.g. 'TIMEOUT', 'DECLINED', 'AUTHENTICATION_ERROR')
      code: exception.code,

      // retryable: Tells the frontend/client whether trying the exact same request again might work
      retryable: exception.isRetryable,

      // timestamp: ISO date string to correlate client bug reports with server logs
      timestamp: new Date().toISOString(),

      // path: The exact endpoint URL that was called
      path: request.url,
    });
  }

  /**
   * Helper function to translate internal domain error codes into standard HTTP statuses.
   */
  private mapErrorCodeToHttpStatus(code: ProviderErrorCode | string): number {
    switch (code) {
      // 504: The payment gateway took too long to answer
      case 'TIMEOUT':
        return HttpStatus.GATEWAY_TIMEOUT;

      // 502: The gateway was down or returned network transport failures
      case 'NETWORK_ERROR':
      case 'PROVIDER_DOWN':
        return HttpStatus.BAD_GATEWAY;

      // 401: Invalid secret key or unauthorized with the gateway
      case 'AUTHENTICATION_ERROR':
        return HttpStatus.UNAUTHORIZED;

      // 429: Upstream rate limit reached
      case 'RATE_LIMIT_EXCEEDED':
        return HttpStatus.TOO_MANY_REQUESTS;

      // 402 / 400: User payment declined (e.g. insufficient funds, expired card)
      case 'DECLINED':
        return HttpStatus.PAYMENT_REQUIRED;

      // 400: Invalid client input payload to the provider
      case 'INVALID_REQUEST':
        return HttpStatus.BAD_REQUEST;

      // 500: Unexpected internal provider execution error
      case 'INTERNAL_ERROR':
      default:
        return HttpStatus.INTERNAL_SERVER_ERROR;
    }
  }
}
