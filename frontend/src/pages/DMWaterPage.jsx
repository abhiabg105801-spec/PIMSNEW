// =======================================================
// DM WATER PRODUCTION PAGE - STANDALONE WITH MERGED CONFIG
// =======================================================

import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  Save,
  RefreshCw,
  Trash2,
  Copy,
  Download,
  Droplet,
  Clock,
  TrendingUp,
  TrendingDown,
  Activity,
  Gauge,
  BarChart3,
  Waves,
  ArrowDownCircle,
  ArrowUpCircle,
  AlertCircle,
  CheckCircle,
  Edit2,
  X,
} from "lucide-react";

/* ================= CONSTANTS ================= */
const TANK_HEIGHT_M = 10; // meters
const MT_PER_METER = 78.5; // MT per meter height
const TANK_CAPACITY_MT = TANK_HEIGHT_M * MT_PER_METER; // 785 MT

/* ================= TANK VISUALIZATION COMPONENT ================= */
const TankVisualization = ({ level, tankNumber }) => {
  const levelMeters = Number(level) || 0;
  const percentage = Math.min((levelMeters / TANK_HEIGHT_M) * 100, 100);
  const stockMT = levelMeters * MT_PER_METER;
  
  const getColorByLevel = (pct) => {
    if (pct >= 70) return { bg: 'bg-green-500', text: 'text-green-700', border: 'border-green-500', gradient: 'from-green-400 to-green-600' };
    if (pct >= 40) return { bg: 'bg-yellow-500', text: 'text-yellow-700', border: 'border-yellow-500', gradient: 'from-yellow-400 to-yellow-600' };
    return { bg: 'bg-red-500', text: 'text-red-700', border: 'border-red-500', gradient: 'from-red-400 to-red-600' };
  };

  const colors = getColorByLevel(percentage);

  return (
    <div className="bg-white border-2 border-gray-300 rounded-xl shadow-lg p-5 hover:shadow-xl transition-all duration-300">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-gray-800 flex items-center">
          <Droplet size={18} className={`mr-2 ${colors.text}`} />
          Storage Tank {tankNumber}
        </h3>
        <div className={`px-3 py-1 rounded-full text-xs font-bold ${colors.bg} text-white shadow-md`}>
          {percentage.toFixed(1)}%
        </div>
      </div>

      {/* Tank Visual */}
      <div className="relative h-52 bg-gradient-to-b from-gray-50 to-gray-100 rounded-lg border-2 border-gray-300 overflow-hidden mb-4 shadow-inner">
        {/* Water Fill */}
        <div 
          className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t ${colors.gradient} transition-all duration-700 ease-out`}
          style={{ height: `${percentage}%` }}
        >
          {/* Wave Effect */}
          <div className="absolute top-0 left-0 right-0 h-3 overflow-hidden">
            <div className="absolute inset-0 bg-white/40 animate-pulse"></div>
            <svg className="absolute w-full h-full" viewBox="0 0 1200 60" preserveAspectRatio="none">
              <path d="M0,30 Q300,0 600,30 T1200,30 V60 H0 Z" fill="rgba(255,255,255,0.3)">
                <animate attributeName="d" 
                  dur="5s" 
                  repeatCount="indefinite"
                  values="
                    M0,30 Q300,0 600,30 T1200,30 V60 H0 Z;
                    M0,30 Q300,60 600,30 T1200,30 V60 H0 Z;
                    M0,30 Q300,0 600,30 T1200,30 V60 H0 Z
                  "
                />
              </path>
            </svg>
          </div>
          
          {/* Shine Effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
        </div>

        {/* Level Markers */}
        {[0, 25, 50, 75, 100].map((mark) => (
          <div
            key={mark}
            className="absolute left-0 right-0 border-t border-dashed border-gray-400/40 flex items-center"
            style={{ bottom: `${mark}%` }}
          >
            <span className="absolute -left-2 -translate-x-full text-[9px] text-gray-600 font-bold font-mono bg-white/90 px-1.5 py-0.5 rounded shadow-sm">
              {((TANK_HEIGHT_M * mark) / 100).toFixed(1)}m
            </span>
            <span className="absolute -right-2 translate-x-full text-[9px] text-gray-600 font-bold font-mono bg-white/90 px-1.5 py-0.5 rounded shadow-sm">
              {((TANK_CAPACITY_MT * mark) / 100).toFixed(0)}MT
            </span>
          </div>
        ))}

        {/* Current Level Indicator */}
        {percentage > 0 && (
          <div
            className={`absolute left-0 right-0 border-t-2 ${colors.border} flex items-center z-10 transition-all duration-700`}
            style={{ bottom: `${percentage}%` }}
          >
            <div className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r ${colors.gradient} text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-lg border-2 border-white`}>
              {levelMeters.toFixed(2)}m
            </div>
          </div>
        )}

        {/* Empty State */}
        {percentage === 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-gray-400 text-sm font-semibold">Tank Empty</div>
          </div>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-3 rounded-lg border border-blue-200 shadow-sm">
          <div className="text-[10px] font-bold text-blue-600 uppercase mb-1 tracking-wide">Level</div>
          <div className="text-xl font-bold text-blue-900">{levelMeters.toFixed(2)} <span className="text-sm">m</span></div>
        </div>
        <div className="bg-gradient-to-br from-green-50 to-green-100 p-3 rounded-lg border border-green-200 shadow-sm">
          <div className="text-[10px] font-bold text-green-600 uppercase mb-1 tracking-wide">Stock</div>
          <div className="text-xl font-bold text-green-900">{stockMT.toFixed(1)} <span className="text-sm">MT</span></div>
        </div>
        <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-3 rounded-lg border border-purple-200 shadow-sm">
          <div className="text-[10px] font-bold text-purple-600 uppercase mb-1 tracking-wide">Capacity</div>
          <div className="text-sm font-bold text-purple-900">{TANK_CAPACITY_MT} MT</div>
        </div>
        <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-3 rounded-lg border border-orange-200 shadow-sm">
          <div className="text-[10px] font-bold text-orange-600 uppercase mb-1 tracking-wide">Available</div>
          <div className="text-sm font-bold text-orange-900">{(TANK_CAPACITY_MT - stockMT).toFixed(1)} MT</div>
        </div>
      </div>

      {/* Status Indicator */}
      <div className="mt-3 pt-3 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-600">Status:</span>
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full ${
            percentage >= 70 ? 'bg-green-100 text-green-700' :
            percentage >= 40 ? 'bg-yellow-100 text-yellow-700' :
            'bg-red-100 text-red-700'
          }`}>
            {percentage >= 70 ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
            <span className="text-xs font-bold">
              {percentage >= 70 ? 'Optimal' : percentage >= 40 ? 'Moderate' : 'Low'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= STAT CARD COMPONENT ================= */
const StatCard = ({ icon: Icon, label, value, trend, color = "blue" }) => {
  const colorClasses = {
    blue: { bg: 'from-blue-500 to-blue-600', icon: 'text-blue-600' },
    green: { bg: 'from-green-500 to-green-600', icon: 'text-green-600' },
    orange: { bg: 'from-orange-500 to-orange-600', icon: 'text-orange-600' },
    purple: { bg: 'from-purple-500 to-purple-600', icon: 'text-purple-600' },
    red: { bg: 'from-red-500 to-red-600', icon: 'text-red-600' },
  };

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-all p-4">
      <div className="flex items-center justify-between mb-3">
        <div className={`p-2.5 rounded-lg bg-gradient-to-br ${colorClasses[color].bg} text-white shadow-md`}>
          <Icon size={20} strokeWidth={2.5} />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center text-xs font-bold px-2 py-1 rounded-full ${
            trend > 0 ? 'bg-green-100 text-green-700' : trend < 0 ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'
          }`}>
            {trend > 0 ? <TrendingUp size={12} className="mr-1" /> : trend < 0 ? <TrendingDown size={12} className="mr-1" /> : null}
            <span>{trend > 0 ? '+' : ''}{trend}%</span>
          </div>
        )}
      </div>
      <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1">{label}</div>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
    </div>
  );
};

