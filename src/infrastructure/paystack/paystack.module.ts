import { Controller, Module } from '@nestjs/common';
import { PAYMENT_PROVIDER } from '../providers/contracts/payment-provider';
import { PaystackController } from './paystack.controller';
import { PaystackService } from './paystack.service';

@Module({
  controllers: [PaystackController],
  providers: [
    PaystackService,
    {
      // Binds PaystackService to the abstract PAYMENT_PROVIDER token.
      provide: PAYMENT_PROVIDER,
      useExisting: PaystackService,
    },
  ],
  exports: [PaystackService, PAYMENT_PROVIDER, PaystackService],
})
export class PaystackModule {}
