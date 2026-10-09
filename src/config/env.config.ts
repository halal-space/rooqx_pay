/**
 * @file env.config.ts
 /**
 * @description Zod validation schema for all runtime environment variables.
 * @summary Ensures required infrastructure credentials and database pool configs exist before boot.
 */

import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().default(6000),

    // Full PostgreSQL connection URI.
    DB_URL: z.url(),

    // Connection pool limit; coerced to number with safe default.
    DB_MAX_CONNECTIONS: z.coerce.number().int().min(1).max(100).default(20),

    // TLS flag; enum so '.env' ('true'/'false') maps predictably.
    DB_SSL: z.enum(['true', 'false']).default('false'),

    PAYSTACK_MODE: z.enum(['test', 'live']).default('test'),
    PAYSTACK_BASE_URL: z.url().default('https://api.paystack.co'),
    PAYSTACK_TIMEOUT_MS: z.coerce.number().default(10000),

    // Optional in schema so dev/test won't crash without live keys.
    PAYSTACK_TEST_SECRET_KEY: z.string().optional(),
    PAYSTACK_TEST_PUBLIC_KEY: z.string().optional(),
    PAYSTACK_LIVE_SECRET_KEY: z.string().optional(),
    PAYSTACK_LIVE_PUBLIC_KEY: z.string().optional(),

    SERVICE_INTERNAL_SECRET: z.string().min(1),

    // 256-bit symmetric key for encrypting merchant BYOK API secrets at rest.
    ENCRYPTION_KEY: z.string().min(32).default('rooqx_pay_default_dev_key_32_bytes!'),
  })
  .superRefine((data, ctx) => {
    // Production safeguard: ensure non-default encryption key in production.
    if (
      data.NODE_ENV === 'production' &&
      data.ENCRYPTION_KEY === 'rooqx_pay_default_dev_key_32_bytes!'
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Production requires a secure, non-default ENCRYPTION_KEY',
        path: ['ENCRYPTION_KEY'],
      });
    }

    // Production safeguard: live mode is mandatory in production.
    if (data.NODE_ENV === 'production' && data.PAYSTACK_MODE !== 'live') {
      ctx.addIssue({
        code: 'custom',
        message: 'Production environment requires PAYSTACK_MODE=live',
        path: ['PAYSTACK_MODE'],
      });
    }

    if (
      data.PAYSTACK_MODE === 'test' &&
      (!data.PAYSTACK_TEST_PUBLIC_KEY || !data.PAYSTACK_TEST_SECRET_KEY)
    ) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Paystack test public key and test secret key must be provided',
        path: ['PAYSTACK_TEST_SECRET_KEY'],
      });
    }

    if (
      data.PAYSTACK_MODE === 'live' &&
      (!data.PAYSTACK_LIVE_PUBLIC_KEY || !data.PAYSTACK_LIVE_SECRET_KEY)
    ) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Paystack live public key and live secret key must be provided',
        path: ['PAYSTACK_LIVE_SECRET_KEY'],
      });
    }
  });

// Infers TypeScript interface from Zod schema for type-safe ConfigService usage.
export type EnvConfig = z.infer<typeof envSchema>;
