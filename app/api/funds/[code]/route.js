import fetch from "node-fetch";

export async function GET(req, { params }) {
  const { code } = params;
  const upstream = `https://api.mfapi.in/mf/${code}`;
  const res = await fetch(upstream);
  if (!res.ok) {
    return new Response(JSON.stringify({ error: "Upstream error", status: res.status }), { status: 502, headers: { "Content-Type": "application/json" } });
  }
  const data = await res.json();
  return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
}
