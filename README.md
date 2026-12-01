# Yemi Oduonikosi website
Pages: index, ago, pms, npg, realestate, politics, booking, cars, admin (.html).
## Run
1. `npm install`, copy `.env.example` to `.env` and fill it (export the vars or use `node --env-file=.env server.js`).
2. `node server.js`, open http://localhost:3000, admin at /admin.html.
3. In admin > Settings set the WhatsApp number, email, booking fee and your Paystack PUBLIC key (pk_...).
Without the server the site runs in demo mode (data stays in one browser, no emails, no withdrawals).
## Paystack notes
- Secret key stays in server env only. Bookings are verified server-side before the wallet is credited.
- Withdrawals use Paystack Transfers: your Paystack balance must be funded, and OTP confirmation for transfers may need disabling in Paystack settings.
