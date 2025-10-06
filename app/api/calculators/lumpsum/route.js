export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const amount = parseFloat(searchParams.get("amount") || "0");
  const years = parseFloat(searchParams.get("years") || "0");
  const rate = parseFloat(searchParams.get("rate") || "12");
  const fv = amount * Math.pow(1 + rate/100, years);
  const absoluteReturn = ((fv - amount) / amount) * 100;
  return new Response(JSON.stringify({ amount, years, rate, fv, absoluteReturn }), { status: 200, headers: { "Content-Type": "application/json" } });
}