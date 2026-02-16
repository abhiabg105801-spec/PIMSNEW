import React, { useState, useEffect, useMemo } from 'react';
import {
  Filter, TrendingUp, BarChart3, Download, RefreshCw, 
  Calendar, Layers, FileText, FileSpreadsheet, CheckSquare,
  Square, Activity, Zap, Droplet, Flame, Gauge, Wind,
  Thermometer, ArrowUpDown, X, ChevronDown
} from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const API_URL = "http://localhost:8080/api";

const KPI_CATEGORIES = {
  "Performance": [
    { name: "PLF", unit: "%", icon: Zap, color: "#3b82f6" },
    { name: "Plant Availability", unit: "%", icon: Activity, color: "#10b981" },
    { name: "PAFM", unit: "%", icon: Gauge, color: "#8b5cf6" }
  ],
  "Generation": [
    { name: "Generation", unit: "MU", icon: Zap, color: "#f59e0b" },
    { name: "Unit Load", unit: "MW", icon: Activity, color: "#ec4899" },
    { name: "Running Hours", unit: "Hr", icon: Activity, color: "#06b6d4" }
  ],
  "Coal": [
    { name: "GCV", unit: "kcal/kg", icon: Flame, color: "#ef4444" },
    { name: "Coal Consumption", unit: "T", icon: Layers, color: "#64748b" },
    { name: "Specific Coal", unit: "kg/kWh", icon: Gauge, color: "#78716c" },
    { name: "Indonesian Coal %", unit: "%", icon: Layers, color: "#0ea5e9" },
    { name: "South African Coal %", unit: "%", icon: Layers, color: "#8b5cf6" },
    { name: "Domestic Coal %", unit: "%", icon: Layers, color: "#84cc16" }
  ],
  "Efficiency": [
    { name: "Heat Rate", unit: "kcal/kWh", icon: TrendingUp, color: "#dc2626" },
    { name: "Boiler Efficiency", unit: "%", icon: Flame, color: "#f97316" },
    { name: "Turbine Heat Rate", unit: "kcal/kWh", icon: Activity, color: "#ea580c" }
  ],
  "Auxiliary": [
    { name: "Aux Consumption", unit: "%", icon: Zap, color: "#a855f7" },
    { name: "Aux Power", unit: "MU", icon: Zap, color: "#9333ea" },
    { name: "Station Heat Rate", unit: "kcal/kWh", icon: TrendingUp, color: "#7c3aed" }
  ],
  "Consumptions": [
    { name: "Specific Oil", unit: "ml/kWh", icon: Droplet, color: "#f59e0b" },
    { name: "Specific DM Water", unit: "%", icon: Droplet, color: "#06b6d4" },
    { name: "DM Water", unit: "Cu.M", icon: Droplet, color: "#0ea5e9" },
    { name: "Oil Consumption", unit: "KL", icon: Droplet, color: "#f97316" }
  ],
  "Water": [
    { name: "Raw Water Used", unit: "Cu.M", icon: Droplet, color: "#06b6d4" },
    { name: "Avg Raw Water", unit: "Cu.M/Hr", icon: Droplet, color: "#0ea5e9" },
    { name: "Specific Raw Water", unit: "l/kWh", icon: Droplet, color: "#0891b2" },
    { name: "RO Running Hours", unit: "Hr", icon: Activity, color: "#0284c7" },
    { name: "RO Production", unit: "Cu.M", icon: Droplet, color: "#0369a1" }
  ],
  "Steam": [
    { name: "Steam Generation", unit: "T", icon: Wind, color: "#64748b" },
    { name: "Specific Steam", unit: "T/MWh", icon: Wind, color: "#475569" }
  ],
  "Outages": [
    { name: "Planned Outage Hours", unit: "Hr", icon: Activity, color: "#f59e0b" },
    { name: "Planned Outage %", unit: "%", icon: Gauge, color: "#f97316" },
    { name: "Strategic Outage Hours", unit: "Hr", icon: Activity, color: "#ea580c" }
  ],
  "Environmental": [
    { name: "Stack Emission", unit: "mg/Nm³", icon: Wind, color: "#84cc16" },
    { name: "Clarifier Level", unit: "%", icon: Gauge, color: "#22c55e" }
  ],
  "Export": [
    { name: "Station Net Export", unit: "MU", icon: Zap, color: "#8b5cf6" }
  ]
};

const ALL_KPIS = Object.values(KPI_CATEGORIES).flat();

