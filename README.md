# Banking Platform Frontend

React 19 + TypeScript + Vite client for the Banking & Financial Management Platform.

## Try the demo

**Live demo:** https://fintech-portfolio-demo.onrender.com

**On a phone:** the same link can be installed as an app (PWA). See [Install on a phone](#install-on-a-phone-pwa).

**Android app (APK):** [download bank-demo.apk](https://fintech-portfolio-demo.onrender.com/downloads/bank-demo.apk)

The free host sleeps when idle, so the first visit can take about a minute to load.

On the sign-in page, click a role under **Explore the demo**, or type an email and the password below.

**Password for every demo account:** `Demo-Visitor-2026`

| Role | Email | What to look at |
|---|---|---|
| Customer | `ayesha@demo.example` | Accounts, transfers, withdrawals, currency exchange |
| Customer | `tanvir@demo.example` | Second customer, to send money between |
| Customer | `nusrat@demo.example` | Third customer |
| Admin | `admin1@demo.example` | Approvals, users, currencies, exchange rates |
| Admin | `admin2@demo.example` | Second admin; approves the Super Admin's change requests |
| Super Admin | `superadmin@demo.example` | Approves the admins' change requests and large held transfers; manages staff |
| Risk Analyst | `analyst1@demo.example` | Fraud alerts, cases, held transfers |
| Risk Analyst | `analyst2@demo.example` | Second analyst |
| Support | `support1@demo.example` | Customer assistance |
| Support | `support2@demo.example` | Second support agent |
| Auditor | `auditor1@demo.example` | Read-only records and audit log |
| Auditor | `auditor2@demo.example` | Second auditor |

Staff sign-in and money movements ask for a 6-digit code (customers can turn it on for sign-in too). For demo accounts it is not emailed: open **Demo inbox** at the bottom right and copy it from there.

New here? Follow the [guided tour](#guided-tour-for-recruiters-and-reviewers-about-15-minutes) below.

Something to try: send money between two customers, then sign in as a Risk Analyst or Admin and review the held transfers.

Deposits work with a built-in payment simulator: choose bKash, Nagad, Rocket, card or Wise, then press **Simulate success**.

Try anything, including staff and currency changes. **Reset demo** at the top restores the sample data; it also happens after 30 minutes without changes.

These are public demo accounts with no real money. Please do not enter real personal information.

## Signing in with a passkey

A passkey lets you sign in with your fingerprint, your face or your device PIN instead of typing a password. There is no password to type, no code to copy, and nothing a fake website could steal.

### What a passkey is

When you add a passkey, your device (phone, laptop or security key) makes a pair of keys:

- a **private key** that never leaves your device, locked behind your fingerprint, face or PIN;
- a **public key** that is saved on our server.

When you sign in, the server sends a random challenge. Your device signs it with the private key after you touch the sensor or enter the PIN, and the server checks the signature with the public key. The private key is never sent anywhere, so there is nothing on the server worth stealing.

A passkey is tied to the website it was made for. A look-alike phishing page cannot use it, because the browser refuses to offer the passkey on any other address.

### Why it is safer than a password or a one-time code

| | Password | Emailed or SMS code | Passkey |
|---|---|---|---|
| Can be guessed or reused from another leaked site | Yes | No | No |
| Can be read out to a scam caller | Yes | Yes | No |
| Works on a fake look-alike website | Yes | Yes | No |
| Needs typing | Yes | Yes | No (touch or glance) |
| A server leak exposes it | A hash of it | No | No (only the public key) |

In the December 2026 attacks on banks in Bangladesh, money was taken from customers who had shared their one-time codes with scammers. A passkey cannot be shared that way.

### Step 1: add a passkey (once per device)

You must be signed in first. A passkey cannot be made from the sign-in page.

1. Sign in the normal way, for example click **Ayesha** under **Explore the demo**.
2. Open **Profile & Settings** in the left menu.
3. Scroll to **Passkeys**.
4. Optionally type a name, such as `My laptop`.
5. Type your current password. For demo accounts it is `Demo-Visitor-2026`. This proves that the person adding the passkey owns the account.
6. Click **Add a passkey**.
7. Your device asks you to confirm: Windows Hello (fingerprint, face or PIN), Touch ID on a Mac, or your phone's screen lock. On a computer without these, choose the option to use a phone (the wording differs by browser) and scan the QR code with your phone.
8. The passkey now appears in the list.

### Step 2: sign in with the passkey

1. Sign out.
2. On the sign-in page, click **Sign in with a passkey**. You do not need to type your email.
3. Your device shows the passkeys it has for this site. Pick one and confirm with your fingerprint, face or PIN.
4. You are signed in. Staff accounts skip the emailed sign-in code, because a passkey already proves both "something you have" (the device) and "something you are or know" (fingerprint or PIN).

### If it does not work

- **"This passkey is no longer saved on this site"**: the demo was reset. **Reset demo**, or 30 minutes without changes, wipes all sample data, passkeys included, but your device still remembers the old passkey. Sign in with the demo button, then add the passkey again (Step 1). Browsers that support it remove the old passkey from the device automatically.
- **Your device says there are no passkeys for this site**: you have not added one yet on this device, or you added it on another address. A passkey made on `localhost` does not work on the live site, and the other way round.
- **"This browser does not support passkeys"**: use a recent Chrome, Edge, Safari or Firefox.
- **The window closed or you pressed Cancel**: nothing was saved. Click the button again.
- You can have up to 10 passkeys per account and remove any of them in **Profile & Settings**.

## Guided tour for recruiters and reviewers (about 15 minutes)

You need nothing but a browser. Everything below happens on the live demo with test money.

**Before you start**

- Open https://fintech-portfolio-demo.onrender.com. The site, the API and the fraud model run on free servers that sleep when idle, so the first page can take about a minute. After that it is quick.
- Sign in with the role buttons under **Explore the demo** on the sign-in page. To switch role, sign out from the menu at the top right and pick another one.
- When the site asks for a 6-digit code, open **Demo inbox** at the bottom right and copy it from there. Demo codes are never emailed.
- The **বাংলা / English** button at the top switches the whole site between Bengali and English.
- **Reset demo** at the top puts the sample data back. It also happens by itself after 30 minutes without changes, so feel free to try anything.

### 1. Customer: Ayesha (about 4 minutes)

1. **Dashboard and Accounts:** balances in BDT and USD and recent activity.
2. **Deposit:** choose bKash, enter 1,000, confirm, then open the deposit and press **Simulate success**. The status becomes Settled and the balance goes up only then.
3. **Transfer:** send 250 BDT to Tanvir. It completes at once.
4. **Transfer again:** send 35,000 BDT to Nusrat. The risk rules hold it for review ("No money has been moved"). You will release it as an admin in step 3.
5. **Withdrawal:** request 1,500 BDT. Press **Send OTP**, copy the code from the demo inbox, then submit. It waits for an admin.
6. **Currency exchange:** exchange 20 USD to BDT at the live rate. Larger amounts need an **FX approval request**; send one for 50,000 BDT (purpose: Travel).
7. **Profile & settings:** the shared demo password cannot be changed, but you can turn on **sign-in codes (two-step sign-in)**. Sign out and back in to see the extra step, then turn it off again.
8. **Passkeys:** on the same page press **Add a passkey** (current password: the demo password) and confirm with Windows Hello, Touch ID, your phone or a security key. Sign out, then press **Sign in with a passkey** on the sign-in page: no password and no code. It works for staff accounts too.
9. **Signed-in devices:** the list shows each browser where you are signed in, with **This device** marked. Sign in from a second browser and sign it out from here: it is signed out at once, and a "Sign-in from a new device" email appears in the demo inbox. On the shared demo accounts you see only your own browser's sign-ins.

### 2. Risk Analyst: Analyst One (about 3 minutes)

1. **Fraud Alerts:** the 35,000 transfer raised an alert with its risk factors and score.
2. Press **Start a case**: assign it to yourself, set it to Investigating, add a note and a piece of evidence.
3. In the case press **Request freeze** on the sender's account. Nothing is frozen yet: an admin has to approve it.

### 3. Admin: Admin One (about 4 minutes)

1. **Risk Reviews:** the held 35,000 transfer shows the rules' reasons and, next to them, the **fraud model's score** (for comparison only). Press **Release** and confirm. Transfers of 40,000 BDT and more say "Needs super admin approval".
2. **Withdrawals:** approve Ayesha's 1,500, then mark it as paid.
3. **FX Approvals:** approve the 50,000 BDT request.
4. **Exchange Rates:** propose a new rate, for example EUR 131.75. It waits for a second person.
5. **Users & Status:** choose a customer, request **Blocked** and write a reason. Nothing changes yet: it goes to **Change Approvals**.

### 4. Super Admin (about 2 minutes)

1. **Change Approvals:** approve Admin One's block request and the new exchange rate. The block now takes effect, and the reason is kept in the audit log.
2. **Risk Reviews:** decide the 40,000 BDT transfer that only a super admin may decide.
3. **Staff Management:** change a staff member's role. The owner's real email is masked for demo visitors.
4. Unblock the customer again the same way (Admin Two can approve a Super Admin's request).

### 5. Support and Auditor (about 2 minutes)

1. **Support One → Customer Search:** find "Ayesha" by name, email or account number, open her transactions and **Record Help**. Forms find customers by name, email, phone or account number, so no internal ids are needed.
2. As Support, open an admin address such as `/admin/users`: it shows **Access restricted**, and the API refuses it as well.
3. **Auditor One:** every page is read only. Open **Audit Logs** to see who did what, including the actions above, and download them with **Export CSV**.

### 6. The fraud model (1 minute)

Sign in as an admin and open **Fraud Models**. A pre-trained model scores every outgoing transfer and withdrawal in **shadow mode**: it never holds money or contacts a customer. The page shows the scores, how often the model and the rules agree, and the cases where they disagree.

### What this shows technically

- **Money is handled safely:** a ledger, balance locks, idempotency keys, and database constraints against negative balances.
- **Two-person approval** for exchange rates, reserves, currency changes, model deployment and blocking or unblocking users.
- **Role-based access checked on the server**, with every staff read of customer data written to the audit log.
- **A risk engine** that holds suspicious transfers, alongside a **machine learning model** in shadow mode, so both can be compared before trusting the model.
- **Security:** passkeys (WebAuthn, phishing resistant), sign-in codes for staff (optional for customers), a list of signed-in devices with instant sign-out, new-device emails, password change that signs out every device, rate limiting and token revocation.
- **Tests:** more than 1,550 automated backend tests run against a real PostgreSQL and Redis.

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

## Features in the interface

- One app for six roles (Customer, Support, Auditor, Risk Analyst, Admin, Super Admin); each sees only its own menu, and the API checks every request again.
- Full Bengali / English switch (`src/i18n`): the pages are written in English and `bn.json` holds the Bengali text.
- Profile page with password change, optional sign-in codes (two-step sign-in), passkeys and a signed-in devices list (`src/features/account/SecuritySettings.tsx`).
- "Sign in with a passkey" on the sign-in page (`@simplewebauthn/browser`). The app keeps a random device id in the browser and sends it as `X-Device-Id`, so the server can tell a known device from a new one.
- Staff forms find customers, accounts and saved recipients by name, email, phone or account number (`src/components/staff/CustomerPicker.tsx`) instead of asking for internal ids.
- Blocking a user asks for a reason and goes to Change Approvals for a second admin.
- Risk Reviews show the fraud model's shadow score next to the rules.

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

## Install on a phone (PWA)

The site can be installed like an app. On Android (Chrome), tap **Install app** on the sign-in page or use the browser menu. On iPhone (Safari), tap **Share**, then **Add to Home Screen**.

The service worker (`public/sw.js`) caches only the built static files and an offline page. API answers and account data are never cached.

## Android app (APK)

The APK is a Trusted Web Activity: it shows the live site full screen using the phone's browser, so it has the same features and needs an internet connection. The source is in `android/`.

`.github/workflows/android-apk.yml` builds it and puts the unsigned APK on the `apk-build` branch. It is then signed outside GitHub (`zipalign`, then `apksigner`) and saved as `public/downloads/bank-demo.apk`. The signing key is not in this repository. Its fingerprint is listed in `public/.well-known/assetlinks.json`.
