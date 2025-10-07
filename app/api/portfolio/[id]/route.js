import { connectToDatabase } from "@/lib/mongodb";
import { Portfolio } from "@/models/Portfolio";
import { enrichPortfolio } from "@/app/services/navService";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "CHANGE_THIS_SECRET";
const ENRICHMENT_TIMEOUT = 3000; // 3 seconds

/**
 * Helper to get user ID from JWT token
 */
async function getUserIdFromToken(authHeader) {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded.sub;
  } catch (e) {
    return null;
  }
}

/**
 * GET /api/portfolio/:id
 * Get a portfolio by ID with enriched data
 */
export async function GET(req, { params }) {
  const userId = await getUserIdFromToken(req.headers.get("authorization") || "");
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { 
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  await connectToDatabase();

  try {
    // Find the portfolio with basic data first
    const portfolio = await Portfolio.findOne({ 
      _id: params.id, 
      userId,
      isDeleted: { $ne: true } 
    });

    if (!portfolio) {
      return new Response(JSON.stringify({ error: "Portfolio not found" }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Start enrichment in background if needed
    let enrichedPortfolio = portfolio.toObject();
    const needsEnrichment = portfolio.navStale || 
      !portfolio.lastUpdatedNAV || 
      (Date.now() - new Date(portfolio.lastUpdatedNAV).getTime() > 24 * 60 * 60 * 1000);

    if (needsEnrichment) {
      // Start enrichment but don't wait for it to complete
      enrichPortfolio(portfolio)
        .then(enriched => enriched.save())
        .catch(err => console.error('Background enrichment failed:', err));

      // If we have some data, return it with a stale flag
      if (portfolio.holdings.length > 0) {
        enrichedPortfolio.navStale = true;
      }
    }

    return new Response(JSON.stringify({ 
      portfolio: enrichedPortfolio,
      navStale: enrichedPortfolio.navStale
    }), { 
      status: 200, 
      headers: { 'Content-Type': 'application/json' } 
    });

  } catch (error) {
    console.error('Error fetching portfolio:', error);
    return new Response(JSON.stringify({ 
      error: "Failed to fetch portfolio",
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * PATCH /api/portfolio/:id
 * Update a portfolio
 */
export async function PATCH(req, { params }) {
  const userId = await getUserIdFromToken(req.headers.get("authorization") || "");
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { 
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  let updateData;
  try {
    updateData = await req.json();
  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), { 
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  await connectToDatabase();

  try {
    // Validate and prepare update
    const allowedUpdates = ['name', 'currency', 'holdings', 'transactions'];
    const updates = Object.keys(updateData)
      .filter(key => allowedUpdates.includes(key))
      .reduce((obj, key) => {
        obj[key] = updateData[key];
        return obj;
      }, {});

    // If holdings are being updated, ensure they have required fields
    if (updates.holdings && Array.isArray(updates.holdings)) {
      updates.holdings = updates.holdings.map(holding => ({
        _id: holding._id || Math.random().toString(36).substr(2, 9),
        code: String(holding.code || '').trim(),
        units: Math.max(0, Number(holding.units) || 0),
        avgCost: Math.max(0, Number(holding.avgCost) || 0),
        buyDate: holding.buyDate ? new Date(holding.buyDate) : new Date(),
        addedAt: holding.addedAt ? new Date(holding.addedAt) : new Date(),
        // Preserve any existing enriched fields
        ...(holding._id ? holding : {})
      }));
    }

    // If transactions are being updated, ensure they have required fields
    if (updates.transactions && Array.isArray(updates.transactions)) {
      updates.transactions = updates.transactions.map(tx => ({
        _id: tx._id || Math.random().toString(36).substr(2, 9),
        type: ['BUY', 'SELL', 'SIP', 'REDEEM'].includes(tx.type) ? tx.type : 'BUY',
        code: String(tx.code || '').trim(),
        units: Math.abs(Number(tx.units) || 0),
        nav: Math.max(0, Number(tx.nav) || 0),
        amount: Math.max(0, Number(tx.amount) || 0),
        date: tx.date ? new Date(tx.date) : new Date(),
        mode: ['SIP', 'Lumpsum', 'SWP', 'STP', 'DIVIDEND_REINVEST', 'DIVIDEND_PAYOUT', 'GROWTH']
          .includes(tx.mode) ? tx.mode : 'Lumpsum',
        notes: tx.notes || ''
      }));
    }

    // Find and update the portfolio
    const portfolio = await Portfolio.findOneAndUpdate(
      { _id: params.id, userId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!portfolio) {
      return new Response(JSON.stringify({ error: "Portfolio not found" }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Trigger background enrichment
    enrichPortfolio(portfolio)
      .then(enriched => enriched.save())
      .catch(err => console.error('Background enrichment failed:', err));

    return new Response(JSON.stringify({ 
      portfolio,
      navStale: portfolio.navStale
    }), { 
      status: 200, 
      headers: { 'Content-Type': 'application/json' } 
    });

  } catch (error) {
    console.error('Error updating portfolio:', error);
    return new Response(JSON.stringify({ 
      error: "Failed to update portfolio",
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }), { 
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * DELETE /api/portfolio/:id
 * Soft delete a portfolio
 */
export async function DELETE(req, { params }) {
  const userId = await getUserIdFromToken(req.headers.get("authorization") || "");
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { 
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  await connectToDatabase();

  try {
    const portfolio = await Portfolio.findOneAndUpdate(
      { _id: params.id, userId },
      { $set: { isDeleted: true } },
      { new: true }
    );

    if (!portfolio) {
      return new Response(JSON.stringify({ error: "Portfolio not found" }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ 
      success: true,
      message: "Portfolio deleted successfully"
    }), { 
      status: 200, 
      headers: { 'Content-Type': 'application/json' } 
    });

  } catch (error) {
    console.error('Error deleting portfolio:', error);
    return new Response(JSON.stringify({ 
      error: "Failed to delete portfolio",
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
