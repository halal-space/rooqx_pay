/**
 * this is the paystack provider file for initiallizing transation etc
 */

import { PaymentProvider } from "../../common/provider/provider.interface";
import { InitializePaymentDto, VerifyPaymentDto, RefundPaymentDto, HandleWebhookDto } from   "../../common/provider/provider.dto";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService, ConfigType } from "@nestjs/config";
import { EnvConfig } from "../../config/env.config";
import { paystackConfig } from "../shared/config/paystack.config";
import axios, { AxiosError } from "axios";
import { PaymentProviderError } from "../../common/provider/provider.errors";

@Injectable()
export class PaystackProvider<T> implements PaymentProvider<T> {
    constructor(
        // i used the inject function to inject the paystack config only in
        // instead of using private readonly configService: ConfigService<EnvConfig, true>,
        //and injectiong the entier env vars 
        @Inject(paystackConfig.KEY)
        private readonly config: ConfigType<typeof paystackConfig>,
    ) {}
     async initializeTransaction(dto: InitializePaymentDto): Promise<T> {
        try {
            const initTransactionUrl = `${this.config.base_url}/transaction/initialize`;
            console.log("initTransactionUrl",initTransactionUrl);
            const secretKey = this.config.test_secret_key;
            console.log("secretkey", secretKey)

            const resp = await axios.post(initTransactionUrl, dto,{
                headers: {
                    Authorization: `Bearer ${secretKey}`,
                    'Content-Type': 'application/json',
                },
                
timeout: 50000
            });

            console.log("initTranscreponse:", resp.data)

            return {success:true,reference:"",status:"",transaction_id:""} as T
            
        } catch (err: unknown) {
    if (axios.isAxiosError(err)) {
        if (err.code === 'ECONNABORTED') {
            throw new PaymentProviderError("Payment provider request timed out", "TIMEOUT", true);
        }
        if (err.response?.status === 500) {
            throw new PaymentProviderError("Internal Server Error", "INVALID_RESPONSE", true);
        }
        // Handle other HTTP errors (4xx, etc.)
        throw new PaymentProviderError(
            err.response?.data?.message || err.message,
            "REJECTED",
            false
        );
    }
    // Rethrow any unexpected non-Axios error or generic fallback
    if (err instanceof PaymentProviderError) {
        throw err;
    }
    throw new PaymentProviderError("Failed to initialize transaction", "NETWORK", false);
}
    }
    verifyTransaction(dto: VerifyPaymentDto): Promise<T> {
        throw new Error("Method not implemented.");
    }
    refundTransaction(dto: RefundPaymentDto): Promise<T> {
        throw new Error("Method not implemented.");
    }
    handleWebhook(dto: HandleWebhookDto): Promise<T> {
        throw new Error("Method not implemented.");
    }
}