"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import FundChart from "./FundChart";

export default function FundDetailClient({ code }) {
  const [meta, setMeta] = useState(null);
  const [rolling, setRolling] = useState(null);
  const [interval, setInterval] = useState("1year");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // fetch meta
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetch(`/api/funds/${code}`)
      .then((r) => r.json())
      .then((j) => mounted && setMeta(j.meta || j))
      .catch((e) => setError(e.message || String(e)))
      .finally(() => mounted && setLoading(false));
    return () => (mounted = false);
  }, [code]);

  // fetch rolling return
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetch(`/api/funds/${code}/rollingreturn?series=true&interval=${interval}`)
      .then((r) => r.json())
      .then((j) => mounted && setRolling(j))
      .catch((e) => setError(e.message || String(e)))
      .finally(() => mounted && setLoading(false));
    return () => (mounted = false);
  }, [code, interval]);

  return (
    <div>
      <div className="mb-4">
        <Link href="/front/funds" className="text-blue-600">
          ← Back to funds
        </Link>
      </div>

      {loading && <div>Loading…</div>}
      {error && <div className="text-red-600">Error: {error}</div>}

      {meta && (
        <div className="mb-4 border p-4 rounded">
          <div className="text-xl font-semibold">
            {meta.scheme_name || meta.schemeName || meta.name}
          </div>
          <div className="text-sm text-gray-600">
            Scheme Code: {meta.scheme_code || meta.schemeCode || code}
          </div>
          <div className="text-sm text-gray-600 mt-1">
            Fund House: {meta.fund_house || meta.fundHouse || "N/A"}
          </div>
        </div>
      )}

      <div className="mb-4 flex gap-2">
        {[
          { key: "day", label: "1 Day" },
          { key: "month", label: "1 Month" },
          { key: "1year", label: "1 Year" },
          { key: "3year", label: "3 Years" },
          { key: "5year", label: "5 Years" },
        ].map((it) => (
          <button
            key={it.key}
            className={`px-3 py-1 rounded ${
              interval === it.key ? "bg-blue-600 text-white" : "border"
            }`}
            onClick={() => setInterval(it.key)}
          >
            {it.label}
          </button>
        ))}
      </div>

      <div className="border p-4 rounded">
      {rolling && rolling.results && rolling.results[interval] ? (
        <div>
          <div className="mb-2 font-semibold">
            Rolling Return ({interval})
          </div>
          <div className="mb-2 text-sm text-gray-600">
            From {rolling.results[interval].startDate} to{" "}
            {rolling.results[interval].endDate}
          </div>
          <div className="mb-4">
            Percent: {rolling.results[interval].percentChange}% | Absolute:{" "}
            {rolling.results[interval].absoluteChange}
          </div>
        </div>
      ) : rolling && rolling.samples && rolling.samples.length > 0 ? (
        <div>
          <div className="mb-2 font-semibold">Rolling Return Series ({interval})</div>
          <div className="mb-4">
            <div>Scheme: {rolling.schemeName}</div>
            <div>Window: {rolling.window}</div>
            <div>Count: {rolling.count}</div>
            <div>Average Return: {rolling.averageReturn}%</div>
            <div>Best Return: {rolling.bestReturn}%</div>
            <div>Worst Return: {rolling.worstReturn}%</div>
          </div>
          <div style={{ width: '100%', height: 300 }}>
            <FundChart code={code} interval={interval} />
          </div>
        </div>
      ) : (
        <div>No rolling data available for selected interval.</div>
      )}
      </div>
    </div>
  );
}
