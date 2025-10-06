export async function GET() {
  const dummy = {
    name: "Demo Portfolio",
    createdAt: new Date().toISOString(),
    holdings: [
      { code: "120503", name: "HDFC Equity Fund", units: 100, avgCost: 200 },
      { code: "100124", name: "ICICI Prudential Equity", units: 50, avgCost: 150 }
    ]
  };
  return new Response(JSON.stringify(dummy), { status: 200, headers: { "Content-Type": "application/json" } });
}
