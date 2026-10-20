import { z } from 'zod';

export const createPaymentSchema = z.object({
  // Amount in integer minor units (kobo/cents). Must be positive integer.
  amountMinor: z
    .number()
    .int()
    .positive('Amount must be a positive integer in minor units'),

  // Standard 3-letter currency code (defaults to NGN).
  currency: z
    .string()
    .length(3)
    .regex(/^[A-Z]{3}$/, 'Currency must be 3 uppercase letters')
    .default('NGN'),

  // Payer email address for receipting and provider checkout initialization.
  customerEmail: z.string().email('Valid customer email is required'),

  // Optional business description (e.g., 'Pro Plan - Monthly Subscription').
  description: z.string().max(255).optional(),

  // Optional checkout callback redirect URL.
  callbackUrl: z.string().url().optional(),

  // Arbitrary merchant metadata to pass to the provider.
  metadata: z.record(z.string(), z.unknown()).optional(),

  // Target payment rail (e.g. 'paystack', 'flutterwave', 'stripe'). Defaults to 'paystack'.
  provider: z.string().default('paystack').optional(),

  // Environment rail ('test' or 'live'). Defaults to 'test'.
  environment: z.enum(['test', 'live']).default('test'),
});

export type CreatePaymentDto = z.infer<typeof createPaymentSchema>;
