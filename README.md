# Branded Payment Gateway MVP — Audited Architecture

## 1. Core Principle

Your system owns:

```text
Brand
Checkout experience
Orders
Payment orchestration
Payment records
Fees
Seller relationships
Refund workflow
Audit trail
```

Paystack owns:

```text
Payment rails
Card/bank processing
Payment authentication
Settlement infrastructure
Payment-method handling
```

Architecture:

```text
Seller Store / WhatsApp
        ↓
Your Checkout
        ↓
Your Payment API
        ↓
Payment Provider Interface
        ↓
Paystack Adapter
        ↓
Paystack
        ↓
Banks / Cards / Transfer / USSD / etc.
```

---

# 2. Security Boundary

For the MVP:

```text
Your system MUST NOT receive:

Card PAN
CVV
PIN
OTP
```

Use Paystack Checkout/Popup for sensitive payment collection.

Direct card collection through Paystack's Charge API requires PCI-DSS compliance and Paystack approval.

---

# 3. Backend Is Financial Authority

The frontend must NEVER decide:

```text
amount
platformFee
sellerAmount
currency
sellerId
order ownership
payment status
```

Correct flow:

```text
Frontend
   ↓
"Pay for Order XYZ"
   ↓
Backend loads Order XYZ
   ↓
Backend calculates amount
   ↓
Backend calculates fees
   ↓
Backend determines seller
   ↓
Backend initializes Paystack
```

Never trust an amount supplied by the browser.

Paystack initialization should happen from your backend.

---

# 4. Core Modules

```text
Payment Module
│
├── PaymentService
├── PaymentRepository
│
├── Provider Layer
│    ├── PaymentProvider
│    └── PaystackProvider
│
├── WebhookService
├── RefundService
├── ReconciliationService
├── FeeService
├── SettlementService
└── AuditService
```

For MVP, keep this as a **modular monolith inside NestJS**.

Do NOT create unnecessary microservices yet.

---

# 5. Provider Abstraction

```text
PaymentProvider
│
├── initializePayment()
├── verifyPayment()
├── refundPayment()
├── createSellerSubaccount()
└── getTransaction()
```

Implementation:

```text
PaymentProvider
      ↓
PaystackProvider
```

Future:

```text
PaymentProvider
├── PaystackProvider
├── FlutterwaveProvider
└── StripeProvider
```

Your domain must not depend directly on Paystack terminology.

Prefer:

```text
Payment
Seller
Refund
Settlement
Transaction
```

instead of:

```text
PaystackPayment
PaystackSeller
```

---

# 6. Payment Initialization

```text
Customer
   ↓
Checkout
   ↓
POST /payments
   ↓
Authenticate / validate order
   ↓
Load order from DB
   ↓
Calculate amount SERVER-SIDE
   ↓
Generate internal reference
   ↓
Create PENDING payment
   ↓
Initialize Paystack
   ↓
Return access_code / checkout information
```

Paystack expects amounts in the currency's **subunit**.

For example:

```text
₦10,000
     ↓
1000000 kobo
```

---

# 7. References

Generate your own cryptographically strong reference.

Example:

```text
RP_01JXYZ...
```

Store:

```text
internal_reference
provider
provider_reference
```

Add a UNIQUE database constraint to `internal_reference`.

Never depend solely on Paystack IDs.

---

# 8. Payment State Machine

Use controlled transitions.

```text
PENDING
   ↓
PROCESSING
   ├──→ SUCCESS
   ├──→ FAILED
   └──→ CANCELLED
```

Refund lifecycle is separate:

```text
SUCCESS
   ↓
REFUND_PENDING
   ↓
PARTIALLY_REFUNDED
or
REFUNDED
```

Don't allow arbitrary:

```text
FAILED → SUCCESS → PENDING
```

without explicit reconciliation logic.

---

# 9. Successful Payment Verification

A Paystack:

```text
HTTP 200
```

does NOT mean the transaction succeeded.

Paystack explicitly distinguishes the API response status from:

```text
response.data.status
```

which represents the transaction status.

Before marking an order paid, verify:

```text
reference matches
status == success
amount == expected amount
currency == expected currency
payment belongs to expected order
payment has not already been consumed
```

Where appropriate, also validate the expected customer/seller context.

Then:

```text
BEGIN DATABASE TRANSACTION

lock payment row

verify current state

Payment → SUCCESS
Order   → PAID

write financial event

COMMIT
```

This prevents race conditions between callbacks, webhooks and reconciliation.

---

# 10. Webhooks

Endpoint:

```text
POST /webhooks/paystack
```

Paystack signs webhook requests using:

```text
x-paystack-signature
```

with HMAC-SHA512 using your secret key.

