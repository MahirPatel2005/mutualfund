import mongoose from "mongoose";

// Schema for NAV data cache
const NAVCacheSchema = new mongoose.Schema({
  code: { type: String, required: true, index: true },
  nav: { type: Number, required: true },
  date: { type: Date, required: true },
  lastFetched: { type: Date, default: Date.now, index: true },
  schemeName: String,
  fundHouse: String,
  category: String
}, { timestamps: true });

// Schema for fund scheme metadata
const SchemeMetadataSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  schemeName: String,
  fundHouse: String,
  category: String,
  lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

// Index for faster lookups
NAVCacheSchema.index({ code: 1, date: 1 }, { unique: true });
SchemeMetadataSchema.index({ code: 1 });

export const NAVCache = mongoose.models.NAVCache || mongoose.model('NAVCache', NAVCacheSchema);
export const SchemeMetadata = mongoose.models.SchemeMetadata || mongoose.model('SchemeMetadata', SchemeMetadataSchema);

// Holding schema with enriched fields
const HoldingSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  code: { type: String, required: true, index: true },
  units: { type: Number, required: true, min: 0 },
  avgCost: { type: Number, required: true, min: 0 },
  buyDate: { type: Date, default: Date.now },
  addedAt: { type: Date, default: Date.now },
  // Enriched fields (will be populated by background job)
  schemeName: { type: String },
  fundHouse: { type: String },
  category: { type: String },
  currentNAV: { type: Number },
  lastNAVDate: { type: Date },
  // Computed fields (virtuals)
  investedValue: { type: Number, default: 0 },
  currentValue: { type: Number, default: 0 },
  gain: { type: Number, default: 0 },
  returnPercentage: { type: Number, default: 0 }
}, { _id: false });

// Transaction schema with additional fields
const TransactionSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  type: { 
    type: String, 
    enum: ["BUY", "SELL", "SIP", "REDEEM"], 
    required: true 
  },
  code: { type: String, required: true, index: true },
  units: { type: Number, required: true },
  nav: { type: Number, required: true },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now, index: true },
  mode: { 
    type: String, 
    enum: ["SIP", "Lumpsum", "SWP", "STP", "DIVIDEND_REINVEST", "DIVIDEND_PAYOUT", "GROWTH"],
    default: "Lumpsum"
  },
  notes: String
}, { _id: false });

// Main Portfolio schema
const PortfolioSchema = new mongoose.Schema({
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User',
    required: true, 
    index: true 
  },
  name: { 
    type: String, 
    required: true,
    trim: true,
    maxlength: 100
  },
  currency: {
    type: String,
    default: 'INR',
    uppercase: true,
    trim: true,
    enum: ['INR', 'USD', 'EUR', 'GBP'],
    required: true
  },
  holdings: { 
    type: [HoldingSchema], 
    default: [] 
  },
  transactions: { 
    type: [TransactionSchema], 
    default: [] 
  },
  // Computed fields
  totalInvested: { type: Number, default: 0 },
  currentValue: { type: Number, default: 0 },
  totalGain: { type: Number, default: 0 },
  absoluteReturn: { type: Number, default: 0 },
  xirr: { type: Number },
  // Metadata
  lastUpdatedNAV: { type: Date },
  navStale: { type: Boolean, default: true },
  isDeleted: { type: Boolean, default: false, index: true }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
PortfolioSchema.index({ userId: 1, isDeleted: 1 });
PortfolioSchema.index({ 'holdings.code': 1 });
PortfolioSchema.index({ 'transactions.code': 1, 'transactions.date': 1 });

// Pre-save hook to update timestamps and computed fields
PortfolioSchema.pre('save', async function(next) {
  this.updatedAt = new Date();
  
  // Calculate computed fields for holdings
  this.holdings.forEach(holding => {
    holding.investedValue = holding.units * holding.avgCost;
    holding.currentValue = holding.units * (holding.currentNAV || holding.avgCost);
    holding.gain = holding.currentValue - holding.investedValue;
    holding.returnPercentage = holding.investedValue > 0 ? 
      (holding.gain / holding.investedValue) * 100 : 0;
  });

  // Calculate portfolio-level metrics
  this.totalInvested = this.holdings.reduce((sum, h) => sum + (h.investedValue || 0), 0);
  this.currentValue = this.holdings.reduce((sum, h) => sum + (h.currentValue || 0), 0);
  this.totalGain = this.currentValue - this.totalInvested;
  this.absoluteReturn = this.totalInvested > 0 ? 
    (this.totalGain / this.totalInvested) * 100 : 0;

  // Mark NAV as stale if any holding's NAV is older than 24 hours
  const oneDayAgo = new Date();
  oneDayAgo.setDate(oneDayAgo.getDate() - 1);
  
  this.navStale = this.holdings.some(holding => 
    !holding.lastNAVDate || new Date(holding.lastNAVDate) < oneDayAgo
  );

  next();
});

// Static method to get portfolio with enriched data
PortfolioSchema.statics.getEnrichedPortfolio = async function(portfolioId) {
  const portfolio = await this.findById(portfolioId);
  if (!portfolio) return null;

  // Trigger background enrichment if NAV is stale
  if (portfolio.navStale) {
    // This would be implemented in a separate service
    // enqueuePortfolioEnrichment(portfolioId).catch(console.error);
  }

  return portfolio;
};

// Virtual for XIRR calculation (simplified example)
PortfolioSchema.virtual('xirrValue').get(function() {
  if (!this.transactions || this.transactions.length === 0) return null;
  
  // This is a simplified example - a full XIRR implementation would go here
  // For a real implementation, consider using a library like 'xirr'
  try {
    // Calculate XIRR based on transactions and current value
    return 0; // Replace with actual XIRR calculation
  } catch (error) {
    console.error('Error calculating XIRR:', error);
    return null;
  }
});

// Create a model from the schema
const Portfolio = mongoose.models.Portfolio || mongoose.model('Portfolio', PortfolioSchema);

export { Portfolio, NAVCache, SchemeMetadata };
