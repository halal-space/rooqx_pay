# Rooqx Pay — Current Architecture Context

## 1. What Rooqx Pay is

Rooqx Pay is a **standalone developer-facing billing and revenue infrastructure product**.

Its purpose is to reduce the complexity of:

- payments
- subscriptions
- plans
- pricing
- usage-based billing
- invoices
- refunds
- revenue logic
- reconciliation
- payment webhooks
- developer billing infrastructure

Paystack remains the underlying payment rail for now.

```text
Developer App
    ↓
Rooqx Pay
    ↓
Billing + Payment Logic
    ↓
Paystack
```

---

# 2. Rooqx Pay Is Fully Standalone For Now

Rooqx Pay currently owns its entire product domain.

That includes:

```text
users
authentication
organizations
projects
API keys
permissions/scopes

billing accounts
customers
plans
prices
subscriptions
usage
invoices
payments
refunds
disputes
reconciliation
```

It does **not** depend on Rooqx Core for authentication or runtime operation.

This keeps Rooqx Pay independently deployable and independently scalable.

---

# 3. Rooqx Pay Has Its Own Database

Rooqx Pay uses a dedicated database.

Example:

```text
ROOQX PAY DB

Identity
├── users
├── organizations
├── organization_members
├── projects
├── api_keys
└── permissions/scopes

Billing
├── billing_accounts
├── customers
├── plans
├── prices
├── subscriptions
├── usage_records
├── invoices
└── invoice_items

Payments
├── payments
├── payment_events
├── provider_transactions
├── refunds
├── disputes
├── webhook_events
├── idempotency_keys
└── reconciliation_records
```

Rooqx Pay should NOT directly access the Rooqx Core database.

---

# 4. Users

Rooqx Pay has its own users.

Example:

```text
users

id
email
password_hash
status
created_at
updated_at
```

Users authenticate directly with Rooqx Pay for now.

```text
Developer
   ↓
Rooqx Pay Signup/Login
   ↓
Rooqx Pay User
```

---

# 5. Future Rooqx Identity Linking

Even though Pay is standalone today, its user model should allow future connection to a shared Rooqx identity system.

Simple option:

```text
users

id
email
external_identity_id nullable
```

Today:

```text
external_identity_id = null
```

Future:

```text
Rooqx Core
core_usr_123

      ↓ linked to

Rooqx Pay
pay_usr_456
external_identity_id = core_usr_123
```

A more scalable future design can use:

```text
identity_links

id
pay_user_id
provider
external_user_id
created_at
```

Example:

```text
provider = "rooqx_core"
external_user_id = "core_usr_123"
```

This allows additional identity providers later without modifying the main user model.

---

# 6. Organizations

Organizations belong directly to Rooqx Pay.

Example:

```text
organizations

id
name
slug
owner_user_id
status
created_at
```

An organization represents a developer/company/team using Rooqx Pay.

Example:

```text
Acme Inc
   ↓
Rooqx Pay Organization
   ↓
Projects
```

---

# 7. Organization Membership

Users can belong to organizations.

```text
organization_members

organization_id
user_id
role
status
```

Example roles:

```text
OWNER
ADMIN
DEVELOPER
BILLING
VIEWER
```

This keeps authorization inside the Rooqx Pay domain.

---

# 8. Projects

Organizations can create projects.

```text
Organization
   ↓
Project A
Project B
Project C
```

A project can represent:

```text
application
website
SaaS product
mobile app
backend service
```

Example:

```text
project

id
organization_id
name
environment
status
```

Projects become an important tenant boundary for billing data.

---

# 9. API Keys

Rooqx Pay owns its API keys for now.

Example:

```text
api_keys

id
project_id
organization_id

key_prefix
key_hash

environment
scopes

created_by
last_used_at
expires_at
revoked_at
```

Never store the raw API key after creation.

Use:

```text
raw API key
   ↓
hash
   ↓
database
```

Developer flow:

```text
Developer Backend
      ↓
Rooqx Pay API Key
      ↓
Rooqx Pay
      ↓
Authenticate Key
      ↓
Resolve:
organization
project
scopes
      ↓
Billing operation
```

---

# 10. Authentication Boundary

Authentication should remain isolated from billing logic.