/* ================= INPUT COMPONENT ================= */
const InputField = ({ label, value, onChange, type = "text", max, required = false, min }) => (
  <div className="flex flex-col space-y-1.5">
    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <input
      type={type}
      value={value}
      onChange={onChange}
      max={max}
      min={min}
      step={type === "number" ? "0.01" : undefined}
      className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm hover:border-blue-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all"
    />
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

  const api = useMemo(
    () =>
      axios.create({
        baseURL: "/api/dm",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("authToken") || ""}`,
        },
      }),
    []
  );

  useEffect(() => {
    fetchData();
  }, [fromDate, toDate]);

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
      shift: formData.shift,  // Include shift
      plant: formData.plant,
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
      alert("Data updated successfully!");
    } else {
      const res = await api.post("/add", payload);
      alert(`Data saved successfully!\nSample No: ${res.data.sample_no}`);
    }
    
    fetchData();
    resetForm();
  } catch (error) {
    console.error("Save error:", error);
    alert("Failed to save data");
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
      storage_tank1_level: "",
      storage_tank2_level: "",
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
      shift: first.shift || "A",  // Get shift from database
      plant: first.plant || "2x125MW",
      raw_water_inlet: "",
      dm_production: "",
      storage_tank1_level: "",
      storage_tank2_level: "",
      consumption_2x125mw: "",
      consumption_14mw: "",
      consumption_others: "",
      remarks: "",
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
    if (!window.confirm(`Delete sample ${sampleNo}?`)) return;
    
    try {
      await api.delete("/delete", { params: { sample_no: sampleNo } });
      fetchData();
      if (editSampleNo === sampleNo) {
        resetForm();
      }
    } catch (error) {
      console.error("Delete error:", error);
      alert("Failed to delete sample");
    }
  };

  const copyPrevious = async () => {
    try {
      const res = await api.get("/last", { params: { module: "dm_water" } });
      if (!res.data.sample_no) {
        alert("No previous entry found");
        return;
      }
      await loadSample(res.data.sample_no);
      
      // Update date and time to current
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
    const exportData = rawRows.map(r => ({
      "Sample No": r.sample_no,
      Date: r.date,
      Time: r.time?.slice(0, 5),
      Plant: r.plant,
      Parameter: r.parameter,
      Value: r.value
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "DM Water");
    XLSX.writeFile(wb, `DM_Water_${fromDate}_${toDate}.xlsx`);
  };

  // Calculate statistics
  const stats = useMemo(() => {
    const production = rawRows.filter(r => r.parameter === 'dm_production').reduce((sum, r) => sum + (r.value || 0), 0);
    const totalConsumption = rawRows.filter(r => r.parameter.startsWith('consumption_')).reduce((sum, r) => sum + (r.value || 0), 0);
    
    // Get latest tank levels
    const samples = [...new Set(rawRows.map(r => r.sample_no))];
    const latestSample = samples[samples.length - 1];
    const latestRows = rawRows.filter(r => r.sample_no === latestSample);
    
    const tank1 = latestRows.find(r => r.parameter === 'storage_tank1_level')?.value || 0;
    const tank2 = latestRows.find(r => r.parameter === 'storage_tank2_level')?.value || 0;
    const totalStock = (tank1 + tank2) * MT_PER_METER;

    return { production, totalConsumption, totalStock };
  }, [rawRows]);

  // Pivot data for table display
  const pivotedData = useMemo(() => {
  const sampleMap = {};
  
  rawRows.forEach(row => {
    if (!sampleMap[row.sample_no]) {
      sampleMap[row.sample_no] = {
        sample_no: row.sample_no,
        date: row.date,
        time: row.time?.slice(0, 5),
        plant: row.plant,
        shift: row.shift,  // Now properly stored
      };
    }
    sampleMap[row.sample_no][row.parameter] = row.value;
  });

  return Object.values(sampleMap).reverse();
}, [rawRows]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-gray-50">
      <div className="p-6 max-w-[1800px] mx-auto">
        
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg border-2 border-gray-200 p-5 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-3 rounded-xl text-white shadow-lg">
                <Droplet size={28} strokeWidth={2.5} />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">DM Water Production & Management</h1>
                <p className="text-sm text-gray-600 font-medium mt-0.5">Real-time Monitoring & Control System</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={copyPrevious}
                className="bg-white border-2 border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-2.5 text-sm rounded-lg flex items-center font-semibold shadow-md transition-all"
              >
                <Copy size={18} className="mr-2" />
                Copy Previous
              </button>
              <button
                onClick={resetForm}
                className="bg-white border-2 border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-2.5 text-sm rounded-lg flex items-center font-semibold shadow-md transition-all"
              >
                <RefreshCw size={18} className="mr-2" />
                Reset
              </button>
              <button
                onClick={saveEntry}
                className={`px-5 py-2.5 text-sm rounded-lg flex items-center font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105 text-white ${
                  editMode 
                    ? 'bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700'
                    : 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700'
                }`}
              >
                <Save size={18} className="mr-2" strokeWidth={2.5} />
                {editMode ? "Update Entry" : "Save Entry"}
              </button>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <StatCard icon={ArrowUpCircle} label="Total Production" value={`${stats.production.toFixed(1)} m³`} color="green" />
          <StatCard icon={ArrowDownCircle} label="Total Consumption" value={`${stats.totalConsumption.toFixed(1)} m³`} color="orange" />
          <StatCard icon={Waves} label="Total Stock" value={`${stats.totalStock.toFixed(1)} MT`} color="blue" />
          <StatCard 
            icon={Activity} 
            label="Net Balance" 
            value={`${(stats.production - stats.totalConsumption).toFixed(1)} m³`} 
            color={stats.production >= stats.totalConsumption ? "green" : "red"} 
          />
        </div>

        {/* Tank Visualizations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <TankVisualization level={formData.storage_tank1_level} tankNumber={1} />
          <TankVisualization level={formData.storage_tank2_level} tankNumber={2} />
        </div>

        {/* Data Entry Form */}
        <div className="bg-white border-2 border-gray-200 rounded-xl shadow-lg overflow-hidden mb-6">
          <div className="px-5 py-4 border-b-2 border-gray-200 bg-gradient-to-r from-blue-50 to-white">
            <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wider flex items-center">
              <Activity size={18} className="mr-2 text-blue-600" strokeWidth={2.5} />
              {editMode ? `Edit Entry - ${editSampleNo}` : "New Data Entry"}
            </h2>
          </div>

          <div className="p-6 space-y-6">
            {/* Time & Location */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <InputField 
                label="Date" 
                type="date" 
                value={formData.entry_date} 
                onChange={(e) => setFormData({...formData, entry_date: e.target.value})} 
                required 
              />
              <InputField 
                label="Time" 
                type="time" 
                value={formData.entry_time} 
                onChange={(e) => setFormData({...formData, entry_time: e.target.value})} 
                required 
              />
              <div className="flex flex-col space-y-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">Shift *</label>
                <select 
                  value={formData.shift} 
                  onChange={(e) => setFormData({...formData, shift: e.target.value})} 
                  className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm hover:border-blue-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all"
                >
                  <option value="A">Shift A</option>
                  <option value="B">Shift B</option>
                  <option value="C">Shift C</option>
                </select>
              </div>
              <div className="flex flex-col space-y-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">Plant *</label>
                <select 
                  value={formData.plant} 
                  onChange={(e) => setFormData({...formData, plant: e.target.value})} 
                  className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm hover:border-blue-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all"
                >
                  <option value="2x125MW">2x125MW</option>
                  <option value="14MW">14MW</option>
                </select>
              </div>
            </div>

            {/* Production & Storage */}
            <div>
              <h3 className="text-xs font-bold text-gray-600 uppercase mb-3 flex items-center border-b pb-2 border-gray-200">
                <Gauge size={16} className="mr-2 text-blue-600" />
                Production & Storage Levels
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <InputField 
                  label="Raw Water Inlet (m³)" 
                  type="number" 
                  min="0"
                  value={formData.raw_water_inlet} 
                  onChange={(e) => setFormData({...formData, raw_water_inlet: e.target.value})} 
                />
                <InputField 
                  label="DM Production (m³)" 
                  type="number" 
                  min="0"
                  value={formData.dm_production} 
                  onChange={(e) => setFormData({...formData, dm_production: e.target.value})} 
                />
                <InputField 
                  label="Tank 1 Level (m)" 
                  type="number" 
                  max={TANK_HEIGHT_M} 
                  min="0"
                  value={formData.storage_tank1_level} 
                  onChange={(e) => setFormData({...formData, storage_tank1_level: Math.min(e.target.value, TANK_HEIGHT_M)})} 
                />
                <InputField 
                  label="Tank 2 Level (m)" 
                  type="number" 
                  max={TANK_HEIGHT_M} 
                  min="0"
                  value={formData.storage_tank2_level} 
                  onChange={(e) => setFormData({...formData, storage_tank2_level: Math.min(e.target.value, TANK_HEIGHT_M)})} 
                />
              </div>
            </div>

            {/* Consumption */}
            <div>
              <h3 className="text-xs font-bold text-gray-600 uppercase mb-3 flex items-center border-b pb-2 border-gray-200">
                <BarChart3 size={16} className="mr-2text-orange-600" />
Consumption Distribution
</h3>
<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
<InputField
label="2x125MW Consumption (m³)"
type="number"
min="0"
value={formData.consumption_2x125mw}
onChange={(e) => setFormData({...formData, consumption_2x125mw: e.target.value})}
/>
<InputField
label="14MW Consumption (m³)"
type="number"
min="0"
value={formData.consumption_14mw}
onChange={(e) => setFormData({...formData, consumption_14mw: e.target.value})}
/>
<InputField
label="COBP/Others (m³)"
type="number"
min="0"
value={formData.consumption_others}
onChange={(e) => setFormData({...formData, consumption_others: e.target.value})}
/>
</div>
</div>
        {/* Remarks */}
        <div className="flex flex-col space-y-1.5">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">Remarks</label>
          <textarea
            value={formData.remarks}
            onChange={(e) => setFormData({...formData, remarks: e.target.value})}
            rows={2}
            className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm hover:border-blue-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all resize-none"
            placeholder="Enter any additional notes or observations..."
          />
        </div>
      </div>
    </div>

    {/* Data Table */}
    <div className="bg-white border-2 border-gray-200 rounded-xl shadow-lg overflow-hidden">
      <div className="px-5 py-4 border-b-2 border-gray-200 bg-gradient-to-r from-gray-50 to-white flex justify-between items-center">
        <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wider flex items-center">
          <Clock size={18} className="mr-2 text-gray-600" strokeWidth={2.5} />
          Historical Data Log
        </h2>
        <div className="flex items-center gap-3">
          <input 
            type="date" 
            value={fromDate} 
            onChange={(e) => setFromDate(e.target.value)} 
            className="text-xs border-2 border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-400 outline-none" 
          />
          <span className="text-gray-400 text-xs font-bold">to</span>
          <input 
            type="date" 
            value={toDate} 
            onChange={(e) => setToDate(e.target.value)} 
            className="text-xs border-2 border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-400 outline-none" 
          />
          <button 
            onClick={fetchData} 
            className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 text-xs rounded-lg font-bold shadow transition-all"
          >
            <RefreshCw size={14} className="inline mr-1" />
            Load
          </button>
          <button 
            onClick={exportExcel} 
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 text-xs rounded-lg flex items-center font-bold shadow transition-all"
          >
            <Download size={14} className="mr-2" />
            Excel
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
        <table className="min-w-full text-xs">
          <thead className="bg-gradient-to-r from-gray-100 to-gray-50 border-b-2 border-gray-300 sticky top-0 z-10">
            <tr>
              <th className="px-3 py-3 text-left font-bold text-gray-700 uppercase tracking-wide sticky left-0 bg-gradient-to-r from-gray-100 to-gray-50 z-20">Actions</th>
              <th className="px-4 py-3 text-left font-bold text-gray-700 uppercase tracking-wide">Sample No</th>
              <th className="px-4 py-3 text-left font-bold text-gray-700 uppercase tracking-wide">Shift</th>
              <th className="px-4 py-3 text-left font-bold text-gray-700 uppercase tracking-wide">Date</th>
              <th className="px-4 py-3 text-left font-bold text-gray-700 uppercase tracking-wide">Time</th>
              <th className="px-4 py-3 text-left font-bold text-gray-700 uppercase tracking-wide">Plant</th>
              <th className="px-4 py-3 text-right font-bold text-gray-700 uppercase tracking-wide">Production</th>
              <th className="px-4 py-3 text-right font-bold text-gray-700 uppercase tracking-wide">Tank 1</th>
              <th className="px-4 py-3 text-right font-bold text-gray-700 uppercase tracking-wide">Tank 2</th>
              <th className="px-4 py-3 text-right font-bold text-gray-700 uppercase tracking-wide">2x125MW</th>
              <th className="px-4 py-3 text-right font-bold text-gray-700 uppercase tracking-wide">14MW</th>
              <th className="px-4 py-3 text-right font-bold text-gray-700 uppercase tracking-wide">Others</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {loading ? (
              <tr><td colSpan="11" className="p-8 text-center text-sm text-gray-400">Loading data...</td></tr>
            ) : pivotedData.length === 0 ? (
              <tr><td colSpan="11" className="p-8 text-center text-sm text-gray-400">No data found for selected period</td></tr>
            ) : (
              pivotedData.map((row, idx) => (
                <tr 
                  key={row.sample_no} 
                  onClick={() => loadSample(row.sample_no)}
                  className={`hover:bg-blue-50 transition-colors cursor-pointer group ${
                    editSampleNo === row.sample_no ? 'bg-blue-100' : idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                  }`}
                >
                  <td className="px-3 py-3 sticky left-0 bg-inherit group-hover:bg-blue-50 z-10">
                    <div className="flex gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); loadSample(row.sample_no); }}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-blue-200 rounded transition"
                        title="Edit"
                      >
                        <Edit2 size={13} className="text-blue-600" />
                      </button>
                      <button
                        onClick={(e) => deleteSample(e, row.sample_no)}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded transition"
                        title="Delete"
                      >
                        <Trash2 size={13} className="text-red-500" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-900 font-bold">{row.sample_no}</td>
                  <td className="px-4 py-3 text-gray-700 font-semibold">{row.shift || '—'}</td>
                  <td className="px-4 py-3 text-gray-700">{row.date}</td>
                  <td className="px-4 py-3 text-gray-700 font-mono">{row.time}</td>
                  <td className="px-4 py-3 text-gray-700">{row.plant}</td>
                  <td className="px-4 py-3 text-right font-mono text-gray-900">{row.dm_production ? Number(row.dm_production).toFixed(2) : '—'}</td>
                  <td className="px-4 py-3 text-right font-mono text-gray-900">{row.storage_tank1_level ? Number(row.storage_tank1_level).toFixed(2) : '—'}</td>
                  <td className="px-4 py-3 text-right font-mono text-gray-900">{row.storage_tank2_level ? Number(row.storage_tank2_level).toFixed(2) : '—'}</td>
                  <td className="px-4 py-3 text-right font-mono text-gray-900">{row.consumption_2x125mw ? Number(row.consumption_2x125mw).toFixed(2) : '—'}</td>
                  <td className="px-4 py-3 text-right font-mono text-gray-900">{row.consumption_14mw ? Number(row.consumption_14mw).toFixed(2) : '—'}</td>
                  <td className="px-4 py-3 text-right font-mono text-gray-900">{row.consumption_others ? Number(row.consumption_others).toFixed(2) : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pivotedData.length > 0 && (
        <div className="px-5 py-3 bg-gray-50 border-t-2 border-gray-200 text-xs text-gray-700 font-semibold flex justify-between items-center">
          <span className="flex items-center">
            <Activity size={14} className="mr-2 text-blue-600" />
            Showing {pivotedData.length} record(s)
          </span>
          <span className="font-mono">
            Period: {fromDate} → {toDate}
          </span>
        </div>
      )}
    </div>
  </div>
</div>
);
}