Architecture:

```text
Paystack
   ↓
Webhook endpoint
   ↓
Read RAW request body
   ↓
Validate HMAC signature
   ↓
Optional Paystack IP allow-list
   ↓
Persist webhook event
   ↓
Deduplicate event
   ↓
Return 200 quickly
   ↓
Process asynchronously
```

Paystack recommends returning `200 OK` quickly for long-running webhook work and retries failed webhook deliveries.

---

# 11. Webhook Idempotency

Assume:

```text
THE SAME WEBHOOK CAN ARRIVE MORE THAN ONCE
```

Maintain:

```text
WebhookEvent

id
provider
event_type
provider_reference
payload_hash
received_at
processed_at
status
```

Use database uniqueness/deduplication.

Processing twice must produce the same result as processing once.

---

# 12. Idempotent Payment Creation

Protect:

```text
POST /payments
```

against:

```text
double-clicks
network retries
mobile retries
frontend retries
concurrent requests
```

Use:

```text
Idempotency-Key
```

plus a database uniqueness constraint.

Example:

```text
seller_id
+
order_id
+
payment_attempt/idempotency key
```

The database—not an in-memory check—is the final protection.

---

# 13. Payment Database Model

```text
Payment

id
order_id
seller_id

internal_reference
provider
provider_reference

amount_minor
currency

platform_fee_minor
seller_amount_minor

status
payment_method

provider_status

created_at
initialized_at
paid_at
failed_at
updated_at
```

Never use floating-point numbers for money.

Use integer minor units:

```text
NGN 100.50

→ 10050 kobo
```

---

# 14. Immutable Financial Events

Do not rely only on the mutable `payments` row.

Maintain an append-oriented record:

```text
PaymentEvent

id
payment_id
event_type
previous_status
new_status
source
provider_event
created_at
```

Example:

```text
PAYMENT_CREATED
PAYMENT_INITIALIZED
PAYMENT_PROCESSING
PAYMENT_SUCCEEDED
REFUND_REQUESTED
REFUND_COMPLETED
```

This gives you an audit trail.

---

# 15. Seller/Subaccount Model

```text
SellerPaymentAccount

seller_id
provider
provider_subaccount_code

bank_code
masked_account_number
resolved_account_name

status

created_at
updated_at
```

Before creating a subaccount, verify that the bank account is the intended account.

Paystack explicitly warns merchants to verify bank-account information before using it for a subaccount.

---

# 16. Split Payments

For a marketplace payment:

```text
Customer
   ↓
₦10,000
   ↓
Paystack transaction
   ↓
Settlement allocation
   ├── Seller
   └── Platform
```

Important correction:

This is a **settlement split**.

Do NOT model it as:

```text
money instantly deposited into seller bank account
```

Paystack describes split payments as sharing transaction settlement between the main account and subaccounts.

Paystack supports:

```text
Subaccounts
percentage splits
flat transaction_charge
transaction-fee bearer
multi-splits
dynamic splits
```

---

# 17. Fees

Create one authoritative backend FeeService.

```text
FeeService.calculate(order)
```

returns:

```text
grossAmount
platformFee
sellerShare
```

Never calculate authoritative fees in JavaScript on the checkout page.

Store the calculated values on the payment record so historical transactions aren't changed if your fee policy changes later.

---

# 18. Refunds

Refunds are their own domain object.

```text
Refund

id
payment_id
provider_refund_id
amount_minor
currency

status

reason
requested_by

created_at
completed_at
```

Possible lifecycle:

```text
PENDING
PROCESSING
NEEDS_ATTENTION
PROCESSED
FAILED
```

Paystack supports full and partial refunds and sends refund lifecycle webhook events.

Do NOT simply change:

```text
payment.status = REFUNDED
```

when the refund API request is sent.

Wait for the actual refund state.

---

# 19. Payment Links for WhatsApp

Generate links like:

```text
pay.example.com/p/<opaque-token>
```

Never expose:

```text
/pay?amount=5000&seller=123
```

as authoritative data.

Payment links should use:

```text
unguessable ID/token
expiration
server-side order lookup
server-side amount lookup
seller validation
payment status check
```

Example:

```text
WhatsApp
   ↓
Payment Link
   ↓
Load Order
   ↓
Your Checkout
   ↓
Payment API
```

---

# 20. Authorization

Every internal payment operation must answer:

```text
WHO is performing this?
WHAT are they allowed to do?
WHICH seller/order do they own?
```

Examples:

Seller A must never be able to:

```text
refund Seller B's payment
inspect Seller B's transactions
modify Seller B's settlement account
```

Use resource-level authorization, not just:

```text
user is logged in ✓
```

---

