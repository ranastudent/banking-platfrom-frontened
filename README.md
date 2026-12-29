# Banking Platform Frontend

React 19 + TypeScript + Vite client for the Banking & Financial Management Platform.

## Try the demo

**Live demo:** https://banking-platform-jm85.onrender.com

The free host sleeps when idle, so the first visit can take about a minute to load.

On the sign-in page, click a role under **Explore the demo**, or type an email and the password below.

**Password for every demo account:** `Demo-Visitor-2026`

| Role | Email | What to look at |
|---|---|---|
| Customer | `ayesha@demo.example` | Accounts, transfers, withdrawals, currency exchange |
| Customer | `tanvir@demo.example` | Second customer, to send money between |
| Customer | `nusrat@demo.example` | Third customer |
| Admin | `admin1@demo.example` | Approvals, users, currencies, exchange rates |
| Admin | `admin2@demo.example` | Second approver for two-person approvals |
| Super Admin | `superadmin@demo.example` | Highest approval level, staff overview |
| Risk Analyst | `analyst1@demo.example` | Fraud alerts, cases, held transfers |
| Risk Analyst | `analyst2@demo.example` | Second analyst |
| Support | `support1@demo.example` | Customer assistance |
| Support | `support2@demo.example` | Second support agent |
| Auditor | `auditor1@demo.example` | Read-only records and audit log |
| Auditor | `auditor2@demo.example` | Second auditor |

Staff sign-in and money movements ask for a 6-digit code. For demo accounts it is not emailed: open **Demo inbox** at the bottom right and copy it from there.

Something to try: send money between two customers, then sign in as a Risk Analyst or Admin and review the held transfers.

Deposits work with a built-in payment simulator: choose bKash, Nagad, Rocket, card or Wise, then press **Simulate success**.

Try anything, including staff and currency changes. **Reset demo** at the top restores the sample data; it also happens after 30 minutes without changes.

These are public demo accounts with no real money. Please do not enter real personal information.

## Requirements
- Node.js 22+
- npm 10+

## Setup (Windows PowerShell)
```powershell
npm ci
Copy-Item .env.example .env
npm run typecheck
npm run build
npm run dev
```

Configure `.env` with the backend **origin only**:
```env
VITE_API_BASE_URL=http://localhost:5000
```
The shared API client appends `/api/v1`. Do not add `/api/v1` to this variable. Keep `.env`, `.env.e2e`, credentials, and tokens local; only `.env.example` belongs in Git.

## API integration
- API calls use the shared Axios client in `src/lib/api/apiClient.ts`.
- Authenticated requests attach the access token; refresh-token rotation is centralized.
- Feature API modules live beside their domain's types and pages.
- Deposit providers are loaded from `GET /api/v1/deposits/methods`; the UI renders backend-provided methods and availability. Stripe appears as a card method when the backend reports it enabled.
- Stripe uses hosted Checkout. The frontend must never collect or store raw card numbers/CVC. After creating a deposit, open the deposit details and follow the verified `paymentUrl` over HTTPS.
- A pending deposit is not a credited balance. The backend settles it only after verified provider status and ledger accounting.
- Mock/simulator payments are virtual only and must never be represented as real payment.

## Useful docs
- `BACKEND_INTEGRATION_GUIDE.md` — backend/frontend contract and environment setup.
- `PHASE36-API-CONTRACT-MAP.md` — route mapping and previously audited contracts.
- `DEPOSIT_FRONTEND_IMPLEMENTATION.md` — deposit flow implementation notes.