const StatBox = ({ label, value, color = "blue" }) => {
  const colorClasses = {
    blue: "from-blue-500 to-blue-600",
    green: "from-green-500 to-green-600",
    orange: "from-orange-500 to-orange-600",
    purple: "from-purple-500 to-purple-600"
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-xl p-4 shadow-lg`}>
      <div className="text-white/80 text-xs font-semibold uppercase">{label}</div>
      <div className="text-white text-2xl font-bold mt-1">{value}</div>
    </div>
  );
};

const KPICheckbox = ({ kpi, selected, onChange }) => {
  const Icon = kpi.icon;
  
  return (
    <div 
      onClick={() => onChange(kpi.name)}
      className={`flex items-center gap-2 p-2 rounded-lg border-2 cursor-pointer transition ${
        selected 
          ? 'bg-blue-50 border-blue-500' 
          : 'bg-white border-gray-200 hover:border-blue-300'
      }`}
    >
      {selected ? (
        <CheckSquare size={16} className="text-blue-600 flex-shrink-0" />
      ) : (
        <Square size={16} className="text-gray-400 flex-shrink-0" />
      )}
      <Icon size={14} className="flex-shrink-0" style={{ color: kpi.color }} />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-bold text-gray-900 truncate">{kpi.name}</div>
        <div className="text-[10px] text-gray-500 font-medium">{kpi.unit}</div>
      </div>
    </div>
  );
};

export default function KPIAnalysisPage({ auth }) {
  const today = new Date().toISOString().slice(0, 10);
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);

  const [selectedKPIs, setSelectedKPIs] = useState(["PLF", "Plant Availability", "Heat Rate", "Aux Consumption"]);
  const [selectedUnits, setSelectedUnits] = useState(["Station"]);
  const [periodType, setPeriodType] = useState("daily"); // daily, monthly, yearly
  const [startDate, setStartDate] = useState(firstDayOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [showFilters, setShowFilters] = useState(true);
  
  const [tableData, setTableData] = useState([]);
  const [statistics, setStatistics] = useState({});
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(false);

  const authHeader = useMemo(() => {
    if (!auth) return "";
    return auth.startsWith("Bearer ") ? auth : `Bearer ${auth}`;
  }, [auth]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/kpi-analysis/data`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          kpi_names: selectedKPIs,
          units: selectedUnits,
          start_date: startDate,
          end_date: endDate,
          period_type: periodType
        })
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch data');
      }
      
      const data = await response.json();
      
      setTableData(data.rows || []);
      setStatistics(data.statistics || {});
      
    } catch (error) {
      console.error("Failed to fetch data:", error);
      alert("Failed to fetch data: " + error.message);
    }
    setLoading(false);
  };

  const fetchChartData = () => {
    // Aggregate data for charts
    const aggregated = {};
    
    tableData.forEach(row => {
      const key = row.period || row.date;
      if (!aggregated[key]) {
        aggregated[key] = { period: key, date: row.date };
      }
      
      selectedKPIs.forEach(kpi => {
        if (!aggregated[key][kpi]) {
          aggregated[key][kpi] = [];
        }
        if (row.values[kpi] !== null && row.values[kpi] !== undefined) {
          aggregated[key][kpi].push(row.values[kpi]);
        }
      });
    });
    
    // Calculate averages
    const chartPoints = Object.values(aggregated).map(point => {
      const avgPoint = { period: point.period, date: point.date };
      selectedKPIs.forEach(kpi => {
        const values = point[kpi] || [];
        avgPoint[kpi] = values.length > 0 
          ? values.reduce((a, b) => a + b, 0) / values.length 
          : null;
      });
      return avgPoint;
    });
    
    setChartData(chartPoints.sort((a, b) => new Date(a.date) - new Date(b.date)));
  };

  useEffect(() => {
    if (tableData.length > 0) {
      fetchChartData();
    }
  }, [tableData, selectedKPIs]);

  const toggleKPI = (kpiName) => {
    setSelectedKPIs(prev => 
      prev.includes(kpiName) 
        ? prev.filter(k => k !== kpiName)
        : [...prev, kpiName]
    );
  };

  const toggleUnit = (unit) => {
    setSelectedUnits(prev => {
      if (unit === "All") {
        return prev.includes("All") ? [] : ["All"];
      }
      const newUnits = prev.includes(unit) 
        ? prev.filter(u => u !== unit && u !== "All")
        : [...prev.filter(u => u !== "All"), unit];
      return newUnits;
    });
  };

  const selectAllInCategory = (category) => {
    const categoryKPIs = KPI_CATEGORIES[category].map(k => k.name);
    const allSelected = categoryKPIs.every(k => selectedKPIs.includes(k));
    
    if (allSelected) {
      setSelectedKPIs(prev => prev.filter(k => !categoryKPIs.includes(k)));
    } else {
      setSelectedKPIs(prev => [...new Set([...prev, ...categoryKPIs])]);
    }
  };

  const downloadPDF = async () => {
    try {
      const response = await fetch(`${API_URL}/kpi-analysis/export/pdf`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          kpi_names: selectedKPIs,
          units: selectedUnits,
          start_date: startDate,
          end_date: endDate,
          period_type: periodType
        })
      });
      
      if (!response.ok) throw new Error('PDF generation failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `KPI_Analysis_${periodType}_${startDate}_${endDate}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      alert("✅ PDF downloaded successfully!");
    } catch (error) {
      console.error("PDF download failed:", error);
      alert("❌ PDF download failed: " + error.message);
    }
  };

  const downloadExcel = async () => {
    try {
      const response = await fetch(`${API_URL}/kpi-analysis/export/excel`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          kpi_names: selectedKPIs,
          units: selectedUnits,
          start_date: startDate,
          end_date: endDate,
          period_type: periodType
        })
      });
      
      if (!response.ok) throw new Error('Excel generation failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `KPI_Analysis_${periodType}_${startDate}_${endDate}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      alert("✅ Excel downloaded successfully!");
    } catch (error) {
      console.error("Excel download failed:", error);
      alert("❌ Excel download failed: " + error.message);
    }
  };

  const chartColors = [
    '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', 
    '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1'
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-100 via-blue-50 to-gray-100 p-4">
      <div className="max-w-[1900px] mx-auto space-y-4">
        
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-blue-600 to-blue-800 p-3 rounded-xl shadow-lg">
                <BarChart3 size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">KPI Analysis & Reporting</h1>
                <p className="text-xs text-gray-500 font-medium">Comprehensive Multi-Parameter Analysis</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {/* Period Type Selector */}
              <div className="bg-gray-100 rounded-lg p-1 flex">
                {["daily", "monthly", "yearly"].map(type => (
                  <button
                    key={type}
                    onClick={() => setPeriodType(type)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition ${
                      periodType === type
                        ? 'bg-white text-blue-600 shadow' 
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </button>
                ))}
              </div>
              
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
                  showFilters 
                    ? 'bg-blue-600 text-white shadow-lg' 
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                <Filter size={14} className="inline mr-1" /> 
                {showFilters ? 'Hide' : 'Show'} Filters
              </button>
              
              <button
                onClick={fetchData}
                disabled={loading || selectedKPIs.length === 0}
                className="bg-gradient-to-br from-green-600 to-green-700 text-white px-4 py-2 text-xs rounded-lg font-bold shadow-md hover:from-green-700 hover:to-green-800 disabled:opacity-50"
              >
                <RefreshCw size={14} className={`inline mr-1 ${loading ? 'animate-spin' : ''}`} />
                {loading ? 'Loading...' : 'Apply Filters'}
              </button>
              
              <div className="h-6 w-px bg-gray-300"></div>
              
              <button
                onClick={downloadPDF}
                disabled={tableData.length === 0}
                className="bg-gradient-to-br from-red-600 to-red-700 text-white px-4 py-2 text-xs rounded-lg font-bold shadow-md hover:from-red-700 hover:to-red-800 disabled:opacity-50"
              >
                <FileText size={14} className="inline mr-1" /> PDF
              </button>
              
              <button
                onClick={downloadExcel}
                disabled={tableData.length === 0}
                className="bg-gradient-to-br from-green-600 to-green-700 text-white px-4 py-2 text-xs rounded-lg font-bold shadow-md hover:from-green-700 hover:to-green-800 disabled:opacity-50"
              >
                <FileSpreadsheet size={14} className="inline mr-1" /> Excel
              </button>
            </div>
          </div>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-5">
            <div className="grid grid-cols-12 gap-4">
              
              {/* KPI Selection */}
              <div className="col-span-8">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center">
                    <CheckSquare size={16} className="mr-2 text-blue-600" />
                    Select KPI Parameters ({selectedKPIs.length} selected)
                  </h3>
                  <button
                    onClick={() => setSelectedKPIs([])}
                    className="text-xs text-red-600 hover:text-red-700 font-semibold"
                  >
                    <X size={12} className="inline mr-1" /> Clear All
                  </button>
                </div>
                
                <div className="max-h-[400px] overflow-y-auto pr-2 space-y-3">
                  {Object.entries(KPI_CATEGORIES).map(([category, kpis]) => (
                    <div key={category} className="bg-gray-50 rounded-lg p-3">
                      <div 
                        onClick={() => selectAllInCategory(category)}
                        className="flex items-center justify-between mb-2 cursor-pointer hover:bg-gray-100 rounded px-2 py-1"
                      >
                        <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wide">{category}</h4>
                        <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-bold">
                          {kpis.filter(k => selectedKPIs.includes(k.name)).length}/{kpis.length}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-2">
                        {kpis.map(kpi => (
                          <KPICheckbox
                            key={kpi.name}
                            kpi={kpi}
                            selected={selectedKPIs.includes(kpi.name)}
                            onChange={toggleKPI}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Date & Unit Filters */}
              <div className="col-span-4 space-y-4">
                {/* Date Range */}
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border-2 border-blue-200">
                  <h3 className="text-xs font-bold text-blue-900 uppercase mb-3 flex items-center">
                    <Calendar size={14} className="mr-2" /> Date Range
                  </h3>
                  
                  <div className="space-y-2">
                    <div>
                      <label className="text-[10px] font-semibold text-blue-700 uppercase">Start Date</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full text-xs border-2 border-blue-300 rounded-lg px-3 py-2 font-semibold mt-1"
                      />
                    </div>
                    
                    <div>
                      <label className="text-[10px] font-semibold text-blue-700 uppercase">End Date</label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full text-xs border-2 border-blue-300 rounded-lg px-3 py-2 font-semibold mt-1"
                      />
                    </div>
                  </div>
                </div>

                {/* Unit Selection */}
                <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 border-2 border-orange-200">
                  <h3 className="text-xs font-bold text-orange-900 uppercase mb-3 flex items-center">
                    <Layers size={14} className="mr-2" /> Unit Selection
                  </h3>
                  
                  <div className="space-y-2">
                    {["Unit-1", "Unit-2", "Station", "All"].map(unit => (
                      <div
                        key={unit}
                        onClick={() => toggleUnit(unit)}
                        className={`flex items-center gap-2 p-2 rounded-lg border-2 cursor-pointer transition ${
                          selectedUnits.includes(unit)
                            ? 'bg-orange-500 border-orange-600 text-white'
                            : 'bg-white border-orange-200 hover:border-orange-400'
                        }`}
                      >
                        {selectedUnits.includes(unit) ? (
                          <CheckSquare size={16} className="flex-shrink-0" />
                        ) : (
                          <Square size={16} className="flex-shrink-0" />
                        )}
                        <span className="text-xs font-bold">{unit}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Stats */}
                <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4 border-2 border-purple-200">
                  <h3 className="text-xs font-bold text-purple-900 uppercase mb-2">Summary</h3>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-purple-700 font-semibold">Period:</span>
                      <span className="text-purple-900 font-bold">{periodType}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-purple-700 font-semibold">Total Records:</span>
                      <span className="text-purple-900 font-bold">{tableData.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-purple-700 font-semibold">KPIs Selected:</span>
                      <span className="text-purple-900 font-bold">{selectedKPIs.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-purple-700 font-semibold">Units:</span>
                      <span className="text-purple-900 font-bold">{selectedUnits.length}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Statistics Cards */}
        {Object.keys(statistics).length > 0 && (
          <div className="grid grid-cols-4 gap-4">
            <StatBox label="Total Records" value={tableData.length} color="blue" />
            <StatBox label="Date Range" value={`${Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) + 1} days`} color="green" />
            <StatBox label="KPIs Analyzed" value={selectedKPIs.length} color="orange" />
            <StatBox label="Period Type" value={periodType.toUpperCase()} color="purple" />
          </div>
        )}

        {/* Charts */}
        {chartData.length > 0 && (
          <div className="grid grid-cols-2 gap-4">
            {/* Trend Chart */}
            <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-5">
              <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center">
                <TrendingUp size={16} className="mr-2 text-blue-600" />
                KPI Trends Over Time ({periodType})
              </h3>
              <ResponsiveContainer width="100%" height={350}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis 
                    dataKey="period" 
                    tick={{ fontSize: 10 }}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                  />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                    formatter={(value) => value?.toFixed(2)}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {selectedKPIs.slice(0, 5).map((kpi, idx) => (
                    <Line
                      key={kpi}
                      type="monotone"
                      dataKey={kpi}
                      stroke={chartColors[idx]}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      name={kpi}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Bar Chart */}
            <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-5">
              <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center">
                <BarChart3 size={16} className="mr-2 text-orange-600" />
                Average Values Comparison
              </h3>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={Object.entries(statistics).map(([kpi, stat]) => ({
                  kpi: kpi.length > 15 ? kpi.substring(0, 15) + '...' : kpi,
                  avg: stat.avg,
                  min: stat.min,
                  max: stat.max
                }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis 
                    dataKey="kpi" 
                    tick={{ fontSize: 9 }}
                    angle={-15}
                    textAnchor="end"
                    height={80}
                  />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                    formatter={(value) => value?.toFixed(2)}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="avg" fill="#3b82f6" name="Average" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="min" fill="#10b981" name="Minimum" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="max" fill="#ef4444" name="Maximum" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Statistics Table */}
        {Object.keys(statistics).length > 0 && (
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3 bg-gradient-to-r from-gray-100 via-blue-50 to-gray-100 border-b-2 border-gray-300">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide">
                Statistical Summary
              </h3>
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-gradient-to-r from-gray-800 to-gray-900 text-white">
                  <tr>
                    <th className="px-4 py-3 text-left font-bold uppercase">KPI Parameter</th>
                    <th className="px-4 py-3 text-center font-bold uppercase">Unit</th>
                    <th className="px-4 py-3 text-right font-bold uppercase">Minimum</th>
                    <th className="px-4 py-3 text-right font-bold uppercase">Maximum</th>
                    <th className="px-4 py-3 text-right font-bold uppercase">Average</th>
                    <th className="px-4 py-3 text-center font-bold uppercase">Records</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {Object.entries(statistics).map(([kpi, stat], idx) => {
                    const kpiConfig = ALL_KPIS.find(k => k.name === kpi);
                    const Icon = kpiConfig?.icon || Activity;
                    
                    return (
                      <tr key={kpi} className={`hover:bg-blue-50 transition ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Icon size={14} style={{ color: kpiConfig?.color }} />
                            <span className="font-bold text-gray-900">{kpi}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center text-gray-600 font-semibold">{stat.unit}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-green-700">
                          {stat.min?.toFixed(2) || "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-red-700">
                          {stat.max?.toFixed(2) || "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-blue-700">
                          {stat.avg?.toFixed(2) || "—"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-xs font-bold">
                            {stat.count}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Detailed Data Table */}
        {tableData.length > 0 && (
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3 bg-gradient-to-r from-gray-100 via-orange-50 to-gray-100 border-b-2 border-gray-300">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide flex items-center justify-between">
                <span>Detailed KPI Data ({periodType})</span>
                <span className="text-xs bg-orange-100 text-orange-700 px-3 py-1 rounded-full font-bold">
                  {tableData.length} Records
                </span>
              </h3>
            </div>
            
            <div className="overflow-x-auto max-h-[500px]">
              <table className="min-w-full text-[10px]">
                <thead className="bg-gradient-to-r from-gray-800 to-gray-900 text-white sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-2 text-left font-bold uppercase sticky left-0 bg-gray-900 z-20">Period</th>
                    <th className="px-3 py-2 text-center font-bold uppercase">Unit</th>
                    {selectedKPIs.map(kpi => (
                      <th key={kpi} className="px-3 py-2 text-right font-bold uppercase whitespace-nowrap">
                        {kpi}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {tableData.slice(0, 100).map((row, idx) => (
                    <tr key={idx} className={`hover:bg-blue-50 transition ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                      <td className="px-3 py-2 font-mono font-bold text-gray-900 sticky left-0 bg-inherit z-10">
                        {row.period}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-bold">
                          {row.unit}
                        </span>
                      </td>
                      {selectedKPIs.map(kpi => (
                        <td key={kpi} className="px-3 py-2 text-right font-mono text-gray-900">
                          {row.values[kpi] !== null && row.values[kpi] !== undefined 
                            ? row.values[kpi].toFixed(2) 
                            : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {tableData.length > 100 && (
              <div className="px-5 py-2 bg-gray-50 border-t border-gray-200 text-xs text-gray-600 text-center">
                Showing first 100 of {tableData.length} records. Export to view all data.
              </div>
            )}
          </div>
        )}

        {/* No Data State */}
        {!loading && tableData.length === 0 && selectedKPIs.length > 0 && (
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-20 text-center">
            <BarChart3 size={48} className="mx-auto text-gray-400 mb-4" />
            <p className="text-sm text-gray-600 font-semibold">No data found for the selected filters</p>
            <p className="text-xs text-gray-500 mt-2">Try adjusting your date range or KPI selection</p>
          </div>
        )}
      </div>
    </div>
  );
}