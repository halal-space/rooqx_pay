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
import { PaystackService } from './payment.service';
import { PaymentResult } from '../../common/provider/provider.interface';
import { InitializePaymentDto } from '../../common/provider/provider.dto';
import { PaymentProviderExceptionFilter } from '../../common/provider/filters/exception.filler';
//import { ApiTags } from '@nestjs/swagger';

@Controller('/v1/payments')
@UseFilters(PaymentProviderExceptionFilter)
//@ApiTags('payments')
export class PaystackController {
  constructor(
    private readonly paystackService: PaystackService<PaymentResult>,
  ) {}

  @Post('initialize')
  @HttpCode(HttpStatus.OK)
  //@ApiOperation({ summary: 'Initialize a payment transaction' })
  //@ApiResponse({ status: 200, description: 'Payment initialized successfully' })
  //@ApiResponse({ status: 400, description: 'Invalid payment request' })
  //@ApiResponse({ status: 500, description: 'Internal server error' })
  async initializePayment(
    @Body() dto: InitializePaymentDto,
  ): Promise<PaymentResult> {
    return await this.paystackService.initializeTransaction(dto);
  }

  @Get('verify/:reference')
  @HttpCode(HttpStatus.OK)
  //@ApiOperation({ summary: 'Verify a payment transaction' })
  //@ApiResponse({ status: 200, description: 'Payment verified successfully' })
  //@ApiResponse({ status: 400, description: 'Invalid payment request' })
  //@ApiResponse({ status: 500, description: 'Internal server error' })
  async verifyPayment(
    @Param('reference') reference: string,
  ): Promise<PaymentResult> {
    return await this.paystackService.verifyTransaction(reference);
  }
}
