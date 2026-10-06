/**
 * @file env.config.ts
 * @description This file contains the environment variable configuration for the application.
 *
 */

import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().default(6000),
    DB_URL: z.url(),
    PAYSTACK_MODE: z.enum(['test', 'live']).default('test'),
    PAYSTACK_BASE_URL: z.url().default('https://api.paystack.co'),
    PAYSTACK_TIMEOUT_MS: z.coerce.number().default(10000),
    PAYSTACK_TEST_SECRET_KEY: z.string(),
    PAYSTACK_TEST_PUBLIC_KEY: z.string(),
    PAYSTACK_LIVE_SECRET_KEY: z.string(),
    PAYSTACK_LIVE_PUBLIC_KEY: z.string(),
    SERVICE_INTERNAL_SECRET: z.string(),
  })
  .superRefine((data, ctx) => {
    if (
      data.PAYSTACK_MODE === 'test' &&
      !data.PAYSTACK_TEST_PUBLIC_KEY &&
      !data.PAYSTACK_TEST_SECRET_KEY
    ) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Paystack test public key and test secret key must be provided',
        path: ['PAYSTACK_TEST_PUBLIC_KEY', 'PAYSTACK_TEST_SECRET_KEY'], // highlights the exact variable!
      });
    }
    if (
      data.PAYSTACK_MODE === 'live' &&
      !data.PAYSTACK_LIVE_PUBLIC_KEY &&
      !data.PAYSTACK_LIVE_SECRET_KEY
    ) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Paystack live public key and live secret key must be provided',
        path: ['PAYSTACK_LIVE_PUBLIC_KEY', 'PAYSTACK_LIVE_SECRET_KEY'], // highlights the exact variable!
      });
    }
  });

// Converting of the env to interface
export type EnvConfig = z.infer<typeof envSchema>;
