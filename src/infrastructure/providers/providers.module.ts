import { Module } from '@nestjs/common';
import { PaystackModule } from '../paystack/paystack.module';
import { PaymentProviderRegistry } from './provider-registry.service';

@Module({
  imports: [PaystackModule],
  providers: [PaymentProviderRegistry],
  exports: [PaymentProviderRegistry],
})
export class ProvidersModule {}
