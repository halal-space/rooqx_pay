import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { appConfig } from './config/app.config';
import { paystackConfig } from './config/paystack.config';
import { validateEnvironment } from './config/validate-environment';
import { PaymentsModule } from './payments/payments.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      expandVariables: false,
      isGlobal: true,
      load: [appConfig, paystackConfig],
      validate: validateEnvironment,
    }),
    PaymentsModule,
  ],
})
export class AppModule {}
