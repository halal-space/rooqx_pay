import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { appConfig } from './config/app.config';
import { validateEnvVar } from './config/validate-environment';
import { PaystackModule } from './infrastructure/paystack/paystack.module';
import { paystackConfig } from './infrastructure/paystack/shared/config/paystack.config';
import { EnvConfig } from './config/env.config';
import { DatabaseModule } from './database/database.module';
import { databaseConfig } from './database/database.config';
import { EncryptionModule } from './infrastructure/encryption/encryption.module';
import { MerchantAccountsModule } from './infrastructure/providers/accounts/merchant-accounts.module';
import { PaymentModule } from './money-movement/payments/payment.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      expandVariables: false,
      isGlobal: true,
      load: [appConfig, databaseConfig, paystackConfig],
      validate: validateEnvVar,
    }),
    // 1. Asynchronously configure Pino with your environment settings
    LoggerModule.forRootAsync({
      imports: [ConfigModule, DatabaseModule, PaystackModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => {
        const isProduction =
          config.get('NODE_ENV', { infer: true }) === 'production';
        return {
          pinoHttp: {
            // Level: 'debug' in development to see everything, 'info' in production for performance
            level: isProduction ? 'info' : 'debug',
            // REDACTION: Super secure! Automatically hides sensitive fields from logs
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'req.body.secret_key',
                'req.body.password',
                'req.body.card_number',
                'req.body.cvv',
              ],
              censor: '[REDACTED]',
            },
            // Auto-assign a unique ID to every incoming request for distributed tracing
            genReqId: (req) => req.headers['x-pay-id'] || crypto.randomUUID(), // request id for rooqx pay is called pay-id instead of request-id

            // Transport: Pretty colored output in local dev; raw JSON in production
            transport: isProduction
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: {
                    colorize: true,
                    singleLine: true,
                    translateTime: 'SYS:yyyy-mm-dd HH:MM:ss',
                    ignore: 'pid,hostname',
                  },
                },
            // Custom log message formatting
            customSuccessMessage: (req, res) =>
              `HTTP ${req.method} ${req.url} - Status ${res.statusCode}`,
            customErrorMessage: (req, res, err) =>
              `HTTP ${req.method} ${req.url} - Status ${res.statusCode} - Error: ${err.message}`,
          },
        };
      },
    }),
    DatabaseModule,
    EncryptionModule,
    PaystackModule,
    MerchantAccountsModule,
    PaymentModule,
  ],
})
export class AppModule {}