Use a normalized context:

```ts
IdentityContext {
  userId?: string;
  organizationId: string;
  projectId?: string;
  scopes: string[];
  requestId: string;
}
```

Today:

```text
Rooqx Pay JWT / API Key
        ↓
Authentication Layer
        ↓
IdentityContext
        ↓
Billing Services
```

Billing services should NOT care how authentication happened.

---

# 11. Why This Matters

This allows Rooqx Pay to change authentication later without rewriting:

```text
payments
subscriptions
invoices
usage
refunds
billing
```

Only the identity/authentication adapter needs to change.

---

# 12. Rooqx Pay's Billing Account

A billing account represents the entity whose Rooqx Pay service usage/subscription is being billed.

Usually:

```text
Organization
     ↓
BillingAccount
```

Example:

```text
billing_accounts

id
organization_id
status
currency
provider_customer_reference
created_at
```

From the billing account:

```text
BillingAccount
├── subscriptions
├── invoices
├── usage
├── payments
└── entitlements
```

---

# 13. Rooqx Pay Can Bill Rooqx Products Too

Rooqx Pay is not restricted to external developers.

Other Rooqx products can eventually consume Rooqx Pay exactly like external applications.

```text
Rooqx Product
      ↓
Rooqx Pay API
      ↓
plans
subscriptions
usage
invoices
payments
```

This makes Rooqx Pay the common billing engine without requiring shared databases.

---

# 14. Developers Keep Their Own Application Database

External developers keep ownership of:

```text
their users
their authentication
their application database
their product/business logic
```

Rooqx Pay does NOT connect directly to developer databases.

Architecture:

```text
Developer Backend
      │
      ├── Developer DB
      │
      └── Rooqx Pay API
```

Communication happens through:

```text
REST/API
SDKs
Webhooks
```

This avoids asking developers for database credentials and keeps Rooqx Pay database-agnostic.

---

# 15. Billing Data Owned By Rooqx Pay

Rooqx Pay owns:

```text
customers
billing_accounts
plans
prices
subscriptions
usage_records
invoices
invoice_items

payments
payment_events
provider_transactions

refunds
disputes
webhook_events
reconciliation
```

---

# 16. Plans and Prices

Developers can define billing products using Rooqx Pay.

Example:

```text
Plan: Pro

Prices:
₦10,000 / month

or

₦100 per unit
```

Recommended separation:

```text
Plan
   ↓
Price
```

Rather than storing pricing configuration directly inside the plan.

---

# 17. Subscriptions

Rooqx Pay owns subscription lifecycle.

Example:

```text
TRIALING
   ↓
ACTIVE
   ↓
PAST_DUE
   ↓
CANCELLED
```

Subscription records connect:

```text
Customer
Plan
Price
Billing Account
Usage
Invoices
Payments
```

---

# 18. Usage Billing

Rooqx Pay can eventually accept usage events.

Example:

```text
Developer Application
      ↓
usage event
      ↓
Rooqx Pay
      ↓
Usage Meter
      ↓
Invoice
```

Example:

```text
API calls = 10,532
Storage = 25GB
AI tokens = 3M
Messages = 50,000
```

Rooqx Pay calculates billing based on the configured pricing model.

---

# 19. Payment Provider Layer

Rooqx Pay owns payment provider integration.

```text
Rooqx Pay
   ↓
PaymentProvider
   ↓
PaystackProvider
   ↓
Paystack
```

Later:

```text
PaymentProvider
├── Paystack
├── Flutterwave
├── Stripe
└── Future Providers
```

The rest of the billing domain should not directly depend on Paystack.

---

# 20. Payment Identifiers

Rooqx Pay creates its own identifiers.

Example:

```text
payment.id
→ internal UUID / ULID

payment.reference
→ RqxPAY-<ULID>

provider_transaction_id
→ Paystack transaction ID

provider_reference
→ Paystack reference
```

When possible, Rooqx Pay's generated reference is passed to Paystack during initialization.

---

# 21. Payment Processing

Basic flow:

```text
Developer App
      ↓
Rooqx Pay
      ↓
Validate API key/context
      ↓
Billing/Payment Service
      ↓
Create Payment
      ↓
Paystack Provider
      ↓
Paystack
```

Webhooks:

