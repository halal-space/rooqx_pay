export type Currency = 'NGN';

export interface InitializePaymentRequest {
  amountMinor: number;
  callbackUrl?: string;
  currency: Currency;
  customerEmail: string;
  metadata: Readonly<Record<string, unknown>>;
  reference: string;
  sellerAccountCode?: string;
  platformFeeMinor?: number;
}

export interface InitializedPayment {
  authorizationUrl: string;
  checkoutToken: string;
  providerReference: string;
}

export type ProviderTransactionStatus = 'pending' | 'processing' | 'success' | 'failed' | 'abandoned' | 'reversed' | 'unknown';

export interface PaymentTransaction {
  amountMinor: number;
  currency: string;
  paidAt: Date | null;
  providerId: string;
  providerReference: string;
  status: ProviderTransactionStatus;
}

export interface RefundPaymentRequest {
  amountMinor?: number;
  providerReference: string;
}

export interface RefundResult {
  providerRefundId: string;
  status: string;
}

export interface CreateSellerAccountRequest {
  accountNumber: string;
  bankCode: string;
  businessName: string;
  percentageCharge: number;
}

export interface SellerAccount {
  providerAccountCode: string;
}
