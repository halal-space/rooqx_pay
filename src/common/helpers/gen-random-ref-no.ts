import { randomBytes } from 'node:crypto';


export function generateTransactionReference(prefix = 'rqx'): string {
  // 1. Current timestamp in base-36 (compact, alphanumeric, chronological)
  const timestamp = Date.now().toString(36);

  // 2. 6 cryptographically secure random bytes (12 hex characters)
  const randomSuffix = randomBytes(6).toString('hex');

  // Result example: "rqx_m8x3q9_7f2b1a9c4e0d"
  return `${prefix}_${timestamp}_${randomSuffix}`;
}
