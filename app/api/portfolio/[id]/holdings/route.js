import { connectToDatabase } from "@/lib/mongodb";
import Portfolio from "@/models/Portfolio";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "CHANGE_THIS_SECRET";

async function getUserIdFromReq(req) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded.sub;
  } catch (e) {
    return null;
  }
}

export async function GET(req, { params }) {
  const userId = await getUserIdFromReq(req);
  if (!userId) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });

  await connectToDatabase();
  
  const portfolio = await Portfolio.findOne({ _id: params.id, userId })
    .select('holdings')
    .lean();
    
  if (!portfolio) {
    return new Response(JSON.stringify({ error: "Portfolio not found" }), { status: 404 });
  }

  return new Response(JSON.stringify({ holdings: portfolio.holdings || [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function DELETE(req, { params }) {
  const userId = await getUserIdFromReq(req);
  if (!userId) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });

  const { searchParams } = new URL(req.url);
  const holdingId = searchParams.get('holdingId');
  
  if (!holdingId) {
    return new Response(JSON.stringify({ error: "holdingId query parameter is required" }), { 
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  await connectToDatabase();

  try {
    const result = await Portfolio.updateOne(
      { _id: params.id, userId },
      { $pull: { holdings: { _id: holdingId } } }
    );

    if (result.matchedCount === 0) {
      return new Response(JSON.stringify({ error: "Portfolio not found" }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    if (result.modifiedCount === 0) {
      return new Response(JSON.stringify({ error: "Holding not found or already removed" }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Error deleting holding:', error);
    return new Response(JSON.stringify({ error: "Internal server error" }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export async function POST(req, { params }) {
  const userId = await getUserIdFromReq(req);
  if (!userId) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return new Response(JSON.stringify({ error: "invalid json" }), { status: 400 });
  }

  await connectToDatabase();

  const p = await Portfolio.findOne({ _id: params.id, userId });
  if (!p) return new Response(JSON.stringify({ error: "portfolio not found" }), { status: 404 });

  // Handle both array and single holding formats
  let holdings = [];
  if (Array.isArray(body.holdings)) {
    holdings = body.holdings;
  } else if (body.fundCode) {
    // Convert single holding to array format
    holdings = [{
      code: String(body.fundCode).trim(),
      units: Number(body.units) || 0,
      avgCost: Number(body.buyNav) || 0,
      buyDate: body.buyDate || new Date().toISOString().split('T')[0]
    }];
  } else {
    return new Response(JSON.stringify({ error: "Either 'holdings' array or 'fundCode' with 'units' is required" }), { status: 400 });
  }

  // For each holding, fetch historical NAVs and calculate average from buy date
  for (const h of holdings) {
    const code = String(h.code || "").trim();
    const units = Number(h.units) || 0;
    if (!code) continue;
    let avgCost = 0;
    
    try {
      // Get historical NAVs from your backend
      const navRes = await fetch(`http://localhost:3000/funds/${code}`);
      if (navRes.ok) {
        const navData = await navRes.json();
        if (navData?.data && Array.isArray(navData.data)) {
          // Parse the buy date (format: YYYY-MM-DD)
          const buyDate = h.buyDate ? new Date(h.buyDate) : new Date();
          
          // Filter NAVs from buy date to today
          const relevantNavs = navData.data.filter(item => {
            const navDate = new Date(item.date.split('-').reverse().join('-'));
            return navDate >= buyDate;
          });
          
          // Calculate average NAV
          if (relevantNavs.length > 0) {
            const totalNav = relevantNavs.reduce((sum, item) => {
              const nav = parseFloat(item.nav);
              return !isNaN(nav) ? sum + nav : sum;
            }, 0);
            
            avgCost = totalNav / relevantNavs.length;
          } else {
            // If no NAVs found after buy date, use the most recent NAV
            const latestNav = parseFloat(navData.data[0]?.nav);
            avgCost = isNaN(latestNav) ? 0 : latestNav;
          }
        }
      } else {
        // Fallback to the external API if needed
        const fallbackRes = await fetch(`https://api.mfapi.in/mf/${code}`);
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          if (fallbackData?.data?.[0]?.nav) {
            const fallbackNav = parseFloat(fallbackData.data[0].nav);
            if (!isNaN(fallbackNav) && fallbackNav > 0) {
              avgCost = fallbackNav;
            }
          }
        }
      }
      
      // Create a new holding with unique ID
      const newHolding = {
        _id: new Date().getTime().toString(36) + Math.random().toString(36).substr(2),
        code,
        units,
        avgCost,
        buyDate: h.buyDate || new Date().toISOString().split('T')[0],
        addedAt: new Date()
      };
      
      // Always add as a new holding
      p.holdings.push(newHolding);
      
    } catch (e) {
      console.error(`Error processing holding ${code}:`, e);
      // Still try to add the holding even if NAV fetch fails
      p.holdings.push({
        _id: new Date().getTime().toString(36) + Math.random().toString(36).substr(2),
        code,
        units,
        avgCost,
        buyDate: h.buyDate || new Date().toISOString().split('T')[0],
        addedAt: new Date(),
        buyDate: h.buyDate || new Date().toISOString().split('T')[0]
      });
    }
  }
  
  // Save the updated portfolio
  await p.save();

  return new Response(JSON.stringify({ portfolio: p }), { status: 200, headers: { "Content-Type": "application/json" } });
}
