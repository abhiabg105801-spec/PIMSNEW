// DPRPageComplete.jsx

import React, { useEffect, useState, useMemo } from "react";

import {
  CalendarDays,
  Calculator,
  FileDown,
  Save,
  Zap
} from "lucide-react";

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
  const [dmWaterTotal, setDmWaterTotal] = useState(0);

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

  const resetAllData = () => {
    setKpis({});
    setLdoStock(null);
    setShutdownDetails([]);
    setRemarks("");
    setDmWaterTotal(0);
    setOffsetsApplied({});
    setStationManualData({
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
  };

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
      await loadDMWaterTotal();
      
    } catch (err) {
      console.error("Preview load failed", err);
      resetAllData();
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
    resetAllData();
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

  const handleDateChange = (newDate) => {
    setReportDate(newDate);
    resetAllData();
  };

  const loadDMWaterTotal = async () => {
  try {
    const url = `${API_URL}/dpr/dm-water-total?date=${encodeURIComponent(reportDate)}`;
    const res = await fetch(url, {
      headers: { Authorization: authHeader },
    });
    
    if (res.ok) {
      const data = await res.json();
      setDmWaterTotal(data.total_dm_production || 0);
    } else {
      setDmWaterTotal(0);
    }
  } catch (err) {
    console.error("DM water total load failed", err);
    setDmWaterTotal(0);
  }
};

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
      const buildKPIsForPeriod = (unit, period) => {
        const kpiData = {};
        
        const allKPIs = [
          "generation", "plf_percent", "running_hour", "plant_availability_percent",
          "planned_outage_hour", "planned_outage_percent", "strategic_outage_hour",
          "coal_consumption", "specific_coal", "gcv", "heat_rate",
          "oil_consumption", "specific_oil", "aux_power", "aux_power_percent",
          "stack_emission", "steam_generation", "specific_steam",
          "dm_water", "specific_dm_percent",
          "total_raw_water_used_m3", "avg_raw_water_m3_per_hr", "sp_raw_water_l_per_kwh",
          "total_dm_water_used_m3", "stn_net_export_mu",
          "ro_running_hour", "ro_production_cum",
          "clarifier_level", "coal_indonesian_percent", 
          "coal_southafrica_percent", "coal_domestic_percent"
        ];
        
        allKPIs.forEach(kpi => {
          const value = kpis?.[unit]?.[kpi]?.[period];
          if (value !== undefined && value !== null && value !== "—") {
            kpiData[kpi] = value;
          }
        });
        
        return kpiData;
      };

      const payload = {
        date: reportDate,
        remarks: remarks,
        
        computed_kpis: {
          "Unit-1": buildKPIsForPeriod("Unit-1", "day"),
          "Unit-2": buildKPIsForPeriod("Unit-2", "day"),
          "Station": buildKPIsForPeriod("Station", "day"),
        },
        
        monthly_kpis: {
          "Unit-1": buildKPIsForPeriod("Unit-1", "month"),
          "Unit-2": buildKPIsForPeriod("Unit-2", "month"),
          "Station": buildKPIsForPeriod("Station", "month"),
        },
        
        yearly_kpis: {
          "Unit-1": buildKPIsForPeriod("Unit-1", "year"),
          "Unit-2": buildKPIsForPeriod("Unit-2", "year"),
          "Station": buildKPIsForPeriod("Station", "year"),
        },
        
        ldo_stock: ldoStock,
        shutdown_details: shutdownDetails,
      };

      const response = await fetch(`${API_URL}/dpr/kpi/save`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (response.ok) {
        alert(`✅ DPR saved successfully!\n\n` +
              `Daily KPIs: ${result.daily.created} created, ${result.daily.updated} updated\n` +
              `Monthly KPIs: ${result.monthly.created} created, ${result.monthly.updated} updated\n` +
              `Yearly KPIs: ${result.yearly.created} created, ${result.yearly.updated} updated\n` +
              `Remarks: ${result.remarks_saved ? 'Saved' : 'Not provided'}`);
      } else {
        throw new Error(result.detail || "Save failed");
      }
    } catch (err) {
      console.error("Save failed", err);
      alert(`❌ Failed to save DPR: ${err.message}`);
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
    <tr className="group border-b border-gray-200 even:bg-gray-50 hover:bg-orange-50 transition-colors duration-150">
      <td className="py-2 px-3 text-left font-semibold text-gray-800 text-[10px] bg-white group-hover:bg-orange-100 group-even:bg-gray-50 group-hover:text-orange-900 border-r border-gray-200 transition-colors duration-150">
        {label}
        {unit && <span className="text-[9px] text-gray-500 ml-1 font-medium group-hover:text-orange-700">({unit})</span>}
      </td>

      {/* Unit-1 First */}
      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Unit-1-${p}`}
          className="py-1 px-1 text-center text-[10px] font-bold text-gray-700 tabular-nums border-r border-gray-200"
        >
          {v("Unit-1", kpi, p, decimals)}
        </td>
      ))}

      {/* Unit-2 */}
      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Unit-2-${p}`}
          className="py-1 px-1 text-center text-[10px] font-bold text-gray-700 tabular-nums border-r border-gray-200"
        >
          {v("Unit-2", kpi, p, decimals)}
        </td>
      ))}

      {/* Station Last */}
      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Station-${p}`}
          className="py-1 px-1 text-center text-[10px] font-bold text-gray-700 tabular-nums border-r border-gray-200"
        >
          {v("Station", kpi, p, decimals)}
        </td>
      ))}
    </tr>
  );

  return (
    <div className="min-h-screen bg-gray-100 p-2">
      <div className="max-w-[98%] mx-auto bg-white rounded-lg shadow-lg overflow-hidden border border-gray-300">

        <div className="bg-zinc-50 px-5 py-3 border-b border-zinc-200 shadow-sm">
  <div className="flex justify-between items-center gap-4">

    {/* ===== LEFT : TITLE ===== */}
    <div className="flex items-center gap-3">
      <div className="p-2 rounded-lg bg-orange-100 border border-orange-300">
        <Zap size={16} className="text-orange-600" />
      </div>

      <h1 className="text-sm font-semibold tracking-wide text-zinc-800">
        PLANT PERFORMANCE REPORT —
        <span className="ml-1 text-orange-700 font-bold">
          {new Date(reportDate).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </span>
      </h1>
    </div>

    {/* ===== RIGHT : CONTROLS ===== */}
    <div className="flex items-center gap-2">

      {/* Date Picker */}
      <div className="relative">
        <CalendarDays
          size={14}
          className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500"
        />
        <input
          type="date"
          value={reportDate}
          onChange={(e) => handleDateChange(e.target.value)}
          className="pl-7 pr-3 py-1.5 text-xs rounded-md
                     bg-white border border-zinc-300 text-zinc-800
                     focus:ring-2 focus:ring-orange-400 outline-none"
        />
      </div>

      {/* Calculate */}
      <button
        onClick={loadPreview}
        disabled={loading}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold
                   bg-zinc-900 text-white hover:bg-zinc-800 shadow
                   disabled:opacity-60 transition-all"
      >
        <Calculator size={14} />
        {loading ? "Calculating…" : "Calculate"}
      </button>

      {/* Auto Toggle 
      <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold
                        bg-white border border-zinc-300 text-zinc-700
                        hover:border-orange-400 cursor-pointer">
        <input
          type="checkbox"
          checked={autoCalculate}
          onChange={(e) => setAutoCalculate(e.target.checked)}
          className="accent-orange-500"
        />
        Auto
      </label>*/}

      {/* PDF */}
      <button
        onClick={downloadPDF}
        disabled={generating || loading}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold
                   bg-zinc-700 text-white hover:bg-zinc-600 shadow
                   disabled:opacity-60 transition-all"
      >
        <FileDown size={14} />
        {generating ? "Generating…" : "PDF"}
      </button>

      {/* Save DPR */}
      <button
        onClick={saveDPR}
        disabled={saving}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold
                   bg-orange-600 text-white hover:bg-orange-700 shadow
                   disabled:opacity-60 transition-all"
      >
        <Save size={14} />
        {saving ? "Saving…" : "Save DPR"}
      </button>
    </div>
  </div>
</div>

        {/* ================= MAIN CONTENT ================= */}
        {loading && Object.keys(kpis).length === 0 ? (
          <div className="text-center py-20 text-sm text-gray-600 font-semibold">
            Loading KPIs…
          </div>
        ) : (
          <>
            <div className="p-4 space-y-4">

              {/* ================= KPI TABLE ================= */}
<div className="border border-zinc-300 rounded-xl overflow-hidden shadow-sm bg-white">

  <div className="overflow-x-auto">
    <table className="w-full text-[11px] border-collapse">

      {/* ===== TABLE HEADER ===== */}
      <thead>
        <tr>
          {/* Parameters */}
          <th
            rowSpan="2"
            className="bg-zinc-600 text-white px-3 py-2.5 text-left font-bold
                       sticky left-0 z-20 border-r border-zinc-600"
          >
            Parameters
          </th>

          {["UNIT-1", "UNIT-2", "STATION"].map((u) => (
            <th
              key={u}
              colSpan="3"
              className="bg-orange-600 text-white py-2.5 font-semibold
                         border-r border-orange-700 tracking-wide"
            >
              {u}
            </th>
          ))}
        </tr>

        <tr>
          {Array(3)
            .fill(null)
            .flatMap(() =>
              ["Day", "Month", "Year"].map((h) => (
                <th
                  key={h}
                  className="bg-zinc-100 text-zinc-700 py-1.5 px-2
                             font-semibold border border-zinc-300"
                >
                  {h}
                </th>
              ))
            )}
        </tr>
      </thead>

      {/* ===== TABLE BODY ===== */}
      <tbody className="divide-y divide-zinc-200">

        <Row label="Generation" kpi="generation" unit="MU" decimals={3} />
        <Row label="PLF" kpi="plf_percent" unit="%" decimals={2} />
        <Row label="Running Hours" kpi="running_hour" unit="Hr" decimals={2} />
        <Row label="Plant Availability Factor" kpi="plant_availability_percent" unit="%" decimals={2} />

        <Row label="Planned Outage" kpi="planned_outage_hour" unit="Hr" decimals={2} />
        <Row label="Planned Outage" kpi="planned_outage_percent" unit="%" decimals={2} />

        <Row label="Strategic Outage" kpi="strategic_outage_hour" unit="Hr" decimals={2} />

        <Row label="Coal Consumption" kpi="coal_consumption" unit="T" decimals={3} />
        <Row label="Specific Coal Consumption" kpi="specific_coal" unit="kg/kWh" decimals={3} />
        <Row label="Average GCV of Coal" kpi="gcv" unit="kcal/kg" decimals={2} />
        <Row label="Heat Rate" kpi="heat_rate" unit="kcal/kWh" decimals={2} />

        <Row label="LDO / HSD Consumption" kpi="oil_consumption" unit="KL" decimals={3} />
        <Row label="Specific Oil Consumption" kpi="specific_oil" unit="ml/kWh" decimals={3} />

        <Row label="Aux. Power Consumption" kpi="aux_power" unit="MU" decimals={3} />
        <Row label="Aux. Power Consumption" kpi="aux_power_percent" unit="%" decimals={2} />

        <Row label="Stack Emission (SPM)" kpi="stack_emission" unit="mg/Nm³" decimals={2} />
        <Row label="Steam Generation" kpi="steam_generation" unit="T" decimals={3} />
        <Row label="Specific Steam Consumption" kpi="specific_steam" unit="T/MWh" decimals={3} />

        <Row label="DM Water Consumption" kpi="dm_water" unit="Cu.M" decimals={3} />
        <Row label="Specific DM Water Consumption" kpi="specific_dm_percent" unit="%" decimals={2} />

      </tbody>
    </table>
  </div>
</div>


              {/* Three Column Layout */}
              {/* Three Column Layout - Updated */}
<div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
  
  {/* LEFT COLUMN - STATION PARAMETERS (Day/Month/Year) */}
  <div className="space-y-4">
    {/* Main Station Parameters */}
    <div className="border border-gray-300 rounded-lg overflow-hidden shadow-md">
      <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white font-bold py-2.5 px-4 text-xs flex items-center gap-2 shadow-sm">
        <span>⚙️</span>
        <span>STATION PARAMETERS</span>
      </div>

      <table className="w-full text-[10px]">
        <thead>
          <tr className="bg-gray-200 font-bold border-b border-gray-300">
            <td className="py-2 px-3 text-left bg-gray-100 border-r border-gray-300">Parameter</td>
            <td className="py-2 px-3 text-center bg-white border-r border-gray-300">Day</td>
            <td className="py-2 px-3 text-center bg-white border-r border-gray-300">Month</td>
            <td className="py-2 px-3 text-center bg-white">Year</td>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {[
            { label: "Stn. net Export (Ex-Bus)", kpi: "stn_net_export_mu", unit: "MU", decimals: 3 },
            { label: "Avg. Raw Water Used", kpi: "avg_raw_water_m3_per_hr", unit: "Cu.M/Hr", decimals: 2 },
            { label: "Total Raw Water Used", kpi: "total_raw_water_used_m3", unit: "Cu.M", decimals: 2 },
            { label: "Sp. Raw Water Used", kpi: "sp_raw_water_l_per_kwh", unit: "Ltr/kWh", decimals: 3 },
            { label: "RO Plant Running Hour", kpi: "ro_running_hour", unit: "Hr", decimals: 2 },
            { label: "RO Plant Production", kpi: "ro_production_cum", unit: "Cu.M", decimals: 2 },
          ].map((item, idx) => (
            <tr key={idx} className="group even:bg-gray-50 hover:bg-orange-50 transition-colors duration-150">
              <td className="py-2 px-3 font-semibold text-gray-700 group-hover:text-orange-900 group-hover:bg-orange-100 border-r border-gray-200 transition-colors duration-150">
                {item.label}
                <span className="text-[9px] text-gray-500 ml-1 font-medium group-hover:text-orange-700">({item.unit})</span>
              </td>
              <td className="py-2 px-3 text-center font-bold text-gray-700 border-r border-gray-200">
                {v("Station", item.kpi, "day", item.decimals)}
              </td>
              <td className="py-2 px-3 text-center font-bold text-gray-700 border-r border-gray-200">
                {v("Station", item.kpi, "month", item.decimals)}
              </td>
              <td className="py-2 px-3 text-center font-bold text-gray-700">
                {v("Station", item.kpi, "year", item.decimals)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    {/* Day Only Parameters */}
    <div className="border border-gray-300 rounded-lg overflow-hidden shadow-md">
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white font-bold py-2.5 px-4 text-xs flex items-center gap-2 shadow-sm">
        <span>📊</span>
        <span>DAY PARAMETERS</span>
      </div>

      <table className="w-full text-[10px]">
        <thead>
          <tr className="bg-gray-200 font-bold border-b border-gray-300">
            <td className="py-2 px-3 text-left bg-gray-100 border-r border-gray-300">Parameter</td>
            <td className="py-2 px-3 text-center bg-white">Day</td>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {/* DM Water Production */}
          <tr className="group even:bg-gray-50 hover:bg-blue-50 transition-colors duration-150">
            <td className="py-2 px-3 font-semibold text-gray-700 group-hover:text-blue-900 group-hover:bg-blue-100 border-r border-gray-200 transition-colors duration-150">
              DM Water Production
              <span className="text-[9px] text-gray-500 ml-1 font-medium group-hover:text-blue-700">(Cu.M)</span>
            </td>
            <td className="py-2 px-3 text-center font-bold text-gray-700">
              {dmWaterTotal.toFixed(2)}
            </td>
          </tr>
          
          {[
            { label: "Indonesian Coal", kpi: "coal_indonesian_percent", unit: "%", decimals: 2 },
            { label: "South African Coal", kpi: "coal_southafrica_percent", unit: "%", decimals: 2 },
            { label: "Domestic Coal", kpi: "coal_domestic_percent", unit: "%", decimals: 2 },
            { label: "Clarifier Reservoir Level", kpi: "clarifier_level", unit: "%", decimals: 2 },
          ].map((item, idx) => (
            <tr key={idx} className="group even:bg-gray-50 hover:bg-blue-50 transition-colors duration-150">
              <td className="py-2 px-3 font-semibold text-gray-700 group-hover:text-blue-900 group-hover:bg-blue-100 border-r border-gray-200 transition-colors duration-150">
                {item.label}
                <span className="text-[9px] text-gray-500 ml-1 font-medium group-hover:text-blue-700">({item.unit})</span>
              </td>
              <td className="py-2 px-3 text-center font-bold text-gray-700">
                {v("Station", item.kpi, "day", item.decimals)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>

  {/* MIDDLE COLUMN - LDO STATUS */}
  <div className="border border-gray-300 rounded-lg overflow-hidden shadow-md h-fit">
    <div className="bg-gradient-to-r from-gray-600 to-gray-700 text-white font-bold py-2.5 px-4 text-xs flex items-center gap-2 shadow-sm">
      <span>🛢️</span>
      <span>LDO STATUS</span>
    </div>

    <table className="w-full text-[10px]">
      <thead>
        <tr className="bg-gray-200 font-bold border-b border-gray-300">
          <td className="py-2 px-3 text-left bg-gray-100 border-r border-gray-300">Description</td>
          <td className="py-2 px-3 text-center bg-white border-r border-gray-300">Tank 1</td>
          <td className="py-2 px-3 text-center bg-white">Tank 2</td>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-200">
        {[
          { label: "Initial Stock", t1: ldoStock?.tank1?.initial_stock, t2: ldoStock?.tank2?.initial_stock },
          { label: "Receipt (Today)", t1: ldoStock?.tank1?.receipt_today, t2: ldoStock?.tank2?.receipt_today },
          { label: "Receipt: Month", t1: ldoStock?.tank1?.receipt_month, t2: ldoStock?.tank2?.receipt_month },
          { label: "Receipt: Yearly", t1: ldoStock?.tank1?.receipt_year, t2: ldoStock?.tank2?.receipt_year },
          { label: "Usage 125 MW #1", t1: ldoStock?.usage?.unit1_tank1_day, t2: ldoStock?.usage?.unit1_tank2_day, highlight: true },
          { label: "Usage 125 MW #2", t1: ldoStock?.usage?.unit2_tank1_day, t2: ldoStock?.usage?.unit2_tank2_day, highlight: true },
          { label: "Total Usage CPP", t1: ldoStock?.usage?.tank1_total_day, t2: ldoStock?.usage?.tank2_total_day, bold: true },
          { label: `Used: ${new Date(reportDate).toLocaleDateString('en-US', { month: 'short' })}`, t1: ldoStock?.usage?.tank1_total_month, t2: ldoStock?.usage?.tank2_total_month, bold: true },
          { label: "Used: Yearly", t1: ldoStock?.usage?.tank1_total_year, t2: ldoStock?.usage?.tank2_total_year, bold: true },
          { label: "Closing Stock", t1: ldoStock?.tank1?.closing_stock, t2: ldoStock?.tank2?.closing_stock, success: true },
        ].map((item, idx) => (
          <tr key={idx} className={`group even:bg-gray-50 hover:bg-orange-50 transition-colors duration-150 ${item.bold ? 'bg-gray-100' : ''} ${item.success ? 'bg-green-50' : ''}`}>
            <td className={`py-2 px-3 font-semibold text-gray-700 group-hover:text-orange-900 group-hover:bg-orange-100 border-r border-gray-200 transition-colors duration-150 ${item.bold ? 'font-bold' : ''}`}>
              {item.label}
            </td>
            <td className={`py-2 px-3 text-center font-bold border-r border-gray-200 ${item.highlight ? 'text-orange-600' : item.success ? 'text-green-700' : 'text-gray-700'}`}>
              {item.t1?.toFixed(2) || "0.00"}
            </td>
            <td className={`py-2 px-3 text-center font-bold ${item.highlight ? 'text-orange-600' : item.success ? 'text-green-700' : 'text-gray-700'}`}>
              {item.t2?.toFixed(2) || "0.00"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>

  {/* RIGHT COLUMN - UNIT STATUS SINCE INCEPTION */}
  <div className="border border-gray-300 rounded-lg overflow-hidden shadow-md h-fit">
    <div className="bg-gradient-to-r from-gray-700 to-gray-800 text-white font-bold py-2.5 px-4 text-xs flex items-center gap-2 shadow-sm">
      <span>🏭</span>
      <span>UNIT STATUS SINCE INCEPTION</span>
    </div>

    <div className="p-4 space-y-3">
      {/* Unit-1 */}
      <div className="border border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm">
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-3 py-2 font-bold text-[11px]">
          UNIT - 1
        </div>
        <div className="p-3 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-semibold text-gray-600">Total Generation</span>
            <span className="text-[11px] font-bold text-gray-800">
              {kpis?.["Unit-1"]?.inception?.gen_mu_since_inception?.toFixed(3) || "—"} <span className="text-[9px] text-gray-500">MU</span>
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-semibold text-gray-600">Total Running Hours</span>
            <span className="text-[11px] font-bold text-gray-800">
              {kpis?.["Unit-1"]?.inception?.running_hours_since_inception?.toFixed(2) || "—"} <span className="text-[9px] text-gray-500">Hrs</span>
            </span>
          </div>
          <div className="pt-2 border-t border-gray-200">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[10px] font-semibold text-gray-600">Current Status:</span>
              <span
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold shadow-sm ${
                  kpis?.["Unit-1"]?.inception?.running_since_status === "RUNNING"
                    ? "bg-green-100 text-green-800 border border-green-300"
                    : "bg-orange-100 text-orange-800 border border-orange-300"
                }`}
              >
                {kpis?.["Unit-1"]?.inception?.running_since_status || "—"}
              </span>
            </div>
            {kpis?.["Unit-1"]?.inception?.running_since_datetime && (
              <div className="text-[9px] text-gray-600 bg-gray-50 p-2 rounded border border-gray-200">
                <span className="font-semibold">Since:</span>{" "}
                <span className="font-bold text-gray-800">
                  {new Date(kpis["Unit-1"].inception.running_since_datetime).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Unit-2 */}
      <div className="border border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm">
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-3 py-2 font-bold text-[11px]">
          UNIT - 2
        </div>
        <div className="p-3 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-semibold text-gray-600">Total Generation</span>
            <span className="text-[11px] font-bold text-gray-800">
              {kpis?.["Unit-2"]?.inception?.gen_mu_since_inception?.toFixed(3) || "—"} <span className="text-[9px] text-gray-500">MU</span>
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-semibold text-gray-600">Total Running Hours</span>
            <span className="text-[11px] font-bold text-gray-800">
              {kpis?.["Unit-2"]?.inception?.running_hours_since_inception?.toFixed(2) || "—"} <span className="text-[9px] text-gray-500">Hrs</span>
            </span>
          </div>
          <div className="pt-2 border-t border-gray-200">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[10px] font-semibold text-gray-600">Current Status:</span>
              <span
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold shadow-sm ${
                  kpis?.["Unit-2"]?.inception?.running_since_status === "RUNNING"
                    ? "bg-green-100 text-green-800 border border-green-300"
                    : "bg-orange-100 text-orange-800 border border-orange-300"
                }`}
              >
                {kpis?.["Unit-2"]?.inception?.running_since_status || "—"}
              </span>
            </div>
            {kpis?.["Unit-2"]?.inception?.running_since_datetime && (
              <div className="text-[9px] text-gray-600 bg-gray-50 p-2 rounded border border-gray-200">
                <span className="font-semibold">Since:</span>{" "}
                <span className="font-bold text-gray-800">
                  {new Date(kpis["Unit-2"].inception.running_since_datetime).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

          {/* Shutdown Details */}
          <div className="border border-gray-300 rounded-lg overflow-hidden shadow-md">
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white font-bold py-2.5 px-4 text-xs flex items-center gap-2 shadow-sm">
              <span>⚠️</span>
              <span>SHUT DOWN OR SYNCHRONISATION DETAILS</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[10px]">
                <thead>
                  <tr className="bg-gray-200 font-bold border-b border-gray-300">
                    <th className="py-2 px-3 text-left border-r border-gray-300">UNIT</th>
                    <th className="py-2 px-3 text-center border-r border-gray-300">Outage Type</th>
                    <th className="py-2 px-3 text-center border-r border-gray-300">Shutdown Date</th>
                    <th className="py-2 px-3 text-center border-r border-gray-300">Shutdown Time</th>
                    <th className="py-2 px-3 text-center border-r border-gray-300">Reason</th>
                    <th className="py-2 px-3 text-center border-r border-gray-300">Sync Date</th>
                    <th className="py-2 px-3 text-center">Sync Time</th>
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
                      <tr key={idx} className="group border-b even:bg-gray-50 hover:bg-orange-50 transition-colors duration-150">
                        <td className="py-2 px-3 text-left font-semibold text-gray-800 group-hover:text-orange-900 group-hover:bg-orange-100 border-r border-gray-200 transition-colors duration-150">
                          {detail.unit || "—"}
                        </td>
                        <td className="py-2 px-3 text-center font-medium text-gray-700 border-r border-gray-200">
                          {detail.outage_type || "—"}
                        </td>
                        <td className="py-2 px-3 text-center font-medium text-gray-700 border-r border-gray-200">
                          {detail.shutdown_date
                            ? new Date(detail.shutdown_date).toLocaleDateString("en-GB")
                            : "—"}
                        </td>
                        <td className="py-2 px-3 text-center font-medium text-gray-700 border-r border-gray-200">
                          {detail.shutdown_time || "—"}
                        </td>
                        <td className="py-2 px-3 text-left font-medium text-gray-700 border-r border-gray-200">
                          {detail.reason || "—"}
                        </td>
                        <td className="py-2 px-3 text-center font-medium text-gray-700 border-r border-gray-200">
                          {detail.synchronization_date
                            ? new Date(detail.synchronization_date).toLocaleDateString("en-GB")
                            : "—"}
                        </td>
                        <td className="py-2 px-3 text-center font-medium text-gray-700">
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
          <div className="border border-gray-300 rounded-lg overflow-hidden shadow-md">
            <div className="bg-gradient-to-r from-gray-600 to-gray-700 text-white font-bold py-2.5 px-4 text-xs flex justify-between items-center shadow-sm">
              <div className="flex items-center gap-2">
                <span>📝</span>
                <span>REMARKS</span>
              </div>
              <button
                onClick={saveRemarks}
                disabled={savingRemarks}
                className="px-3 py-1.5 bg-white text-gray-700 rounded-md text-[10px] font-bold hover:bg-gray-50 shadow-sm transition-all disabled:opacity-60 flex items-center gap-1.5"
              >
                {savingRemarks ? (
                  <>
                    <div className="w-2.5 h-2.5 border-2 border-gray-700 border-t-transparent rounded-full animate-spin"></div>
                    <span>Saving</span>
                  </>
                ) : (
                  <>
                    <span>💾</span>
                    <span>Save Remarks</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter operational remarks, observations, or notes..."
              className="w-full min-h-[120px] p-4 text-xs focus:outline-none focus:ring-2 focus:ring-orange-400 resize-y border-0 font-medium leading-relaxed"
            />
          </div>
        </div>
      </>
    )}
  </div>
</div>
);
}