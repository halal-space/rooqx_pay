import { Inject, Injectable } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';
import { encryptionConfig } from './encryption.config';
import { ConfigType } from '@nestjs/config';
/**
 * @description Symmetric encryption service using AES-256-GCM.
 * @summary Encrypts sensitive merchant API credentials before database storage and verifies authenticity upon retrieval.
 */
@Injectable()
export class EncryptionService {
  // AES-256-GCM authenticated cipher algorithm; guarantees confidentiality and data integrity.
  private readonly algorithm = 'aes-256-gcm';

  // NIST recommended 96-bit (12 bytes) Initialization Vector length for GCM.
  private readonly ivLength = 12;

  // Exactly 256 bits (32 bytes) binary encryption key derived using SHA-256.
  private readonly key: Buffer;

  constructor(
    @Inject(encryptionConfig.KEY)
    private readonly config: ConfigType<typeof encryptionConfig>,
  ) {
    const rawKey = config.key;
    // Hash raw string into fixed 32-byte Buffer to guarantee proper AES-256 key size.
    this.key = createHash('sha256').update(rawKey).digest();
  }

  /**
   * Encrypts plaintext string into formatted ciphertext.
   * Format: ivHex:authTagHex:encryptedHex
   */
  encrypt(plaintext: string): string {
    // Unique IV per encryption ensures identical plaintexts yield different ciphertexts.
    const iv = randomBytes(this.ivLength);
    const cipher = createCipheriv(this.algorithm, this.key, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    // 16-byte GCM authentication tag verifying ciphertext has not been tampered with.
    const authTag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }

  /**
   * Decrypts formatted ciphertext back into plaintext.
   * Throws if authentication tag fails or data is corrupt.
   */
  decrypt(encryptedPayload: string): string {
    const parts = encryptedPayload.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted payload format');
    }

    const [ivHex, tagHex, dataHex] = parts;
    if (!ivHex || !tagHex || !dataHex) {
      throw new Error('Invalid encrypted payload components');
    }

    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');

    const decipher = createDecipheriv(this.algorithm, this.key, iv);
    decipher.setAuthTag(authTag);

    const decrypted =
      decipher.update(dataHex, 'hex', 'utf8') + decipher.final('utf8');

    return decrypted;
  }
}
