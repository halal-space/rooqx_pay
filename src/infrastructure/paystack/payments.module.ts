import { Controller, Module } from '@nestjs/common';

import { PAYMENT_PROVIDER } from './domain/payment-provider';
import { PaystackController } from './payment.controller';
import { PaystackService } from './payment.service';


@Module({
  
    controllers: [PaystackController],
    providers: [PaystackService],
    exports: [PaystackService]
})

export class PaymentsModule {}