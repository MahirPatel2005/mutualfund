import { connectToDatabase } from "@/lib/mongodb";
import Portfolio from "@/models/Portfolio";
import jwt from "jsonwebtoken";
import fetch from "node-fetch";
const JWT_SECRET = process.env.JWT_SECRET || "CHANGE_THIS_SECRET";

export async function GET(req) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  const token = auth.slice(7);
  let decoded;
  try { decoded = jwt.verify(token, JWT_SECRET); } catch(e) { return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }); }
  await connectToDatabase();
  const portfolios = await Portfolio.find({ userId: decoded.sub }).lean();
  const alerts = [];
  for (const p of portfolios) {
    for (const h of p.holdings) {
      try {
        const res = await fetch(`https://api.mfapi.in/mf/${h.code}`);
        if (!res.ok) continue;
        const j = await res.json();
        const data = j.data;
        if (!data || data.length < 2) continue;
        const latest = parseFloat(data[0].nav);
        const prev = parseFloat(data[1].nav);
        const change = ((latest - prev)/prev) * 100;
        if (change <= -2) {
          alerts.push({ portfolioId: p._id, portfolioName: p.name, code: h.code, change: Number(change.toFixed(2)), name: j.meta && j.meta.scheme_name });
        }
      } catch(e) {
        // ignore individual errors and continue
      }
    }
  }
  return new Response(JSON.stringify({ alerts }), { status: 200, headers: { "Content-Type": "application/json" } });
}
