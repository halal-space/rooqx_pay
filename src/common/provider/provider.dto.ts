/**
 * @description Generic input/output types your app understands
 */

import {z} from 'zod'

const initializePaymentDto = z.object({
    amount: z.number().min(1),
    currency: z.string().min(1),
    customerEmail: z.email(),
    metadata: z.record(z.string(), z.unknown()).optional(),
    reference: z.string().optional(),
    options: z.record(z.string(), z.unknown()).optional(),
})

export type InitializePaymentDto = z.infer<typeof initializePaymentDto>;

const verifyPaymentDto = z.object({
    reference: z.string().min(1),
})

export type VerifyPaymentDto = z.infer<typeof verifyPaymentDto>;

const refundPaymentDto = z.object({
    reference: z.string().min(1),
})

export type RefundPaymentDto = z.infer<typeof refundPaymentDto>;

const handleWebhookDto = z.object({
    signature: z.string().min(1),
    payload: z.string().min(1),
})

export type HandleWebhookDto = z.infer<typeof handleWebhookDto>;
