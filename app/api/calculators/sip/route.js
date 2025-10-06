export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const amount = parseFloat(searchParams.get("amount") || "0");
  const years = parseInt(searchParams.get("years") || "0");
  const months = parseInt(searchParams.get("months") || "0");
  const rate = parseFloat(searchParams.get("rate") || "12"); // annual %
  const n = years * 12 + months;
  const r = rate / 12 / 100;
  // future value of series: FV = P * [ ( (1+r)^n -1 ) / r ] * (1+r)
  let fv = 0;
  if (r === 0) {
    fv = amount * n;
  } else {
    fv = amount * ( (Math.pow(1+r, n) - 1) / r ) * (1+r);
  }
  const invested = amount * n;
  const absoluteReturn = ((fv - invested) / invested) * 100;
  return new Response(JSON.stringify({ amount, years, months, n, rate, invested, fv, absoluteReturn }), { status: 200, headers: { "Content-Type": "application/json" } });
}
