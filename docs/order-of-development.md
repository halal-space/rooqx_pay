Phase What to build Why
1 Foundation: DB, config, domain contracts, tenant IDs Prevents expensive schema changes
2 Payment provider + payment records Establishes the money movement foundation
3 Webhooks, idempotency, atomic updates, reconciliation Makes payment processing reliable
4 Minimal identity, organizations, projects and API keys Establishes secure tenant access
5 Developer Billing: customers, plans, prices Defines whom developers bill and how
6 Subscriptions, invoices, usage and entitlements Delivers the core billing product
7 Platform Billing: Rooqx Pay's own plans, usage, subscriptions Monetizes the platform
8 Refunds, disputes, observability and production hardening Completes essential operational controls
Phases are ordered by dependency, not necessarily one phase per day. Refund and dispute handling should be included before general production availability, even if their complete feature set comes later.
