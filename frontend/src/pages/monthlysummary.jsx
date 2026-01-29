import React, { useEffect, useState, useMemo, useCallback } from "react";

const API_URL = "http://localhost:8080/api";

const normalizeAuthHeader = (auth) =>
  auth ? (auth.startsWith("Bearer ") ? auth : `Bearer ${auth}`) : "";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

export default function MonthlySummaryPage({ auth }) {
  const authHeader = useMemo(() => normalizeAuthHeader(auth), [auth]);

  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [loading, setLoading] = useState(false);
  const [summaryData, setSummaryData] = useState(null);

  const loadMonthlySummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_URL}/dpr/monthly-summary?year=${year}&month=${month}`,
        { headers: { Authorization: authHeader } }
      );
      setSummaryData(await res.json());
    } catch {
      setSummaryData(null);
    } finally {
      setLoading(false);
    }
  }, [year, month, authHeader]);

  useEffect(() => { loadMonthlySummary(); }, [loadMonthlySummary]);

  const v = (val, d = 2) =>
    val === null || val === undefined || Number.isNaN(val)
      ? "—"
      : Number(val).toFixed(d);

  const monthName = MONTHS[month - 1];
  const lastDay = new Date(year, month, 0).getDate();

  return (
    <div className="min-h-screen bg-gray-100 p-3">
      <div className="max-w-[96%] mx-auto bg-white rounded-md shadow-md">

        {/* ===== HEADER ===== */}
        <div className="border-b border-gray-300 px-5 py-3">
          <div className="flex justify-between items-center gap-4">
            <div>
              <h1 className="text-sm font-bold text-gray-800">
                2×125 MW CPP – JSL Stainless Ltd, KNIC, Jajpur
              </h1>
              <p className="text-xs text-gray-600 mt-0.5">
                Monthly Plant Performance Report · {monthName} {year}
              </p>
              <p className="text-[11px] text-gray-500">
                01-{month.toString().padStart(2,"0")}-{year} to {lastDay}-{month.toString().padStart(2,"0")}-{year}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={month}
                onChange={(e) => setMonth(+e.target.value)}
                className="text-xs px-2 py-1 border border-gray-300 rounded bg-white"
              >
                {MONTHS.map((m, i) => (
                  <option key={i} value={i + 1}>{m}</option>
                ))}
              </select>

              <select
                value={year}
                onChange={(e) => setYear(+e.target.value)}
                className="text-xs px-2 py-1 border border-gray-300 rounded bg-white"
              >
                {Array.from({ length: 10 }, (_, i) => 2020 + i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>

              <button
                onClick={loadMonthlySummary}
                disabled={loading}
                className="text-xs px-3 py-1 rounded bg-orange-500 text-white font-semibold hover:bg-orange-600 disabled:opacity-60"
              >
                {loading ? "Loading…" : "Refresh"}
              </button>
            </div>
          </div>
        </div>

        {/* ===== TABLE ===== */}
        {loading ? (
          <div className="py-20 text-center text-gray-500 text-sm">
            Loading monthly summary…
          </div>
        ) : summaryData?.daily_data?.length ? (
          <div className="overflow-x-auto p-3">
            <table className="w-full text-[11px] border border-gray-300">
              <thead>
                <tr>
                  <th rowSpan="2" className="bg-gray-700 text-white px-2 py-2 border">
                    Date
                  </th>
                  {["UNIT-1","UNIT-2","STATION"].map((u) => (
                    <th key={u} colSpan="5"
                      className="bg-orange-500 text-white py-2 border border-white">
                      {u}
                    </th>
                  ))}
                </tr>
                <tr>
                  {Array(3).fill(null).map((_, i) =>
                    ["PAF %","PLF %","APC %","SCC","Run Hrs"].map((h) => (
                      <th key={`${i}-${h}`}
                        className="bg-gray-100 text-gray-700 py-1 border border-gray-300 font-semibold">
                        {h}
                      </th>
                    ))
                  )}
                </tr>
              </thead>

              <tbody>
                {summaryData.daily_data.map((d, i) => {
                  const dt = new Date(d.date);
                  return (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="text-center font-medium bg-gray-50 border">
                        {dt.getDate()}-{MONTHS[dt.getMonth()].slice(0,3)}-{dt.getFullYear().toString().slice(2)}
                      </td>

                      {["Unit-1","Unit-2","Station"].flatMap((u, idx) =>
                        ["paf_percent","plf_percent","apc_percent","scc","run_hrs"].map((k) => (
                          <td key={`${u}-${k}`}
                            className={`text-center border tabular-nums ${
                              u==="Station" ? "font-semibold text-gray-800 bg-gray-50" : ""
                            }`}>
                            {v(d[u]?.[k], k==="scc" ? 3 : 2)}
                          </td>
                        ))
                      )}
                    </tr>
                  );
                })}

                {summaryData.monthly_average && (
                  <tr className="bg-gray-200 font-bold border-t-2 border-gray-400">
                    <td className="text-center py-2">Monthly Avg / Sum</td>
                    {["Unit-1","Unit-2","Station"].flatMap((u) =>
                      ["paf_percent","plf_percent","apc_percent","scc","run_hrs"].map((k) => (
                        <td key={`${u}-avg-${k}`} className="text-center">
                          {v(summaryData.monthly_average[u]?.[k], k==="scc" ? 3 : 2)}
                        </td>
                      ))
                    )}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-20 text-center text-gray-500 text-sm">
            No data available
          </div>
        )}
      </div>
    </div>
  );
}
