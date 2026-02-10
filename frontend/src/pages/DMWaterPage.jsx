// =======================================================
// DM WATER PRODUCTION PAGE - IMPROVED HORIZONTAL LAYOUT
// =======================================================

import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  Save, RefreshCw, Trash2, Copy, Download, Droplet, Clock,
  Edit2, Factory, Waves, Zap, Building2, Settings, ArrowRight, ArrowDown,
} from "lucide-react";

/* ================= CONSTANTS ================= */
const TANK_HEIGHT_M = 10;
const MT_PER_METER = 78.5;

/* ================= FLOW ARROW ================= */
const FlowArrow = ({ direction = "right" }) => (
  <div className="flex items-center justify-center">
    {direction === "right" ? (
      <ArrowRight size={28} className="text-gray-600" strokeWidth={3} />
    ) : (
      <ArrowDown size={28} className="text-gray-600" strokeWidth={3} />
    )}
  </div>
);

/* ================= RAW WATER SOURCE ================= */
const RawWaterSource = ({ value, onChange }) => (
  <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-4 border-3 border-blue-700 shadow-lg w-40">
    <Waves size={32} className="mx-auto text-white mb-2 drop-shadow" />
    <div className="text-white text-xs font-bold text-center mb-2 uppercase tracking-wide">Raw Water Inlet</div>
    <input
      type="number"
      step="0.01"
      value={value}
      onChange={onChange}
      className="w-full text-center text-base font-bold bg-white/90 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-white/50 shadow-inner"
      placeholder="0.00"
    />
    <div className="text-white text-xs text-center mt-1.5 font-semibold">m³</div>
  </div>
);

/* ================= DM PLANT ================= */
const DMPlant = ({ production, onChange }) => (
  <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-4 border-3 border-orange-700 shadow-lg w-40">
    <Factory size={32} className="mx-auto text-white mb-2 drop-shadow" />
    <div className="text-white text-xs font-bold text-center mb-2 uppercase tracking-wide">DM Production</div>
    <input
      type="number"
      step="0.01"
      value={production}
      onChange={onChange}
      className="w-full text-center text-base font-bold bg-white/90 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-white/50 shadow-inner"
      placeholder="0.00"
    />
    <div className="text-white text-xs text-center mt-1.5 font-semibold">m³</div>
  </div>
);

