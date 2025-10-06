export async function GET(req) {
  const { searchParams } = new URL(req.url);
  let capital = parseFloat(searchParams.get("capital") || "0");
  const years = parseFloat(searchParams.get("years") || "1");
  const initWithdrawal = parseFloat(searchParams.get("withdrawal") || "0");
  const step = parseFloat(searchParams.get("step") || "5"); // annual increase %
  const rate = parseFloat(searchParams.get("rate") || "8");
  const months = Math.round(years * 12);
  const r = rate / 12 / 100;
  let withdrawal = initWithdrawal;
  const history = [];
  for (let m=0;m<months;m++) {
    // increase withdrawal at year boundaries (every 12 months, except month 0)
    if (m % 12 === 0 && m !== 0) {
      withdrawal = withdrawal * (1 + step/100);
    }
    capital = capital * (1 + r) - withdrawal;
    history.push({ month: m+1, withdrawal: Number(withdrawal.toFixed(2)), balance: Number(Math.max(0, capital).toFixed(2)) });
    if (capital <= 0) break;
  }
  return new Response(JSON.stringify({ initWithdrawal, step, years, rate, ended: capital <=0, remainingBalance: Math.max(0, Number(capital.toFixed(2))), history }), { status: 200, headers: { "Content-Type": "application/json" } });
}