WE CONCCLUEDED THAT THE ROOQX PAY WOULD OWN THE ENTIER PAYMENT DATABASE ONLY

Rooqx Core DB
├── users
├── organizations
├── projects
├── API key lifecycle
├── roles / permissions
└── authentication data

Rooqx Pay DB
├── payments
├── payment_events
├── subscriptions
├── plans / prices
├── invoices
├── usage_records
├── refunds
├── disputes
├── webhook_events
├── provider_transactions
└── reconciliation

Rooqx Pay DB should contain **only billing/payment domain data**.

A good starting set is:

| Table                    | What it stores                                          |
| ------------------------ | ------------------------------------------------------- |
| `billing_accounts`       | Links a Core `orgId/projectId` to Rooqx Pay             |
| `customers`              | Billing customers/end users for a merchant              |
| `plans`                  | Developer-defined billing plans                         |
| `prices`                 | Monthly, yearly, usage-based pricing                    |
| `subscriptions`          | Active/cancelled/trial subscriptions                    |
| `usage_records`          | Metered usage events                                    |
| `invoices`               | Generated bills                                         |
| `invoice_items`          | Line items inside invoices                              |
| `payments`               | Payment attempts and status                             |
| `payment_events`         | Immutable payment audit trail                           |
| `provider_transactions`  | Paystack IDs/references/status                          |
| `refunds`                | Refund lifecycle                                        |
| `disputes`               | Chargebacks/disputes                                    |
| `webhook_events`         | Incoming Paystack/webhook events                        |
| `idempotency_keys`       | Duplicate-request protection                            |
| `reconciliation_records` | Local-vs-Paystack consistency checks                    |
| `api_usage`              | Optional tracking of Rooqx Pay API usage                |
| `billing_entitlements`   | Optional feature/limit access derived from subscription |

The important relationship would look like:

```text
Rooqx Core
org_123
project_456
    ↓

Rooqx Pay

billing_account
├── id: bill_789
├── org_id: org_123
└── project_id: project_456
      ↓
 subscriptions
      ↓
   plan / price
      ↓
     usage
      ↓
    invoice
      ↓
    payment
      ↓
Paystack transaction
```

And **do not duplicate these inside Pay**:

```text
passwords
login sessions
refresh tokens
user authentication records
API key ownership/lifecycle
general user profiles
commerce products/orders
```

Those belong to Core or the developer’s own application.

For your MVP, you don’t need every table immediately. I’d start with:

```text
billing_accounts
plans
prices
subscriptions
payments
payment_events
provider_transactions
webhook_events
idempotency_keys
```

Then add invoices, usage billing, refunds, disputes, and reconciliation as the billing engine grows.
