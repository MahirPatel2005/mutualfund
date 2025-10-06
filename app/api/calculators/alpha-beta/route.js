import fetch from "node-fetch";
function toMonthlyReturns(history) {
  // history: [{date, nav}] oldest->newest
  const returns = [];
  for (let i=1;i<history.length;i++) {
    const r = (history[i].nav - history[i-1].nav)/history[i-1].nav;
    returns.push({ date: history[i].date, ret: r });
  }
  return returns;
}
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const fund = searchParams.get("fund");
  const bench = searchParams.get("bench");
  if (!fund || !bench) return new Response(JSON.stringify({ error: "fund and bench required" }), { status: 400 });
  const [fRes, bRes] = await Promise.all([fetch(`https://api.mfapi.in/mf/${fund}`), fetch(`https://api.mfapi.in/mf/${bench}`)]);
  if (!fRes.ok || !bRes.ok) return new Response(JSON.stringify({ error: "upstream" }), { status: 502 });
  const fJson = await fRes.json();
  const bJson = await bRes.json();
  const fHist = fJson.data.map(d=>({date:d.date,nav:parseFloat(d.nav)})).reverse();
  const bHist = bJson.data.map(d=>({date:d.date,nav:parseFloat(d.nav)})).reverse();
  const fRet = toMonthlyReturns(fHist);
  const bRet = toMonthlyReturns(bHist);
  // align by date: take overlapping tail
  const minLen = Math.min(fRet.length, bRet.length);
  const f = fRet.slice(-minLen).map(x=>x.ret);
  const b = bRet.slice(-minLen).map(x=>x.ret);
  // compute beta = cov(f,b)/var(b), alpha = mean(f) - beta*mean(b)
  const mean = arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
  const meanF = mean(f), meanB = mean(b);
  let cov = 0, varB = 0;
  for (let i=0;i<f.length;i++){
    cov += (f[i]-meanF)*(b[i]-meanB);
    varB += Math.pow(b[i]-meanB,2);
  }
  cov = cov / f.length;
  varB = varB / f.length;
  const beta = varB === 0 ? null : cov / varB;
  const alpha = meanF - (beta === null ? 0 : beta * meanB);
  return new Response(JSON.stringify({ fund, bench, months: f.length, alpha: Number(alpha.toFixed(6)), beta: beta === null ? null : Number(beta.toFixed(6)) }), { status: 200, headers: { "Content-Type": "application/json" } });
}