# 21. API Security

Payment endpoints should have:

```text
Authentication
Authorization
Schema validation
Rate limiting
Request size limits
HTTPS
Secure headers
Input sanitization
Audit logging
Idempotency
```

Do not log:

```text
secret keys
authorization headers
bank credentials
sensitive payment information
complete webhook secrets
```

---

# 22. Secrets

Never expose:

```text
PAYSTACK_SECRET_KEY
```

to:

```text
browser
mobile app
Git
frontend environment
logs
```

Production secrets belong in a proper secret/environment management system.

Maintain separate:

```text
TEST credentials
PRODUCTION credentials
```

---

# 23. Database Concurrency

Critical operations should use:

```text
database transaction
row locking where appropriate
unique constraints
atomic updates
```

For example:

```text
Webhook A ─┐
           ├── Payment row lock → one SUCCESS transition
Webhook B ─┘
```

This prevents duplicate order fulfilment.

---

# 24. Side Effects

Never perform irreversible business actions before payment has been committed.

Correct:

```text
verify payment
     ↓
DB transaction commits SUCCESS
     ↓
publish PaymentSucceeded
     ↓
inventory/order/notifications react
```

For stronger reliability later, use the:

```text
Transactional Outbox Pattern
```

rather than relying on:

```text
save DB
then publish event
```

with no recovery strategy.

---

# 25. Queue

Webhook-heavy/non-critical work should eventually go through a queue.

```text
Webhook
   ↓
Validate + persist
   ↓
200 OK
   ↓
Queue
   ↓
Worker
   ├── Verify payment
   ├── Update records
   ├── Notify seller
   └── Analytics
```

For your existing stack, BullMQ + Redis/Valkey would fit well.

---

# 26. Reconciliation

This was missing from the original architecture and is mandatory for a serious payment system.

Run reconciliation jobs:

```text
Your DB
   ↕
Paystack
```

Look for:

```text
PENDING locally but SUCCESS at Paystack

SUCCESS locally but inconsistent provider state

missing webhook

wrong amount

stuck refund

old processing transaction
```

Webhooks are excellent, but they are not your only recovery mechanism.

---

# 27. Observability

Monitor:

```text
payment initialization failures
provider latency
payment success/failure counts
webhook failures
invalid webhook signatures
duplicate webhooks
stuck PENDING transactions
refund failures
reconciliation mismatches
Paystack API errors
```

Use correlation IDs:

```text
request_id
payment_id
order_id
provider_reference
```

Never depend on customer email as your tracing identifier.

---

# 28. Provider Failure Handling

Assume Paystack can:

```text
timeout
return 5xx
return pending
respond after your timeout
deliver webhooks later
```

Therefore:

```text
HTTP timeout ≠ payment failed
```

Mark uncertain outcomes appropriately and reconcile them.

Never automatically retry a charge blindly.

---

# 29. Circuit Breaking / Resilience

Your Paystack adapter should eventually include:

```text
reasonable timeouts
controlled retry policy
exponential backoff
circuit breaker
provider error normalization
```

Retry safe read operations more freely.

Be extremely careful retrying operations capable of creating financial side effects.

---

# 30. Checkout Architecture

```text
YOUR PAYMENT BRAND

Seller
Product
Amount

[ Pay securely ]

Payment processing powered by Paystack
```

Then:

```text
Your Checkout
     ↓
Paystack Popup / Checkout
     ↓
Payment
```

Your branding can dominate the surrounding experience, while Paystack handles the protected payment interface.

---

# 31. Callback vs Webhook

Browser callback:

```text
UX SIGNAL
```

Webhook/provider verification:

```text
FINANCIAL SIGNAL
```

Example:

```text
Paystack popup says success
        ↓
Frontend shows "Confirming payment..."
        ↓
Backend confirms payment
        ↓
Frontend shows "Payment successful"
```

Never fulfil an order solely because JavaScript says:

```text
onSuccess()
```

---

# 32. Realtime Checkout Status

After checkout completes:

```text
Frontend
   ↓
GET /payments/:reference/status
```

or later:

```text
WebSocket / SSE
```

until your backend reaches a terminal state.

Do not expose the Paystack secret or perform backend verification directly from the browser.

---

# 33. Main Payment Flow

