ROOQX PAY WOULD BE A COMPLETLY ABSTRACTION PAYMENT LAYER IT WONT ACCESS OR TOUCH THE

Rooqx Pay DB
├── Payments
├── PaymentEvents
├── Refunds
├── WebhookEvents
├── IdempotencyKeys
├── ProviderTransactions
└── Reconciliation records

updated
ROOQX PAY server
├── customers
├── billing_accounts
├── payments
├── payment_methods metadata
├── subscriptions
├── plans
├── prices
├── invoices
├── usage_records
├── refunds
├── disputes
├── webhook_events
├── provider_transactions
├── revenue_splits
└── reconciliation records

                    FRONTEND
                       ↓
                 MAIN BACKEND
                 /           \
                ↓             ↓
        Commerce DB        ROOQX PAY
                            ↓      ↓
                      Payment DB  Paystack

so instaed of request_id we would use pay_id as the main key for the request that would be sent to rooqx pay from the main backend or the seller backend

ADR 1 structure (DIRECT APPROACH: EVERYONE TALKS TO ROQQX PAY DIRECTLY )
ROOQX PLATFORM

                      ROOQX CORE
                  Identity / Control Plane
                         │
         ┌───────────────┼────────────────┐
         │               │                │
       Users          API Keys       Organizations
       Auth            Scopes          Projects
       JWTs            RBAC
         │
         │

────────┼─────────────────────────────────────
│
↓
ROOQX PAY
Billing Engine
│
┌─────────────┼──────────────┐
↓ ↓ ↓
Payments Subscriptions Invoices
Refunds Usage billing Revenue
Webhooks Pricing Reconciliation
│
↓
PAYSTACK

Rooqx Core
├── account creation
├── login/signup
├── organizations/projects
├── API key creation
├── API key rotation/revocation
└── authorization policy ownership

Rooqx Pay
├── receives API key
├── verifies API key
├── derives org/project/scopes
└── handles billing/payment logic

ADR 2 structure (GATEWAY APPROACH: ROOQX PAY IS LOCKED IN A PRIVATE NETWORK ) => THIS IS THE BEST APPROACH ALTHO NO FOR MVP

                  INTERNET
                     ↓
               ROOQX CORE
              API Gateway
       ┌─────────────┼─────────────┐
       │             │             │

Auth/API keys Rate limit Observability
│
↓
Signed trusted context
│
↓
PRIVATE NETWORK
│
┌─────┼──────────────┐
↓ ↓ ↓
RPay Product B Product C
