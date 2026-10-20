import axios from 'axios';
import { MerchantAccountsService } from '../src/infrastructure/providers/accounts/merchant-accounts.service';
import { ProviderAuthError } from '../src/infrastructure/providers/contracts/provider-errors';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('MerchantAccountsService', () => {
  let service: MerchantAccountsService;
  const mockEncryptionService = {
    encrypt: jest.fn().mockReturnValue('encrypted_mock_secret'),
    decrypt: jest.fn().mockReturnValue('sk_test_decrypted_secret'),
  };

  const mockMerchantAccountQueries = {
    getAccount: jest.fn(),
    getAccountById: jest.fn(),
    storeandUpdateMerchantAccount: jest.fn(),
  };

  beforeEach(() => {
    service = new MerchantAccountsService(
      mockEncryptionService as any,
      mockMerchantAccountQueries as any,
    );
    jest.clearAllMocks();
  });

  describe('connectAccount', () => {
    it('fails closed when Paystack API check throws a network error', async () => {
      const networkError = new Error('Network timeout') as any;
      networkError.isAxiosError = true;
      mockedAxios.isAxiosError.mockReturnValue(true);
      mockedAxios.get.mockRejectedValueOnce(networkError);

      await expect(
        service.connectAccount({
          organizationId: 'org-1',
          environment: 'test',
          secretKey: 'sk_test_valid_key',
          publicKey: 'pk_test_valid_key',
        }),
      ).rejects.toThrow(ProviderAuthError);
    });

    it('rejects replacing an active connection without explicit allowReplacement flag', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { status: true } });
      mockMerchantAccountQueries.getAccount.mockResolvedValueOnce({
        id: 'acc-1',
        organizationId: 'org-1',
        environment: 'test',
        provider: 'paystack',
        status: 'active',
      });

      await expect(
        service.connectAccount({
          organizationId: 'org-1',
          environment: 'test',
          secretKey: 'sk_test_valid_key',
          publicKey: 'pk_test_new_key',
        }),
      ).rejects.toThrow(ProviderAuthError);
    });

    it('allows replacing an active connection when allowReplacement is true', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { status: true } });
      mockMerchantAccountQueries.getAccount.mockResolvedValueOnce({
        id: 'acc-1',
        organizationId: 'org-1',
        environment: 'test',
        provider: 'paystack',
        status: 'active',
      });
      mockMerchantAccountQueries.storeandUpdateMerchantAccount.mockResolvedValueOnce({
        id: 'acc-1',
        organizationId: 'org-1',
        environment: 'test',
        provider: 'paystack',
        publicKey: 'pk_test_new_key',
        status: 'active',
      });

      const result = await service.connectAccount({
        organizationId: 'org-1',
        environment: 'test',
        secretKey: 'sk_test_valid_key',
        publicKey: 'pk_test_new_key',
        allowReplacement: true,
      });

      expect(result.id).toBe('acc-1');
      expect(result.publicKey).toBe('pk_test_new_key');
    });
  });

  describe('resolveCredentialsById', () => {
    it('resolves and decrypts credentials directly by merchantAccountId', async () => {
      mockMerchantAccountQueries.getAccountById.mockResolvedValueOnce({
        id: 'acc-123',
        organizationId: 'org-1',
        environment: 'live',
        encryptedSecretKey: 'enc_secret',
        publicKey: 'pk_live_123',
        status: 'active',
      });

      const result = await service.resolveCredentialsById('acc-123', 'org-1');

      expect(result.merchantAccountId).toBe('acc-123');
      expect(result.credentials.secretKey).toBe('sk_test_decrypted_secret');
      expect(result.credentials.publicKey).toBe('pk_live_123');
      expect(result.credentials.environment).toBe('live');
      expect(mockMerchantAccountQueries.getAccountById).toHaveBeenCalledWith(
        'acc-123',
        'org-1',
      );
    });
  });
});
