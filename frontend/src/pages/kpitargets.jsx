import React, { useState, useEffect, useMemo } from 'react';
import {
  Target, TrendingUp, TrendingDown, Calendar, BarChart3, 
  Save, RefreshCw, Download, Edit2, Check, X, Award,
  Activity, Zap, Droplet, Flame, Clock, AlertCircle
} from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const QUARTERS = {
  1: { name: 'Q1', months: [4, 5, 6], label: 'Apr-Jun' },
  2: { name: 'Q2', months: [7, 8, 9], label: 'Jul-Sep' },
  3: { name: 'Q3', months: [10, 11, 12], label: 'Oct-Dec' },
  4: { name: 'Q4', months: [1, 2, 3], label: 'Jan-Mar' }
};

const KPI_CONFIG = [
  { name: 'PLF', unit: '%', icon: Zap, color: 'blue', target: 85 },
  { name: 'Plant Availability', unit: '%', icon: Activity, color: 'green', target: 90 },
  { name: 'GCV', unit: 'kcal/kg', icon: Flame, color: 'orange', target: 3500 },
  { name: 'Heat Rate', unit: 'kcal/kWh', icon: TrendingUp, color: 'red', target: 2450 },
  { name: 'Aux Power Consumption', unit: '%', icon: Zap, color: 'purple', target: 8.5 },
  { name: 'Specific Oil', unit: 'ml/kWh', icon: Droplet, color: 'amber', target: 2.5 },
  { name: 'Specific DM Water', unit: 'l/kWh', icon: Droplet, color: 'cyan', target: 3.2 }
];

const getQuarter = (month) => {
  if (month >= 4 && month <= 6) return 1;
  if (month >= 7 && month <= 9) return 2;
  if (month >= 10 && month <= 12) return 3;
  return 4;
};

const StatCard = ({ label, value, unit, icon: Icon, trend, color }) => {
  const colorClasses = {
    blue: 'from-blue-500 to-blue-600',
    green: 'from-green-500 to-green-600',
    orange: 'from-orange-500 to-orange-600',
    red: 'from-red-500 to-red-600',
    purple: 'from-purple-500 to-purple-600',
    amber: 'from-amber-500 to-amber-600',
    cyan: 'from-cyan-500 to-cyan-600'
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-xl p-4 shadow-lg border border-white/20`}>
      <div className="flex items-center justify-between mb-2">
        <Icon size={20} className="text-white/90" />
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-bold ${trend >= 0 ? 'text-green-100' : 'text-red-100'}`}>
            {trend >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {Math.abs(trend).toFixed(1)}%
          </div>
        )}
      </div>
      <div className="text-white text-2xl font-bold">{value}</div>
      <div className="text-white/80 text-xs font-semibold uppercase mt-1">{label}</div>
      <div className="text-white/70 text-xs font-medium">{unit}</div>
    </div>
  );
};

