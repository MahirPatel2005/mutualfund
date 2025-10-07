import { connectToDatabase } from "@/lib/mongodb";
import { Portfolio, NAVCache, SchemeMetadata } from "@/models/Portfolio";
import { enrichPortfolio } from "@/app/services/navService";

/**
 * Migration script to update existing portfolios to the new schema
 * Usage: node -r esm scripts/migratePortfolios.js [--dry-run] [--limit=N]
 */

async function migratePortfolios(options = {}) {
  const { dryRun = false, limit = 0 } = options;
  
  console.log(`Starting portfolio migration (dry run: ${dryRun}, limit: ${limit || 'none'})`);
  
  try {
    await connectToDatabase();
    
    // Find all non-deleted portfolios
    const query = { isDeleted: { $ne: true } };
    const portfolios = await Portfolio.find(query).limit(limit || null);
    
    console.log(`Found ${portfolios.length} portfolios to migrate`);
    
    let migrated = 0;
    let errors = 0;
    
    for (const portfolio of portfolios) {
      try {
        console.log(`\nMigrating portfolio ${portfolio._id} (${portfolio.name})`);
        
        // Skip if already migrated (has the new fields)
        if (portfolio.currency) {
          console.log('  ✓ Already migrated (has currency field)');
          migrated++;
          continue;
        }
        
        // Prepare updates for the portfolio
        const updates = {
          currency: 'INR',
          totalInvested: 0,
          currentValue: 0,
          totalGain: 0,
          absoluteReturn: 0,
          navStale: true
        };
        
        // Update holdings with new structure
        if (Array.isArray(portfolio.holdings)) {
          updates.holdings = portfolio.holdings.map(holding => ({
            _id: Math.random().toString(36).substr(2, 9),
            code: String(holding.code || '').trim(),
            units: Math.max(0, Number(holding.units) || 0),
            avgCost: Math.max(0, Number(holding.avgCost) || 0),
            buyDate: holding.buyDate ? new Date(holding.buyDate) : new Date(),
            addedAt: new Date(),
            // These will be populated by the enrichment job
            schemeName: null,
            fundHouse: null,
            category: null,
            currentNAV: null,
            lastNAVDate: null,
            investedValue: 0,
            currentValue: 0,
            gain: 0,
            returnPercentage: 0
          }));
          
          // Calculate initial invested value
          updates.totalInvested = updates.holdings.reduce(
            (sum, h) => sum + (h.units * h.avgCost), 0
          );
        }
        
        // Update transactions with new structure if they exist
        if (Array.isArray(portfolio.transactions)) {
          updates.transactions = portfolio.transactions.map(tx => ({
            _id: Math.random().toString(36).substr(2, 9),
            type: ['BUY', 'SELL', 'SIP', 'REDEEM'].includes(tx.type) ? tx.type : 'BUY',
            code: String(tx.code || '').trim(),
            units: Math.abs(Number(tx.units) || 0),
            nav: Math.max(0, Number(tx.nav) || Number(tx.price) || 0),
            amount: Math.max(0, Number(tx.amount) || (Number(tx.units || 0) * Number(tx.nav || tx.price || 0)) || 0),
            date: tx.date ? new Date(tx.date) : new Date(),
            mode: 'Lumpsum', // Default to Lumpsum for existing transactions
            notes: ''
          }));
        }
        
        console.log('  ✓ Prepared updates');
        
        if (!dryRun) {
          // Apply updates
          Object.assign(portfolio, updates);
          await portfolio.save();
          
          // Trigger enrichment in background
          enrichPortfolio(portfolio)
            .then(enriched => enriched.save())
            .catch(err => console.error(`  ✗ Background enrichment failed: ${err.message}`));
            
          console.log('  ✓ Saved and triggered enrichment');
        }
        
        migrated++;
      } catch (error) {
        console.error(`  ✗ Error migrating portfolio ${portfolio._id}:`, error.message);
        errors++;
      }
    }
    
    console.log(`\nMigration complete!`);
    console.log(`- Total portfolios: ${portfolios.length}`);
    console.log(`- Successfully migrated: ${migrated}`);
    console.log(`- Errors: ${errors}`);
    
    if (dryRun) {
      console.log('\nThis was a dry run. No changes were saved to the database.');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Fatal error during migration:', error);
    process.exit(1);
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const options = {
  dryRun: args.includes('--dry-run'),
  limit: parseInt(args.find(arg => arg.startsWith('--limit='))?.split('=')[1] || '0', 10)
};

// Run the migration
migratePortfolios(options);
