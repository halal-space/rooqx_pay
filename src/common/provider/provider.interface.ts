/**
 * @description defines the common contract, like initializePayment() and verifyPayment()
 */

import { PaymentProviderError } from "./provider.errors";
import { InitializePaymentDto, VerifyPaymentDto, RefundPaymentDto, HandleWebhookDto } from   "./provider.dto";

export interface PaymentProvider<T> {
    initializeTransaction(dto: InitializePaymentDto): Promise<T>;
    verifyTransaction(dto: VerifyPaymentDto): Promise<T>;
    refundTransaction(dto: RefundPaymentDto): Promise<T>;
    handleWebhook(dto: HandleWebhookDto): Promise<T>;
}

export interface PaymentResult {
    success: boolean;
    reference: string;
    status: string;
    message: string;
    provider: 'Paystack' | 'Flutterwave';
    transaction_id: string;
}

export interface PaymentError extends PaymentProviderError {}