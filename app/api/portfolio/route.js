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

export async function POST(req) {
  const userId = await getUserIdFromReq(req);
  if (!userId) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  const body = await req.json();
  const { name, holdings } = body;
  if (!name) return new Response(JSON.stringify({ error: "name required" }), { status: 400 });
  await connectToDatabase();
  const p = await Portfolio.create({ userId, name, holdings: holdings || [] });
  return new Response(JSON.stringify({ portfolio: p }), { status: 201, headers: { "Content-Type": "application/json" } });
}
