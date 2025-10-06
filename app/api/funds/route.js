import fetch from "node-fetch";

let cache = { data: null, ts: 0 };
const CACHE_TTL = 60 * 1000; // 60 seconds

export async function GET(req) {
  const now = Date.now();
  if (cache.data && now - cache.ts < CACHE_TTL) {
    return new Response(JSON.stringify(cache.data), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  const upstream = "https://api.mfapi.in/mf";
  const res = await fetch(upstream);
  const data = await res.json();
  cache = { data, ts: Date.now() };
  return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
}
