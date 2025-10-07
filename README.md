# Mutual Fund Explorer - Backend (Next.js App Router)

A comprehensive backend API for mutual fund data and financial calculations, built with Next.js App Router and MongoDB.

## ✨ Key Features

- Real-time mutual fund data from [MF API](https://api.mfapi.in/mf)
- Advanced financial calculators (SIP, Lumpsum, SWP, etc.)
- Portfolio management with P&L tracking
- Authentication & authorization
- Performance analytics and comparisons

## 🚀 API Endpoints

### Fund Data

- `GET /api/funds` - List all mutual funds
- `GET /api/funds/[code]` - Get fund details by scheme code
- `GET /api/funds/compare?codes=code1,code2&years=3` - Compare multiple funds

### Financial Calculators

#### 1. SIP Calculator
- **Endpoint**: `GET /api/calculators/sip`
- **Parameters**:
  - `amount` (required): Monthly investment amount
  - `years` or `months` (required): Investment duration
  - `rate`: Expected annual return rate (default: 12)
  - `precision`: Decimal places for rounding (default: 2)
- **Example**: `/api/calculators/sip?amount=10000&years=10&rate=12`

#### 2. Step-up SIP Calculator
- **Endpoint**: `GET /api/calculators/stepup-sip`
- **Parameters**:
  - `initial` (required): Initial investment amount
  - `stepup_percent` (required): Annual step-up percentage
  - `years` or `months` (required): Investment duration
  - `rate`: Expected annual return rate (default: 12)
  - `precision`: Decimal places for rounding (default: 2)
- **Example**: `/api/calculators/stepup-sip?initial=10000&stepup_percent=10&years=10`

#### 3. Lumpsum Calculator
- **Endpoint**: `GET /api/calculators/lumpsum`
- **Parameters**:
  - `amount` (required): Initial investment amount
  - `years` or `months` (required): Investment duration
  - `rate`: Expected annual return rate (default: 12)
  - `compounding`: 'yearly' or 'monthly' (default: 'yearly')
  - `precision`: Decimal places for rounding (default: 2)
- **Example**: `/api/calculators/lumpsum?amount=100000&years=5&rate=12&compounding=monthly`

#### 4. SWP (Systematic Withdrawal Plan) Calculator
- **Endpoint**: `GET /api/calculators/swp`
- **Parameters**:
  - `initial` (required): Initial investment amount
  - `withdrawal` (required): Monthly withdrawal amount
  - `years` or `months` (required): Withdrawal duration
  - `rate`: Expected annual return rate (default: 8)
  - `precision`: Decimal places for rounding (default: 2)
- **Example**: `/api/calculators/swp?initial=1000000&withdrawal=10000&years=10`

#### 5. Step-up SWP Calculator
- **Endpoint**: `GET /api/calculators/stepup-swp`
- **Parameters**:
  - `initial` (required): Initial investment amount
  - `initialWithdrawal` (required): Initial monthly withdrawal amount
  - `stepup_percent`: Annual step-up percentage for withdrawals (default: 0)
  - `stepup_interval_months`: Months between step-ups (default: 12)
  - `years` or `months` (required): Withdrawal duration
  - `rate`: Expected annual return rate (default: 8)
  - `precision`: Decimal places for rounding (default: 2)
- **Example**: `/api/calculators/stepup-swp?initial=1000000&initialWithdrawal=10000&stepup_percent=5&years=20`

#### 6. Alpha-Beta Calculator
- **Endpoint**: `GET /api/calculators/alpha-beta`
- **Parameters**:
  - `fund` (required): Scheme code of the fund
  - `bench` (required): Scheme code of the benchmark
  - `years`: Analysis period in years (default: 3)
- **Example**: `/api/calculators/alpha-beta?fund=101206&bench=120716`

### Portfolio Management (Requires Authentication)

#### Authentication
- `POST /api/auth/register` - Register new user
  - Body: `{ name, email, password }`
- `POST /api/auth/login` - Login
  - Body: `{ email, password }`

#### Portfolio Operations
- `GET /api/portfolio/list` - List user's portfolios
- `GET /api/portfolio/[id]` - Get portfolio details
- `POST /api/portfolio` - Create new portfolio
- `POST /api/portfolio/[id]/holdings` - Update portfolio holdings
- `POST /api/portfolio/[id]/transaction` - Record BUY/SELL transaction
- `GET /api/portfolio/[id]/pnl` - Get P&L for portfolio
- `GET /api/portfolio/alerts` - Check for price alerts

## 🛠️ Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create `.env.local` file:
   ```
   MONGODB_URI=your_mongodb_connection_string
   JWT_SECRET=your_jwt_secret
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```

## 📊 Response Format

All API responses follow a standard format:

```json
{
  "success": true,
  "data": {},
  "error": null,
  "details": null
}
```

## 🧪 Testing

Run tests:
```bash
# Run all tests
npm test

# Run specific test
npm run test:sip
npm run test:stepup-sip
npm run test:lumpsum
npm run test:swp
npm run test:stepup-swp
```

## 📝 License

MIT

