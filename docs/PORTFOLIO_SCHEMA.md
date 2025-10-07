# Portfolio Schema and Migration Guide

This document outlines the new portfolio schema and provides instructions for migrating existing data.

## New Portfolio Schema

### Portfolio Document

```typescript
{
  _id: ObjectId,
  userId: ObjectId,        // Reference to the user who owns this portfolio
  name: string,           // Portfolio name
  currency: string,       // Default: 'INR'
  totalInvested: number,  // Sum of (units * avgCost) for all holdings
  currentValue: number,   // Sum of (units * currentNAV) for all holdings
  totalGain: number,      // currentValue - totalInvested
  absoluteReturn: number, // (totalGain / totalInvested) * 100
  xirr: number | null,    // XIRR calculation based on transactions
  lastUpdatedNAV: Date,   // When NAVs were last updated
  navStale: boolean,      // True if NAVs are older than 24 hours
  holdings: Holding[],    // Array of holdings
  transactions: Transaction[], // Array of transactions
  isDeleted: boolean,     // Soft delete flag
  createdAt: Date,
  updatedAt: Date
}
```

### Holding Object

```typescript
{
  _id: string,            // Unique ID for the holding
  code: string,           // Fund/Scheme code
  units: number,          // Number of units held
  avgCost: number,        // Average cost per unit
  buyDate: Date,          // When the holding was purchased
  addedAt: Date,          // When the holding was added to the system
  // Enriched fields (populated by background jobs)
  schemeName: string,     // Name of the scheme
  fundHouse: string,      // Name of the fund house
  category: string,       // Fund category
  currentNAV: number,     // Latest NAV
  lastNAVDate: Date,      // Date of the latest NAV
  // Computed fields
  investedValue: number,  // units * avgCost
  currentValue: number,   // units * currentNAV
  gain: number,           // currentValue - investedValue
  returnPercentage: number // (gain / investedValue) * 100
}
```

### Transaction Object

```typescript
{
  _id: string,            // Unique ID for the transaction
  type: 'BUY' | 'SELL' | 'SIP' | 'REDEEM',
  code: string,           // Fund/Scheme code
  units: number,          // Number of units transacted
  nav: number,            // NAV at time of transaction
  amount: number,         // Total transaction amount
  date: Date,             // Transaction date
  mode: 'SIP' | 'Lumpsum' | 'SWP' | 'STP' | 'DIVIDEND_REINVEST' | 'DIVIDEND_PAYOUT' | 'GROWTH',
  notes: string           // Optional notes
}
```

## Migration Guide

### Prerequisites

- Node.js 16+
- MongoDB 4.4+
- Required environment variables:
  - `MONGODB_URI`: MongoDB connection string
  - `JWT_SECRET`: For authentication (optional during migration)

### Running the Migration

1. **Dry Run** (recommended first step):
   ```bash
   node -r esm scripts/migratePortfolios.js --dry-run
   ```

2. **Run Actual Migration**:
   ```bash
   node -r esm scripts/migratePortfolios.js
   ```

3. **Limit Number of Portfolios** (for testing):
   ```bash
   node -r esm scripts/migratePortfolios.js --limit=10
   ```

### What the Migration Does

1. **For Each Portfolio**:
   - Adds default currency (INR) if not present
   - Updates holdings with new schema
   - Updates transactions with new schema
   - Calculates initial investment values
   - Sets up proper IDs and timestamps

2. **Background Enrichment**:
   - Fetches latest NAVs from the provider
   - Updates scheme metadata (name, category, etc.)
   - Calculates current values and returns

### Post-Migration

1. **Verify Data**:
   - Check a few portfolios in the database
   - Ensure all fields are populated correctly
   - Verify calculations (totalInvested, currentValue, etc.)

2. **Monitor Background Jobs**:
   - Check logs for any enrichment errors
   - Monitor NAV updates over the next 24 hours

3. **Update Client Code**:
   - Update frontend to handle the new schema
   - Add handling for `navStale` flag
   - Update any hardcoded field names

## API Changes

### GET /api/portfolio/:id

**Response** now includes:
- Enriched holdings data
- Computed values (totalInvested, currentValue, etc.)
- `navStale` flag indicating if NAVs need updating

### PATCH /api/portfolio/:id

**Request** can include partial updates to:
- `name`: Portfolio name
- `currency`: Portfolio currency
- `holdings`: Array of holdings (new schema)
- `transactions`: Array of transactions (new schema)

**Response** includes the updated portfolio with all computed fields.

## Background Processing

NAV updates and scheme metadata are fetched asynchronously in the background. The system will:

1. Return immediately with available data
2. Add a `navStale: true` flag if data is being updated
3. Update the portfolio when new data is available

## Monitoring and Maintenance

1. **Logs**:
   - Check for errors in the console/logs
   - Monitor background job completion

2. **Database Indexes**:
   - Ensure indexes are created for performance
   - Monitor query performance

3. **Scheduled Tasks**:
   - Consider adding a scheduled job to refresh NAVs daily
   - Clean up old NAV cache entries periodically

## Rollback Plan

If issues are found after migration:

1. **Before Migration**:
   - Take a backup of the database
   - Test migration on a staging environment

2. **After Migration**:
   - If critical issues are found, restore from backup
   - The migration script is idempotent and can be re-run

3. **Data Fixes**:
   - Use MongoDB queries to fix individual records if needed
   - The system is designed to handle partial updates
