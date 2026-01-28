// DPRPageComplete.jsx

import React, { useEffect, useState, useMemo } from "react";

const API_URL = "http://localhost:8080/api";

const normalizeAuthHeader = (auth) => {
  if (!auth) return "";
  return auth.startsWith("Bearer ") ? auth : `Bearer ${auth}`;
};

export default function DPRPageComplete({ auth }) {
  const authHeader = useMemo(() => normalizeAuthHeader(auth), [auth]);

  const getYesterdayDate = () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toLocaleDateString("en-CA");
  };

  const [reportDate, setReportDate] = useState(getYesterdayDate());
  const [kpis, setKpis] = useState({});
  const [ldoStock, setLdoStock] = useState(null);
  const [shutdownDetails, setShutdownDetails] = useState([]);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingRemarks, setSavingRemarks] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [autoCalculate, setAutoCalculate] = useState(false);
  const [offsetsApplied, setOffsetsApplied] = useState({});

  const [stationManualData, setStationManualData] = useState({
    stn_net_export_exbus: "",
    avg_raw_water_used: "",
    sp_raw_water_used: "",
    ro_running_hour: "",
    ro_production_cum: "",
    coal_indonesian_percent: "",
    coal_southafrica_percent: "",
    coal_domestic_percent: "",
    clarifier_level: "",
  });

  const loadPreview = async () => {
    setLoading(true);
    try {
      const url = `${API_URL}/dpr/kpi/preview?date=${encodeURIComponent(reportDate)}`;
      const res = await fetch(url, {
        headers: { Authorization: authHeader },
      });
      const data = await res.json();
      
      setKpis(data.kpis || {});
      setLdoStock(data.ldo_stock || null);
      setShutdownDetails(data.shutdown_details || []);
      setOffsetsApplied(data.offsets_applied || {});
      
    } catch (err) {
      console.error("Preview load failed", err);
    } finally {
      setLoading(false);
    }
  };

  const loadRemarks = async () => {
    try {
      const url = `${API_URL}/dpr/remarks?date=${encodeURIComponent(reportDate)}`;
      const res = await fetch(url, {
        headers: { Authorization: authHeader },
      });
      
      if (res.ok) {
        const data = await res.json();
        setRemarks(data.remarks || "");
      } else {
        setRemarks("");
      }
    } catch (err) {
      console.error("Remarks load failed", err);
      setRemarks("");
    }
  };

  useEffect(() => {
    loadRemarks();
    if (autoCalculate) {
      loadPreview();
    }
  }, [reportDate, authHeader]);

  useEffect(() => {
    if (autoCalculate) {
      loadPreview();
    }
  }, [autoCalculate]);

  const saveRemarks = async () => {
    setSavingRemarks(true);
    try {
      await fetch(`${API_URL}/dpr/remarks/save`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          date: reportDate,
          remarks: remarks,
        }),
      });

      alert("✅ Remarks saved successfully!");
    } catch (err) {
      console.error("Remarks save failed", err);
      alert("❌ Failed to save remarks");
    } finally {
      setSavingRemarks(false);
    }
  };

  const saveDPR = async () => {
    setSaving(true);
    try {
      const payload = {
        date: reportDate,
        remarks: remarks,
        computed_kpis: {
          "Unit-1": Object.fromEntries(
            Object.entries(kpis["Unit-1"] || {}).map(([k, v]) => [k, v?.day])
          ),
          "Unit-2": Object.fromEntries(
            Object.entries(kpis["Unit-2"] || {}).map(([k, v]) => [k, v?.day])
          ),
          Station: {
            ...Object.fromEntries(
              Object.entries(kpis["Station"] || {}).map(([k, v]) => [k, v?.day])
            ),
            ...stationManualData
          },
        },
        ldo_stock: ldoStock,
        shutdown_details: shutdownDetails,
      };

      await fetch(`${API_URL}/dpr/kpi/save`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      alert("✅ DPR saved successfully!");
    } catch (err) {
      console.error("Save failed", err);
      alert("❌ Failed to save DPR");
    } finally {
      setSaving(false);
    }
  };

  const v = (unit, kpi, period, d = 2) => {
    const val = kpis?.[unit]?.[kpi]?.[period];
    if (val === undefined || val === null || Number.isNaN(val)) return "—";
    return Number(val).toFixed(d);
  };

  const downloadPDF = async () => {
    setGenerating(true);
    try {
      const url = `${API_URL}/dpr/pdf/download?date=${encodeURIComponent(reportDate)}`;
      const response = await fetch(url, {
        method: "GET",
        headers: { Authorization: authHeader },
      });

      if (!response.ok) throw new Error("PDF generation failed");

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `DPR_Report_${reportDate}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);

      alert(`✅ PDF downloaded: DPR_Report_${reportDate}.pdf`);
    } catch (err) {
      console.error("PDF failed", err);
      alert(`❌ PDF failed: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const Row = ({ label, kpi, unit = "", decimals = 2 }) => (
    <tr className="border-b border-gray-200 hover:bg-orange-50/30 transition-all duration-150">
      <td className="py-3 px-4 text-left font-semibold text-gray-800 text-xs bg-gradient-to-r from-gray-50 to-gray-100 border-r-2 border-orange-200">
        {label}
        {unit && <span className="text-[10px] text-gray-500 ml-1.5 font-medium">({unit})</span>}
      </td>

      {/* Station First */}
      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Station-${p}`}
          className="py-3 px-4 text-center text-xs font-bold text-orange-800 tabular-nums bg-gradient-to-b from-orange-50 to-orange-100 border-r border-orange-200"
        >
          {v("Station", kpi, p, decimals)}
        </td>
      ))}

      {/* Unit-1 */}
      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Unit-1-${p}`}
          className="py-3 px-4 text-center text-xs font-semibold text-gray-700 tabular-nums bg-white border-r border-gray-200"
        >
          {v("Unit-1", kpi, p, decimals)}
        </td>
      ))}

      {/* Unit-2 */}
      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Unit-2-${p}`}
          className="py-3 px-4 text-center text-xs font-semibold text-gray-700 tabular-nums bg-white border-r border-gray-200"
        >
          {v("Unit-2", kpi, p, decimals)}
        </td>
      ))}
    </tr>
  );

  const updateShutdownDetail = (index, field, value) => {
    const updated = [...shutdownDetails];
    if (!updated[index]) {
      updated[index] = {
        unit: "",
        outage_type: "",
        shutdown_date: "",
        shutdown_time: "",
        reason: "",
        synchronization_date: "",
        synchronization_time: ""
      };
    }
    updated[index][field] = value;
    setShutdownDetails(updated);
  };

  const addShutdownRow = () => {
    setShutdownDetails([
      ...shutdownDetails,
      {
        unit: "Unit-1",
        outage_type: "",
        shutdown_date: "",
        shutdown_time: "",
        reason: "",
        synchronization_date: "",
        synchronization_time: ""
      }
    ]);
  };

  const removeShutdownRow = (index) => {
    setShutdownDetails(shutdownDetails.filter((_, i) => i !== index));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-orange-50 p-6">
      <div className="max-w-[98%] mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden border-2 border-gray-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 via-orange-600 to-red-600 text-white px-8 py-6 shadow-lg">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-black tracking-tight">
                2×125 MW CPP, JSL STAINLESS LTD, KNIC, JAJPUR, ODISHA
              </h1>
              <p className="text-sm mt-2 font-semibold">
                PLANT PERFORMANCE REPORT FOR THE DATE:{" "}
                {new Date(reportDate).toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
              <p className="text-xs mt-1.5 opacity-95 font-medium">
                From 01-04-2025 To {new Date(reportDate).toLocaleDateString("en-GB")} (00:00 hr to 23:59)
              </p>
            </div>

            <div className="flex gap-3 items-center">
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="px-4 py-2.5 text-sm border-2 border-white rounded-lg bg-white text-gray-800 font-semibold focus:outline-none focus:ring-2 focus:ring-orange-300 shadow-md"
              />

              <button
                onClick={loadPreview}
                disabled={loading}
                className="px-5 py-2.5 bg-white text-orange-600 rounded-lg font-bold text-sm hover:bg-orange-50 disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-orange-600 border-t-transparent rounded-full animate-spin"></div>
                    Calculating...
                  </>
                ) : (
                  <>🔄 Calculate</>
                )}
              </button>

              <label className="flex items-center gap-2 cursor-pointer bg-white/20 px-4 py-2.5 rounded-lg backdrop-blur-sm">
                <input
                  type="checkbox"
                  checked={autoCalculate}
                  onChange={(e) => setAutoCalculate(e.target.checked)}
                  className="w-5 h-5 accent-orange-500"
                />
                <span className="text-sm font-bold">Auto</span>
              </label>

              <button
                onClick={downloadPDF}
                disabled={generating || loading}
                className="px-5 py-2.5 bg-white text-green-600 rounded-lg font-bold text-sm hover:bg-green-50 disabled:opacity-60 transition-all shadow-lg flex items-center gap-2"
              >
                {generating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                    Generating...
                  </>
                ) : (
                  <>📄 PDF</>
                )}
              </button>

              <button
                onClick={saveDPR}
                disabled={saving}
                className="px-5 py-2.5 bg-white text-orange-600 rounded-lg font-bold text-sm hover:bg-orange-50 disabled:opacity-60 transition-all shadow-lg border-2 border-white"
              >
                {saving ? "⏳ Saving…" : "💾 Save DPR"}
              </button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        {loading && Object.keys(kpis).length === 0 ? (
          <div className="text-center py-32">
            <div className="w-16 h-16 border-4 border-gray-200 border-t-orange-500 rounded-full animate-spin mx-auto mb-6"></div>
            <p className="text-gray-600 text-base font-semibold">Loading KPIs…</p>
          </div>
        ) : (
          <>
            {/* Main Tables Container */}
            <div className="p-6 space-y-6">
              {/* Main KPI Table */}
              <div className="border-2 border-gray-300 rounded-xl overflow-hidden shadow-lg">
                <div className="bg-gradient-to-r from-gray-700 to-gray-800 text-white font-bold py-3 px-6 text-sm flex items-center gap-2">
                  <span className="text-lg">📊</span>
                  <span>KEY PLANT PARAMETERS</span>
                </div>
                
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr>
                        <th
                          rowSpan="2"
                          className="bg-gradient-to-b from-gray-700 to-gray-800 text-white py-4 px-4 text-left font-bold min-w-[240px] border-r-2 border-orange-400 sticky left-0 z-20 shadow-lg"
                        >
                          Parameters
                        </th>
                        <th
                          colSpan="3"
                          className="bg-gradient-to-b from-orange-500 to-orange-600 text-white py-4 px-4 font-black border-r-2 border-gray-400"
                        >
                          STATION
                        </th>
                        <th
                          colSpan="3"
                          className="bg-gradient-to-b from-gray-500 to-gray-600 text-white py-4 px-4 font-black border-r-2 border-gray-400"
                        >
                          UNIT-1
                        </th>
                        <th
                          colSpan="3"
                          className="bg-gradient-to-b from-gray-500 to-gray-600 text-white py-4 px-4 font-black"
                        >
                          UNIT-2
                        </th>
                      </tr>
                      <tr>
                        {/* Station Headers */}
                        {["Day", "Month", "Year"].map((h) => (
                          <th
                            key={`st-${h}`}
                            className="bg-orange-400 text-white py-3 px-4 font-bold text-[11px] border-r border-orange-300"
                          >
                            {h}
                          </th>
                        ))}
                        {/* Unit-1 Headers */}
                        {["Day", "Month", "Year"].map((h) => (
                          <th
                            key={`u1-${h}`}
                            className="bg-gray-400 text-white py-3 px-4 font-bold text-[11px] border-r border-gray-300"
                          >
                            {h}
                          </th>
                        ))}
                        {/* Unit-2 Headers */}
                        {["Day", "Month", "Year"].map((h) => (
                          <th
                            key={`u2-${h}`}
                            className="bg-gray-400 text-white py-3 px-4 font-bold text-[11px] border-r border-gray-300"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-200">
                      <Row label="Generation in MU" kpi="generation" unit="MU" decimals={3} />
                      <Row label="PLF %" kpi="plf_percent" unit="%" decimals={2} />
                      <Row label="Running Hour" kpi="running_hour" unit="Hr" decimals={2} />
                      <Row label="Plant Availability Factor %" kpi="plant_availability_percent" unit="%" decimals={2} />
                      <Row label="Planned Outage in Hour" kpi="planned_outage_hour" unit="Hr" decimals={2} />
                      <Row label="Planned Outage %" kpi="planned_outage_percent" unit="%" decimals={2} />
                      <Row label="Strategic Outage in Hour" kpi="strategic_outage_hour" unit="Hr" decimals={2} />
                      <Row label="Coal Consumption in T" kpi="coal_consumption" unit="T" decimals={3} />
                      <Row label="Sp. Coal Consumption in kg/kwh" kpi="specific_coal" unit="kg/kWh" decimals={3} />
                      <Row label="Average GCV of Coal in kcal/kg" kpi="gcv" unit="kcal/kg" decimals={2} />
                      <Row label="Heat Rate in kcal/kwh" kpi="heat_rate" unit="kcal/kWh" decimals={2} />
                      <Row label="LDO / HSD Consumption in KL" kpi="oil_consumption" unit="KL" decimals={3} />
                      <Row label="Specific Oil Consumption in ml/kwh" kpi="specific_oil" unit="ml/kWh" decimals={3} />
                      <Row label="Aux. Power Consumption in MU" kpi="aux_power" unit="MU" decimals={3} />
                      <Row label="Aux. Power Consumption %" kpi="aux_power_percent" unit="%" decimals={2} />
                      <Row label="Stack Emission (SPM) in mg/Nm3" kpi="stack_emission" unit="mg/Nm³" decimals={2} />
                      <Row label="Steam Generation in T" kpi="steam_generation" unit="T" decimals={3} />
                      <Row label="Sp. Steam Consumption T/Mwh" kpi="specific_steam" unit="T/MWh" decimals={3} />
                      <Row label="DM Water Consumption in Cu. M" kpi="dm_water" unit="Cu.M" decimals={3} />
                      <Row label="Specific DM Wtr. Consumption in %" kpi="specific_dm_percent" unit="%" decimals={2} />
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Three Column Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* STATION PARAMETERS */}
                <div className="border-2 border-gray-300 rounded-xl overflow-hidden shadow-lg">
                  <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white font-bold py-3 px-4 text-sm flex items-center gap-2">
                    <span className="text-lg">⚙️</span>
                    <span>STATION PARAMETERS</span>
                  </div>

                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-200 font-bold border-b-2 border-gray-300">
                        <td className="py-2.5 px-3 text-left bg-gray-100">Parameter</td>
                        <td className="py-2.5 px-3 text-center bg-orange-50">Day</td>
                        <td className="py-2.5 px-3 text-center bg-blue-50">Month</td>
                        <td className="py-2.5 px-3 text-center bg-green-50">Year</td>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {[
                        { label: "Stn. net Export (Ex-Bus), MU", kpi: "stn_net_export_mu", decimals: 3 },
                        { label: "Avg. Raw Water Used, Cu.M/Hr", kpi: "avg_raw_water_m3_per_hr", decimals: 2 },
                        { label: "Total Raw Water Used, Cu.M", kpi: "total_raw_water_used_m3", decimals: 2 },
                        { label: "Sp. Raw Water Used, Ltr/Kwh", kpi: "sp_raw_water_l_per_kwh", decimals: 3 },
                        { label: "RO Plant Running Hour", kpi: "ro_running_hour", decimals: 2 },
                        { label: "RO Plant Production, Cu.M", kpi: "ro_production_cum", decimals: 2 },
                        { label: "Total DM Water Used, Cu.M", kpi: "total_dm_water_used_m3", decimals: 3 },
                        { label: "Indonesian Coal %", kpi: "coal_indonesian_percent", decimals: 2 },
                        { label: "South African Coal %", kpi: "coal_southafrica_percent", decimals: 2 },
                        { label: "Domestic Coal %", kpi: "coal_domestic_percent", decimals: 2 },
                        { label: "Clarifier Rsver Lvl %", kpi: "clarifier_level", decimals: 2 },
                      ].map((item, idx) => (
                        <tr key={idx} className="hover:bg-orange-50/30 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-gray-700 bg-gray-50">{item.label}</td>
                          <td className="py-2.5 px-3 text-center font-bold text-gray-700 bg-orange-50">
                            {v("Station", item.kpi, "day", item.decimals)}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-blue-700 bg-blue-50">
                            {v("Station", item.kpi, "month", item.decimals)}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-green-700 bg-green-50">
                            {v("Station", item.kpi, "year", item.decimals)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* LDO STATUS */}
                <div className="border-2 border-gray-300 rounded-xl overflow-hidden shadow-lg">
                  <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white font-bold py-3 px-4 text-sm flex items-center gap-2">
                    <span className="text-lg">🛢️</span>
                    <span>LDO STATUS</span>
                  </div>

                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-200 font-bold border-b-2 border-gray-300">
                        <td className="py-2.5 px-3 text-left bg-gray-100">Description</td>
                        <td className="py-2.5 px-3 text-center bg-blue-50">Tank 1</td>
                        <td className="py-2.5 px-3 text-center bg-green-50">Tank 2</td>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      <tr className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-gray-700 bg-gray-50">Initial Stock</td>
                        <td className="py-2.5 px-3 text-center font-bold text-blue-700">
                          {ldoStock?.tank1?.initial_stock?.toFixed(2) || "0.00"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-green-700">
                          {ldoStock?.tank2?.initial_stock?.toFixed(2) || "0.00"}
                        </td>
                      </tr>
                      <tr className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-gray-700 bg-gray-50">Receipt (Today)</td>
                        <td className="py-2.5 px-3 text-center font-bold text-blue-700">
                          {ldoStock?.tank1?.receipt_today?.toFixed(2) || "0.00"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-green-700">
                          {ldoStock?.tank2?.receipt_today?.toFixed(2) || "0.00"}
                        </td>
                      </tr>
                      <tr className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-gray-700 bg-gray-50">Receipt: Month</td>
                        <td className="py-2.5 px-3 text-center font-bold text-blue-700">
                          {ldoStock?.tank1?.receipt_month?.toFixed(2) || "0.00"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-green-700">
                          {ldoStock?.tank2?.receipt_month?.toFixed(2) || "0.00"}
                        </td>
                      </tr>
                      <tr className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-gray-700 bg-gray-50">Receipt: Yearly</td>
                        <td className="py-2.5 px-3 text-center font-bold text-blue-700">
                          {ldoStock?.tank1?.receipt_year?.toFixed(2) || "0.00"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-green-700">
                          {ldoStock?.tank2?.receipt_year?.toFixed(2) || "0.00"}
                        </td>
                      </tr>
                      <tr className="hover:bg-red-50/30 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-gray-700 bg-gray-50">Usage 125 MW #1</td>
                        <td className="py-2.5 px-3 text-center font-bold text-red-600">
                          {ldoStock?.usage?.unit1_tank1_day?.toFixed(2) || "0.00"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-red-600">
                          {ldoStock?.usage?.unit1_tank2_day?.toFixed(2) || "0.00"}
                        </td>
                      </tr>
                      <tr className="hover:bg-red-50/30 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-gray-700 bg-gray-50">Usage 125 MW #2</td>
                        <td className="py-2.5 px-3 text-center font-bold text-red-600">
                          {ldoStock?.usage?.unit2_tank1_day?.toFixed(2) || "0.00"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-red-600">
                          {ldoStock?.usage?.unit2_tank2_day?.toFixed(2) || "0.00"}
                        </td>
                      </tr>
                      <tr className="hover:bg-red-50/30 transition-colors bg-red-50">
                        <td className="py-2.5 px-3 font-bold text-gray-800 bg-gray-100">Total Usage CPP</td>
                        <td className="py-2.5 px-3 text-center font-black text-red-700">
                          {ldoStock?.usage?.tank1_total_day?.toFixed(2) || "0.00"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-black text-red-700">
                          {ldoStock?.usage?.tank2_total_day?.toFixed(2) || "0.00"}
                        </td>
                      </tr>
                      <tr className="hover:bg-red-50/30 transition-colors bg-red-50">
                        <td className="py-2.5 px-3 font-bold text-gray-800 bg-gray-100">Used: {new Date(reportDate).toLocaleDateString('en-US', { month: 'short' })}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-red-700">
                      {ldoStock?.usage?.tank1_total_month?.toFixed(2) || "0.00"}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-red-700">
                      {ldoStock?.usage?.tank2_total_month?.toFixed(2) || "0.00"}
                    </td>
                  </tr>
                  <tr className="hover:bg-red-50/30 transition-colors bg-red-50">
                    <td className="py-2.5 px-3 font-bold text-gray-800 bg-gray-100">Used: Yearly</td>
                    <td className="py-2.5 px-3 text-center font-black text-red-700">
                      {ldoStock?.usage?.tank1_total_year?.toFixed(2) || "0.00"}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-red-700">
                      {ldoStock?.usage?.tank2_total_year?.toFixed(2) || "0.00"}
                    </td>
                  </tr>
                  <tr className="hover:bg-green-50/30 transition-colors bg-green-50">
                    <td className="py-2.5 px-3 font-bold text-gray-800 bg-gray-100">Closing Stock</td>
                    <td className="py-2.5 px-3 text-center font-black text-green-700">
                      {ldoStock?.tank1?.closing_stock?.toFixed(2) || "0.00"}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-green-700">
                      {ldoStock?.tank2?.closing_stock?.toFixed(2) || "0.00"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* SINCE INCEPTION */}
            <div className="border-2 border-gray-300 rounded-xl overflow-hidden shadow-lg">
              <div className="bg-gradient-to-r from-purple-500 to-purple-600 text-white font-bold py-3 px-4 text-sm flex items-center gap-2">
                <span className="text-lg">🏭</span>
                <span>SINCE INCEPTION</span>
              </div>

              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-200 font-bold border-b-2 border-gray-300">
                    <th className="py-2.5 px-3 text-left bg-gray-100">Unit</th>
                    <th className="py-2.5 px-3 text-center bg-purple-50">Gen MU</th>
                    <th className="py-2.5 px-3 text-center bg-blue-50">Run Hrs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {/* Unit-1 */}
                  <tr className="hover:bg-purple-50/30 transition-colors">
                    <td className="py-2.5 px-3 font-bold text-gray-800 bg-gray-50">Unit-1</td>
                    <td className="py-2.5 px-3 text-center font-bold text-purple-700">
                      {kpis?.["Unit-1"]?.inception?.gen_mu_since_inception?.toFixed(3) || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-blue-700">
                      {kpis?.["Unit-1"]?.inception?.running_hours_since_inception?.toFixed(2) || "—"}
                    </td>
                  </tr>
                  
                  {/* Unit-1 Status */}
                  <tr className="hover:bg-purple-50/30 transition-colors">
                    <td colSpan="3" className="py-2.5 px-3">
                      <div className="flex items-center justify-center gap-2">
                        <span
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                            kpis?.["Unit-1"]?.inception?.running_since_status === "RUNNING"
                              ? "bg-green-100 text-green-800 border-2 border-green-300"
                              : "bg-red-100 text-red-800 border-2 border-red-300"
                          }`}
                        >
                          {kpis?.["Unit-1"]?.inception?.running_since_status || "—"}
                        </span>
                        {kpis?.["Unit-1"]?.inception?.running_since_datetime && (
                          <span className="text-gray-600 text-[10px] font-semibold">
                            {new Date(kpis["Unit-1"].inception.running_since_datetime).toLocaleString("en-IN", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>

                  {/* Unit-2 */}
                  <tr className="hover:bg-purple-50/30 transition-colors">
                    <td className="py-2.5 px-3 font-bold text-gray-800 bg-gray-50">Unit-2</td>
                    <td className="py-2.5 px-3 text-center font-bold text-purple-700">
                      {kpis?.["Unit-2"]?.inception?.gen_mu_since_inception?.toFixed(3) || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-blue-700">
                      {kpis?.["Unit-2"]?.inception?.running_hours_since_inception?.toFixed(2) || "—"}
                    </td>
                  </tr>
                  
                  {/* Unit-2 Status */}
                  <tr className="hover:bg-purple-50/30 transition-colors">
                    <td colSpan="3" className="py-2.5 px-3">
                      <div className="flex items-center justify-center gap-2">
                        <span
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                            kpis?.["Unit-2"]?.inception?.running_since_status === "RUNNING"
                              ? "bg-green-100 text-green-800 border-2 border-green-300"
                              : "bg-red-100 text-red-800 border-2 border-red-300"
                          }`}
                        >
                          {kpis?.["Unit-2"]?.inception?.running_since_status || "—"}
                        </span>
                        {kpis?.["Unit-2"]?.inception?.running_since_datetime && (
                          <span className="text-gray-600 text-[10px] font-semibold">
                            {new Date(kpis["Unit-2"].inception.running_since_datetime).toLocaleString("en-IN", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Shutdown Details - Read Only */}
<div className="border-2 border-gray-300 rounded-xl overflow-hidden shadow-lg">
  <div className="bg-gradient-to-r from-red-500 to-red-600 text-white font-bold py-3 px-6 text-sm">
    <div className="flex items-center gap-2">
      <span className="text-lg">⚠️</span>
      <span>SHUT DOWN OR SYNCHRONISATION DETAILS</span>
    </div>
  </div>

  <div className="overflow-x-auto">
    <table className="w-full text-xs">
      <thead>
        <tr className="bg-gray-200 font-bold border-b-2 border-gray-300">
          <th className="py-3 px-4 text-left">UNIT</th>
          <th className="py-3 px-4 text-center">Outage Type</th>
          <th className="py-3 px-4 text-center">Shutdown Date</th>
          <th className="py-3 px-4 text-center">Shutdown Time</th>
          <th className="py-3 px-4 text-center">Reason</th>
          <th className="py-3 px-4 text-center">Sync Date</th>
          <th className="py-3 px-4 text-center">Sync Time</th>
        </tr>
      </thead>
      <tbody>
        {shutdownDetails.length === 0 ? (
          <tr>
            <td colSpan="7" className="py-8 text-center text-gray-500 italic font-medium">
              No shutdown records for this date
            </td>
          </tr>
        ) : (
          shutdownDetails.map((detail, idx) => (
            <tr key={idx} className="border-b hover:bg-red-50/30 transition-colors">
              <td className="py-3 px-4 text-left font-semibold text-gray-800 bg-gray-50">
                {detail.unit || "—"}
              </td>
              <td className="py-3 px-4 text-center font-medium text-gray-700">
                {detail.outage_type || "—"}
              </td>
              <td className="py-3 px-4 text-center font-medium text-gray-700">
                {detail.shutdown_date 
                  ? new Date(detail.shutdown_date).toLocaleDateString("en-GB")
                  : "—"}
              </td>
              <td className="py-3 px-4 text-center font-medium text-gray-700">
                {detail.shutdown_time || "—"}
              </td>
              <td className="py-3 px-4 text-left font-medium text-gray-700">
                {detail.reason || "—"}
              </td>
              <td className="py-3 px-4 text-center font-medium text-gray-700">
                {detail.synchronization_date
                  ? new Date(detail.synchronization_date).toLocaleDateString("en-GB")
                  : "—"}
              </td>
              <td className="py-3 px-4 text-center font-medium text-gray-700">
                {detail.synchronization_time || "—"}
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
</div>

          {/* Remarks */}
          <div className="border-2 border-gray-300 rounded-xl overflow-hidden shadow-lg">
            <div className="bg-gradient-to-r from-gray-600 to-gray-700 text-white font-bold py-3 px-6 text-sm flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-lg">📝</span>
                <span>REMARKS</span>
              </div>
              <button
                onClick={saveRemarks}
                disabled={savingRemarks}
                className="px-4 py-1.5 bg-white text-gray-700 rounded-lg text-xs font-bold hover:bg-gray-50 shadow-md transition-all disabled:opacity-60"
              >
                {savingRemarks ? "⏳ Saving..." : "💾 Save Remarks"}
              </button>
            </div>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter operational remarks, observations, or notes..."
              className="w-full min-h-[120px] p-5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-y border-0 font-medium leading-relaxed"
            />
          </div>
        </div>
      </>
    )}
  </div>
</div>
);
}