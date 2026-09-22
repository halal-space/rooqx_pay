import { registerAs } from '@nestjs/config';

import type { Environment, PaystackMode } from './environment.types';

const credentialsByMode = {
  test: {
    publicKeyVariable: 'PAYSTACK_TEST_PUBLIC_KEY',
    secretKeyVariable: 'PAYSTACK_TEST_SECRET_KEY',
  },
  live: {
    publicKeyVariable: 'PAYSTACK_LIVE_PUBLIC_KEY',
    secretKeyVariable: 'PAYSTACK_LIVE_SECRET_KEY',
  },
} as const;

export const paystackConfig = registerAs(
  'paystack',
  (): Environment['paystack'] => {
    const mode = (process.env.PAYSTACK_MODE ?? 'test') as PaystackMode;
    const variables = credentialsByMode[mode];

    return {
      baseUrl: process.env.PAYSTACK_BASE_URL ?? 'https://api.paystack.co',
      mode,
      publicKey: process.env[variables.publicKeyVariable] ?? '',
      secretKey: process.env[variables.secretKeyVariable] ?? '',
      timeoutMs: Number(process.env.PAYSTACK_TIMEOUT_MS ?? 10_000),
    };
  },
);
