import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  Save, RefreshCw, Trash2, Copy, Download, Droplet, Clock,
  Edit2, Factory, Waves, Zap, Building2, Settings, ArrowRight,
  TrendingUp, Activity, BarChart3
} from "lucide-react";

const TANK_HEIGHT_M = 10;
const MT_PER_METER = 78.5;

const FlowArrow = () => (
  <div className="flex items-center justify-center px-3">
    <div className="relative">
      <ArrowRight size={28} className="text-blue-600 drop-shadow-md" strokeWidth={3} />
      <div className="absolute inset-0 blur-sm">
        <ArrowRight size={28} className="text-blue-400 opacity-50" strokeWidth={3} />
      </div>
    </div>
  </div>
);

const RawWaterSource = ({ value, onChange }) => (
  <div className="relative group">
    <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-blue-600 rounded-xl blur opacity-75 group-hover:opacity-100 transition"></div>
    <div className="relative bg-gradient-to-br from-blue-500 to-blue-700 rounded-xl p-4 border-2 border-blue-800 shadow-xl w-32 transform transition hover:scale-105">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white to-transparent opacity-30 rounded-t-xl"></div>
      <Waves size={24} className="mx-auto text-white mb-2 drop-shadow-md" strokeWidth={2.5} />
      <div className="text-white text-[10px] font-bold text-center mb-2 uppercase tracking-wide">Raw Water Inlet</div>
      <input
        type="number"
        step="0.01"
        value={value}
        onChange={onChange}
        className="w-full text-center text-base font-bold bg-white/95 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-white/70 shadow-inner"
        placeholder="0.00"
      />
      <div className="text-white text-[9px] text-center mt-1 font-semibold opacity-90">m³/shift</div>
    </div>
  </div>
);

const DMPlant = ({ production, onChange }) => (
  <div className="relative group">
    <div className="absolute inset-0 bg-gradient-to-br from-orange-400 to-orange-600 rounded-xl blur opacity-75 group-hover:opacity-100 transition"></div>
    <div className="relative bg-gradient-to-br from-orange-500 to-orange-700 rounded-xl p-4 border-2 border-orange-800 shadow-xl w-32 transform transition hover:scale-105">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white to-transparent opacity-30 rounded-t-xl"></div>
      <Factory size={24} className="mx-auto text-white mb-2 drop-shadow-md" strokeWidth={2.5} />
      <div className="text-white text-[10px] font-bold text-center mb-2 uppercase tracking-wide">DM Production</div>
      <input
        type="number"
        step="0.01"
        value={production}
        onChange={onChange}
        className="w-full text-center text-base font-bold bg-white/95 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-white/70 shadow-inner"
        placeholder="0.00"
      />
      <div className="text-white text-[9px] text-center mt-1 font-semibold opacity-90">m³/shift</div>
    </div>
  </div>
);

