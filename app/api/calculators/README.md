# Mutual Fund Calculator API

This API provides various financial calculators for mutual fund investments. All endpoints return JSON responses with a consistent structure.

## Base URL

```
/api/calculators
```

## Response Format

All successful responses follow this format:

```json
{
  "success": true,
  "data": { /* response data */ },
  "meta": { /* metadata */ }
}
```

Error responses include an `error` field and optionally a `details` array:

```json
{
  "success": false,
  "error": "Error message",
  "details": ["Additional error details"]
}
```

## Endpoints

### 1. Lumpsum Calculator

Calculate the future value of a one-time investment.

- **Endpoint:** `GET /api/calculators/lumpsum`
- **Query Parameters:**
  - `principal`: (required) Initial investment amount (positive number)
  - `years`: (optional) Investment period in years (default: 1, max: 100)
  - `rate`: (optional) Expected annual return rate in percentage (default: 12, min: 0.1, max: 100)
  - `compounding`: (optional) Compounding frequency - 'yearly' or 'monthly' (default: 'yearly')

**Example Request:**
```
GET /api/calculators/lumpsum?principal=100000&years=10&rate=12&compounding=monthly
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "investedAmount": 100000,
    "maturityAmount": 330038.69,
    "totalGain": 230038.69,
    "absoluteReturn": 230.04,
    "cagr": 12.68,
    "duration": {
      "years": 10,
      "months": 0
    }
  },
  "meta": {
    "rate": 12,
    "compounding": "monthly",
    "calculationDate": "2023-04-01"
  }
}
```

### 2. SIP (Systematic Investment Plan) Calculator

Calculate the future value of regular monthly investments.

- **Endpoint:** `GET /api/calculators/sip`
- **Query Parameters:**
  - `amount`: (required) Monthly investment amount (positive number)
  - `years`: (optional) Investment period in years (default: 5, min: 1, max: 50)
  - `rate`: (optional) Expected annual return rate in percentage (default: 12, min: 0.1, max: 100)

**Example Request:**
```
GET /api/calculators/sip?amount=10000&years=10&rate=12
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "maturityAmount": 2323390.81,
    "totalInvested": 1200000,
    "totalGain": 1123390.81,
    "absoluteReturn": 93.62,
    "cagr": 12.0,
    "duration": {
      "years": 10,
      "months": 120
    },
    "yearlyBreakdown": [
      /* Year-by-year investment and return details */
    ]
  },
  "meta": {
    "monthlyInvestment": 10000,
    "expectedReturnRate": 12,
    "calculationDate": "2023-04-01"
  }
}
```

### 3. Step-up SIP Calculator

Calculate the future value of monthly investments that increase annually by a fixed percentage.

- **Endpoint:** `GET /api/calculators/stepup-sip`
- **Query Parameters:**
  - `amount`: (required) Initial monthly investment amount (positive number)
  - `years`: (optional) Investment period in years (default: 10, min: 1, max: 50)
  - `rate`: (optional) Expected annual return rate in percentage (default: 12, min: 0.1, max: 100)
  - `stepUpPercent`: (optional) Annual step-up percentage (default: 10, min: 0, max: 100)

**Example Request:**
```
GET /api/calculators/stepup-sip?amount=5000&years=15&rate=12&stepUpPercent=10
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "maturityAmount": 3465721.55,
    "totalInvested": 1585644.34,
    "totalGain": 1880077.21,
    "absoluteReturn": 118.57,
    "cagr": 12.0,
    "duration": {
      "years": 15,
      "months": 180
    },
    "yearlyBreakdown": [
      /* Year-by-year investment and return details */
    ]
  },
  "meta": {
    "initialMonthlyInvestment": 5000,
    "finalMonthlyInvestment": 17379.75,
    "stepUpPercent": 10,
    "expectedReturnRate": 12,
    "calculationDate": "2023-04-01"
  }
}
```

### 4. SWP (Systematic Withdrawal Plan) Calculator

Calculate the sustainability of regular monthly withdrawals from an investment with early exhaustion detection.

- **Endpoint:** `GET /api/calculators/swp`
- **Query Parameters:**
  - `initial` or `pv`: (required) Initial investment amount (positive number)
  - `withdrawal` or `w`: (required) Initial monthly withdrawal amount (positive number)
  - `years`: (optional) Withdrawal period in years (mutually exclusive with `months`)
  - `months`: (optional) Withdrawal period in months (mutually exclusive with `years`)
  - `rate`: (optional) Expected annual return rate in percentage (default: 0, min: -100, max: 100)
  - `precision`: (optional) Number of decimal places to round amounts (default: 2, min: 0, max: 10)
  - `startDate`: (optional) Start date in YYYY-MM-DD or DD-MM-YYYY format (default: today)
  - `stepup_percent`: (optional) Annual step-up percentage (default: 0, min: 0, max: 100)
  - `stepup_interval_months`: (optional) Months between step-ups (default: 12, min: 1)

**Example Request:**
```
GET /api/calculators/swp?initial=1000000&withdrawal=5000&years=30&rate=6&stepup_percent=5
```

**Example Success Response (not exhausted):**
```json
{
  "success": true,
  "data": {
    "initial": 1000000,
    "withdrawal": 5000,
    "finalWithdrawal": 5000,
    "rate": 6,
    "monthsRequested": 360,
    "monthsSurvived": 360,
    "exhausted": false,
    "exhaustedDate": null,
    "balanceAtEnd": 1250000.25,
    "totalWithdrawn": 1800000,
    "totalInterest": 2050000.25,
    "yearlySummary": [
      {
        "year": 1,
        "startBalance": 1000000,
        "endBalance": 1010000,
        "totalWithdrawn": 60000,
        "interestEarned": 60000,
        "withdrawalRate": 6.0
      },
      /* More years... */
    ],
    "schedule": [
      /* Monthly data for up to 120 months */
    ],
    "scheduleTruncated": true,
    "message": "Survived requested 360 months; ending balance 1250000.25"
  }
}
```