/* ================= STORAGE TANK ================= */
const StorageTank = ({ level, onChange, tankNumber }) => {
  const levelMeters = Number(level) || 0;
  const percentage = Math.min((levelMeters / TANK_HEIGHT_M) * 100, 100);
  const stockMT = levelMeters * MT_PER_METER;
  
  const getColor = (pct) => {
    if (pct >= 70) return '#10b981';
    if (pct >= 40) return '#f59e0b';
    return '#ef4444';
  };

  const color = getColor(percentage);

  return (
    <div className="w-36">
      <div className="text-center mb-2">
        <div className="inline-block bg-gray-800 text-white px-3 py-1 rounded-lg text-xs font-bold shadow">
          STORAGE TANK {tankNumber}
        </div>
      </div>

      {/* Tank structure */}
      <div className="relative">
        {/* Tank body */}
        <div className="relative h-52 bg-gradient-to-b from-gray-200 to-gray-300 border-3 border-gray-700 rounded-xl overflow-hidden shadow-lg">
          {/* Water fill */}
          <div 
            className="absolute bottom-0 left-0 right-0 transition-all duration-500"
            style={{ height: `${percentage}%`, backgroundColor: color }}
          >
            {/* Water surface line */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-white/40"></div>
            {/* Shine effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent"></div>
          </div>

          {/* Level markers */}
          {[0, 25, 50, 75, 100].map((mark) => (
            <div key={mark} className="absolute left-0 right-0 border-t border-dashed border-gray-500/60" 
                 style={{ bottom: `${mark}%` }}>
              <span className="absolute -left-10 -translate-y-1/2 text-[9px] text-gray-700 font-bold bg-white/80 px-1 rounded">
                {((TANK_HEIGHT_M * mark) / 100).toFixed(0)}m
              </span>
            </div>
          ))}

          {/* Current level indicator */}
          {percentage > 0 && (
            <div className="absolute left-0 right-0 border-t-2 z-10" 
                 style={{ bottom: `${percentage}%`, borderColor: color }}>
              <div className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-white text-xs font-bold px-2 py-1 rounded-lg shadow-lg border-2 border-white"
                   style={{ backgroundColor: color }}>
                {levelMeters.toFixed(2)}m
              </div>
            </div>
          )}
        </div>

        {/* Tank base */}
        <div className="h-3 bg-gray-900 border-2 border-black rounded-b-lg shadow"></div>
      </div>

      {/* Level input */}
      <div className="mt-3">
        <input
          type="number"
          step="0.01"
          max={TANK_HEIGHT_M}
          value={level}
          onChange={onChange}
          className="w-full text-center text-sm font-bold bg-blue-50 border-2 border-blue-400 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
          placeholder="0.00"
        />
        <div className="text-center text-[9px] text-gray-600 font-bold mt-1 uppercase">Level (meters)</div>
      </div>

      {/* Stock display */}
      <div className="mt-2 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-400 rounded-lg p-2 text-center shadow-sm">
        <div className="text-[9px] font-bold text-green-600 uppercase tracking-wide">Stock</div>
        <div className="text-base font-bold text-green-900">{stockMT.toFixed(0)} <span className="text-xs">MT</span></div>
      </div>
    </div>
  );
};

/* ================= CONSUMPTION OUTLET ================= */
const ConsumptionOutlet = ({ value, onChange, label, icon: Icon, color, bgGradient }) => (
  <div className={`${bgGradient} rounded-xl p-4 border-3 ${color} shadow-lg w-36`}>
    <Icon size={28} className="mx-auto text-white mb-2 drop-shadow" />
    <div className="text-white text-xs font-bold text-center mb-2 uppercase tracking-wide">{label}</div>
    <input
      type="number"
      step="0.01"
      value={value}
      onChange={onChange}
      className="w-full text-center text-base font-bold bg-white/90 rounded-lg px-2 py-2 focus:outline-none focus:ring-2 focus:ring-white/50 shadow-inner"
      placeholder="0.00"
    />
    <div className="text-white text-xs text-center mt-1.5 font-semibold">m³</div>
  </div>
);

/* ================= MAIN COMPONENT ================= */
export default function DMWaterPage({ auth }) {
  const today = new Date().toISOString().slice(0, 10);

  const [formData, setFormData] = useState({
    entry_date: today,
    entry_time: new Date().toTimeString().slice(0, 5),
    shift: "A",
    plant: "2x125MW",
    raw_water_inlet: "",
    dm_production: "",
    storage_tank1_level: "",
    storage_tank2_level: "",
    consumption_2x125mw: "",
    consumption_14mw: "",
    consumption_others: "",
    remarks: "",
  });

  const [rawRows, setRawRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [editMode, setEditMode] = useState(false);
  const [editSampleNo, setEditSampleNo] = useState(null);
  const [lastTankLevels, setLastTankLevels] = useState({ tank1: "", tank2: "" });

  const api = useMemo(
    () =>
      axios.create({
        baseURL: "/api/dm",
        headers: { Authorization: `Bearer ${localStorage.getItem("authToken") || ""}` },
      }),
    []
  );

  useEffect(() => { 
    fetchData(); 
    loadLastTankLevels();
  }, [fromDate, toDate]);

  const loadLastTankLevels = async () => {
    try {
      const res = await api.get("/last", { params: { module: "dm_water" } });
      if (res.data.sample_no) {
        const entryRes = await api.get("/entry", { params: { sample_no: res.data.sample_no } });
        const rows = entryRes.data.rows;
        
        const tank1 = rows.find(r => r.parameter === 'storage_tank1_level')?.value || "";
        const tank2 = rows.find(r => r.parameter === 'storage_tank2_level')?.value || "";
        
        setLastTankLevels({ tank1, tank2 });
        
        if (!formData.storage_tank1_level) {
          setFormData(prev => ({ ...prev, storage_tank1_level: tank1 }));
        }
        if (!formData.storage_tank2_level) {
          setFormData(prev => ({ ...prev, storage_tank2_level: tank2 }));
        }
      }
    } catch (error) {
      console.error("Failed to load last tank levels:", error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get("/raw-range", {
        params: { start: fromDate, end: toDate, module: "dm_water" },
      });
      setRawRows(res.data.rows || []);
    } catch (error) {
      console.error("Failed to load data:", error);
    }
    setLoading(false);
  };

  const saveEntry = async () => {
    try {
      if (!formData.entry_date) {
        alert("Date is required");
        return;
      }

      const payload = {
        module: "dm_water",
        date: formData.entry_date,
        time: formData.entry_time,
        shift: formData.shift,
        plant: formData.plant,
        remarks: formData.remarks,
        sample_no: editMode ? editSampleNo : undefined,
        entries: [
          { parameter: "raw_water_inlet", value: Number(formData.raw_water_inlet) || 0 },
          { parameter: "dm_production", value: Number(formData.dm_production) || 0 },
          { parameter: "storage_tank1_level", value: Number(formData.storage_tank1_level) || 0 },
          { parameter: "storage_tank2_level", value: Number(formData.storage_tank2_level) || 0 },
          { parameter: "consumption_2x125mw", value: Number(formData.consumption_2x125mw) || 0 },
          { parameter: "consumption_14mw", value: Number(formData.consumption_14mw) || 0 },
          { parameter: "consumption_others", value: Number(formData.consumption_others) || 0 },
        ].filter(e => e.value !== 0),
      };

      if (payload.entries.length === 0) {
        alert("Please enter at least one value");
        return;
      }

      if (editMode) {
        await api.post("/update", payload);
        alert("Updated!");
      } else {
        await api.post("/add", payload);
        alert("Saved!");
      }
      
      fetchData();
      loadLastTankLevels();
      resetForm();
    } catch (error) {
      console.error("Save error:", error);
      alert("Failed to save");
    }
  };

  const resetForm = () => {
    setFormData({
      entry_date: today,
      entry_time: new Date().toTimeString().slice(0, 5),
      shift: "A",
      plant: "2x125MW",
      raw_water_inlet: "",
      dm_production: "",
      storage_tank1_level: lastTankLevels.tank1,
      storage_tank2_level: lastTankLevels.tank2,
      consumption_2x125mw: "",
      consumption_14mw: "",
      consumption_others: "",
      remarks: "",
    });
    setEditMode(false);
    setEditSampleNo(null);
  };

  const loadSample = async (sampleNo) => {
    try {
      const res = await api.get("/entry", { params: { sample_no: sampleNo } });
      const rows = res.data.rows;
      if (!rows || rows.length === 0) return;

      const first = rows[0];
      const newData = {
        entry_date: first.date,
        entry_time: first.time?.slice(0, 5) || "00:00",
        shift: first.shift || "A",
        plant: first.plant || "2x125MW",
        remarks: first.remarks || "",
        raw_water_inlet: "",
        dm_production: "",
        storage_tank1_level: "",
        storage_tank2_level: "",
        consumption_2x125mw: "",
        consumption_14mw: "",
        consumption_others: "",
      };

      rows.forEach(r => {
        if (r.parameter in newData) {
          newData[r.parameter] = r.value || "";
        }
      });

      setFormData(newData);
      setEditMode(true);
      setEditSampleNo(sampleNo);
    } catch (error) {
      console.error("Load error:", error);
    }
  };

  const deleteSample = async (e, sampleNo) => {
    e.stopPropagation();
    if (!window.confirm(`Delete?`)) return;
    try {
      await api.delete("/delete", { params: { sample_no: sampleNo } });
      fetchData();
      if (editSampleNo === sampleNo) resetForm();
    } catch (error) {
      console.error("Delete error:", error);
    }
  };

  const copyPrevious = async () => {
    try {
      const res = await api.get("/last", { params: { module: "dm_water" } });
      if (!res.data.sample_no) {
        alert("No previous entry");
        return;
      }
      await loadSample(res.data.sample_no);
      setFormData(prev => ({
        ...prev,
        entry_date: today,
        entry_time: new Date().toTimeString().slice(0, 5),
      }));
      setEditMode(false);
      setEditSampleNo(null);
    } catch (error) {
      console.error("Copy error:", error);
    }
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(pivotedData.map(r => ({
      Date: r.date,
      Time: r.time,
      Shift: r.shift,
      Production: r.dm_production,
      Tank1: r.storage_tank1_level,
      Tank2: r.storage_tank2_level,
      "2x125MW": r.consumption_2x125mw,
      "14MW": r.consumption_14mw,
      Others: r.consumption_others,
    })));
    
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "DM Water");
    XLSX.writeFile(wb, `DM_Water_${fromDate}_${toDate}.xlsx`);
  };

  const pivotedData = useMemo(() => {
    const sampleMap = {};
    rawRows.forEach(row => {
      if (!sampleMap[row.sample_no]) {
        sampleMap[row.sample_no] = {
          sample_no: row.sample_no,
          date: row.date,
          time: row.time?.slice(0, 5),
          shift: row.shift,
        };
      }
      sampleMap[row.sample_no][row.parameter] = row.value;
    });
    return Object.values(sampleMap).reverse();
  }, [rawRows]);

  // Calculate totals
  const totals = useMemo(() => {
    const sum = {
      production: 0,
      tank1: 0,
      tank2: 0,
      consumption_2x125: 0,
      consumption_14: 0,
      consumption_others: 0,
    };
    
    pivotedData.forEach(row => {
      sum.production += Number(row.dm_production || 0);
      sum.tank1 += Number(row.storage_tank1_level || 0);
      sum.tank2 += Number(row.storage_tank2_level || 0);
      sum.consumption_2x125 += Number(row.consumption_2x125mw || 0);
      sum.consumption_14 += Number(row.consumption_14mw || 0);
      sum.consumption_others += Number(row.consumption_others || 0);
    });
    
    return sum;
  }, [pivotedData]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-3">
      <div className="max-w-[1600px] mx-auto space-y-3">
        
        {/* Header */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-600 to-blue-700 p-2 rounded-lg shadow">
              <Droplet size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900">DM Water Production & Management</h1>
              {editMode && <span className="text-xs text-orange-600 font-semibold">Editing Entry</span>}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <input type="date" value={formData.entry_date} onChange={(e) => setFormData({...formData, entry_date: e.target.value})} 
                   className="text-xs border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-400 outline-none" />
            <input type="time" value={formData.entry_time} onChange={(e) => setFormData({...formData, entry_time: e.target.value})} 
                   className="text-xs border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-400 outline-none" />
            <select value={formData.shift} onChange={(e) => setFormData({...formData, shift: e.target.value})} 
                    className="text-xs border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-400 outline-none font-semibold">
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="C">C</option>
            </select>
            
            <div className="h-6 w-px bg-gray-300"></div>
            
            <button onClick={copyPrevious} className="bg-gray-100 hover:bg-gray-200 border border-gray-300 text-gray-700 px-2 py-1 text-xs rounded font-semibold">
              <Copy size={12} className="inline mr-1" /> Copy
            </button>
            <button onClick={resetForm} className="bg-gray-100 hover:bg-gray-200 border border-gray-300 text-gray-700 px-2 py-1 text-xs rounded font-semibold">
              <RefreshCw size={12} className="inline mr-1" /> Reset
            </button>
            <button onClick={saveEntry} className={`px-3 py-1 text-xs rounded font-bold text-white shadow ${editMode ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
              <Save size={12} className="inline mr-1" /> {editMode ? "Update" : "Save"}
            </button>
          </div>
        </div>

        {/* HORIZONTAL PROCESS FLOW */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
          
          {/* Single Row Layout */}
          <div className="flex items-start justify-center gap-4">
            
            {/* Raw Water */}
            <RawWaterSource 
              value={formData.raw_water_inlet}
              onChange={(e) => setFormData({...formData, raw_water_inlet: e.target.value})}
            />

            {/* Arrow */}
            <div className="flex items-center pt-20">
              <FlowArrow direction="right" />
            </div>

            {/* DM Plant */}
            <DMPlant 
              production={formData.dm_production}
              onChange={(e) => setFormData({...formData, dm_production: e.target.value})}
            />

            {/* Arrow */}
            <div className="flex items-center pt-20">
              <FlowArrow direction="right" />
            </div>

            {/* Storage Tanks */}
            <div className="flex gap-4">
              <div>
                <StorageTank 
                  level={formData.storage_tank1_level}
                  onChange={(e) => setFormData({...formData, storage_tank1_level: e.target.value})}
                  tankNumber={1}
                />
                {/* Arrow down */}
                <div className="flex justify-center mt-2">
                  <FlowArrow direction="down" />
                </div>
                {/* Consumption below */}
                <div className="mt-2">
                  <ConsumptionOutlet 
                    value={formData.consumption_2x125mw}
                    onChange={(e) => setFormData({...formData, consumption_2x125mw: e.target.value})}
                    label="2×125MW CPP"
                    icon={Zap}
                    bgGradient="bg-gradient-to-br from-orange-500 to-orange-600"
                    color="border-orange-700"
                  />
                </div>
              </div>

              <div>
                <StorageTank 
                  level={formData.storage_tank2_level}
                  onChange={(e) => setFormData({...formData, storage_tank2_level: e.target.value})}
                  tankNumber={2}
                />
                {/* Arrow down */}
                <div className="flex justify-center mt-2">
                  <FlowArrow direction="down" />
                </div>
                {/* Consumption below */}
                <div className="flex gap-4 mt-2">
                  <ConsumptionOutlet 
                    value={formData.consumption_14mw}
                    onChange={(e) => setFormData({...formData, consumption_14mw: e.target.value})}
                    label="14MW Unit"
                    icon={Building2}
                    bgGradient="bg-gradient-to-br from-purple-500 to-purple-600"
                    color="border-purple-700"
                  />
                  <ConsumptionOutlet 
                    value={formData.consumption_others}
                    onChange={(e) => setFormData({...formData, consumption_others: e.target.value})}
                    label="COBP/Others"
                    icon={Settings}
                    bgGradient="bg-gradient-to-br from-gray-600 to-gray-700"
                    color="border-gray-800"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Enhanced Historical Table */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
          <div className="px-4 py-2 bg-gradient-to-r from-gray-50 to-blue-50 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-xs font-bold text-gray-800 uppercase flex items-center">
              <Clock size={14} className="mr-2 text-blue-600" /> Historical Data Log
            </h3>
            <div className="flex items-center gap-2">
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="text-xs border border-gray-300 rounded px-2 py-1" />
              <span className="text-xs text-gray-400">to</span>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="text-xs border border-gray-300 rounded px-2 py-1" />
              <button onClick={fetchData} className="bg-blue-600 text-white px-3 py-1 text-xs rounded font-bold shadow hover:bg-blue-700">
                <RefreshCw size={11} className="inline mr-1" /> Load
              </button>
              <button onClick={exportExcel} className="bg-green-600 text-white px-3 py-1 text-xs rounded font-bold shadow hover:bg-green-700">
                <Download size={11} className="inline mr-1" /> Excel
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="min-w-full text-xs">
              <thead className="bg-gradient-to-r from-gray-100 to-gray-50 border-b-2 border-gray-300 sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2 text-left font-bold text-gray-700 uppercase sticky left-0 bg-gradient-to-r from-gray-100 to-gray-50 z-20">Actions</th>
                  <th className="px-3 py-2 text-left font-bold text-gray-700 uppercase">Date</th>
                  <th className="px-3 py-2 text-left font-bold text-gray-700 uppercase">Time</th>
                  <th className="px-3 py-2 text-left font-bold text-gray-700 uppercase">Shift</th>
                  <th className="px-3 py-2 text-right font-bold text-gray-700 uppercase">Production</th>
                  <th className="px-3 py-2 text-right font-bold text-gray-700 uppercase">Tank 1</th>
                  <th className="px-3 py-2 text-right font-bold text-gray-700 uppercase">Tank 2</th>
                  <th className="px-3 py-2 text-right font-bold text-gray-700 uppercase">2×125MW</th>
                  <th className="px-3 py-2 text-right font-bold text-gray-700 uppercase">14MW</th>
                  <th className="px-3 py-2 text-right font-bold text-gray-700 uppercase">Others</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr><td colSpan="10" className="p-6 text-center text-gray-400">Loading...</td></tr>
                ) : pivotedData.length === 0 ? (
                  <tr><td colSpan="10" className="p-6 text-center text-gray-400">No data available</td></tr>
                ) : (
                  pivotedData.map((row, idx) => (
                    <tr key={row.sample_no} onClick={() => loadSample(row.sample_no)} 
                        className={`hover:bg-blue-50 cursor-pointer group transition-colors ${editSampleNo === row.sample_no ? 'bg-blue-100' : idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                      <td className="px-3 py-2 sticky left-0 bg-inherit group-hover:bg-blue-50 z-10">
                        <div className="flex gap-1">
                          <button onClick={(e) => { e.stopPropagation(); loadSample(row.sample_no); }} 
                                  className="opacity-0 group-hover:opacity-100 p-1 hover:bg-blue-200 rounded transition">
                            <Edit2 size={12} className="text-blue-600" />
                          </button>
                          <button onClick={(e) => deleteSample(e, row.sample_no)} 
                                  className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded transition">
                            <Trash2 size={12} className="text-red-500" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-gray-900 font-semibold">{row.date}</td>
                      <td className="px-3 py-2 text-gray-700 font-mono">{row.time}</td>
                      <td className="px-3 py-2 text-gray-900 font-bold">{row.shift}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.dm_production ? Number(row.dm_production).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.storage_tank1_level ? Number(row.storage_tank1_level).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.storage_tank2_level ? Number(row.storage_tank2_level).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.consumption_2x125mw ? Number(row.consumption_2x125mw).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.consumption_14mw ? Number(row.consumption_14mw).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.consumption_others ? Number(row.consumption_others).toFixed(2) : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
              
              {/* Totals Footer */}
              {pivotedData.length > 0 && (
                <tfoot className="bg-gradient-to-r from-blue-100 to-blue-50 border-t-2 border-blue-400 sticky bottom-0 z-10">
                  <tr>
                    <td colSpan="4" className="px-3 py-2 text-right font-bold text-gray-900 uppercase text-xs">
                      Total:
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-blue-900">{totals.production.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-blue-900">{(totals.tank1 / (pivotedData.length || 1)).toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-blue-900">{(totals.tank2 / (pivotedData.length || 1)).toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-blue-900">{totals.consumption_2x125.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-blue-900">{totals.consumption_14.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-blue-900">{totals.consumption_others.toFixed(2)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {pivotedData.length > 0 && (
            <div className="px-4 py-2 bg-gray-50 border-t border-gray-200 text-xs text-gray-700 font-semibold flex justify-between items-center">
              <span>Showing {pivotedData.length} record(s)</span>
              <span className="font-mono">Period: {fromDate} → {toDate}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}