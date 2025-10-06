import fetch from "node-fetch";
function cagr(startNav, endNav, years) { return Math.pow(endNav/startNav, 1/years)-1; }
function stdDev(arr) { const m=arr.reduce((a,b)=>a+b,0)/arr.length; const v=arr.reduce((s,x)=>s+Math.pow(x-m,2),0)/arr.length; return Math.sqrt(v); }
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const codes = (searchParams.get("codes")||"").split(",").filter(Boolean);
  const years = parseFloat(searchParams.get("years")||"3");
  if (codes.length===0) return new Response(JSON.stringify({ error:"codes required" }), { status:400 });
  const out=[];
  for (const code of codes) {
    const res = await fetch(`https://api.mfapi.in/mf/${code}`);
    if (!res.ok) { out.push({ code, error: "upstream" }); continue; }
    const j = await res.json();
    const h = j.data.map(d=>({date:d.date,nav:parseFloat(d.nav)})).reverse();
    const start = h[0]?.nav || null;
    const end = h[h.length-1]?.nav || null;
    const monthlyReturns = [];
    for (let i=1;i<h.length;i++) monthlyReturns.push((h[i].nav - h[i-1].nav)/h[i-1].nav);
    const vol = monthlyReturns.length ? stdDev(monthlyReturns) * Math.sqrt(12) : null;
    const c = (start && end) ? cagr(start,end, years) : null;
    // max drawdown
    let peak = -Infinity, mdd = 0;
    for (const p of h) {
      if (p.nav > peak) peak = p.nav;
      const dd = (peak - p.nav)/peak;
      if (dd > mdd) mdd = dd;
    }
    out.push({ code, cagr: c===null ? null : Number((c*100).toFixed(2)), volatility: vol===null ? null : Number((vol*100).toFixed(2)), maxDrawdown: Number((mdd*100).toFixed(2)) });
  }
  return new Response(JSON.stringify({ results: out }), { status:200, headers: { "Content-Type": "application/json" } });
}