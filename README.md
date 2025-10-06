# Mutual Fund Explorer - Backend (Next.js App Router)
This project provides backend API routes to interact with https://api.mfapi.in/mf for mutual fund data.
Routes implemented (serverless / Next.js app router):
- GET /api/funds -> returns cached list of funds from upstream API
- GET /api/funds/[code] -> returns fund details for a given scheme code
- GET /api/calculators/sip -> SIP calculation (query params: amount, years, months, rate)
- GET /api/calculators/stepup-sip -> Step-up SIP calculation (basic)
- GET /api/portfolio/dummy -> returns a dummy portfolio (example)
See code in app/api.


Additional endpoints added:
- /api/calculators/swp
- /api/calculators/stepup-swp
- /api/calculators/lumpsum
- /api/calculators/rolling?code=...&months=...
- /api/calculators/individual-sip?codes=code1,code2&amounts=1000,2000&months=12
- /api/calculators/alpha-beta?fund=code&bench=benchmarkcode
- /api/funds/compare?codes=code1,code2&years=3
- /api/portfolio/alerts (POST to save portfolio JSON, GET to check >2% fall alerts)


## Auth & MongoDB

Endpoints:
- POST /api/auth/register { name, email, password } -> returns token
- POST /api/auth/login { email, password } -> returns token
- POST /api/portfolio (Bearer token) -> create portfolio
- GET /api/portfolio/list (Bearer token) -> list user's portfolios
- GET /api/portfolio/[id] (Bearer token) -> get portfolio
- GET /api/portfolio/alerts (Bearer token) -> check >2% fall alerts

Setup:
- Create a `.env.local` in `next-app/` with:
```
MONGODB_URI=your_mongo_connection_string
JWT_SECRET=some_long_secret
```
- Then `npm install` and `npm run dev`.

Note: portfolio data is stored in MongoDB via mongoose. JWT is used for auth.


## Portfolio Transactions and P&L

- POST /api/portfolio/{id}/holdings (auth) -> replace holdings array for portfolio
  - body: { holdings: [{ code, units, avgCost }] }
- POST /api/portfolio/{id}/transaction (auth) -> record BUY/SELL transaction
  - body: { type: 'BUY'|'SELL', code, units, price(optional) }
- GET /api/portfolio/{id}/pnl (auth) -> returns per-holding and total unrealized P&L using latest NAVs

Behavior:
- BUY: adds units, updates avgCost (weighted average), stores transaction
- SELL: reduces units (fails if insufficient units), stores transaction
- P&L: uses holding.avgCost * units as invested amount and latest NAV for current value

