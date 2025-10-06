// next-app/app/api/funds/[code]/rollingreturn/route.js
// Returns day, month, 1year, 3year, 5year returns for a fund code (all intervals in one response)

function parseDMY(s) {
  if (!s) return null;
  const p = String(s).split("-");
  if (p.length !== 3) return null;
  const d = parseInt(p[0], 10), m = parseInt(p[1], 10) - 1, y = parseInt(p[2], 10);
  if (Number.isNaN(d) || Number.isNaN(m) || Number.isNaN(y)) return null;
  return new Date(Date.UTC(y, m, d));
}

function addMonthsUTC(date, months) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
}
function addYearsUTC(date, years) {
  return addMonthsUTC(date, years * 12);
}
function findIndexAtOrBefore(hist, targetDate) {
  let idx = -1;
  for (let i = 0; i < hist.length; i++) {
    if (hist[i].date.getTime() <= targetDate.getTime()) idx = i;
    else break;
  }
  return idx;
}
function cagr(startNav, endNav, years) {
  if (startNav <= 0 || years <= 0) return null;
  return Math.pow(endNav / startNav, 1 / years) - 1;
}

export async function GET(req, context) {
  try {
    const { params } = await context;
    const code = params?.code;
    if (!code) return new Response(JSON.stringify({ error: "code required in route" }), { status: 400, headers: { "Content-Type": "application/json" } });

    const url = new URL(req.url);
    const onDateStr = url.searchParams.get("on");
    const onDate = onDateStr ? parseDMY(onDateStr) : null;
    const annualize = (url.searchParams.get("annualize") || "false").toLowerCase() === "true";
    const series = (url.searchParams.get("series") || "false").toLowerCase() === "true";
    const intervalKey = url.searchParams.get("interval") || "1year";

    // fetch NAV history (mfapi)
    const upstream = await fetch(`https://api.mfapi.in/mf/${code}`);
    if (!upstream.ok) return new Response(JSON.stringify({ error: "upstream fetch failed", status: upstream.status }), { status: 502, headers: { "Content-Type": "application/json" } });
    const json = await upstream.json();
    if (!json || !Array.isArray(json.data) || json.data.length === 0) return new Response(JSON.stringify({ error: "no NAV data available" }), { status: 404, headers: { "Content-Type": "application/json" } });

    // prepare history oldest -> newest with parsed dates
    const history = json.data
      .map(d => ({ dateStr: d.date, nav: parseFloat(String(d.nav).replace(/,/g, "")) }))
      .reverse()
      .map(h => {
        const parts = h.dateStr.split("-");
        let year, month, day;
        if (parts.length === 3) {
          const [p0, p1, p2] = parts;
          if (p2.length === 4) {
            // dd-mm-yyyy
            year = parseInt(p2,10);
            month = parseInt(p1,10);
            day = parseInt(p0,10);
          } else {
            // dd-mm-yy
            year = 2000 + parseInt(p2,10);
            month = parseInt(p1,10);
            day = parseInt(p0,10);
          }
        }
        const date = new Date(Date.UTC(year, month - 1, day));
        return { date, dateStr: h.dateStr, nav: h.nav };
      })
      .filter(h => h.date instanceof Date && !isNaN(h.date.getTime()) && typeof h.nav === "number" && !isNaN(h.nav));

    if (history.length < 1) return new Response(JSON.stringify({ error: "insufficient NAV history" }), { status: 404, headers: { "Content-Type": "application/json" } });

    // intervals to compute
    const intervals = {
      day: { label: "day", months: 0, days: 1, years: 0 },
      month: { label: "month", months: 1, days: 0, years: 0 },
      "1year": { label: "1year", months: 12, days: 0, years: 1 },
      "3year": { label: "3year", months: 36, days: 0, years: 3 },
      "5year": { label: "5year", months: 60, days: 0, years: 5 }
    };

    if (series) {
      const spec = intervals[intervalKey];
      if (!spec) return new Response(JSON.stringify({ error: "invalid interval" }), { status: 400, headers: { "Content-Type": "application/json" } });
      // For series, compute only for the last interval period
      const latestDate = history[history.length - 1].date;
      const periodStartDate = spec.days > 0 ? new Date(latestDate.getTime() - spec.days * 24 * 60 * 60 * 1000) : addMonthsUTC(latestDate, -spec.months);
      const startIndex = findIndexAtOrBefore(history, periodStartDate);
      const seriesData = [];
      for (let i = Math.max(startIndex, Math.max(spec.months, spec.days > 0 ? 1 : 0)); i < history.length; i++) {
        const endIndex = i;
        const endPoint = history[endIndex];
        let startTarget;
        if (spec.days > 0) startTarget = new Date(endPoint.date.getTime() - spec.days * 24 * 60 * 60 * 1000);
        else startTarget = addMonthsUTC(endPoint.date, -spec.months);
        const startIndex = findIndexAtOrBefore(history, startTarget);
        if (startIndex === -1 || startIndex >= endIndex) continue;
        const startPoint = history[startIndex];
        const startNav = startPoint.nav, endNav = endPoint.nav;
        const percentChange = startNav === 0 ? null : Number(((endNav - startNav) / startNav * 100).toFixed(6));
        seriesData.push({
          date: endPoint.dateStr,
          startDate: startPoint.dateStr,
          percentChange
        });
      }
      const validReturns = seriesData.map(d => d.percentChange).filter(p => p != null);
      const averageReturn = validReturns.length > 0 ? Number((validReturns.reduce((sum, p) => sum + p, 0) / validReturns.length).toFixed(2)) : null;
      const bestReturn = validReturns.length > 0 ? Number(Math.max(...validReturns).toFixed(2)) : null;
      const worstReturn = validReturns.length > 0 ? Number(Math.min(...validReturns).toFixed(2)) : null;
      const window = intervalKey === "day" ? "1d" : intervalKey === "month" ? "1m" : intervalKey.replace("year", "y");
      const payload = {
        schemeCode: code,
        schemeName: json.meta?.scheme_name || json.meta?.schemeName || "Unknown",
        window,
        count: seriesData.length,
        averageReturn,
        bestReturn,
        worstReturn,
        samples: seriesData.map(d => ({
          startDate: d.startDate,
          endDate: d.date,
          simpleReturn: d.percentChange
        }))
      };
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    }

    // determine end index (latest or onDate)
    let endIndex = history.length - 1;
    if (onDate) {
      let found = -1;
      for (let i = 0; i < history.length; i++) {
        if (history[i].date.getTime() <= onDate.getTime()) found = i;
        else break;
      }
      if (found === -1) return new Response(JSON.stringify({ error: "no NAV on or before provided 'on' date" }), { status: 404, headers: { "Content-Type": "application/json" } });
      endIndex = found;
    }
    const endPoint = history[endIndex];

    const results = {};
    for (const key of Object.keys(intervals)) {
      const spec = intervals[key];
      let startTarget;
      if (spec.days > 0) startTarget = new Date(endPoint.date.getTime() - spec.days * 24 * 60 * 60 * 1000);
      else startTarget = addMonthsUTC(endPoint.date, -spec.months);

      const startIndex = findIndexAtOrBefore(history, startTarget);
      if (startIndex === -1 || startIndex >= endIndex) {
        results[key] = { error: "insufficient data for interval", startTarget: startTarget.toISOString().slice(0,10) };
        continue;
      }

      const startPoint = history[startIndex];
      const startNav = startPoint.nav, endNav = endPoint.nav;
      const absoluteChange = Number((endNav - startNav).toFixed(6));
      const percentChange = startNav === 0 ? null : Number(((endNav - startNav) / startNav * 100).toFixed(6));
      const annualized = (annualize && spec.years > 0) ? (() => {
        const years = spec.years; // exact years for these keys
        const c = cagr(startNav, endNav, years);
        return c === null ? null : Number((c*100).toFixed(6));
      })() : null;

      results[key] = {
        startDate: startPoint.dateStr,
        endDate: endPoint.dateStr,
        startNav,
        endNav,
        absoluteChange,
        percentChange,
        annualizedPercent: annualized
      };
    }

    const payload = {
      code,
      endDateUsed: endPoint.dateStr,
      results
    };

    return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });

  } catch (err) {
    console.error("rollingreturn error:", err);
    return new Response(JSON.stringify({ error: "internal error", details: String(err) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}