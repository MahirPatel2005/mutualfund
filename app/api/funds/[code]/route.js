// app/api/funds/[code]/route.js
export async function GET(req, context) {
  try {
    // IMPORTANT: await context before using params
    const { params } = await context;
    const code = params?.code;
    if (!code) {
      return new Response(JSON.stringify({ error: "code missing" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }

    const upstream = await fetch(`https://api.mfapi.in/mf/${code}`);
    if (!upstream.ok) {
      return new Response(JSON.stringify({ error: "upstream error", status: upstream.status }), { status: 502, headers: { "Content-Type": "application/json" } });
    }
    const json = await upstream.json();
    return new Response(JSON.stringify(json), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (err) {
    console.error("api/funds/[code] error:", err);
    return new Response(JSON.stringify({ error: "internal", details: String(err) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}
