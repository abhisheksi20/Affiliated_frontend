# Affiliate operations dashboard

Next.js dashboard for the affiliate team and finance. It talks to the Express API. It does not calculate commissions or mark a payout as paid on its own.

## Setup

1. Start the backend and seed it.
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_API_BASE_URL` to the API origin, for local development `http://localhost:4000`.
4. Install and run:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

Staff sign-in after seeding:

| Email | Role |
| --- | --- |
| manager@demo.test | Affiliate manager |
| finance@demo.test | Finance |
| admin@demo.test | Admin |

The password is the backend `SEED_PASSWORD` (`DemoPass123!` in the backend example).

Affiliate accounts are rejected on this dashboard. They belong in the mobile app.

## What this version includes

- Overview counts from the API
- Affiliate list, search, and detail
- Referral list
- Commission approval and rejection, with a required reason
- Simulated payout of selected approved commissions, with confirmation
- Role-based navigation. Finance records payouts. Managers release commissions. Only an admin can open Users and create accounts. The new password is shown once so it can be sent by email.

The access token is kept in `sessionStorage` so a refresh during a demo keeps the session. That is weaker than an HTTP-only cookie. Do not use this storage choice for a production deployment.

A public checkout page lives at `/r/[code]`. Opening a copied referral link shows the server-priced demo product. Completing the form calls `POST /api/v1/demo/orders`, which records one pending commission. The link host comes from `REFERRAL_BASE_URL`.

## Checks

```bash
npm run lint
npx tsc --noEmit
```