```text
Customer
   ↓
Seller Store / WhatsApp
   ↓
Order
   ↓
Your Checkout
   ↓
POST /payments
   ↓
Validate Order
   ↓
Calculate Amount + Fees
   ↓
Create PENDING Payment
   ↓
PaystackProvider.initialize()
   ↓
Paystack Checkout
   ↓
Customer Pays
   ↓
Paystack
   │
   ├──── Browser Callback
   │
   └──── Webhook
            ↓
       Verify Signature
            ↓
       Deduplicate
            ↓
       Persist Event
            ↓
         200 OK
            ↓
          Worker
            ↓
     Verify Transaction
            ↓
Validate status/reference/
amount/currency/order
            ↓
     Atomic DB Update
            ↓
      Payment SUCCESS
            ↓
        Order PAID
            ↓
     PaymentSucceeded
            ↓
Seller Notification /
Fulfilment / Analytics
```

---

# 34. WhatsApp Flow

```text
WhatsApp Order
     ↓
Your Commerce Backend
     ↓
Order Created
     ↓
Opaque Payment Link
     ↓
Your Checkout
     ↓
Standard Payment Flow
```

Website and WhatsApp commerce should share the **same payment engine**.

---

# 35. MVP Scope

Build now:

```text
✓ Branded checkout
✓ Server-side payment initialization
✓ Provider abstraction
✓ Paystack adapter
✓ Payment records
✓ Secure references
✓ Paystack Checkout/Popup
✓ Seller subaccounts
✓ Split payments
✓ Signed webhook handling
✓ Idempotency
✓ Atomic state transitions
✓ Amount/currency verification
✓ Payment-event audit trail
✓ Payment links
✓ Refund lifecycle
✓ Authorization
✓ Rate limiting
✓ Reconciliation
✓ Logging/monitoring
```

Do NOT build yet:

```text
✗ Wallet balances
✗ Stored-value accounts
✗ Internal P2P transfers
✗ Custody system
✗ Debit cards
✗ Internal banking ledger
✗ Custom raw-card checkout
✗ Full multi-provider routing
```

---

# 36. Future Architecture

```text
                   Payment Platform
                         │
             Payment Orchestration
                         │
        ┌────────────────┼────────────────┐
        ↓                ↓                ↓
    Collections      Settlements       Refunds
        │
        ↓
       Provider Abstraction
        │
 ┌──────┼───────────┐
 ↓      ↓           ↓
Paystack Flutterwave Future Provider
```

Later:

```text
Virtual accounts
Wallet infrastructure
Internal double-entry ledger
Transfers
Seller balances
Payout engine
Multi-currency
Risk engine
Multi-provider routing
```

Those additions should happen only when the regulatory and business model warrants them.

---

# 37. Non-Negotiable Architecture Rules

### Rule 1

```text
Never trust the frontend with financial truth.
```

### Rule 2

```text
Never mark an order paid from the frontend callback alone.
```

### Rule 3

```text
Never use floating-point money.
```

### Rule 4

```text
Financial operations must be idempotent.
```

### Rule 5

```text
Financial state changes need an audit trail.
```

### Rule 6

```text
Assume webhooks are duplicated, delayed or reordered.
```

### Rule 7

```text
Assume provider/network requests can timeout.
```

### Rule 8

```text
Verify amount + currency + reference,
not merely "status == success".
```

### Rule 9

```text
Paystack integration belongs behind an adapter.
```

### Rule 10

```text
Reconcile your database against the provider.
```

---

# Final Architecture

```text
                    COMMERCE PLATFORM
                           │
              ┌────────────┴────────────┐
              ↓                         ↓
         Seller Website              WhatsApp
              └────────────┬────────────┘
                           ↓
                         ORDER
                           ↓
                  BRANDED CHECKOUT
                           ↓
                    PAYMENT API
                           │
               ┌───────────┴───────────┐
               ↓                       ↓
        PAYMENT DOMAIN             FEE ENGINE
               │
               ↓
        PROVIDER INTERFACE
               ↓
        PAYSTACK ADAPTER
               ↓
             PAYSTACK
               ↓
      BANK/CARD/TRANSFER/USSD

             PAYSTACK
                ↓
             WEBHOOK
                ↓
        SIGNATURE VALIDATION
                ↓
        DEDUPLICATE + STORE
                ↓
             200 OK
                ↓
              QUEUE
                ↓
        VERIFY TRANSACTION
                ↓
    CHECK AMOUNT/CURRENCY/REFERENCE
                ↓
       ATOMIC DATABASE UPDATE
                ↓
       PAYMENT → SUCCESS
       ORDER   → PAID
                ↓
          DOMAIN EVENT
                ↓
      SELLER / FULFILMENT

                +
       RECONCILIATION SERVICE
                ↕
             PAYSTACK
```

# Audit Result

After these corrections:

**Architecture: PASS for proceeding to the MVP technical roadmap.**

This does **not** mean legal/regulatory compliance is certified; that depends on your exact commercial arrangement, jurisdiction and Paystack account/contract. Architecturally and technically, however, this is now the baseline I would be comfortable using to begin implementation.
