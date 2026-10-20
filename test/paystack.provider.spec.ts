import axios from 'axios';
import { PaystackService } from '../src/infrastructure/paystack/paystack.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('PaystackService', () => {
  let service: PaystackService;
  const mockConfig = {
    base_url: 'https://api.paystack.co',
    timeout_ms: 5000,
  };

  const credentials = {
    secretKey: 'sk_test_testsecretkey',
    publicKey: 'pk_test_testpublickey',
    environment: 'test' as const,
  };

  beforeEach(() => {
    service = new PaystackService(mockConfig as any);
    jest.clearAllMocks();
  });

  it('initializes checkout session using minor units and merchant credentials', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: {
        status: true,
        message: 'Authorization URL created',
        data: {
          authorization_url: 'https://checkout.paystack.com/access123',
          access_code: 'access123',
          reference: 'RqxPAY-TEST-001',
        },
      },
    });

    const result = await service.initializePayment(
      {
        amountMinor: 500000,
        currency: 'NGN',
        customerEmail: 'customer@example.com',
        reference: 'RqxPAY-TEST-001',
        callbackUrl: 'https://example.com/callback',
      },
      credentials,
    );

    expect(result).toEqual({
      success: true,
      provider: 'paystack',
      providerReference: 'RqxPAY-TEST-001',
      authorizationUrl: 'https://checkout.paystack.com/access123',
      accessCode: 'access123',
    });

    expect(mockedAxios.post).toHaveBeenCalledWith(
      'https://api.paystack.co/transaction/initialize',
      expect.objectContaining({
        amount: 500000,
        currency: 'NGN',
        email: 'customer@example.com',
      }),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer sk_test_testsecretkey',
        }),
      }),
    );
  });

  it('verifies payment and returns authoritative provider transaction ID', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        status: true,
        message: 'Verification successful',
        data: {
          id: 99887766,
          reference: 'RqxPAY-TEST-001',
          status: 'success',
          amount: 500000,
          currency: 'NGN',
          channel: 'card',
          gateway_response: 'Successful',
          paid_at: '2026-10-20T10:00:00.000Z',
        },
      },
    });

    const result = await service.verifyPayment(
      { reference: 'RqxPAY-TEST-001' },
      credentials,
    );

    expect(result.providerTransactionId).toBe('99887766');
    expect(result.providerReference).toBe('RqxPAY-TEST-001');
    expect(result.status).toBe('success');
    expect(result.amountMinor).toBe(500000);
    expect(result.currency).toBe('NGN');
  });
});
