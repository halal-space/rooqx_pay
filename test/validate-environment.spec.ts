import { validateEnvironment } from '../src/config/validate-environment';

const validTestEnvironment = {
  NODE_ENV: 'test',
  PAYSTACK_MODE: 'test',
  PAYSTACK_TEST_PUBLIC_KEY: 'pk_test_abc123',
  PAYSTACK_TEST_SECRET_KEY: 'sk_test_abc123',
} as NodeJS.ProcessEnv;

describe('validateEnvironment', () => {
  it('accepts correctly isolated test credentials', () => {
    expect(validateEnvironment(validTestEnvironment)).toMatchObject({
      PAYSTACK_MODE: 'test',
      PORT: 3000,
    });
  });

  it('rejects a live key in test mode', () => {
    expect(() =>
      validateEnvironment({
        ...validTestEnvironment,
        PAYSTACK_TEST_SECRET_KEY: 'sk_live_wrong',
      }),
    ).toThrow('PAYSTACK_TEST_SECRET_KEY must be a test secret key');
  });

  it('requires live mode in production', () => {
    expect(() =>
      validateEnvironment({ ...validTestEnvironment, NODE_ENV: 'production' }),
    ).toThrow('production requires PAYSTACK_MODE=live');
  });

  it('accepts live credentials in production live mode', () => {
    expect(
      validateEnvironment({
        NODE_ENV: 'production',
        PAYSTACK_MODE: 'live',
        PAYSTACK_LIVE_PUBLIC_KEY: 'pk_live_abc123',
        PAYSTACK_LIVE_SECRET_KEY: 'sk_live_abc123',
      }),
    ).toMatchObject({ PAYSTACK_MODE: 'live' });
  });
});