const VarianceIndicator = ({ variance, variancePct }) => {
  if (variance === null || variance === undefined) return <span className="text-gray-400">—</span>;
  
  const isPositive = variance >= 0;
  const bgColor = isPositive ? 'bg-green-100' : 'bg-red-100';
  const textColor = isPositive ? 'text-green-700' : 'text-red-700';
  
  return (
    <div className={`${bgColor} ${textColor} px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1`}>
      {isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {variance.toFixed(2)} ({variancePct?.toFixed(1)}%)
    </div>
  );
};

export default function KPITargetsPage({ auth }) {
  const currentDate = new Date();
  const currentMonth = currentDate.getMonth() + 1;
  const currentYear = currentDate.getFullYear();
  const currentQuarter = getQuarter(currentMonth);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedQuarter, setSelectedQuarter] = useState(currentQuarter);
  const [viewMode, setViewMode] = useState('monthly'); // 'monthly' or 'quarterly'
  
  const [monthlyData, setMonthlyData] = useState([]);
  const [quarterlyData, setQuarterlyData] = useState([]);
  const [trendData, setTrendData] = useState({});
  const [loading, setLoading] = useState(false);
  
  const [editingTarget, setEditingTarget] = useState(null);
  const [targetValues, setTargetValues] = useState({});

  // Simulated API calls - replace with actual API
  const fetchMonthlyData = async () => {
    setLoading(true);
    // TODO: Replace with actual API call
    // const response = await fetch(`/api/kpi-targets/achievement/monthly?month=${selectedMonth}&year=${selectedYear}`);
    // const data = await response.json();
    
    // Simulated data
    const mockData = KPI_CONFIG.map(kpi => ({
      kpi_name: kpi.name,
      month: selectedMonth,
      year: selectedYear,
      quarter: getQuarter(selectedMonth),
      target: kpi.target,
      achieved: kpi.target * (0.95 + Math.random() * 0.1),
      unit: kpi.unit
    }));
    
    mockData.forEach(d => {
      d.variance = d.achieved - d.target;
      d.variance_percentage = (d.variance / d.target) * 100;
    });
    
    setMonthlyData(mockData);
    setLoading(false);
  };

  const fetchQuarterlyData = async () => {
    setLoading(true);
    // TODO: Replace with actual API call
    
    // Simulated data
    const mockData = KPI_CONFIG.map(kpi => ({
      kpi_name: kpi.name,
      quarter: selectedQuarter,
      year: selectedYear,
      target: kpi.target,
      achieved: kpi.target * (0.93 + Math.random() * 0.14),
      unit: kpi.unit
    }));
    
    mockData.forEach(d => {
      d.variance = d.achieved - d.target;
      d.variance_percentage = (d.variance / d.target) * 100;
    });
    
    setQuarterlyData(mockData);
    setLoading(false);
  };

  const fetchTrendData = async (kpiName) => {
    // TODO: Replace with actual API call
    // const response = await fetch(`/api/kpi-targets/trends/${kpiName}?year=${selectedYear}`);
    
    const kpi = KPI_CONFIG.find(k => k.name === kpiName);
    const trends = MONTHS.map((month, idx) => ({
      month: month,
      target: kpi.target,
      achieved: kpi.target * (0.92 + Math.random() * 0.16)
    }));
    
    setTrendData(prev => ({ ...prev, [kpiName]: trends }));
  };

  useEffect(() => {
    if (viewMode === 'monthly') {
      fetchMonthlyData();
    } else {
      fetchQuarterlyData();
    }
  }, [selectedMonth, selectedYear, selectedQuarter, viewMode]);

  useEffect(() => {
    KPI_CONFIG.forEach(kpi => fetchTrendData(kpi.name));
  }, [selectedYear]);

  const saveTarget = async (kpiName, month, value) => {
    // TODO: Replace with actual API call
    /*
    await fetch('/api/kpi-targets/target', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kpi_name: kpiName,
        month: month,
        year: selectedYear,
        target_value: value,
        unit: KPI_CONFIG.find(k => k.name === kpiName)?.unit
      })
    });
    */
    console.log('Saving target:', { kpiName, month, value });
    setEditingTarget(null);
    fetchMonthlyData();
  };

  const currentData = viewMode === 'monthly' ? monthlyData : quarterlyData;

  const overallPerformance = useMemo(() => {
    if (currentData.length === 0) return { achieved: 0, count: 0 };
    
    const achieved = currentData.filter(d => d.achieved >= d.target).length;
    return { achieved, count: currentData.length };
  }, [currentData]);

  const exportToExcel = () => {
    // TODO: Implement Excel export
    console.log('Exporting to Excel...');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-100 via-blue-50 to-gray-100 p-4">
      <div className="max-w-[1900px] mx-auto space-y-4">
        
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-orange-600 to-orange-800 p-3 rounded-xl shadow-lg">
                <Target size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">KPI Target vs Achievement Dashboard</h1>
                <p className="text-xs text-gray-500 font-medium">Financial Year {selectedYear}-{(selectedYear + 1) % 100}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {/* View Mode Toggle */}
              <div className="bg-gray-100 rounded-lg p-1 flex">
                <button
                  onClick={() => setViewMode('monthly')}
                  className={`px-4 py-1.5 text-xs font-bold rounded-md transition ${
                    viewMode === 'monthly' 
                      ? 'bg-white text-blue-600 shadow' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Calendar size={12} className="inline mr-1" /> Monthly
                </button>
                <button
                  onClick={() => setViewMode('quarterly')}
                  className={`px-4 py-1.5 text-xs font-bold rounded-md transition ${
                    viewMode === 'quarterly' 
                      ? 'bg-white text-orange-600 shadow' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <BarChart3 size={12} className="inline mr-1" /> Quarterly
                </button>
              </div>

              <div className="h-6 w-px bg-gray-300"></div>

              {/* Period Selector */}
              {viewMode === 'monthly' ? (
                <>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="text-xs border-2 border-gray-300 rounded-lg px-3 py-1.5 font-bold bg-white"
                  >
                    {MONTHS.map((m, idx) => (
                      <option key={idx} value={idx + 1}>{m} {selectedYear}</option>
                    ))}
                  </select>
                </>
              ) : (
                <select
                  value={selectedQuarter}
                  onChange={(e) => setSelectedQuarter(Number(e.target.value))}
                  className="text-xs border-2 border-gray-300 rounded-lg px-3 py-1.5 font-bold bg-white"
                >
                  {Object.entries(QUARTERS).map(([q, data]) => (
                    <option key={q} value={q}>{data.name} ({data.label})</option>
                  ))}
                </select>
              )}

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="text-xs border-2 border-gray-300 rounded-lg px-3 py-1.5 font-bold bg-white"
              >
                {[2024, 2025, 2026].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>

              <button
                onClick={() => viewMode === 'monthly' ? fetchMonthlyData() : fetchQuarterlyData()}
                className="bg-gradient-to-br from-blue-600 to-blue-700 text-white px-3 py-1.5 text-xs rounded-lg font-bold shadow-md hover:from-blue-700 hover:to-blue-800"
              >
                <RefreshCw size={12} className="inline mr-1" /> Refresh
              </button>
              
              <button
                onClick={exportToExcel}
                className="bg-gradient-to-br from-green-600 to-green-700 text-white px-3 py-1.5 text-xs rounded-lg font-bold shadow-md hover:from-green-700 hover:to-green-800"
              >
                <Download size={12} className="inline mr-1" /> Export
              </button>
            </div>
          </div>

          {/* Performance Summary */}
          <div className="mt-4 grid grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-3 border-2 border-blue-200">
              <div className="text-blue-600 text-xs font-bold uppercase mb-1">Total KPIs</div>
              <div className="text-3xl font-bold text-blue-900">{overallPerformance.count}</div>
            </div>
            
            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-3 border-2 border-green-200">
              <div className="text-green-600 text-xs font-bold uppercase mb-1">Targets Achieved</div>
              <div className="text-3xl font-bold text-green-900">{overallPerformance.achieved}</div>
            </div>
            
            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-3 border-2 border-orange-200">
              <div className="text-orange-600 text-xs font-bold uppercase mb-1">Achievement Rate</div>
              <div className="text-3xl font-bold text-orange-900">
                {overallPerformance.count > 0 ? ((overallPerformance.achieved / overallPerformance.count) * 100).toFixed(0) : 0}%
              </div>
            </div>
            
            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-3 border-2 border-purple-200">
              <div className="text-purple-600 text-xs font-bold uppercase mb-1">Period</div>
              <div className="text-xl font-bold text-purple-900">
                {viewMode === 'monthly' ? MONTHS[selectedMonth - 1] : QUARTERS[selectedQuarter].name} {selectedYear}
              </div>
            </div>
          </div>
        </div>

        {/* KPI Performance Table */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-3 bg-gradient-to-r from-gray-100 via-orange-50 to-gray-100 border-b-2 border-gray-300">
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide flex items-center">
              <Award size={16} className="mr-2 text-orange-600" /> 
              {viewMode === 'monthly' ? 'Monthly' : 'Quarterly'} KPI Performance
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-gradient-to-r from-gray-800 to-gray-900 text-white sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left font-bold uppercase">KPI Parameter</th>
                  <th className="px-4 py-3 text-center font-bold uppercase">Unit</th>
                  <th className="px-4 py-3 text-right font-bold uppercase">Target</th>
                  <th className="px-4 py-3 text-right font-bold uppercase">Achieved</th>
                  <th className="px-4 py-3 text-center font-bold uppercase">Variance</th>
                  <th className="px-4 py-3 text-center font-bold uppercase">Status</th>
                  <th className="px-4 py-3 text-center font-bold uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr><td colSpan="7" className="p-6 text-center text-gray-400">Loading...</td></tr>
                ) : currentData.length === 0 ? (
                  <tr><td colSpan="7" className="p-6 text-center text-gray-400">No data available</td></tr>
                ) : (
                  currentData.map((row, idx) => {
                    const kpiConfig = KPI_CONFIG.find(k => k.name === row.kpi_name);
                    const Icon = kpiConfig?.icon || Activity;
                    const achieved = row.achieved >= row.target;
                    
                    return (
                      <tr key={idx} className={`hover:bg-blue-50 transition ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Icon size={16} className={`text-${kpiConfig?.color}-600`} />
                            <span className="font-bold text-gray-900">{row.kpi_name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center text-gray-600 font-semibold">{row.unit}</td>
                        <td className="px-4 py-3 text-right">
                          {editingTarget === `${row.kpi_name}-${viewMode}` ? (
                            <input
                              type="number"
                              step="0.01"
                              defaultValue={row.target}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  saveTarget(row.kpi_name, viewMode === 'monthly' ? selectedMonth : null, e.target.value);
                                } else if (e.key === 'Escape') {
                                  setEditingTarget(null);
                                }
                              }}
                              className="w-24 px-2 py-1 border-2 border-blue-400 rounded text-right font-mono font-bold"
                              autoFocus
                            />
                          ) : (
                            <span className="font-mono font-bold text-gray-900">{row.target?.toFixed(2)}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-blue-700">
                          {row.achieved?.toFixed(2) || '—'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <VarianceIndicator variance={row.variance} variancePct={row.variance_percentage} />
                        </td>
                        <td className="px-4 py-3 text-center">
                          {achieved ? (
                            <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold flex items-center justify-center gap-1 w-fit mx-auto">
                              <Check size={12} /> Achieved
                            </span>
                          ) : (
                            <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold flex items-center justify-center gap-1 w-fit mx-auto">
                              <AlertCircle size={12} /> Below Target
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => setEditingTarget(`${row.kpi_name}-${viewMode}`)}
                            className="p-1.5 hover:bg-blue-100 rounded-lg transition"
                          >
                            <Edit2 size={14} className="text-blue-600" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-2 gap-4">
          {/* Comparison Bar Chart */}
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-5">
            <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center">
              <BarChart3 size={16} className="mr-2 text-orange-600" />
              Target vs Achievement Comparison
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={currentData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis 
                  dataKey="kpi_name" 
                  tick={{ fontSize: 10, fill: '#6b7280' }}
                  angle={-15}
                  textAnchor="end"
                  height={80}
                />
                <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} />
                <Tooltip 
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  formatter={(value) => value.toFixed(2)}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="target" fill="#f97316" name="Target" radius={[4, 4, 0, 0]} />
                <Bar dataKey="achieved" fill="#3b82f6" name="Achieved" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Trend Chart - First KPI */}
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-5">
            <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center">
              <TrendingUp size={16} className="mr-2 text-blue-600" />
              PLF - Monthly Trend ({selectedYear})
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trendData['PLF'] || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#6b7280' }} />
                <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} />
                <Tooltip 
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  formatter={(value) => value.toFixed(2)}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line 
                  type="monotone" 
                  dataKey="target" 
                  stroke="#f97316" 
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Target"
                />
                <Line 
                  type="monotone" 
                  dataKey="achieved" 
                  stroke="#3b82f6" 
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Achieved"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Heat Rate Trend */}
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-5">
            <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center">
              <Flame size={16} className="mr-2 text-red-600" />
              Heat Rate - Monthly Trend ({selectedYear})
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trendData['Heat Rate'] || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#6b7280' }} />
                <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} />
                <Tooltip 
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  formatter={(value) => value.toFixed(2)}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line 
                  type="monotone" 
                  dataKey="target" 
                  stroke="#f97316" 
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Target"
                />
                <Line 
                  type="monotone" 
                  dataKey="achieved" 
                  stroke="#ef4444" 
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Achieved"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Aux Consumption Trend */}
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-5">
            <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center">
              <Zap size={16} className="mr-2 text-purple-600" />
              Aux Power - Monthly Trend ({selectedYear})
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trendData['Aux Power Consumption'] || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#6b7280' }} />
                <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} />
                <Tooltip 
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  formatter={(value) => value.toFixed(2)}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line 
                  type="monotone" 
                  dataKey="target" 
                  stroke="#f97316" 
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Target"
                />
                <Line 
                  type="monotone" 
                  dataKey="achieved" 
                  stroke="#a855f7" 
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Achieved"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}