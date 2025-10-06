import fetch from "node-fetch";
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const codes = (searchParams.get("codes") || "").split(",").filter(Boolean);
  const amounts = (searchParams.get("amounts") || "").split(",").map(x=>parseFloat(x)||0);
  const months = parseInt(searchParams.get("months") || "12");
  if (codes.length === 0) return new Response(JSON.stringify({ error: "codes required" }), { status: 400 });
  // align amounts length
  while (amounts.length < codes.length) amounts.push(amounts[amounts.length-1]||0);
  const results = [];
  for (let idx=0; idx<codes.length; idx++) {
    const code = codes[idx];
    const invest = amounts[idx] || 0;
    const res = await fetch(`https://api.mfapi.in/mf/${code}`);
    if (!res.ok) { results.push({ code, error: "upstream" }); continue; }
    const json = await res.json();
    const history = json.data.map(d=>({date:d.date,nav:parseFloat(d.nav)})).reverse(); // oldest->newest
    // use last `months` entries for simulation; if not enough, use all
    const use = history.slice(-months);
    let units = 0;
    for (let m=0;m<use.length;m++) {
      const nav = use[m].nav;
      if (nav>0) units += invest / nav;
    }
    const latestNav = history.length ? history[history.length-1].nav : null;
    const value = units * (latestNav || 0);
    results.push({ code, invested: invest * use.length, months: use.length, units: Number(units.toFixed(6)), latestNav, value: Number(value.toFixed(2)) });
  }
  return new Response(JSON.stringify({ results }), { status: 200, headers: { "Content-Type": "application/json" } });
}