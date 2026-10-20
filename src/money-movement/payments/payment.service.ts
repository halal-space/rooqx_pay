import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Payment } from './repository/schema/payments.schema.';
import { PaymentProviderRegistry } from '../../infrastructure/providers/provider-registry.service';
import { MerchantAccountsService } from '../../infrastructure/providers/accounts/merchant-accounts.service';
import { IdentityContext } from '../../common/types/identity-context';
import { generateTransactionReference } from '../../common/helpers/gen-random-ref-no';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentQueries } from './repository/queries';
import {
  PaymentProviderError,
  ProviderTimeoutError,
} from '../../infrastructure/providers/contracts/provider-errors';

export interface InitializePaymentResult {
  payment: Payment;
  authorizationUrl: string;
  accessCode?: string;
  providerReference: string;
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  constructor(
    private readonly paymentQueries: PaymentQueries,
    private readonly providerRegistry: PaymentProviderRegistry,
    private readonly merchantAccountsService: MerchantAccountsService,
  ) {}

  /**
   * Initializes a payment session:
   * 1. Dynamically resolves active payment rail provider (e.g. Paystack, Stripe, Flutterwave)
   * 2. Resolves merchant BYOK credentials for that provider
   * 3. Persists logical payment record ('pending') via PaymentQueries
   * 4. Appends initial 'payment.initialized' lifecycle event via PaymentQueries
   * 5. Calls provider rail (Non-blocking: NO DB transaction held!)
   * 6. Persists provider transaction attempt via PaymentQueries
   */
  async initializePayment(
    dto: CreatePaymentDto,
    identity: IdentityContext,
  ): Promise<InitializePaymentResult> {
    const environment = dto.environment ?? 'test'; //default to test if not set
    const providerName = (dto.provider ?? 'paystack').toLowerCase(); //default to paystack if not set

    //  Resolve provider adapter from registry (validates rail is supported)
    const provider = this.providerRegistry.get(providerName);

    // Resolve & decrypt merchant BYOK credentials for that specific provider
    const { merchantAccountId, credentials } =
      await this.merchantAccountsService.resolveCredentials(
        identity.organizationId,
        environment,
        providerName,
      );

    //  Generate unique public reference: 'rqx-pay-<timestamp>-<random>'
    const reference = generateTransactionReference('rqx-pay');

    //  Persist authoritative logical payment record
    const payment = await this.paymentQueries.createPayment({
      reference,
      organizationId: identity.organizationId,
      projectId: identity.projectId,
      merchantAccountId,
      environment,
      amountMinor: dto.amountMinor,
      currency: dto.currency ?? 'NGN',
      status: 'pending',
      customerEmail: dto.customerEmail,
      description: dto.description,
      metadata: dto.metadata,
    });

    //  Record append-only lifecycle event
    await this.paymentQueries.createPaymentEvent({
      paymentId: payment.id,
      eventType: 'payment.initialized',
      fromStatus: null,
      toStatus: 'pending',
      source: 'api',
      correlationId: identity.requestId,
      metadata: {
        provider: providerName,
        environment,
        customerEmail: dto.customerEmail,
      },
    });

    // 6. Pre-record physical provider transaction attempt BEFORE contacting external rail.
    // Guarantees an immutable ledger record exists even if network fails or process crashes during the call.
    await this.paymentQueries.createProviderTransaction({
      paymentId: payment.id,
      merchantAccountId,
      provider: providerName,
      providerReference: payment.reference,
      status: 'pending',
      amountMinor: payment.amountMinor,
      currency: payment.currency,
    });

    // 7. Call external provider rail (Non-blocking network call)
    let providerResult;
    try {
      providerResult = await provider.initializePayment(
        {
          reference: payment.reference,
          amountMinor: payment.amountMinor,
          currency: payment.currency,
          customerEmail: payment.customerEmail,
          callbackUrl: dto.callbackUrl,
          metadata: dto.metadata,
        },
        credentials,
      );
    } catch (error) {
      // Conservative classification of uncertainty vs confirmed failure:
      const isUncertain =
        error instanceof ProviderTimeoutError ||
        (error instanceof PaymentProviderError &&
          (error.code === 'TIMEOUT' ||
            error.code === 'NETWORK_ERROR' ||
            error.code === 'PROVIDER_DOWN' ||
            (error.statusCode !== undefined && error.statusCode >= 500)));

      if (isUncertain) {
        // Uncertain outcome: provider attempt remains 'pending' with uncertainty event for reconciliation
        await this.paymentQueries.createPaymentEvent({
          paymentId: payment.id,
          eventType: 'payment.initialization_uncertain',
          fromStatus: 'pending',
          toStatus: 'pending',
          source: 'api',
          correlationId: identity.requestId,
          metadata: {
            provider: providerName,
            error:
              error instanceof Error
                ? error.message
                : 'Uncertain provider error',
            code:
              error instanceof PaymentProviderError ? error.code : 'UNKNOWN',
            uncertain: true,
          },
        });
      } else {
        // Confirmed terminal rejection: mark both payment and provider attempt as failed
        await this.paymentQueries.updatePaymentStatus(payment.id, 'failed');
        await this.paymentQueries.updateProviderTransaction(
          payment.id,
          payment.reference,
          {
            status: 'failed',
            gatewayResponse:
              error instanceof Error
                ? error.message
                : 'Initialization rejected',
          },
        );
        await this.paymentQueries.createPaymentEvent({
          paymentId: payment.id,
          eventType: 'payment.initialization_failed',
          fromStatus: 'pending',
          toStatus: 'failed',
          source: 'api',
          correlationId: identity.requestId,
          metadata: {
            provider: providerName,
            error: error instanceof Error ? error.message : 'Unknown error',
          },
        });
      }

      throw error;
    }

    // 8. Provider call succeeded: update attempt record with gateway session metadata in separate boundary.
    // Local persistence failure after successful initialization MUST NOT be classified as provider rejection.
    // Note: providerTransactionId is populated only upon settlement verification; accessCode is session metadata.
    try {
      await this.paymentQueries.updateProviderTransaction(
        payment.id,
        payment.reference,
        {
          status: 'processing',
          gatewayResponse: 'Session initialized',
          rawResponse: {
            authorizationUrl: providerResult.authorizationUrl,
            accessCode: providerResult.accessCode,
          },
        },
      );
    } catch (dbError) {
      this.logger.error(
        `Failed to update provider transaction record after successful provider initialization for [${payment.reference}]: ` +
          `${dbError instanceof Error ? dbError.message : 'Unknown DB error'}`,
      );
      // Do NOT mark payment as failed. Provider initialization succeeded!
    }

    this.logger.log(
      `Payment [${payment.reference}] initialized on rail [${providerName}] for org [${identity.organizationId}]`,
    );

    return {
      payment,
      authorizationUrl: providerResult.authorizationUrl,
      accessCode: providerResult.accessCode,
      providerReference: providerResult.providerReference,
    };
  }

