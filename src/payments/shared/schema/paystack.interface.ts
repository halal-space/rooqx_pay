import { z } from "zod";

const PaystackSchema = z.object({
    test_secret_key: z.string().min(1),
    test_public_key: z.string().min(1),
    live_secret_key: z.string().min(1),
    live_public_key: z.string().min(1),
    base_url: z.url(),
    timeout_ms: z.number().int().positive(),
    mode: z.enum(["test", "live"]),
})

export type PaystackInterface = z.infer<typeof PaystackSchema>

/*
export type PaystackPaymentChannel =
  | "card"
  | "bank"
  | "transfer"
  | "ussd"
  | "qr";*/