# SecureBank — Digital Banking Frontend (Nuxt 4)

A modern Philippine digital banking web and mobile application built with **Nuxt 4**, **Vue 3**, **Pinia**, **Tailwind CSS**, and **Decimal.js** for exact financial arithmetic, with full light and dark mode support.

---

## Core Banking Policies & Features

- **Minimum Maintaining Balance (`₱500.00`)**: Enforced across all outgoing flows (fund transfers, QR payments, cash withdrawals, bills payment, and mobile load purchases) with clear policy error messages.
- **4.0% p.a. Daily Interest Crediting**: Computes daily interest as `(Balance × 0.04) ÷ 365` for eligible accounts (`>= ₱500.00`), credits directly to the balance, and logs a `"Daily Interest Credit"` transaction (with a live **Simulate 1 Day Interest** demo button on Web & Mobile).
- **Merchant-Only QR Cashback (`2%`)**: Merchant QR payments automatically credit `2%` cashback back to the balance and log a separate `"Merchant QR Cashback (2%)"` ledger entry; Personal peer-to-peer QR transfers apply `0%` cashback.
- **Account Opening Policy & KYC (`/register`)**: Enforces `18+` age verification via Date of Birth, government ID selection (`National ID`, `Driver's License`, `Passport`, `Student/UMID`) + reference number, maintaining balance/interest disclosure, terms modal, and mandatory consent.
- **Debit Card Management (`/dashboard`, `/mobile/cards`)**: Multi-card support (`Virtual` & `Physical`), mask/reveal card number & CVV, one-click copy, freeze/unfreeze with payment blocking, new card issuance modal, physical card activation, and live-editable daily Online & ATM spending limits.
- **Mobile Floating Action Hub (`/mobile`)**: Center floating action button expanding into a 6-action overlay (**Cash In**, **Send Money**, **Pay with QR**, **Withdraw**, **Pay Bills** for PH billers, and **Buy Load** for Globe/Smart/DITO).
- **Admin Console (`/admin`)**: Pinia + REST API-backed customer oversight, freeze/unfreeze controls, KYC verification queue, loan/limit approvals, live policy rate monitors, and a real-time security & transaction audit log.

---

## Application Routes

| Route | Description |
| :--- | :--- |
| `/` | Public SecureBank landing page with live rewards estimator, app showcase, and policy overview |
| `/login` | Web portal authentication |
| `/register` | Account opening flow with 18+ KYC and policy consent |
| `/dashboard` | Desktop banking portal (balance, interest demo, QR Pay, transfers, cards, history, loans) |
| `/mobile` | Mobile banking app shell with sliding tabs (`/mobile`, `/mobile/cards`, `/mobile/loans`) and floating action hub |
| `/admin` | Admin oversight console (KYC queue, approvals, customer freeze/unfreeze, audit logs) |

---

## Mock REST API (`server/api/`) — Backend Handoff Contract

All Pinia store actions in `stores/accountStore.js` hydrate on mount and sync via `$fetch` to Nitro server routes backed by `server/utils/bankDb.js`:

- `GET /api/account` — User profile, account balance, loan summary, KYC status, and policy rates
- `POST /api/auth/login` — Authenticate user session
- `POST /api/auth/register` — Register user, store KYC metadata, and queue KYC verification
- `GET /api/transactions` — Fetch account balance and transaction ledger
- `POST /api/transactions` — Execute `deposit`, `transfer`, `daily_interest`, `qr_payment`, `withdraw`, `pay_bill`, or `buy_load` (returns HTTP `400` on policy violations)
- `GET /api/cards` / `POST /api/cards` — List or issue Virtual/Physical debit cards
- `PATCH /api/cards/:id` — Card actions: `toggle_freeze`, `activate`, `update_limits`, `pay`
- `GET /api/admin` / `POST /api/admin/action` — Admin data and actions (`toggle_customer_status`, `resolve_kyc`, `resolve_approval`, `run_interest_batch`)

---

## Team & Contributors

- **Liam Salcedo** (`@LemonTheGoat`) — Frontend Lead & Architecture
- **Xian Mernilo** — Frontend Partner

---

## Setup & Scripts

Install dependencies:

```bash
npm install
```

Start the development server on `http://localhost:3000`:

```bash
npm run dev
```

Build and preview for production:

```bash
npm run build
npm run preview
```