```text
Paystack
   ↓
Rooqx Pay
   ↓
Verify Signature
   ↓
Persist Event
   ↓
Deduplicate
   ↓
Worker
   ↓
Verify Payment
   ↓
Atomic Payment Update
```

---

# 22. Request IDs

Request IDs are created at the first trusted entry point.

Currently:

```text
External Request
      ↓
Rooqx Pay
      ↓
generate requestId
```

Then the same ID is propagated through:

```text
controller
services
database operations
queue jobs
provider calls
logs
```

This allows complete request tracing.

---

# 23. Future Rooqx Core Gateway

Rooqx Pay should still be designed so that Rooqx Core can become an API gateway later.

Today:

```text
Developer
   ↓
Rooqx Pay
   ↓
Rooqx Pay Authentication
   ↓
IdentityContext
   ↓
Billing Logic
```

Future:

```text
Developer
   ↓
Rooqx Core Gateway
   ↓
Authentication
Authorization
Rate Limiting
      ↓
Signed Internal Context
      ↓
Rooqx Pay
      ↓
Verify Context
      ↓
IdentityContext
      ↓
SAME Billing Logic
```

---

# 24. Future Gateway Identity Context

Rooqx Core could eventually send:

```text
userId
organizationId
projectId
scopes
requestId
```

inside a signed internal credential.

Preferred architecture:

```text
Rooqx Core
   ↓
sign using private key

Rooqx Pay
   ↓
verify using public key
```

Rooqx Pay would not need direct access to the Core database.

---

# 25. Why Gateway Migration Should Be Low-Friction

Because billing services depend on:

```text
IdentityContext
```

rather than:

```text
local JWT implementation
local API key implementation
Core implementation
```

Today:

```text
Local API Key
      ↓
IdentityContext
```

Later:

```text
Core Signed Context
      ↓
IdentityContext
```

Everything underneath stays approximately the same:

```text
IdentityContext
      ↓
PaymentService
SubscriptionService
InvoiceService
UsageService
RefundService
```

So migration affects mostly the **authentication edge**, not the billing engine.

---

# 26. Rooqx Products Remain Independent

Rooqx products do not need to share:

```text
organizations
projects
teams
workspaces
domain data
```

Each product can maintain its own models.

Example:

```text
Rooqx Pay
├── Pay organizations
└── Pay projects

Marketing Product
├── Marketing organizations
└── Marketing workspaces
```

If shared Rooqx identity is introduced later, accounts can be linked.

---

# 27. Current Architecture

```text
                        ROOQX PAY

                    Public API Layer
                          ↓
                  Authentication Layer
                 JWT / API Key Verification
                          ↓
                    IdentityContext
                          ↓
              ┌───────────┼────────────┐
              ↓           ↓            ↓
          Payments   Subscriptions   Billing
              ↓           ↓            ↓
          Refunds       Usage        Invoices
              └───────────┼────────────┘
                          ↓
                   Rooqx Pay DB
                          ↓
                  Provider Layer
                          ↓
                       Paystack
```

---

# 28. Future Architecture

```text
                       INTERNET
                          ↓
                    ROOQX CORE
                     API GATEWAY
                          ↓
                Signed Identity Context
                          ↓
                     ROOQX PAY
                          ↓
                   IdentityContext
                          ↓
                    Billing Engine
                          ↓
                  Provider Layer
                          ↓
                       Paystack
```

Rooqx Pay can become private/internal later without rewriting its core billing logic.

---

# Final Architectural Decision

For now:

> **Rooqx Pay is a fully standalone product.**

It owns:

```text
users
authentication
organizations
projects
API keys
authorization
billing
payments
subscriptions
usage
invoices
refunds
reconciliation
```

It has:

> **its own dedicated database and does not access Rooqx Core's database.**

External developers:

> **keep their own users, application authentication and databases. They integrate with Rooqx Pay through APIs, SDKs and webhooks.**

Future:

> **Rooqx Core may become a shared identity system and/or API gateway.**

Rooqx Pay should therefore keep authentication isolated behind an `IdentityContext`, allowing:

```text
Standalone authentication today
          ↓
Core gateway authentication later
```

without rewriting the payment/billing domain.

This is the current architecture we are working from.
