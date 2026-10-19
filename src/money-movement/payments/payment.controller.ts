import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseFilters,
} from '@nestjs/common';
import { PaystackService } from '../../infrastructure/paystack/paystack.service';
import {
  InitializedPayment,
  InitializePaymentRequest,
  ProviderCredentials,
  VerifiedPaymentTransaction,
  VerifyPaymentRequest,
} from '../../infrastructure/providers/contracts/provider-types';
import { PaymentProviderExceptionFilter } from '../../common/provider/filters/exception.filer';
//import { ApiTags } from '@nestjs/swagger';

@Controller('/v1/payments')
@UseFilters(PaymentProviderExceptionFilter)
//@ApiTags('payments')
export class PaystackController {
  constructor(private readonly paystackService: PaystackService) {}

  @Post('initialize')
  @HttpCode(HttpStatus.OK)
  //@ApiOperation({ summary: 'Initialize a payment transaction' })
  //@ApiResponse({ status: 200, description: 'Payment initialized successfully' })
  //@ApiResponse({ status: 400, description: 'Invalid payment request' })
  //@ApiResponse({ status: 500, description: 'Internal server error' })
  async initializePayment(
    @Body() dto: InitializePaymentRequest,
    credentials: ProviderCredentials,
  ): Promise<InitializedPayment> {
    return await this.paystackService.initializePayment(dto, credentials);
  }

  @Get('verify/:reference')
  @HttpCode(HttpStatus.OK)
  //@ApiOperation({ summary: 'Verify a payment transaction' })
  //@ApiResponse({ status: 200, description: 'Payment verified successfully' })
  //@ApiResponse({ status: 400, description: 'Invalid payment request' })
  //@ApiResponse({ status: 500, description: 'Internal server error' })
  async verifyPayment(
    @Body() dto: VerifyPaymentRequest,
    credentials: ProviderCredentials,
  ): Promise<VerifiedPaymentTransaction> {
    return await this.paystackService.verifyPayment(dto, credentials);
  }
}
