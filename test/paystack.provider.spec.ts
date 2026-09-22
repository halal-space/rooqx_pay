// import { ConfigService } from '@nestjs/config';

// import type { EnvConfig } from '../src/config/env.config';
// import {
//   type FetchFunction,
//   PaystackProvider,
// } from '../src/paystack/provider/paystack.provider';

// describe('PaystackProvider', () => {
//   const config = new ConfigService<EnvConfig, true>({
//     paystack: {
//       baseUrl: 'https://api.paystack.co',
//       mode: 'test',
//       publicKey: 'pk_test_abc123',
//       secretKey: 'sk_test_abc123',
//       timeoutMs: 5_000,
//     },
//   });

//   it('initializes using minor units and server-owned reference', async () => {
//     const fetchMock = jest.fn<ReturnType<FetchFunction>, Parameters<FetchFunction>>().mockResolvedValue(
//       new Response(
//         JSON.stringify({
//           status: true,
//           message: 'Authorization URL created',
//           data: {
//             authorization_url: 'https://checkout.paystack.com/token',
//             access_code: 'token',
//             reference: 'RP_123',
//           },
//         }),
//         { status: 200, headers: { 'Content-Type': 'application/json' } },
//       ),
//     );
//     const provider = new PaystackProvider(config, fetchMock);

//     await expect(
//       provider.initializePayment({
//         amountMinor: 1_000_000,
//         currency: 'NGN',
//         customerEmail: 'buyer@example.com',
//         metadata: { orderId: 'order-1' },
//         reference: 'RP_123',
//       }),
//     ).resolves.toEqual({
//       authorizationUrl: 'https://checkout.paystack.com/token',
//       checkoutToken: 'token',
//       providerReference: 'RP_123',
//     });

//     expect(fetchMock).toHaveBeenCalledWith(
//       'https://api.paystack.co/transaction/initialize',
//       expect.objectContaining({
//         method: 'POST',
//         headers: expect.objectContaining({ Authorization: 'Bearer sk_test_abc123' }) as object,
//         body: expect.stringContaining('1000000') as string,
//       }),
//     );
//   });

//   it('uses provider transaction status rather than HTTP success', async () => {
//     const fetchMock = jest.fn<ReturnType<FetchFunction>, Parameters<FetchFunction>>().mockResolvedValue(
//       new Response(
//         JSON.stringify({
//           status: true,
//           message: 'Verification successful',
//           data: {
//             id: 42,
//             status: 'failed',
//             reference: 'RP_123',
//             amount: 1_000_000,
//             currency: 'NGN',
//             paid_at: null,
//           },
//         }),
//         { status: 200, headers: { 'Content-Type': 'application/json' } },
//       ),
//     );
//     const provider = new PaystackProvider(config, fetchMock);

//     await expect(provider.verifyPayment('RP_123')).resolves.toMatchObject({ status: 'failed' });
//   });
// });
