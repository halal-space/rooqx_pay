import { EncryptionService } from '../src/infrastructure/encryption/encryption.service';
import { ConfigService } from '@nestjs/config';

describe('EncryptionService', () => {
  let service: EncryptionService;
  const mockConfigService = {
    get: jest.fn().mockReturnValue('my_super_secret_32_byte_test_encryption_key!'),
  } as unknown as ConfigService;

  beforeEach(() => {
    service = new EncryptionService(mockConfigService as any);
  });

  it('encrypts and decrypts text accurately', () => {
    const rawSecret = 'sk_test_secret_key_123456789';
    const encrypted = service.encrypt(rawSecret);

    expect(encrypted).not.toEqual(rawSecret);
    expect(encrypted.split(':')).toHaveLength(3); // iv:authTag:ciphertext

    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toEqual(rawSecret);
  });

  it('produces different ciphertexts for the same plaintext due to random IV', () => {
    const rawSecret = 'sk_test_secret_key_123456789';
    const enc1 = service.encrypt(rawSecret);
    const enc2 = service.encrypt(rawSecret);

    expect(enc1).not.toEqual(enc2);
    expect(service.decrypt(enc1)).toEqual(rawSecret);
    expect(service.decrypt(enc2)).toEqual(rawSecret);
  });

  it('fails decryption if auth tag or ciphertext is tampered with', () => {
    const encrypted = service.encrypt('sk_test_tamper_check');
    const [iv, tag, data] = encrypted.split(':');
    const tampered = `${iv}:${tag}:ff${data!.slice(2)}`;

    expect(() => service.decrypt(tampered)).toThrow();
  });
});
