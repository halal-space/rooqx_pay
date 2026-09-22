# Rooqx Pay

NestJS foundation for the branded payment gateway described in the audited architecture.

## Setup

```bash
pnpm install
cp .env.example .env
pnpm start:dev
```

The API uses the global prefix `/api`.

## Configuration safety

`PAYSTACK_MODE` selects one credential pair. Test mode reads only `PAYSTACK_TEST_*`; live mode reads only `PAYSTACK_LIVE_*`. Startup validation rejects mismatched key prefixes, missing active credentials, non-HTTPS provider URLs, and production configured with test mode.

Never commit `.env` or expose secret keys to browser/mobile clients. Production secrets should be injected by a secret manager.

## Module boundary

Business services must inject `PAYMENT_PROVIDER`, not `PaystackProvider`. The provider-neutral contract works in integer minor units and keeps Paystack-specific request/response shapes inside the adapter.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
