export interface PaystackResponse<T> {
  status: boolean;
  message: string;
  data: T;
}

export interface PaystackInitializedTransaction {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export interface PaystackTransaction {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at: string | null;
}

export interface PaystackRefund {
  id: number;
  status: string;
}

export interface PaystackSubaccount {
  subaccount_code: string;
}
