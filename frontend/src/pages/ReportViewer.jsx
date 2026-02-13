import React, { useEffect, useState, useMemo } from "react";
import {
  CalendarDays,
  Calculator,
  FileDown,
  Save,
  Zap,
  TrendingUp,
  Droplet,
  Factory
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

  const resetAllData = () => {
    setKpis({});
    setLdoStock(null);
    setShutdownDetails([]);
    setRemarks("");
    setDmWaterTotal(0);
    setOffsetsApplied({});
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
    <tr className="group border-b border-gray-200 hover:bg-orange-50/40 transition-colors duration-150">
      <td className="py-2.5 px-4 text-left font-semibold text-gray-800 text-[10px] bg-gray-50 border-r border-gray-200 group-hover:bg-orange-100 transition-colors duration-150">
        <div className="flex items-center gap-2">
          <div className="w-1 h-4 bg-orange-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
          {label}
          {unit && <span className="text-[9px] text-gray-500 font-medium">({unit})</span>}
        </div>
      </td>

      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Unit-1-${p}`}
          className="py-2.5 px-2 text-center text-[10px] font-bold text-gray-700 tabular-nums border-r border-gray-200"
        >
          {v("Unit-1", kpi, p, decimals)}
        </td>
      ))}

      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Unit-2-${p}`}
          className="py-2.5 px-2 text-center text-[10px] font-bold text-gray-700 tabular-nums border-r border-gray-200"
        >
          {v("Unit-2", kpi, p, decimals)}
        </td>
      ))}

      {["day", "month", "year"].map((p) => (
        <td
          key={`${kpi}-Station-${p}`}
          className="py-2.5 px-2 text-center text-[10px] font-bold text-gray-700 tabular-nums"
        >
          {v("Station", kpi, p, decimals)}
        </td>
      ))}
    </tr>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-100 via-white to-gray-50">
      <div className="max-w-[98%] mx-auto py-4 px-4">
        
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 mb-4">
          <div className="bg-gradient-to-r from-gray-800 via-gray-900 to-black px-6 py-4 rounded-t-xl border-b-2 border-orange-500">
            <div className="flex justify-between items-center">
              
              <div className="flex items-center gap-4">
                <div className="p-2.5 rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 shadow-lg">
                  <Zap size={20} className="text-white" />
                </div>

                <div>
                  <h1 className="text-base font-black tracking-wide text-white uppercase">
                    Daily Plant Report
                  </h1>
                  <p className="text-xs text-orange-400 font-semibold mt-0.5">
                    {new Date(reportDate).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <CalendarDays
                    size={14}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500"
                  />
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="pl-8 pr-3 py-2 text-xs font-semibold rounded-lg bg-white border-2 border-gray-300 text-gray-800 focus:ring-2 focus:ring-orange-400 focus:border-orange-500 outline-none"
                  />
                </div>

                <button
                  onClick={loadPreview}
                  disabled={loading}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-gradient-to-r from-gray-700 to-gray-800 text-white hover:from-gray-600 hover:to-gray-700 shadow-lg disabled:opacity-60 transition-all"
                >
                  <Calculator size={14} />
                  {loading ? "Calculating…" : "Calculate"}
                </button>

                <button
                  onClick={downloadPDF}
                  disabled={generating || loading}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-gradient-to-r from-zinc-700 to-zinc-800 text-white hover:from-zinc-600 hover:to-zinc-700 shadow-lg disabled:opacity-60 transition-all"
                >
                  <FileDown size={14} />
                  {generating ? "Generating…" : "PDF"}
                </button>

                <button
                  onClick={saveDPR}
                  disabled={saving}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold bg-gradient-to-r from-orange-500 to-orange-600 text-white hover:from-orange-600 hover:to-orange-700 shadow-lg disabled:opacity-60 transition-all"
                >
                  <Save size={14} />
                  {saving ? "Saving…" : "Save DPR"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {loading && Object.keys(kpis).length === 0 ? (
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-20 text-center">
            <div className="inline-block w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-sm text-gray-600 font-semibold">Loading KPIs…</p>
          </div>
        ) : (
          <div className="space-y-4">
            
            {/* Main KPI Table */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-[10px] border-collapse">
                  <thead>
                    <tr>
                      <th
                        rowSpan="2"
                        className="bg-gradient-to-r from-gray-700 to-gray-800 text-white px-4 py-3 text-left font-bold sticky left-0 z-20 border-r-2 border-gray-600"
                      >
                        PARAMETERS
                      </th>

                      {["UNIT-1", "UNIT-2", "STATION"].map((u) => (
                        <th
                          key={u}
                          colSpan="3"
                          className="bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 font-bold border-r-2 border-orange-700 tracking-wide"
                        >
                          {u}
                        </th>
                      ))}
                    </tr>

                    <tr>
                      {Array(3)
                        .fill(null)
                        .flatMap(() =>
                          ["Day", "Month", "Year"].map((h, idx) => (
                            <th
                              key={h + idx}
                              className="bg-gradient-to-b from-gray-100 to-gray-200 text-gray-700 py-2 px-2 font-bold border border-gray-300 text-[10px]"
                            >
                              {h}
                            </th>
                          ))
                        )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-200">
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

            {/* Three Column Layout - Fixed Heights */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              
              {/* LEFT: Station Parameters */}
              <div className="flex flex-col h-[600px]">
                <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden flex-1 flex flex-col">
                  <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white font-bold py-3 px-4 text-xs flex items-center gap-2 shadow-sm border-b-2 border-orange-700">
                    <TrendingUp size={16} />
                    <span className="uppercase tracking-wide">Station Parameters</span>
                  </div>

                  <div className="flex-1 overflow-auto">
                    <table className="w-full text-[10px]">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-gradient-to-b from-gray-100 to-gray-200 font-bold border-b border-gray-300">
                          <td className="py-2.5 px-3 text-left bg-gray-100 border-r border-gray-300">Parameter</td>
                          <td className="py-2.5 px-3 text-center border-r border-gray-300">Day</td>
                          <td className="py-2.5 px-3 text-center border-r border-gray-300">Month</td>
                          <td className="py-2.5 px-3 text-center">Year</td>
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
                          <tr key={idx} className="group hover:bg-orange-50/40 transition-colors duration-150">
                            <td className="py-2.5 px-3 font-semibold text-gray-800 bg-gray-50 border-r border-gray-200 group-hover:bg-orange-100 transition-colors">
                              <div className="flex items-center gap-2">
                                <div className="w-1 h-4 bg-orange-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                {item.label}
                                <span className="text-[9px] text-gray-500 font-medium">({item.unit})</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-gray-700 border-r border-gray-200">
                              {v("Station", item.kpi, "day", item.decimals)}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-gray-700 border-r border-gray-200">
                              {v("Station", item.kpi, "month", item.decimals)}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-gray-700">
                              {v("Station", item.kpi, "year", item.decimals)}
                            </td>
                          </tr>
                        ))}

                        <tr className="bg-gradient-to-r from-zinc-100 to-zinc-200">
                          <td colSpan="4" className="py-2 px-3 font-bold text-zinc-700 text-[10px] uppercase tracking-wide">
                            Day Parameters
                          </td>
                        </tr>
                        
                        <tr className="group hover:bg-blue-50/40 transition-colors duration-150">
                          <td className="py-2.5 px-3 font-semibold text-gray-800 bg-gray-50 border-r border-gray-200 group-hover:bg-blue-100 transition-colors">
                            <div className="flex items-center gap-2">
                              <Droplet size={12} className="text-blue-600" />
                              DM Water Production
                              <span className="text-[9px] text-gray-500 font-medium">(Cu.M)</span>
                            </div>
                          </td>
                          <td colSpan="3" className="py-2.5 px-3 text-center font-bold text-gray-700">
                            {dmWaterTotal.toFixed(2)}
                          </td>
                        </tr>
                        
                        {[
                          { label: "Indonesian Coal", kpi: "coal_indonesian_percent", unit: "%", decimals: 2 },
                          { label: "South African Coal", kpi: "coal_southafrica_percent", unit: "%", decimals: 2 },
                          { label: "Domestic Coal", kpi: "coal_domestic_percent", unit: "%", decimals: 2 },
                          { label: "Clarifier Reservoir Level", kpi: "clarifier_level", unit: "%", decimals: 2 },
                        ].map((item, idx) => (
                          <tr key={idx} className="group hover:bg-orange-50/40 transition-colors duration-150">
                            <td className="py-2.5 px-3 font-semibold text-gray-800 bg-gray-50 border-r border-gray-200 group-hover:bg-orange-100 transition-colors">
                              <div className="flex items-center gap-2">
                                <div className="w-1 h-4 bg-orange-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                {item.label}
                                <span className="text-[9px] text-gray-500 font-medium">({item.unit})</span>
                              </div>
                            </td>
                            <td colSpan="3" className="py-2.5 px-3 text-center font-bold text-gray-700">
                              {v("Station", item.kpi, "day", item.decimals)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* MIDDLE: LDO Status */}
              <div className="flex flex-col h-[600px]">
                <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden flex-1 flex flex-col">
                  <div className="bg-gradient-to-r from-zinc-600 to-zinc-700 text-white font-bold py-3 px-4 text-xs flex items-center gap-2 shadow-sm border-b-2 border-zinc-800">
                    <span>🛢️</span>
                    <span className="uppercase tracking-wide">LDO Status</span>
                  </div>

                  <div className="flex-1 overflow-auto">
                    <table className="w-full text-[10px]">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-gradient-to-b from-gray-100 to-gray-200 font-bold border-b border-gray-300">
                          <td className="py-2.5 px-3 text-left bg-gray-100 border-r border-gray-300">Description</td>
                          <td className="py-2.5 px-3 text-center border-r border-gray-300">Tank 1</td>
                          <td className="py-2.5 px-3 text-center">Tank 2</td>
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
                          <tr key={idx} className={`group hover:bg-orange-50/40 transition-colors duration-150 ${item.bold ? 'bg-gray-100' : ''} ${item.success ? 'bg-green-50' : ''}`}>
                            <td className={`py-2.5 px-3 font-semibold text-gray-800 bg-gray-50 border-r border-gray-200 group-hover:bg-orange-100 transition-colors ${item.bold ? 'font-bold' : ''}`}>
                              <div className="flex items-center gap-2">
                                <div className="w-1 h-4 bg-orange-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                {item.label}
                              </div>
                            </td>
                            <td className={`py-2.5 px-3 text-center font-bold border-r border-gray-200 ${item.highlight ? 'text-orange-600' : item.success ? 'text-green-700' : 'text-gray-700'}`}>
                              {item.t1?.toFixed(2) || "0.00"}
                            </td>
                            <td className={`py-2.5 px-3 text-center font-bold ${item.highlight ? 'text-orange-600' : item.success ? 'text-green-700' : 'text-gray-700'}`}>
                              {item.t2?.toFixed(2) || "0.00"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* RIGHT: Unit Status Since Inception */}
              <div className="flex flex-col h-[600px]">
                <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden flex-1 flex flex-col">
                  <div className="bg-gradient-to-r from-gray-700 to-gray-900 text-white font-bold py-3 px-4 text-xs flex items-center gap-2 shadow-sm border-b-2 border-gray-950">
                    <Factory size={16} />
                    <span className="uppercase tracking-wide">Unit Status Since Inception</span>
                  </div>

                  <div className="flex-1 overflow-auto p-4 space-y-3">
                    {/* Unit-1 */}
                    <div className="border-2 border-gray-200 rounded-xl overflow-hidden bg-white shadow-md">
                      <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-2.5 font-bold text-[11px] flex items-center gap-2 border-b-2 border-orange-700">
                        <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                        UNIT - 1
                      </div>
                      <div className="p-3 space-y-2.5">
                        <div className="flex justify-between items-center py-2 border-b border-gray-200">
                          <span className="text-[10px] font-semibold text-gray-600">Total Generation</span>
                          <span className="text-[11px] font-bold text-gray-900">
                            {kpis?.["Unit-1"]?.inception?.gen_mu_since_inception?.toFixed(3) || "—"} <span className="text-[9px] text-orange-600">MU</span>
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b border-gray-200">
                          <span className="text-[10px] font-semibold text-gray-600">Total Running Hours</span>
                          <span className="text-[11px] font-bold text-gray-900">
                            {kpis?.["Unit-1"]?.inception?.running_hours_since_inception?.toFixed(2) || "—"} <span className="text-[9px] text-orange-600">Hrs</span>
                          </span>
                        </div>
                        <div className="pt-2">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[10px] font-semibold text-gray-600">Current Status:</span>
                            <span
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold shadow-sm ${
                                kpis?.["Unit-1"]?.inception?.running_since_status === "RUNNING"
                                  ? "bg-green-100 text-green-800 border-2 border-green-400"
                                  : "bg-orange-100 text-orange-800 border-2 border-orange-400"
                              }`}
                            >
                              {kpis?.["Unit-1"]?.inception?.running_since_status || "—"}
                            </span>
                          </div>
                          {kpis?.["Unit-1"]?.inception?.running_since_datetime && (
                            <div className="text-[9px] text-gray-700 bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                              <span className="font-semibold">Since:</span>{" "}
                              <span className="font-bold text-gray-900">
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
                    <div className="border-2 border-gray-200 rounded-xl overflow-hidden bg-white shadow-md">
                      <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-2.5 font-bold text-[11px] flex items-center gap-2 border-b-2 border-orange-700">
                        <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                        UNIT - 2
                      </div>
                      <div className="p-3 space-y-2.5">
                        <div className="flex justify-between items-center py-2 border-b border-gray-200">
                          <span className="text-[10px] font-semibold text-gray-600">Total Generation</span>
                          <span className="text-[11px] font-bold text-gray-900">
                            {kpis?.["Unit-2"]?.inception?.gen_mu_since_inception?.toFixed(3) || "—"} <span className="text-[9px] text-orange-600">MU</span>
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b border-gray-200">
                          <span className="text-[10px] font-semibold text-gray-600">Total Running Hours</span>
                          <span className="text-[11px] font-bold text-gray-900">
                            {kpis?.["Unit-2"]?.inception?.running_hours_since_inception?.toFixed(2) || "—"} <span className="text-[9px] text-orange-600">Hrs</span>
                          </span>
                        </div>
                        <div className="pt-2">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[10px] font-semibold text-gray-600">Current Status:</span>
                            <span
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold shadow-sm ${
                                kpis?.["Unit-2"]?.inception?.running_since_status === "RUNNING"
                                  ? "bg-green-100 text-green-800 border-2 border-green-400"
                                  : "bg-orange-100 text-orange-800 border-2 border-orange-400"
                              }`}
                            >
                              {kpis?.["Unit-2"]?.inception?.running_since_status || "—"}
                            </span>
                          </div>
                          {kpis?.["Unit-2"]?.inception?.running_since_datetime && (
                            <div className="text-[9px] text-gray-700 bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                              <span className="font-semibold">Since:</span>{" "}
                              <span className="font-bold text-gray-900">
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
            </div>

            {/* Shutdown Details */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white font-bold py-3 px-4 text-xs flex items-center gap-2 shadow-sm border-b-2 border-orange-700">
                <span>⚠️</span>
                <span className="uppercase tracking-wide">Shut Down or Synchronisation Details</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[10px]">
                  <thead>
                    <tr className="bg-gradient-to-b from-gray-100 to-gray-200 font-bold border-b border-gray-300">
                      <th className="py-2.5 px-4 text-left border-r border-gray-300">UNIT</th>
                      <th className="py-2.5 px-4 text-center border-r border-gray-300">Outage Type</th>
                      <th className="py-2.5 px-4 text-center border-r border-gray-300">Shutdown Date</th>
                      <th className="py-2.5 px-4 text-center border-r border-gray-300">Shutdown Time</th>
                      <th className="py-2.5 px-4 text-center border-r border-gray-300">Reason</th>
                      <th className="py-2.5 px-4 text-center border-r border-gray-300">Sync Date</th>
                      <th className="py-2.5 px-4 text-center">Sync Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shutdownDetails.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-12 text-center text-gray-500 italic font-medium">
                          No shutdown records for this date
                        </td>
                      </tr>
                    ) : (
                      shutdownDetails.map((detail, idx) => (
                        <tr key={idx} className="group border-b hover:bg-orange-50/40 transition-colors duration-150">
                          <td className="py-2.5 px-4 text-left font-semibold text-gray-800 bg-gray-50 border-r border-gray-200 group-hover:bg-orange-100 transition-colors">
                            <div className="flex items-center gap-2">
                              <div className="w-1 h-4 bg-orange-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
                              {detail.unit || "—"}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-center font-medium text-gray-700 border-r border-gray-200">
                            {detail.outage_type || "—"}
                          </td>
                          <td className="py-2.5 px-4 text-center font-medium text-gray-700 border-r border-gray-200">
                            {detail.shutdown_date
                              ? new Date(detail.shutdown_date).toLocaleDateString("en-GB")
                              : "—"}
                          </td>
                          <td className="py-2.5 px-4 text-center font-medium text-gray-700 border-r border-gray-200">
                            {detail.shutdown_time || "—"}
                          </td>
                          <td className="py-2.5 px-4 text-left font-medium text-gray-700 border-r border-gray-200">
                            {detail.reason || "—"}
                          </td>
                          <td className="py-2.5 px-4 text-center font-medium text-gray-700 border-r border-gray-200">
                            {detail.synchronization_date
                              ? new Date(detail.synchronization_date).toLocaleDateString("en-GB")
                              : "—"}
                          </td>
                          <td className="py-2.5 px-4 text-center font-medium text-gray-700">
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
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-zinc-600 to-zinc-700 text-white font-bold py-3 px-4 text-xs flex justify-between items-center shadow-sm border-b-2 border-zinc-800">
                <div className="flex items-center gap-2">
                  <span>📝</span>
                  <span className="uppercase tracking-wide">Remarks</span>
                </div>
                <button
                  onClick={saveRemarks}
                  disabled={savingRemarks}
                  className="px-4 py-1.5 bg-white text-zinc-700 rounded-lg text-[10px] font-bold hover:bg-gray-50 shadow-sm transition-all disabled:opacity-60 flex items-center gap-2"
                >
                  {savingRemarks ? (
                    <>
                      <div className="w-3 h-3 border-2 border-zinc-700 border-t-transparent rounded-full animate-spin"></div>
                      <span>Saving</span>
                    </>
                  ) : (
                    <>
                      <Save size={12} />
                      <span>Save Remarks</span>
                    </>
                  )}
                </button>
              </div>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter operational remarks, observations, or notes..."
                className="w-full min-h-[140px] p-4 text-xs focus:outline-none focus:ring-2 focus:ring-orange-400 resize-y border-0 font-medium leading-relaxed"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}