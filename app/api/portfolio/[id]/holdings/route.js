// next-app/app/api/portfolio/[id]/holdings/route.js
import { connectToDatabase } from "@/lib/mongodb";
import Portfolio from "@/models/Portfolio";
import jwt from "jsonwebtoken";
import fetch from "node-fetch";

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

export async function POST(req, context) {
  const { params } = await context;
  const userId = await getUserIdFromReq(req);
  if (!userId) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return new Response(JSON.stringify({ error: "invalid json" }), { status: 400 });
  }

  const { holdings } = body || {};
  if (!Array.isArray(holdings)) return new Response(JSON.stringify({ error: "holdings array required" }), { status: 400 });

  await connectToDatabase();

  const p = await Portfolio.findOne({ _id: params.id, userId });
  if (!p) return new Response(JSON.stringify({ error: "portfolio not found" }), { status: 404 });

  // For each holding, fetch current NAV and set avgCost to that NAV
  const updatedHoldings = [];
  for (const h of holdings) {
    const code = String(h.code || "").trim();
    const units = Number(h.units) || 0;
    if (!code) continue;
    let avgCost = Number(h.avgCost) || 0;
    try {
      const res = await fetch(`https://api.mfapi.in/mf/${code}`);
      if (res.ok) {
        const j = await res.json();
        if (j && Array.isArray(j.data) && j.data.length > 0) {
          const latestNav = parseFloat(j.data[0].nav);
          if (!Number.isNaN(latestNav)) {
            avgCost = latestNav;
          }
        }
      }
    } catch (err) {
      // keep provided avgCost if NAV fetch fails
    }
    updatedHoldings.push({ code, units, avgCost: Number(avgCost) });
  }

  p.holdings = updatedHoldings;
  await p.save();

  return new Response(JSON.stringify({ portfolio: p }), { status: 200, headers: { "Content-Type": "application/json" } });
}
