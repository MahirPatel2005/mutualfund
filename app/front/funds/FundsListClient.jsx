"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";

const PAGE_SIZE = 30;

export default function FundsListClient() {
  const [funds, setFunds] = useState([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");

  const fetchFunds = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/funds");
      if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) setFunds(data);
      else if (Array.isArray(data.items)) setFunds(data.items);
      else setFunds([]);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFunds();
  }, [fetchFunds]);

  const filtered = Array.isArray(funds)
    ? funds.filter((f) => {
        if (!query) return true;
        const name = String(f.schemeName || f.scheme_name || f.name || "").toLowerCase();
        const code = String(f.schemeCode || f.scheme_code || f.code || f.id || "").toLowerCase();
        return `${name} ${code}`.includes(query.toLowerCase());
      })
    : [];

  const visible = filtered.slice(0, visibleCount);

  return (
    <div>
      <div className="mb-4 flex gap-2">
        <input
          className="border p-2 rounded flex-1"
          placeholder="Search funds by name or code..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
        />
        <button
          className="bg-blue-600 text-white px-4 rounded"
          onClick={() => {
            setQuery("");
            setVisibleCount(PAGE_SIZE);
          }}
        >
          Reset
        </button>
      </div>

      {loading && <div>Loading funds…</div>}
      {error && <div className="text-red-600">Error: {error}</div>}

      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {visible.map((f) => {
          const code = f.schemeCode || f.scheme_code || f.code || f.id || "unknown";
          const name = f.schemeName || f.scheme_name || f.name || "Unnamed";
          return (
            <li key={String(code)} className="p-3 border rounded shadow-sm hover:shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold">{name}</div>
                  <div className="text-sm text-gray-500">Code: {code}</div>
                </div>
                <div>
                  <Link href={`/front/funds/${code}`} className="text-blue-600">
                    View
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {!loading && visible.length === 0 && (
        <div className="mt-4 text-gray-600">No funds found.</div>
      )}

      <div className="mt-6 flex justify-center">
        {visibleCount < filtered.length ? (
          <button
            className="px-4 py-2 bg-green-600 text-white rounded"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          >
            Load more
          </button>
        ) : (
          filtered.length > 0 && <div className="text-gray-500">End of list</div>
        )}
      </div>
    </div>
  );
}
