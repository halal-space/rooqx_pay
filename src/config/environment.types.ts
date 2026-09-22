export type NodeEnvironment = 'development' | 'test' | 'production';
export type PaystackMode = 'test' | 'live';

export interface Environment {
  app: {
    environment: NodeEnvironment;
    port: number;
  };
  paystack: {
    baseUrl: string;
    mode: PaystackMode;
    publicKey: string;
    secretKey: string;
    timeoutMs: number;
  };
}
