// next-app/app/api/portfolio/[id]/transaction/route.js
import { connectToDatabase } from "@/lib/mongodb";
import Portfolio from "@/models/Portfolio";
import jwt from "jsonwebtoken";
import fetch from "node-fetch";

const JWT_SECRET = process.env.JWT_SECRET || "CHANGE_THIS_SECRET";

async function getUserIdFromReq(req) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  try { const decoded = jwt.verify(token, JWT_SECRET); return decoded.sub; } catch(e) { return null; }
}

export async function POST(req, context) {
  const { params } = await context;
  const userId = await getUserIdFromReq(req);
  if (!userId) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });

  let body;
  try { body = await req.json(); } catch(e){ return new Response(JSON.stringify({ error: "invalid json" }), { status: 400 }); }

  const { type, code, units, price } = body;
  if (!type || !code || !units) return new Response(JSON.stringify({ error: "type, code, units required" }), { status: 400 });
  if (!["BUY","SELL"].includes(type)) return new Response(JSON.stringify({ error: "type must be BUY or SELL" }), { status: 400 });

  await connectToDatabase();
  const p = await Portfolio.findOne({ _id: params.id, userId });
  if (!p) return new Response(JSON.stringify({ error: "portfolio not found" }), { status: 404 });

  // Determine tradePrice: if price provided use it, else fetch latest NAV
  let tradePrice = Number(price) || null;
  if (!tradePrice) {
    try {
      const res = await fetch(`https://api.mfapi.in/mf/${code}`);
      if (!res.ok) throw new Error("nav fetch failed");
      const j = await res.json();
      tradePrice = parseFloat(j.data[0].nav);
      if (Number.isNaN(tradePrice)) tradePrice = null;
    } catch (e) {
      return new Response(JSON.stringify({ error: "could not fetch NAV", details: e.message }), { status: 502 });
    }
  }

  // update holdings
  const existing = p.holdings.find(h => h.code === code);
  if (type === "BUY") {
    const addedUnits = Number(units);
    const newUnits = (existing ? existing.units : 0) + addedUnits;
    const prevCost = existing ? existing.avgCost * existing.units : 0;
    const newAvgCost = newUnits > 0 ? (prevCost + addedUnits * tradePrice) / newUnits : 0;
    if (existing) { existing.units = newUnits; existing.avgCost = Number(newAvgCost.toFixed(4)); }
    else p.holdings.push({ code, units: addedUnits, avgCost: Number(newAvgCost.toFixed(4)) });
    p.transactions.push({ type, code, units: Number(units), price: Number(tradePrice), date: new Date() });

  } else { // SELL
    const soldUnits = Number(units);
    if (!existing || existing.units < soldUnits) return new Response(JSON.stringify({ error: "not enough units to sell" }), { status: 400 });
    existing.units = Number((existing.units - soldUnits).toFixed(6));
    // Do NOT change avgCost for remaining units (standard behavior)
    p.transactions.push({ type, code, units: Number(units), price: Number(tradePrice), date: new Date() });
    // Optional: remove holding if units become 0
    if (existing.units <= 0) {
      p.holdings = p.holdings.filter(h => h.code !== code);
    }
  }

  await p.save();
  return new Response(JSON.stringify({ portfolio: p }), { status: 200, headers: { "Content-Type": "application/json" } });
}
