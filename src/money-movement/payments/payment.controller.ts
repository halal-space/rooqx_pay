import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseFilters,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PaymentService, InitializePaymentResult } from './payment.service';
import {
  CreatePaymentDto,
  createPaymentSchema,
} from './dto/create-payment.dto';
import { IdentityContext } from '../../common/types/identity-context';
import { PaymentProviderExceptionFilter } from '../../common/provider/filters/exception.filer';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

@Controller('/v1/payments')
@UseFilters(PaymentProviderExceptionFilter)
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  /**
   * Initializes a payment checkout session.
   * Resolves tenant BYOK credentials, records payment, and returns authorization URL.
   */
  @Post('initialize')
  @HttpCode(HttpStatus.OK)
  async initializePayment(
    @Body(new ZodValidationPipe(createPaymentSchema)) dto: CreatePaymentDto,
    @Headers('x-organization-id') organizationId?: string,
    @Headers('x-project-id') projectId?: string,
    @Headers('x-pay-id') requestId?: string,
  ): Promise<InitializePaymentResult> {
    const identity: IdentityContext = {
      organizationId: organizationId || 'default-org',
      projectId,
      scopes: ['payments:write'],
      requestId: requestId || randomUUID(),
    };

    return await this.paymentService.initializePayment(dto, identity);
  }

  /**
   * Queries and verifies a payment status by public reference.
   * Idempotent: transitions payment status and updates audit logs.
   */
  @Get('verify/:reference')
  @HttpCode(HttpStatus.OK)
  async verifyPayment(
    @Param('reference') reference: string,
    @Headers('x-organization-id') organizationId?: string,
    @Headers('x-project-id') projectId?: string,
    @Headers('x-pay-id') requestId?: string,
  ) {
    const identity: IdentityContext = {
      organizationId: organizationId || 'default-org',
      projectId,
      scopes: ['payments:read'],
      requestId: requestId || randomUUID(),
    };

    return await this.paymentService.verifyPayment(reference, identity);
  }
}
