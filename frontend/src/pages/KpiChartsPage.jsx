import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Select from 'react-select';
import { Bar } from 'react-chartjs-2';
import ReactECharts from 'echarts-for-react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend
} from 'chart.js';
import { format, subDays, parseISO, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns';
import {
  TrendingUp,
  TrendingDown,
  Zap,
  Award,
  Activity,
  BarChart3,
  LineChart,
  Calendar,
  Filter,
  Sparkles,
  Target,
  Flame,
  ArrowUpCircle,
  ArrowDownCircle
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

// --- KPI Options ---
const kpiOptions = [
    { value: 'generation_mu', label: 'Generation (MU)', icon: '⚡', color: 'blue' },
    { value: 'plf_percent', label: 'PLF (%)', icon: '📊', color: 'green' },
    { value: 'running_hour', label: 'Running Hour', icon: '⏱️', color: 'purple' },
    { value: 'plant_availability_percent', label: 'Plant Availability (%)', icon: '✅', color: 'emerald' },
    { value: 'coal_consumption_t', label: 'Coal Consumption (T)', icon: '🔥', color: 'orange' },
    { value: 'sp_coal_consumption_kg_kwh', label: 'Sp. Coal (kg/kWh)', icon: '⚖️', color: 'amber' },
    { value: 'heat_rate', label: 'Heat Rate (kcal/kWh)', icon: '🌡️', color: 'red' },
    { value: 'aux_power_percent', label: 'Aux. Power (%)', icon: '🔌', color: 'indigo' },
    { value: 'planned_outage_hour', label: 'Planned Outage (Hr)', icon: '📅', color: 'gray' },
    { value: 'avg_gcv_coal_kcal_kg', label: 'Avg. GCV Coal', icon: '💎', color: 'cyan' },
];

const chartTypeOptions = [
    { value: 'bar', label: 'Bar Chart', icon: BarChart3 },
    { value: 'trend', label: 'Trend Line', icon: LineChart }
];

const chartColors = ['#3b82f6', '#ef4444', '#22c55e', '#f97316', '#a855f7', '#f59e0b', '#14b8a6', '#6b7280'];

const formatNum = (num, places = 2, defaultVal = "-") => {
  if (num === null || num === undefined || isNaN(num)) return defaultVal;
  return Number(num).toFixed(places);
};

const defaultKpis = [
    kpiOptions.find(kpi => kpi.value === 'plf_percent'),
    kpiOptions.find(kpi => kpi.value === 'aux_power_percent')
].filter(Boolean);

// FIX: Updated to handle ISO date strings properly
const findStat = (reports, kpi, findType) => {
    let bestVal = (findType === 'min') ? Infinity : -Infinity;
    let bestDate = null;

    for (const r of reports) {
        const val = r[kpi];
        if (val === null || val === undefined || (findType === 'min' && val <= 0)) {
            continue;
        }
        if ((findType === 'min' && val < bestVal) || (findType === 'max' && val > bestVal)) {
            bestVal = val;
            bestDate = r.report_date;
        }
    }
    
    return {
        value: (bestVal === Infinity || bestVal === -Infinity) ? null : bestVal,
        date: bestDate ? format(parseISO(bestDate), 'MMM d') : null
    };
};

// ==================================================================
// MODERN STAT CARD COMPONENT
// ==================================================================
const ModernStatCard = ({ label, value, date, unit, type = 'max', color = 'orange' }) => {
    const Icon = type === 'max' ? ArrowUpCircle : ArrowDownCircle;
    const colorClasses = {
        blue: 'from-blue-500 to-blue-600',
        green: 'from-green-500 to-green-600',
        red: 'from-red-500 to-red-600',
        orange: 'from-orange-500 to-orange-600',
        purple: 'from-purple-500 to-purple-600',
        emerald: 'from-emerald-500 to-emerald-600',
    };

    return (
        <div className="group relative overflow-hidden bg-white rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-all duration-300">
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${colorClasses[color] || colorClasses.orange}`} />
            
            <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{label}</p>
                    </div>
                    <Icon size={20} className={`${type === 'max' ? 'text-green-600' : 'text-blue-600'} opacity-70`} />
                </div>
                
                <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-gray-900">{formatNum(value, 2, '-')}</span>
                    <span className="text-sm font-semibold text-gray-500">{unit}</span>
                </div>
                
                {date && (
                    <div className="mt-2 flex items-center gap-1 text-xs text-gray-600">
                        <Calendar size={12} />
                        <span>{date}</span>
                    </div>
                )}
            </div>
            
            <div className={`absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r ${colorClasses[color] || colorClasses.orange} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300`} />
        </div>
    );
};

// ==================================================================
// UNIT PERFORMANCE SECTION
// ==================================================================
const UnitPerformanceSection = ({ unitName, data, colorScheme }) => {
    const borderColor = unitName === 'Unit-1' ? 'border-blue-200 bg-blue-50' : 'border-red-200 bg-red-50';
    const titleColor = unitName === 'Unit-1' ? 'text-blue-800' : 'text-red-800';
    
    return (
        <div className={`rounded-lg border-2 ${borderColor} p-4 transition-all hover:shadow-lg`}>
            <div className="flex items-center gap-2 mb-4">
                <div className={`p-2 rounded-lg ${unitName === 'Unit-1' ? 'bg-blue-100' : 'bg-red-100'}`}>
                    <Zap size={20} className={unitName === 'Unit-1' ? 'text-blue-600' : 'text-red-600'} />
                </div>
                <h3 className={`text-lg font-bold ${titleColor}`}>{unitName}</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <ModernStatCard 
                    label="Highest PLF" 
                    value={data.plf.value} 
                    date={data.plf.date}
                    unit="%" 
                    type="max"
                    color="green"
                />
                <ModernStatCard 
                    label="Lowest Aux Power" 
                    value={data.aux.value} 
                    date={data.aux.date}
                    unit="%" 
                    type="min"
                    color="blue"
                />
                <ModernStatCard 
                    label="Best Heat Rate" 
                    value={data.heatRate.value} 
                    date={data.heatRate.date}
                    unit="kcal/kWh" 
                    type="min"
                    color="orange"
                />
            </div>
        </div>
    );
};

// ==================================================================
// PERFORMANCE HIGHLIGHTS COMPONENT
// ==================================================================
const processUnitSummary = (reports, unit) => {
    const unitReports = reports.filter(r => r.unit === unit);
    return {
        plf: findStat(unitReports, 'plf_percent', 'max'),
        aux: findStat(unitReports, 'aux_power_percent', 'min'),
        heatRate: findStat(unitReports, 'heat_rate', 'min'),
    };
};

const PerformanceHighlights = ({ auth }) => {
    const [summaryData, setSummaryData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeView, setActiveView] = useState('month');
    
    const API_URL = "http://localhost:8080/api";

    useEffect(() => {
        const fetchSummaryData = async () => {
            if (!auth) return;
            setLoading(true);
            setError(null);

            const today = new Date();
            const monthStart = format(startOfMonth(today), 'yyyy-MM-dd');
            const monthEnd = format(endOfMonth(today), 'yyyy-MM-dd');
            const yearStart = format(startOfYear(today), 'yyyy-MM-dd');
            const yearEnd = format(endOfYear(today), 'yyyy-MM-dd');
            
            const kpis = 'plf_percent,aux_power_percent,heat_rate';
            const units = 'Unit-1,Unit-2';
            const headers = { Authorization: auth };

            try {
                console.log('Fetching highlights data...');
                console.log('Month:', monthStart, 'to', monthEnd);
                console.log('Year:', yearStart, 'to', yearEnd);

                const [monthRes, yearRes] = await Promise.all([
                    axios.get(`${API_URL}/reports/range`, { 
                        headers, 
                        params: { start_date: monthStart, end_date: monthEnd, units, kpis } 
                    }),
                    axios.get(`${API_URL}/reports/range`, { 
                        headers, 
                        params: { start_date: yearStart, end_date: yearEnd, units, kpis } 
                    })
                ]);
                
                console.log('Month data:', monthRes.data);
                console.log('Year data:', yearRes.data);

                const monthReports = monthRes.data || [];
                const yearReports = yearRes.data || [];

                setSummaryData({
                    month: {
                        unit1: processUnitSummary(monthReports, 'Unit-1'),
                        unit2: processUnitSummary(monthReports, 'Unit-2'),
                    },
                    year: {
                        unit1: processUnitSummary(yearReports, 'Unit-1'),
                        unit2: processUnitSummary(yearReports, 'Unit-2'),
                    }
                });

            } catch (err) {
                console.error("Failed to fetch summary data:", err);
                console.error("Error details:", err.response?.data);
                setError("Failed to load performance data. " + (err.response?.data?.detail || err.message));
            } finally {
                setLoading(false);
            }
        };

        fetchSummaryData();
    }, [auth]); 

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-orange-500 border-t-transparent"></div>
                    <p className="mt-4 text-sm font-semibold text-gray-600">Loading Performance Data...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700 font-semibold">{error}</p>
            </div>
        );
    }
    
    if (!summaryData) return null;

    const currentData = activeView === 'month' ? summaryData.month : summaryData.year;

    return (
        <div className="space-y-6">
            {/* Header with Toggle */}
            <div className="flex items-center justify-between bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg shadow-md">
                        <Sparkles size={24} className="text-white" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Performance Highlights</h2>
                        <p className="text-sm text-gray-500">Best achievements across units</p>
                    </div>
                </div>
                
                {/* Toggle Switch */}
                <div className="flex gap-2 bg-gray-100 p-1 rounded-lg">
                    <button
                        onClick={() => setActiveView('month')}
                        className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${
                            activeView === 'month'
                                ? 'bg-white text-orange-600 shadow'
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        This Month
                    </button>
                    <button
                        onClick={() => setActiveView('year')}
                        className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${
                            activeView === 'year'
                                ? 'bg-white text-orange-600 shadow'
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        This Year
                    </button>
                </div>
            </div>

            {/* Performance Cards */}
            <div className="space-y-4">
                <UnitPerformanceSection 
                    unitName="Unit-1" 
                    data={currentData.unit1}
                    colorScheme="blue"
                />
                <UnitPerformanceSection 
                    unitName="Unit-2" 
                    data={currentData.unit2}
                    colorScheme="red"
                />
            </div>

            {/* Quick Stats Summary */}
            <div className="bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                    <Target size={18} className="text-orange-600" />
                    <h3 className="text-sm font-bold text-orange-800 uppercase tracking-wide">Quick Summary</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="flex justify-between items-center">
                        <span className="text-gray-700">Best Combined PLF:</span>
                        <span className="font-bold text-gray-900">
                            {Math.max(currentData.unit1.plf.value || 0, currentData.unit2.plf.value || 0).toFixed(2)}%
                        </span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-gray-700">Best Heat Rate:</span>
                        <span className="font-bold text-gray-900">
                            {Math.min(currentData.unit1.heatRate.value || Infinity, currentData.unit2.heatRate.value || Infinity).toFixed(2)} kcal/kWh
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};

// ==================================================================
// MAIN COMPONENT
// ==================================================================
const compactSelectStyles = {
    control: (base) => ({ ...base, minHeight: '36px', borderColor: '#d1d5db' }),
    valueContainer: (base) => ({ ...base, padding: '0 8px' }),
    input: (base) => ({ ...base, margin: '0', padding: '0' }),
};

export default function KpiChartsPage({ auth }) {
    const today = new Date();
    const [startDate, setStartDate] = useState(format(subDays(today, 30), 'yyyy-MM-dd'));
    const [endDate, setEndDate] = useState(format(today, 'yyyy-MM-dd'));
    
    const [selectedKPIs, setSelectedKPIs] = useState(defaultKpis);
    const [chartType, setChartType] = useState(chartTypeOptions[0]); 

    const [activeTab, setActiveTab] = useState('highlights'); 

    const [chartReports, setChartReports] = useState([]);
    const [trendChartData, setTrendChartData] = useState({ labels: [], datasets: [] });
    const [barChartDataUnit1, setBarChartDataUnit1] = useState({ labels: [], datasets: [] });
    const [barChartDataUnit2, setBarChartDataUnit2] = useState({ labels: [], datasets: [] });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const API_URL = "http://localhost:8080/api";
    const headers = { Authorization: auth };

    const fetchChartData = async (start, end, kpis) => {
        if (!start || !end || kpis.length === 0) {
            setBarChartDataUnit1({ labels: [], datasets: [] });
            setBarChartDataUnit2({ labels: [], datasets: [] });
            setTrendChartData({ labels: [], datasets: [] });
            setChartReports([]); 
            return;
        }
        setLoading(true);
        setError('');

        const kpiValues = kpis.map(kpi => kpi.value).join(',');
        const units = 'Unit-1,Unit-2';

        try {
            console.log('Fetching chart data:', start, 'to', end);
            console.log('KPIs:', kpiValues);

            const response = await axios.get(`${API_URL}/reports/range`, {
                headers,
                params: { 
                    start_date: start, 
                    end_date: end, 
                    units: units, 
                    kpis: kpiValues
                }
            });
            const reports = response.data;
            
            console.log('Received reports:', reports);
            console.log('Reports count:', reports?.length);

            setChartReports(reports || []); 

            if (!reports || reports.length === 0) {
                setBarChartDataUnit1({ labels: [], datasets: [] });
                setBarChartDataUnit2({ labels: [], datasets: [] });
                setTrendChartData({ labels: [], datasets: [] });
                setError('No data found for the selected criteria.');
                return;
            }

            reports.sort((a, b) => new Date(a.report_date) - new Date(b.report_date));
            
            const unit1Reports = reports.filter(r => r.unit === 'Unit-1');
            const unit2Reports = reports.filter(r => r.unit === 'Unit-2');

            console.log('Unit-1 reports:', unit1Reports.length);
            console.log('Unit-2 reports:', unit2Reports.length);

            const datasetsUnit1Bar = [];
            const datasetsUnit2Bar = [];
            const datasetsTrend = [];
            
            // FIX: Handle date properly
            const allDates = [...new Set(reports.map(r => r.report_date))];
            allDates.sort(); 
            const sortedLabels = allDates.map(dateStr => format(parseISO(dateStr), 'MMM d'));

            console.log('Dates:', sortedLabels);

            kpis.forEach((kpi, index) => {
                const colorIndex = index % chartColors.length;
                const color = chartColors[colorIndex];
                
                const dataPoints1 = allDates.map(date => {
                    const report = unit1Reports.find(r => r.report_date === date);
                    return report ? report[kpi.value] : null;
                });
                const dataPoints2 = allDates.map(date => {
                    const report = unit2Reports.find(r => r.report_date === date);
                    return report ? report[kpi.value] : null;
                });

                console.log(`${kpi.label} - Unit1:`, dataPoints1);
                console.log(`${kpi.label} - Unit2:`, dataPoints2);

                datasetsUnit1Bar.push({
                    label: kpi.label, data: dataPoints1, backgroundColor: `${color}B3`, borderColor: color, borderWidth: 1,
                });
                datasetsUnit2Bar.push({
                    label: kpi.label, data: dataPoints2, backgroundColor: `${color}B3`, borderColor: color, borderWidth: 1,
                });

                datasetsTrend.push({
                    label: `Unit-1 - ${kpi.label}`, data: dataPoints1, borderColor: color, backgroundColor: `${color}80`,
                });
                datasetsTrend.push({
                    label: `Unit-2 - ${kpi.label}`, data: dataPoints2, borderColor: color, backgroundColor: `${color}80`, borderDash: [5, 5], 
                });
            });

            setBarChartDataUnit1({ labels: sortedLabels, datasets: datasetsUnit1Bar });
            setBarChartDataUnit2({ labels: sortedLabels, datasets: datasetsUnit2Bar });
            setTrendChartData({ labels: sortedLabels, datasets: datasetsTrend });

        } catch (err) {
            console.error("Error fetching chart data:", err);
            console.error("Error response:", err.response?.data);
            setError(`Failed to fetch chart data. ${err.response?.data?.detail || err.message}`);
            setBarChartDataUnit1({ labels: [], datasets: [] });
            setBarChartDataUnit2({ labels: [], datasets: [] });
            setTrendChartData({ labels: [], datasets: [] });
            setChartReports([]); 
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (activeTab === 'charts' && startDate && endDate && selectedKPIs.length > 0) {
            fetchChartData(startDate, endDate, selectedKPIs);
        }
    }, [activeTab, startDate, endDate, selectedKPIs]);

    const getEChartsTrendOption = (chartData) => {
        if (!chartData || chartData.labels.length === 0) return {};

        const series = chartData.datasets.map(dataset => ({
          name: dataset.label,
          type: 'line',
          smooth: 0.3, 
          connectNulls: true, 
          data: dataset.data,
          lineStyle: { type: dataset.borderDash ? 'dashed' : 'solid' },
          color: dataset.borderColor, 
        }));

        return {
          tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
          legend: { bottom: 0, data: chartData.datasets.map(d => d.label) },
          grid: { left: '3%', right: '4%', bottom: '12%', containLabel: true },
          xAxis: { type: 'category', boundaryGap: false, data: chartData.labels },
          yAxis: { type: 'value', name: 'Value' },
          series: series,
          dataZoom: [{ type: 'inside' }, { start: 0, end: 100 }],
        };
    };
     
    const barOptions = (unitName) => ({
        responsive: true, maintainAspectRatio: false,
        plugins: {
            legend: { position: 'top' },
            title: { display: true, text: `${unitName} Performance` },
        },
        scales: {
            x: { title: { display: true, text: 'Date' } }, 
            y: { beginAtZero: true, title: { display: true, text: 'Value' } }
        },
    });

    return (
        <div className="p-4 bg-gray-100 min-h-screen">
            {/* Header */}
            <div className="flex items-center justify-between bg-white p-3 rounded-lg border border-gray-300 shadow-sm mb-4">
                <div className="flex items-center gap-2">
                    <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-2 rounded text-white shadow">
                        <Activity size={20} />
                    </div>
                    <div>
                        <h1 className="text-sm font-bold text-gray-900">KPI Analytics Dashboard</h1>
                        <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide">Performance Monitoring System</p>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-4">
                <button
                    onClick={() => setActiveTab('highlights')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                        activeTab === 'highlights'
                            ? 'bg-white text-orange-600 shadow border border-orange-200'
                            : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-300'
                    }`}
                >
                    <Sparkles size={16} />
                    Performance Highlights
                </button>
                <button
                    onClick={() => setActiveTab('charts')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                        activeTab === 'charts'
                            ? 'bg-white text-orange-600 shadow border border-orange-200'
                            : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-300'
                    }`}
                >
                    <BarChart3 size={16} />
                    Charts Analysis
                </button>
            </div>

            {/* Content */}
            <div>
                {activeTab === 'highlights' && <PerformanceHighlights auth={auth} />}

                {activeTab === 'charts' && (
                    <div className="space-y-4">
                        {/* Controls */}
                        <div className="bg-white border border-gray-300 rounded-lg shadow-sm p-4">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Start Date</label>
                                    <input 
                                        type="date"
                                        value={startDate}
                                        onChange={e => setStartDate(e.target.value)}
                                        className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-orange-400 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">End Date</label>
                                    <input 
                                        type="date"
                                        value={endDate}
                                        onChange={e => setEndDate(e.target.value)}
                                        className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-orange-400 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Select KPIs</label>
                                    <Select
                                        options={kpiOptions}
                                        value={selectedKPIs}
                                        onChange={setSelectedKPIs}
                                        isMulti
                                        className="text-xs"
                                        styles={compactSelectStyles}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Chart Type</label>
                                    <Select
                                        options={chartTypeOptions}
                                        value={chartType}
                                        onChange={setChartType}
                                        className="text-xs"
                                        styles={compactSelectStyles}
                                    />
                                </div>
                            </div>
                        </div>

                        {loading && <div className="text-center p-8 text-orange-600 font-semibold">Loading data...</div>}
                        {error && <div className="p-4 bg-red-50 border border-red-200 rounded text-red-700 text-sm">{error}</div>}

                        {!loading && !error && selectedKPIs.length > 0 && (
                            <div className="space-y-4">
                                {chartType.value === 'bar' ? (
                                    <>
                                        <div className="bg-white border border-gray-300 rounded-lg shadow-sm p-4">
                                            <h3 className="text-sm font-bold text-gray-800 mb-3">Unit-1 Performance</h3>
                                            <div className="h-96">
                                                {barChartDataUnit1.datasets.length > 0 ? (
                                                    <Bar options={barOptions('Unit-1')} data={barChartDataUnit1} />
                                                ) : (
                                                    <div className="flex items-center justify-center h-full text-gray-400">No data</div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="bg-white border border-gray-300 rounded-lg shadow-sm p-4">
                                            <h3 className="text-sm font-bold text-gray-800 mb-3">Unit-2 Performance</h3>
                                            <div className="h-96">
                                                {barChartDataUnit2.datasets.length > 0 ? (
                                                    <Bar options={barOptions('Unit-2')} data={barChartDataUnit2} />
                                                ) : (
<div className="flex items-center justify-center h-full text-gray-400">No data</div>
)}
</div>
</div>
</>
) : (
<div className="bg-white border border-gray-300 rounded-lg shadow-sm p-4">
<h3 className="text-sm font-bold text-gray-800 mb-3">Trend Analysis</h3>
<div className="h-[500px]">
{trendChartData.datasets.length > 0 ? (
<ReactECharts
option={getEChartsTrendOption(trendChartData)}
style={{ height: '100%', width: '100%' }}
/>
) : (
<div className="flex items-center justify-center h-full text-gray-400">No data</div>
)}
</div>
</div>
)}
</div>
)}
</div>
)}
</div>
</div>
);
}