  /**
   * Authoritative payment verification:
   * 1. Finds payment scoped to tenant organization
   * 2. Resolves which provider rail handled this payment
   * 3. Resolves merchant BYOK credentials directly from the payment's saved merchantAccountId
   * 4. Queries external provider rail
   * 5. Updates provider transaction record with authoritative transaction ID
   * 6. Atomically transitions payment status and records event
   */
  async verifyPayment(reference: string, identity: IdentityContext) {
    // 1. Tenant-isolated lookup
    const payment = await this.paymentQueries.getPayment(
      reference,
      identity.organizationId,
    );

    if (!payment) {
      throw new NotFoundException(`Payment [${reference}] not found`);
    }

    // 2. Idempotency safeguard: if already succeeded, avoid unnecessary rail call
    if (payment.status === 'succeeded') {
      return { payment, verified: true, status: payment.status };
    }

    // 3. Resolve which provider was used for this payment attempt
    const latestTx = await this.paymentQueries.getLatestProviderTransaction(
      payment.id,
    );
    const providerName = latestTx?.provider ?? 'paystack';
    const provider = this.providerRegistry.get(providerName);

    // 4. Resolve merchant credentials directly from the payment's saved merchantAccountId.
    // Preserves original merchant connection even if organization credentials change or rotate.
    const { credentials } =
      await this.merchantAccountsService.resolveCredentialsById(
        payment.merchantAccountId,
        payment.organizationId,
      );

    // 5. Verify on external rail
    const verification = await provider.verifyPayment(
      { reference: payment.reference },
      credentials,
    );

    // 6. Validate response reference integrity BEFORE updating local transaction state
    if (verification.providerReference !== payment.reference) {
      this.logger.error(
        `Critical: Provider returned verification for reference [${verification.providerReference}], ` +
          `which does not match authoritative payment reference [${payment.reference}]! Verification rejected.`,
      );
      throw new NotFoundException(
        `Provider reference mismatch for payment [${payment.reference}]`,
      );
    }

    // 7. Update physical provider transaction record with verified rail state
    await this.paymentQueries.updateProviderTransaction(
      payment.id,
      verification.providerReference,
      {
        providerTransactionId: verification.providerTransactionId,
        status: verification.status,
        channel: verification.channel,
        gatewayResponse: verification.gatewayResponse,
        paidAt: verification.paidAt,
        rawResponse: verification.rawResponse,
      },
    );

    // 8. Authoritative monetary validation and domain status mapping
    const previousStatus = payment.status;
    let nextStatus: Payment['status'] = payment.status;

    if (verification.status === 'success') {
      // Strict financial integrity checks: Amount and Currency MUST match!
      const matchesAmount =
        Number(verification.amountMinor) === Number(payment.amountMinor);
      const matchesCurrency =
        verification.currency?.toUpperCase() === payment.currency.toUpperCase();

      if (matchesAmount && matchesCurrency) {
        nextStatus = 'succeeded';
      } else {
        this.logger.error(
          `Financial integrity discrepancy on payment [${payment.reference}]! ` +
            `Expected: ${payment.amountMinor} ${payment.currency} (ref: ${payment.reference}). ` +
            `Received: ${verification.amountMinor} ${verification.currency} (ref: ${verification.providerReference})`,
        );
        // Do NOT classify as ordinary failure; mark as disputed to prevent fulfillment while flagging for investigation.
        nextStatus = 'disputed';
      }
    } else if (
      verification.status === 'failed' ||
      verification.status === 'abandoned'
    ) {
      nextStatus = 'failed';
    } else if (verification.status === 'processing') {
      nextStatus = 'processing';
    }

    // 8. Update logical payment status and append audit event if status changed
    if (nextStatus !== previousStatus) {
      const updatedPayment = await this.paymentQueries.updatePaymentStatus(
        payment.id,
        nextStatus,
        verification.paidAt,
      );

      const isDiscrepancy = nextStatus === 'disputed';

      await this.paymentQueries.createPaymentEvent({
        paymentId: payment.id,
        eventType: isDiscrepancy
          ? 'payment.financial_discrepancy'
          : `payment.${nextStatus}`,
        fromStatus: previousStatus,
        toStatus: nextStatus,
        source: 'api_verification',
        correlationId: identity.requestId,
        metadata: {
          provider: providerName,
          gatewayResponse: verification.gatewayResponse,
          providerTransactionId: verification.providerTransactionId,
          verifiedAmount: verification.amountMinor,
          verifiedCurrency: verification.currency,
          discrepancy: isDiscrepancy,
        },
      });

      this.logger.log(
        `Payment [${payment.reference}] transitioned from [${previousStatus}] to [${nextStatus}] on rail [${providerName}]`,
      );

      return { payment: updatedPayment, verified: true, status: nextStatus };
    }

    return { payment, verified: true, status: nextStatus };
  }
}
