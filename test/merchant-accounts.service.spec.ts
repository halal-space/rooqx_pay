import axios from 'axios';
import { MerchantAccountsService } from '../src/infrastructure/providers/accounts/merchant-accounts.service';
import { ProviderAuthError } from '../src/infrastructure/providers/contracts/provider-errors';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('MerchantAccountsService', () => {
  let service: MerchantAccountsService;
  const mockEncryptionService = {
    encrypt: jest.fn().mockImplementation((raw) => `encrypted_${raw}`),
    decrypt: jest.fn().mockImplementation((ciphertext) => {
      if (ciphertext === 'encrypted_sk_test_account_X') return 'sk_test_account_X';
      if (ciphertext === 'encrypted_sk_test_account_Y') return 'sk_test_account_Y';
      return 'sk_test_decrypted_secret';
    }),
  };

  const mockMerchantAccountQueries = {
    getAccount: jest.fn(),
    getAccountById: jest.fn(),
    createMerchantAccount: jest.fn(),
    replaceMerchantAccount: jest.fn(),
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

    it('creates a new connection when no active connection exists', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { status: true } });
      mockMerchantAccountQueries.getAccount.mockResolvedValueOnce(null);
      mockMerchantAccountQueries.createMerchantAccount.mockResolvedValueOnce({
        id: 'acc-first',
        organizationId: 'org-1',
        environment: 'test',
        provider: 'paystack',
        publicKey: 'pk_test_first',
        status: 'active',
      });

      const result = await service.connectAccount({
        organizationId: 'org-1',
        environment: 'test',
        secretKey: 'sk_test_first_secret',
        publicKey: 'pk_test_first',
      });

      expect(result.id).toBe('acc-first');
      expect(mockMerchantAccountQueries.createMerchantAccount).toHaveBeenCalled();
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

    it('archives existing account and creates a brand new connection record when allowReplacement is true', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { status: true } });
      // Existing active connection for Account X
      mockMerchantAccountQueries.getAccount.mockResolvedValueOnce({
        id: 'acc-X',
        organizationId: 'org-1',
        environment: 'test',
        provider: 'paystack',
        publicKey: 'pk_test_account_X',
        status: 'active',
      });

      // Replacement creates a brand new connection row for Account Y
      mockMerchantAccountQueries.replaceMerchantAccount.mockResolvedValueOnce({
        id: 'acc-Y',
        organizationId: 'org-1',
        environment: 'test',
        provider: 'paystack',
        publicKey: 'pk_test_account_Y',
        status: 'active',
      });

      const result = await service.connectAccount({
        organizationId: 'org-1',
        environment: 'test',
        secretKey: 'sk_test_account_Y',
        publicKey: 'pk_test_account_Y',
        allowReplacement: true,
      });

      // Brand new connection ID is returned (acc-X is preserved as revoked in DB, not overwritten)
      expect(result.id).toBe('acc-Y');
      expect(result.publicKey).toBe('pk_test_account_Y');
      expect(mockMerchantAccountQueries.replaceMerchantAccount).toHaveBeenCalledWith(
        'acc-X',
        expect.objectContaining({ allowReplacement: true }),
        'paystack',
        'encrypted_sk_test_account_Y',
      );
    });
  });

  describe('Historical connection resolution fidelity', () => {
    it('preserves historical credentials for payment verification after connection replacement', async () => {
      // Historical payment referencing archived Account X
      mockMerchantAccountQueries.getAccountById.mockResolvedValueOnce({
        id: 'acc-X',
        organizationId: 'org-1',
        environment: 'test',
        encryptedSecretKey: 'encrypted_sk_test_account_X',
        publicKey: 'pk_test_account_X',
        status: 'revoked', // Archived
      });

      // Verification resolves original credentials by saved merchantAccountId
      const historicalCreds = await service.resolveCredentialsById('acc-X', 'org-1');
      expect(historicalCreds.merchantAccountId).toBe('acc-X');
      expect(historicalCreds.credentials.secretKey).toBe('sk_test_account_X');
      expect(historicalCreds.credentials.publicKey).toBe('pk_test_account_X');

      // Meanwhile, new payment resolution resolves the new active Account Y
      mockMerchantAccountQueries.getAccount.mockResolvedValueOnce({
        id: 'acc-Y',
        organizationId: 'org-1',
        environment: 'test',
        encryptedSecretKey: 'encrypted_sk_test_account_Y',
        publicKey: 'pk_test_account_Y',
        status: 'active',
      });

      const activeCreds = await service.resolveCredentials('org-1', 'test');
      expect(activeCreds.merchantAccountId).toBe('acc-Y');
      expect(activeCreds.credentials.secretKey).toBe('sk_test_account_Y');
    });
  });
});