**Example Early Exhaustion Response:**
```json
{
  "success": true,
  "data": {
    "initial": 500000,
    "withdrawal": 10000,
    "finalWithdrawal": 10000,
    "rate": 4,
    "monthsRequested": 120,
    "monthsSurvived": 65,
    "exhausted": true,
    "exhaustedDate": "2028-08-01",
    "balanceAtEnd": 0,
    "totalWithdrawn": 650000,
    "totalInterest": 150000,
    "yearlySummary": [
      /* Yearly summary until exhaustion */
    ],
    "schedule": [
      /* Monthly data until exhaustion */
    ],
    "message": "Exhausted after 65 months on 2028-08-01"
  }
}
```

### 5. Step-up SWP Calculator

Calculate the sustainability of monthly withdrawals that increase by a fixed percentage at regular intervals, with early exhaustion detection.

- **Endpoint:** `GET /api/calculators/stepup-swp`
- **Query Parameters:**
  - `initial` or `pv`: (required) Initial investment amount (positive number)
  - `initialWithdrawal` or `withdrawal` or `w`: (required) Initial monthly withdrawal amount (positive number)
  - `years`: (optional) Withdrawal period in years (mutually exclusive with `months`)
  - `months`: (optional) Withdrawal period in months (mutually exclusive with `years`)
  - `rate`: (optional) Expected annual return rate in percentage (default: 0, min: -100, max: 100)
  - `stepup_percent`: (required) Annual step-up percentage (min: 0, max: 100)
  - `stepup_interval_months`: (optional) Months between step-ups (default: 12, min: 1)
  - `precision`: (optional) Number of decimal places to round amounts (default: 2, min: 0, max: 10)
  - `startDate`: (optional) Start date in YYYY-MM-DD or DD-MM-YYYY format (default: today)

**Example Request:**
```
GET /api/calculators/stepup-swp?initial=2000000&withdrawal=5000&years=20&rate=7&stepup_percent=10
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "initial": 2000000,
    "initialWithdrawal": 5000,
    "finalWithdrawal": 27795.08,
    "rate": 7,
    "stepup_percent": 10,
    "stepup_interval_months": 12,
    "monthsRequested": 240,
    "monthsSurvived": 240,
    "exhausted": false,
    "exhaustedDate": null,
    "balanceAtEnd": 1500000.75,
    "totalWithdrawn": 3212345.67,
    "totalInterest": 2712345.67,
    "yearlySummary": [
      {
        "year": 1,
        "startBalance": 2000000,
        "endBalance": 1950000,
        "totalWithdrawn": 60000,
        "avgMonthlyWithdrawal": 5000,
        "interestEarned": 135000,
        "withdrawalRate": 3.0
      },
      /* More years... */
    ],
    "schedule": [
      /* Monthly data for up to 120 months */
    ],
    "scheduleTruncated": true,
    "message": "Survived requested 240 months; ending balance 1500000.75"
  }
}
```

**Key Features of Both SWP Calculators:**
- Early exhaustion detection with exact month of exhaustion
- Support for both yearly and monthly withdrawal periods
- Annual step-up in withdrawal amounts
- Detailed monthly and yearly breakdowns
- Support for negative interest rates
- Configurable precision for rounding
- Start date support for accurate date tracking
- Truncated schedule for large periods (>120 months)
- Comprehensive error handling and input validation

### 6. Alpha-Beta Calculator

Calculate the alpha, beta, and other risk metrics for a mutual fund relative to a benchmark.

- **Endpoint:** `GET /api/calculators/alpha-beta`
- **Query Parameters:**
  - `fund`: (required) Mutual fund scheme code (numeric ID)
  - `bench`: (required) Benchmark scheme code (numeric ID)

**Example Request:**
```
GET /api/calculators/alpha-beta?fund=120503&bench=120716
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "fund": {
      "id": "120503",
      "name": "SBI Bluechip Fund - Direct Plan - Growth",
      "dataPoints": 120,
      "meanReturn": 0.0125
    },
    "benchmark": {
      "id": "120716",
      "name": "NIFTY 50 - TRI",
      "dataPoints": 120,
      "meanReturn": 0.0112
    },
    "metrics": {
      "alpha": 0.002345,
      "beta": 0.987654,
      "rSquared": 0.923456,
      "correlation": 0.960966,
      "dataPoints": 120,
      "analysisPeriod": {
        "startDate": "2013-04-01",
        "endDate": "2023-04-01",
        "months": 120
      }
    }
  },
  "meta": {
    "calculationDate": "2023-04-01",
    "notes": [
      "Alpha is annualized (monthly alpha * 12)",
      "Beta and R-squared are calculated using monthly returns",
      "Analysis based on 120 overlapping data points"
    ]
  }
}
```

## Error Handling

All endpoints return appropriate HTTP status codes:

- `200 OK`: Successful request
- `400 Bad Request`: Invalid input parameters
- `500 Internal Server Error`: Server-side error
- `502 Bad Gateway`: Error fetching data from upstream service

Error responses include a descriptive message and may include additional details in the `details` array.

## Rate Limiting

To ensure fair usage, the API may implement rate limiting. Clients should handle `429 Too Many Requests` responses by implementing appropriate backoff strategies.

## Versioning

API versioning is handled through the URL path. The current version is v1.

## Authentication

Currently, the API does not require authentication. Future versions may implement API key authentication for tracking and rate limiting purposes.

## Data Sources

Mutual fund and benchmark data is sourced from AMFI and other authorized data providers.

## License

This API is provided under the MIT License.
