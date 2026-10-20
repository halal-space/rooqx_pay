import { Module } from '@nestjs/common';
import { ProvidersModule } from '../../infrastructure/providers/providers.module';
import { MerchantAccountsModule } from '../../infrastructure/providers/accounts/merchant-accounts.module';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { PaymentQueries } from './repository/queries';

@Module({
  imports: [ProvidersModule, MerchantAccountsModule],
  controllers: [PaymentController],
  providers: [PaymentService, PaymentQueries],
  exports: [PaymentService, PaymentQueries],
})
export class PaymentModule {}
