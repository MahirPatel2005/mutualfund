export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const capital = parseFloat(searchParams.get("capital") || "0");
  const years = parseFloat(searchParams.get("years") || "1");
  const withdrawal = parseFloat(searchParams.get("withdrawal") || "0");
  const rate = parseFloat(searchParams.get("rate") || "8"); // annual %
  const months = Math.round(years * 12);
  const r = rate / 12 / 100;
  let balance = capital;
  const history = [];
  for (let i=0;i<months;i++) {
    // accrue
    balance = balance * (1 + r);
    // withdraw at month end
    balance = balance - withdrawal;
    history.push({ month: i+1, balance: balance < 0 ? 0 : Number(balance.toFixed(2)) });
    if (balance <= 0) break;
  }
  const ended = balance <= 0 ? true : false;
  return new Response(JSON.stringify({ capital, years, months, withdrawal, rate, ended, remainingBalance: Math.max(0, Number(balance.toFixed(2))), history }), { status: 200, headers: { "Content-Type": "application/json" } });
}