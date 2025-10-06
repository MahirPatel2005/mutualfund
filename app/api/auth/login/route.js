import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "CHANGE_THIS_SECRET";

export async function POST(req) {
  const body = await req.json();
  const { email, password } = body;
  if (!email || !password) return new Response(JSON.stringify({ error: "email and password required" }), { status: 400 });
  await connectToDatabase();
  const user = await User.findOne({ email });
  if (!user) return new Response(JSON.stringify({ error: "invalid credentials" }), { status: 401 });
  const ok = bcrypt.compareSync(password, user.passwordHash);
  if (!ok) return new Response(JSON.stringify({ error: "invalid credentials" }), { status: 401 });
  const token = jwt.sign({ sub: user._id, email: user.email }, JWT_SECRET, { expiresIn: "30d" });
  return new Response(JSON.stringify({ token, user: { id: user._id, name: user.name, email: user.email } }), { status: 200, headers: { "Content-Type": "application/json" } });
}
