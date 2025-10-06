import { connectToDatabase } from "@/lib/mongodb";
import Portfolio from "@/models/Portfolio";
import jwt from "jsonwebtoken";
const JWT_SECRET = process.env.JWT_SECRET || "CHANGE_THIS_SECRET";

export async function GET(req, context) {
  const { params } = await context;
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  const token = auth.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    await connectToDatabase();
    const p = await Portfolio.findOne({ _id: params.id, userId: decoded.sub }).lean();
    if (!p) return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    return new Response(JSON.stringify({ portfolio: p }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  }
}
