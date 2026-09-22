import { Module } from '@nestjs/common';

import { PAYMENT_PROVIDER } from './domain/payment-provider';
import { HTTP_FETCH, PaystackProvider } from './infrastructure/paystack/paystack.provider';

@Module({
  providers: [
    PaystackProvider,
    { provide: HTTP_FETCH, useValue: globalThis.fetch.bind(globalThis) },
    { provide: PAYMENT_PROVIDER, useExisting: PaystackProvider },
  ],
  exports: [PAYMENT_PROVIDER],
})
export class PaymentsModule {}
