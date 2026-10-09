import { registerAs } from "@nestjs/config";
import { PaystackInterface } from "../schema/paystack.interface";

export const paystackConfig = registerAs('paystack', (): PaystackInterface => {

    // I used the "!" here cuz since the zod runs the evn validation on app start up 
    // So the secret key , public key , base url , timeout and mode is guaranteed to be there 
    return {
        test_secret_key: process.env.PAYSTACK_TEST_SECRET_KEY!,
        test_public_key: process.env.PAYSTACK_TEST_PUBLIC_KEY!,
        live_secret_key: process.env.PAYSTACK_LIVE_SECRET_KEY!,
        live_public_key: process.env.PAYSTACK_LIVE_PUBLIC_KEY!,
        base_url: process.env.PAYSTACK_BASE_URL!,
        timeout_ms: Number(process.env.PAYSTACK_TIMEOUT_MS!),
        mode: process.env.PAYSTACK_MODE! as "test" | "live",
        
    }
})