const CompactTank = ({ level, onChange, tankNumber }) => {
  const levelMeters = Number(level) || 0;
  const percentage = Math.min((levelMeters / TANK_HEIGHT_M) * 100, 100);
  const stockMT = levelMeters * MT_PER_METER;
  
  const getColor = (pct) => {
    if (pct >= 70) return { main: '#10b981', light: '#34d399', dark: '#059669' };
    if (pct >= 40) return { main: '#f59e0b', light: '#fbbf24', dark: '#d97706' };
    return { main: '#ef4444', light: '#f87171', dark: '#dc2626' };
  };

  const color = getColor(percentage);

  return (
    <div className="flex flex-col items-center w-28">
      <div className="text-[10px] font-bold text-gray-800 mb-2 bg-gray-100 px-3 py-1 rounded-full border border-gray-300 shadow-sm">
        TANK {tankNumber}
      </div>
      
      {/* Enhanced tank with 3D effect */}
      <div className="relative w-24 h-36 bg-gradient-to-b from-gray-300 via-gray-200 to-gray-300 border-3 border-gray-700 rounded-2xl overflow-hidden shadow-2xl">
        {/* Tank shine effect */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-20"></div>
        
        {/* Water level */}
        <div 
          className="absolute bottom-0 left-0 right-0 transition-all duration-700 ease-out"
          style={{ height: `${percentage}%` }}
        >
          <div className="absolute inset-0" style={{ 
            background: `linear-gradient(to bottom, ${color.light}, ${color.main}, ${color.dark})`
          }}></div>
          {/* Water surface shimmer */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-white opacity-60 animate-pulse"></div>
          {/* Water waves effect */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-transparent"></div>
        </div>

        {/* Scale markers */}
        {[0, 25, 50, 75, 100].map((mark) => (
          <div key={mark} className="absolute left-0 right-0 border-t-2 border-gray-600/50" 
               style={{ bottom: `${mark}%` }}>
            <span className="absolute -left-8 -translate-y-1/2 text-[8px] text-gray-700 font-bold bg-white/80 px-1 rounded">
              {((TANK_HEIGHT_M * mark) / 100).toFixed(0)}m
            </span>
          </div>
        ))}

        {/* Level indicator badge */}
        {percentage > 0 && (
          <div className="absolute left-0 right-0 transition-all duration-700" style={{ bottom: `${percentage}%` }}>
            <div className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-white text-[9px] font-bold px-2 py-1 rounded-lg shadow-lg"
                 style={{ backgroundColor: color.main }}>
              {levelMeters.toFixed(1)}m
            </div>
          </div>
        )}

        {/* Percentage badge */}
        <div className="absolute top-2 right-2 bg-gray-900/80 text-white text-[8px] font-bold px-1.5 py-0.5 rounded shadow">
          {percentage.toFixed(0)}%
        </div>
      </div>

      {/* Input field */}
      <input
        type="number"
        step="0.01"
        max={TANK_HEIGHT_M}
        value={level}
        onChange={onChange}
        className="w-full text-center text-xs font-bold bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-400 rounded-lg mt-2 px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-md"
        placeholder="0.00"
      />
      
      {/* Stock display */}
      <div className="mt-2 bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-400 rounded-lg px-2 py-1.5 text-center w-full shadow-md">
        <div className="text-[8px] font-bold text-green-700 uppercase">Stock</div>
        <div className="text-sm font-bold text-green-900">{stockMT.toFixed(0)} <span className="text-[9px]">MT</span></div>
      </div>
    </div>
  );
};

const CompactOutlet = ({ value, onChange, label, icon: Icon, bgGradient, borderColor, lightGradient }) => (
  <div className="relative group">
    <div className={`absolute inset-0 ${lightGradient} rounded-xl blur opacity-75 group-hover:opacity-100 transition`}></div>
    <div className={`relative ${bgGradient} rounded-xl p-3 border-2 ${borderColor} shadow-xl w-28 transform transition hover:scale-105`}>
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white to-transparent opacity-30 rounded-t-xl"></div>
      <Icon size={20} className="mx-auto text-white mb-1.5 drop-shadow-md" strokeWidth={2.5} />
      <div className="text-white text-[9px] font-bold text-center mb-2 uppercase leading-tight tracking-wide">{label}</div>
      <input
        type="number"
        step="0.01"
        value={value}
        onChange={onChange}
        className="w-full text-center text-sm font-bold bg-white/95 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-white/70 shadow-inner"
        placeholder="0.00"
      />
      <div className="text-white text-[8px] text-center mt-1 font-semibold opacity-90">m³/shift</div>
    </div>
  </div>
);

const StatCard = ({ label, value, unit, icon: Icon, color }) => (
  <div className={`bg-gradient-to-br ${color} rounded-lg p-3 shadow-md border border-white/20`}>
    <div className="flex items-center justify-between mb-1">
      <span className="text-white/90 text-[9px] font-semibold uppercase">{label}</span>
      <Icon size={14} className="text-white/80" />
    </div>
    <div className="text-white text-lg font-bold">{value}</div>
    <div className="text-white/70 text-[8px] font-medium">{unit}</div>
  </div>
);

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
    if (!window.confirm(`Delete this entry?`)) return;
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
      "Raw Water": r.raw_water_inlet,
      Production: r.dm_production,
      "Tank 1": r.storage_tank1_level,
      "Tank 2": r.storage_tank2_level,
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

  const totals = useMemo(() => {
    const sum = {
      raw_water: 0,
      production: 0,
      tank1: 0,
      tank2: 0,
      consumption_2x125: 0,
      consumption_14: 0,
      consumption_others: 0,
    };
    
    pivotedData.forEach(row => {
      sum.raw_water += Number(row.raw_water_inlet || 0);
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
    <div className="min-h-screen bg-gradient-to-br from-gray-100 via-blue-50 to-gray-100 p-4">
      <div className="max-w-[1900px] mx-auto space-y-4">
        
        {/* Premium Header */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-600 to-blue-800 p-2.5 rounded-xl shadow-lg">
              <Droplet size={22} className="text-white drop-shadow" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900 tracking-tight">DM Water Production & Management System</h1>
              <p className="text-[10px] text-gray-500 font-medium">JSL Stainless Limited - Captive Power Plant</p>
              {editMode && <span className="text-[10px] text-orange-600 font-bold bg-orange-50 px-2 py-0.5 rounded-full mt-0.5 inline-block">● EDITING MODE</span>}
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <input 
              type="date" 
              value={formData.entry_date} 
              onChange={(e) => setFormData({...formData, entry_date: e.target.value})} 
              className="text-[11px] border-2 border-gray-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-blue-500 outline-none font-semibold shadow-sm" 
            />
            <input 
              type="time" 
              value={formData.entry_time} 
              onChange={(e) => setFormData({...formData, entry_time: e.target.value})} 
              className="text-[11px] border-2 border-gray-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-blue-500 outline-none font-semibold shadow-sm" 
            />
            <select 
              value={formData.shift} 
              onChange={(e) => setFormData({...formData, shift: e.target.value})} 
              className="text-[11px] border-2 border-gray-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-blue-500 outline-none font-bold shadow-sm bg-white"
            >
              <option value="A">Shift A</option>
              <option value="B">Shift B</option>
              <option value="C">Shift C</option>
            </select>
            
            <div className="h-6 w-px bg-gray-300"></div>
            
            <button 
              onClick={copyPrevious} 
              className="bg-gradient-to-br from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 border-2 border-gray-300 text-gray-700 px-3 py-1.5 text-[11px] rounded-lg font-bold shadow-md transition transform hover:scale-105"
            >
              <Copy size={12} className="inline mr-1" /> Copy Previous
            </button>
            <button 
              onClick={resetForm} 
              className="bg-gradient-to-br from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 border-2 border-gray-300 text-gray-700 px-3 py-1.5 text-[11px] rounded-lg font-bold shadow-md transition transform hover:scale-105"
            >
              <RefreshCw size={12} className="inline mr-1" /> Reset
            </button>
            <button 
              onClick={saveEntry} 
              className={`px-4 py-1.5 text-[11px] rounded-lg font-bold text-white shadow-lg transform transition hover:scale-105 ${editMode ? 'bg-gradient-to-br from-green-600 to-green-700 hover:from-green-700 hover:to-green-800' : 'bg-gradient-to-br from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800'}`}
            >
              <Save size={12} className="inline mr-1" /> {editMode ? "Update Entry" : "Save Entry"}
            </button>
          </div>
        </div>

        {/* ULTRA PREMIUM HORIZONTAL FLOW DIAGRAM */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-6">
          <div className="flex items-center justify-center gap-4 max-w-[1700px] mx-auto">
            
            {/* Raw Water Input */}
            <RawWaterSource 
              value={formData.raw_water_inlet}
              onChange={(e) => setFormData({...formData, raw_water_inlet: e.target.value})}
            />

            <FlowArrow />

            {/* DM Plant */}
            <DMPlant 
              production={formData.dm_production}
              onChange={(e) => setFormData({...formData, dm_production: e.target.value})}
            />

            <FlowArrow />

            {/* Storage Tanks - Enhanced Side by Side */}
            <div className="bg-gradient-to-br from-gray-50 to-blue-50 rounded-2xl p-4 border-2 border-gray-300 shadow-xl">
              <div className="text-[10px] font-bold text-gray-700 text-center mb-3 uppercase tracking-wide">Storage Tanks</div>
              <div className="flex gap-4 items-start">
                <CompactTank 
                  level={formData.storage_tank1_level}
                  onChange={(e) => setFormData({...formData, storage_tank1_level: e.target.value})}
                  tankNumber={1}
                />
                
                <CompactTank 
                  level={formData.storage_tank2_level}
                  onChange={(e) => setFormData({...formData, storage_tank2_level: e.target.value})}
                  tankNumber={2}
                />
              </div>
            </div>

            <FlowArrow />

            {/* Consumption Outlets - Premium Horizontal */}
            <div className="bg-gradient-to-br from-gray-50 to-orange-50 rounded-2xl p-4 border-2 border-gray-300 shadow-xl">
              <div className="text-[10px] font-bold text-gray-700 text-center mb-3 uppercase tracking-wide">Consumption Points</div>
              <div className="flex gap-3 items-start">
                <CompactOutlet 
                  value={formData.consumption_2x125mw}
                  onChange={(e) => setFormData({...formData, consumption_2x125mw: e.target.value})}
                  label="2×125MW CPP"
                  icon={Zap}
                  bgGradient="bg-gradient-to-br from-orange-500 to-orange-700"
                  borderColor="border-orange-800"
                  lightGradient="bg-gradient-to-br from-orange-400 to-orange-600"
                />
                
                <CompactOutlet 
                  value={formData.consumption_14mw}
                  onChange={(e) => setFormData({...formData, consumption_14mw: e.target.value})}
                  label="14MW WHR"
                  icon={Building2}
                  bgGradient="bg-gradient-to-br from-purple-500 to-purple-700"
                  borderColor="border-purple-800"
                  lightGradient="bg-gradient-to-br from-purple-400 to-purple-600"
                />
                
                <CompactOutlet 
                  value={formData.consumption_others}
                  onChange={(e) => setFormData({...formData, consumption_others: e.target.value})}
                  label="COBP/Others"
                  icon={Settings}
                  bgGradient="bg-gradient-to-br from-gray-600 to-gray-800"
                  borderColor="border-gray-900"
                  lightGradient="bg-gradient-to-br from-gray-500 to-gray-700"
                />
              </div>
            </div>
          </div>

          {/* Quick Stats Row */}
          <div className="grid grid-cols-4 gap-3 mt-6 max-w-4xl mx-auto">
            <StatCard 
              label="Total Production"
              value={totals.production.toFixed(1)}
              unit="m³"
              icon={TrendingUp}
              color="from-orange-500 to-orange-600"
            />
            <StatCard 
              label="Total Consumption"
              value={(totals.consumption_2x125 + totals.consumption_14 + totals.consumption_others).toFixed(1)}
              unit="m³"
              icon={Activity}
              color="from-blue-500 to-blue-600"
            />
            <StatCard 
              label="Avg Tank 1 Level"
              value={(totals.tank1 / (pivotedData.length || 1)).toFixed(1)}
              unit="meters"
              icon={BarChart3}
              color="from-green-500 to-green-600"
            />
            <StatCard 
              label="Avg Tank 2 Level"
              value={(totals.tank2 / (pivotedData.length || 1)).toFixed(1)}
              unit="meters"
              icon={BarChart3}
              color="from-teal-500 to-teal-600"
            />
          </div>
        </div>

        {/* Premium Historical Table */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-3 bg-gradient-to-r from-gray-100 via-blue-50 to-gray-100 border-b-2 border-gray-300 flex justify-between items-center">
            <h3 className="text-xs font-bold text-gray-900 uppercase flex items-center tracking-wide">
              <Clock size={16} className="mr-2 text-blue-600" /> Historical Data Records
            </h3>
            <div className="flex items-center gap-2">
              <input 
                type="date" 
                value={fromDate} 
                onChange={(e) => setFromDate(e.target.value)} 
                className="text-[11px] border-2 border-gray-300 rounded-lg px-2 py-1 font-semibold shadow-sm focus:ring-2 focus:ring-blue-500 outline-none" 
              />
              <span className="text-[11px] text-gray-500 font-bold">to</span>
              <input 
                type="date" 
                value={toDate} 
                onChange={(e) => setToDate(e.target.value)} 
                className="text-[11px] border-2 border-gray-300 rounded-lg px-2 py-1 font-semibold shadow-sm focus:ring-2 focus:ring-blue-500 outline-none" 
              />
              <button 
                onClick={fetchData} 
                className="bg-gradient-to-br from-blue-600 to-blue-700 text-white px-3 py-1 text-[11px] rounded-lg font-bold shadow-md hover:from-blue-700 hover:to-blue-800 transition transform hover:scale-105"
              >
                <RefreshCw size={11} className="inline mr-1" /> Load Data
              </button>
              <button 
                onClick={exportExcel} 
                className="bg-gradient-to-br from-green-600 to-green-700 text-white px-3 py-1 text-[11px] rounded-lg font-bold shadow-md hover:from-green-700 hover:to-green-800 transition transform hover:scale-105"
              >
                <Download size={11} className="inline mr-1" /> Export
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[450px]">
            <table className="min-w-full text-[10px]">
              <thead className="bg-gradient-to-r from-gray-800 via-gray-900 to-gray-800 text-white border-b-3 border-gray-950 sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2 text-left font-bold uppercase sticky left-0 bg-gradient-to-r from-gray-800 to-gray-900 z-20">Actions</th>
                  <th className="px-3 py-2 text-left font-bold uppercase">Date</th>
                  <th className="px-3 py-2 text-left font-bold uppercase">Time</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">Shift</th>
                  <th className="px-3 py-2 text-right font-bold uppercase">Raw Water</th>
                  <th className="px-3 py-2 text-right font-bold uppercase">Production</th>
                  <th className="px-3 py-2 text-right font-bold uppercase">Tank 1</th>
                  <th className="px-3 py-2 text-right font-bold uppercase">Tank 2</th>
                  <th className="px-3 py-2 text-right font-bold uppercase">2×125MW</th>
                  <th className="px-3 py-2 text-right font-bold uppercase">14MW</th>
                  <th className="px-3 py-2 text-right font-bold uppercase">Others</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr><td colSpan="11" className="p-6 text-center text-gray-400 text-[11px]">Loading data...</td></tr>
                ) : pivotedData.length === 0 ? (
                  <tr><td colSpan="11" className="p-6 text-center text-gray-400 text-[11px]">No records found for selected period</td></tr>
                ) : (
                  pivotedData.map((row, idx) => (
                    <tr 
                      key={row.sample_no} 
                      onClick={() => loadSample(row.sample_no)} 
                      className={`hover:bg-blue-50 cursor-pointer group transition-all ${editSampleNo === row.sample_no ? 'bg-blue-100 border-l-4 border-blue-600' : idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
                    >
                      <td className="px-3 py-2 sticky left-0 bg-inherit group-hover:bg-blue-50 z-10">
                        <div className="flex gap-1">
                          <button 
                            onClick={(e) => { e.stopPropagation(); loadSample(row.sample_no); }} 
                            className="opacity-0 group-hover:opacity-100 p-1 hover:bg-blue-200 rounded-lg transition"
                          >
                            <Edit2 size={12} className="text-blue-600" />
                          </button>
                          <button 
                            onClick={(e) => deleteSample(e, row.sample_no)} 
                            className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded-lg transition"
                          >
                            <Trash2 size={12} className="text-red-600" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-gray-900 font-bold">{row.date}</td>
                      <td className="px-3 py-2 text-gray-700 font-mono">{row.time}</td>
                      <td className="px-3 py-2 text-center">
                        <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-bold text-[9px]">{row.shift}</span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.raw_water_inlet ? Number(row.raw_water_inlet).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-orange-700 font-semibold">{row.dm_production ? Number(row.dm_production).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-green-700 font-semibold">{row.storage_tank1_level ? Number(row.storage_tank1_level).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-green-700 font-semibold">{row.storage_tank2_level ? Number(row.storage_tank2_level).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.consumption_2x125mw ? Number(row.consumption_2x125mw).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.consumption_14mw ? Number(row.consumption_14mw).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-gray-900">{row.consumption_others ? Number(row.consumption_others).toFixed(2) : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
              
              {pivotedData.length > 0 && (
                <tfoot className="bg-gradient-to-r from-blue-700 via-blue-800 to-blue-700 text-white border-t-3 border-blue-900 sticky bottom-0 z-10">
                  <tr>
                    <td colSpan="4" className="px-3 py-2.5 text-right font-bold uppercase tracking-wide">
                      TOTALS:
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{totals.raw_water.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{totals.production.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{(totals.tank1 / (pivotedData.length || 1)).toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{(totals.tank2 / (pivotedData.length || 1)).toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{totals.consumption_2x125.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{totals.consumption_14.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{totals.consumption_others.toFixed(2)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {pivotedData.length > 0 && (
            <div className="px-5 py-2 bg-gradient-to-r from-gray-50 to-blue-50 border-t-2 border-gray-200 text-[10px] text-gray-700 font-bold flex justify-between items-center">
              <span className="flex items-center gap-2">
                <span className="bg-blue-600 text-white px-2 py-0.5 rounded-full">{pivotedData.length}</span>
                Records Found
              </span>
              <span className="font-mono">Period: {fromDate} → {toDate}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}