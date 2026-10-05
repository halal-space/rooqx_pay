import { randomBytes } from 'node:crypto';

export function generateTransactionReference(prefix = 'rqx-pay'): string {
  // 1. Current timestamp in base-36 (compact, alphanumeric, chronological)
  const timestamp = Date.now().toString(36);

  // 2. 6 cryptographically secure random bytes (12 hex characters)
  const randomSuffix = randomBytes(6).toString('hex');

  // Result example: "rqx-pay-m8x3q9-7f2b1a9c4e0d"
  return `${prefix}-${timestamp}-${randomSuffix}`;
}
