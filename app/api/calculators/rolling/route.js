import fetch from "node-fetch";
function toDate(d) { return new Date(d); }
export async function GET(req, ctx) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const months = parseInt(searchParams.get("months") || "12");
  if (!code) return new Response(JSON.stringify({ error: "code required" }), { status: 400 });
  const res = await fetch(`https://api.mfapi.in/mf/${code}`);
  if (!res.ok) return new Response(JSON.stringify({ error: "upstream error" }), { status: 502 });
  const json = await res.json();
  const history = json.data.map(d => ({ date: d.date, nav: parseFloat(d.nav) })).reverse(); // oldest -> newest
  // compute rolling returns for window = months using end of month positions
  const results = [];
  for (let i = months; i < history.length; i++) {
    const start = history[i - months];
    const end = history[i];
    const ret = ((end.nav - start.nav) / start.nav) * 100;
    results.push({ startDate: start.date, endDate: end.date, returnPercent: Number(ret.toFixed(4)) });
  }
  return new Response(JSON.stringify({ code, months, count: results.length, results }), { status: 200, headers: { "Content-Type": "application/json" } });
}