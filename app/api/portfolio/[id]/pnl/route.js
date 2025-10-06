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

export async function GET(req, context) {
  const { params } = await context;
  const userId = await getUserIdFromReq(req);
  if (!userId) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  await connectToDatabase();
  const p = await Portfolio.findOne({ _id: params.id, userId }).lean();
  if (!p) return new Response(JSON.stringify({ error: "portfolio not found" }), { status: 404 });
  const details = [];
  let totalInvested = 0, totalCurrentValue = 0;
  for (const h of p.holdings) {
    try {
      const res = await fetch(`https://api.mfapi.in/mf/${h.code}`);
      if (!res.ok) { details.push({ code: h.code, error: "nav fetch failed" }); continue; }
      const j = await res.json();
      const latestNav = parseFloat(j.data[0].nav);
      const invested = h.avgCost * h.units;
      const currentValue = latestNav * h.units;
      const pnl = currentValue - invested;
      const pnlPercent = invested > 0 ? (pnl / invested) * 100 : null;
      details.push({ code: h.code, units: h.units, avgCost: h.avgCost, latestNav, invested: Number(invested.toFixed(2)), currentValue: Number(currentValue.toFixed(2)), pnl: Number(pnl.toFixed(2)), pnlPercent: pnlPercent === null ? null : Number(pnlPercent.toFixed(2)) });
      totalInvested += invested;
      totalCurrentValue += currentValue;
    } catch(e) {
      details.push({ code: h.code, error: "exception fetching nav" });
    }
  }
  const totalPnl = totalCurrentValue - totalInvested;
  const totalPnlPercent = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : null;
  return new Response(JSON.stringify({ portfolioId: p._id, name: p.name, totalInvested: Number(totalInvested.toFixed(2)), totalCurrentValue: Number(totalCurrentValue.toFixed(2)), totalPnl: Number(totalPnl.toFixed(2)), totalPnlPercent: totalPnlPercent === null ? null : Number(totalPnlPercent.toFixed(2)), details }), { status: 200, headers: { "Content-Type": "application/json" } });
}