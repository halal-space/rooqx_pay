import type {
  CreateSellerAccountRequest,
  InitializePaymentRequest,
  InitializedPayment,
  PaymentTransaction,
  RefundPaymentRequest,
  RefundResult,
  SellerAccount,
} from './payment-provider.types';

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface PaymentProvider {
  initializePayment(request: InitializePaymentRequest): Promise<InitializedPayment>;
  verifyPayment(reference: string): Promise<PaymentTransaction>;
  refundPayment(request: RefundPaymentRequest): Promise<RefundResult>;
  createSellerAccount(request: CreateSellerAccountRequest): Promise<SellerAccount>;
  getTransaction(reference: string): Promise<PaymentTransaction>;
}
