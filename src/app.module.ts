import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { appConfig } from './config/app.config';
import { validateEnvVar } from './config/validate-environment';
import { PaymentsModule } from './payments/payments.module';
import { paystackConfig } from './payments/shared/config/paystack.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      expandVariables: false,
      isGlobal: true,
      load: [appConfig, paystackConfig],
      validate: validateEnvVar,
    }),
    PaymentsModule,
  ],
})
export class AppModule {}
