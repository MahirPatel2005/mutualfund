export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const amount = parseFloat(searchParams.get("amount") || "0");
  const years = parseInt(searchParams.get("years") || "0");
  const rate = parseFloat(searchParams.get("rate") || "12");
  const stepPercent = parseFloat(searchParams.get("step") || "5"); // annual increase %
  const r = rate / 12 / 100;
  let fv = 0;
  let invested = 0;
  for (let y=0; y<years; y++) {
    const monthly = amount * Math.pow(1 + stepPercent/100, y);
    invested += monthly * 12;
    const n = (years - y) * 12;
    if (r === 0) fv += monthly * 12 * n;
    else fv += monthly * ( (Math.pow(1+r, n) - 1) / r ) * (1+r);
  }
  const absoluteReturn = ((fv - invested) / invested) * 100;
  return new Response(JSON.stringify({ amount, years, rate, stepPercent, invested, fv, absoluteReturn }), { status: 200, headers: { "Content-Type": "application/json" } });
}
