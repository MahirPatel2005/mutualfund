import mongoose from "mongoose";

const HoldingSchema = new mongoose.Schema({
  code: { type: String, required: true },
  units: { type: Number, required: true },
  avgCost: { type: Number, default: 0 }
}, { _id: false });

const TransactionSchema = new mongoose.Schema({
  type: { type: String, enum: ["BUY","SELL"], required: true },
  code: { type: String, required: true },
  units: { type: Number, required: true },
  price: { type: Number, required: true }, // NAV or trade price
  date: { type: Date, default: Date.now }
}, { _id: false });

const PortfolioSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true },
  holdings: { type: [HoldingSchema], default: [] },
  transactions: { type: [TransactionSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

PortfolioSchema.pre("save", function(next) { this.updatedAt = Date.now(); next(); });

export default mongoose.models.Portfolio || mongoose.model("Portfolio", PortfolioSchema);
