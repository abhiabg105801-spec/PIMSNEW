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
  ArrowDownCircle,
  Trophy,
  Star,
  Percent,
  Clock,
  Gauge
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

// --- KPI Options ---
const kpiOptions = [
    { value: 'generation_mu', label: 'Generation (MU)', icon: Zap, color: 'blue', gradient: 'from-blue-500 to-blue-600' },
    { value: 'plf_percent', label: 'PLF (%)', icon: Gauge, color: 'green', gradient: 'from-green-500 to-green-600' },
    { value: 'running_hour', label: 'Running Hour', icon: Clock, color: 'purple', gradient: 'from-purple-500 to-purple-600' },
    { value: 'plant_availability_percent', label: 'Plant Availability (%)', icon: Award, color: 'emerald', gradient: 'from-emerald-500 to-emerald-600' },
    { value: 'coal_consumption_t', label: 'Coal Consumption (T)', icon: Flame, color: 'orange', gradient: 'from-orange-500 to-orange-600' },
    { value: 'sp_coal_consumption_kg_kwh', label: 'Sp. Coal (kg/kWh)', icon: Target, color: 'amber', gradient: 'from-amber-500 to-amber-600' },
    { value: 'heat_rate', label: 'Heat Rate (kcal/kWh)', icon: TrendingDown, color: 'red', gradient: 'from-red-500 to-red-600' },
    { value: 'aux_power_percent', label: 'Aux. Power (%)', icon: Percent, color: 'indigo', gradient: 'from-indigo-500 to-indigo-600' },
    { value: 'planned_outage_hour', label: 'Planned Outage (Hr)', icon: Calendar, color: 'gray', gradient: 'from-gray-500 to-gray-600' },
    { value: 'avg_gcv_coal_kcal_kg', label: 'Avg. GCV Coal', icon: Star, color: 'cyan', gradient: 'from-cyan-500 to-cyan-600' },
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
// ULTRA MODERN STAT CARD COMPONENT
// ==================================================================
const ModernStatCard = ({ label, value, date, unit, type = 'max', gradient = 'from-orange-500 to-orange-600', icon: Icon }) => {
    const isMax = type === 'max';
    const BadgeIcon = isMax ? ArrowUpCircle : ArrowDownCircle;
    
    return (
        <div className="group relative overflow-hidden bg-white rounded-xl border-2 border-gray-100 shadow-sm hover:shadow-xl transition-all duration-500 hover:-translate-y-1">
            {/* Gradient Top Border */}
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${gradient}`} />
            
            {/* Background Pattern */}
            <div className="absolute inset-0 opacity-5">
                <div className="absolute inset-0" style={{
                    backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)`,
                    backgroundSize: '20px 20px'
                }}></div>
            </div>
            
            {/* Floating Orb */}
            <div className={`absolute -top-10 -right-10 w-32 h-32 bg-gradient-to-br ${gradient} rounded-full opacity-10 group-hover:opacity-20 transition-opacity duration-500 blur-2xl`}></div>
            
            <div className="relative p-5">
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-2">
                        {Icon && (
                            <div className={`p-2 rounded-lg bg-gradient-to-br ${gradient} shadow-md`}>
                                <Icon size={18} className="text-white" />
                            </div>
                        )}
                        <div>
                            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">{label}</p>
                            <div className="flex items-center gap-1.5 mt-1">
                                <BadgeIcon size={14} className={`${isMax ? 'text-green-600' : 'text-blue-600'}`} />
                                <span className={`text-[10px] font-bold uppercase ${isMax ? 'text-green-600' : 'text-blue-600'}`}>
                                    {isMax ? 'Peak' : 'Best'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
                
                {/* Value */}
                <div className="flex items-baseline gap-2 mb-3">
                    <span className="text-4xl font-black text-gray-900 tracking-tight">
                        {formatNum(value, 2, '-')}
                    </span>
                    <span className="text-sm font-bold text-gray-500">{unit}</span>
                </div>
                
                {/* Date Badge */}
                {date && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 border border-gray-200">
                        <Calendar size={12} className="text-gray-600" />
                        <span className="text-xs font-bold text-gray-700">{date}</span>
                    </div>
                )}
            </div>
            
            {/* Bottom Highlight */}
            <div className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${gradient} transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left`} />
        </div>
    );
};

// ==================================================================
// ULTRA MODERN UNIT PERFORMANCE SECTION
// ==================================================================
const UnitPerformanceSection = ({ unitName, data }) => {
    const isUnit1 = unitName === 'Unit-1';
    const gradient = isUnit1 
        ? 'from-blue-500 via-blue-600 to-indigo-600' 
        : 'from-red-500 via-red-600 to-rose-600';
    const bgGlow = isUnit1 ? 'bg-blue-50' : 'bg-red-50';
    const borderColor = isUnit1 ? 'border-blue-200' : 'border-red-200';
    
    return (
        <div className={`relative overflow-hidden rounded-2xl border-2 ${borderColor} ${bgGlow} transition-all hover:shadow-2xl group`}>
            {/* Animated Background */}
            <div className="absolute inset-0 opacity-10">
                <div className={`absolute inset-0 bg-gradient-to-br ${gradient}`}></div>
                <div className="absolute inset-0" style={{
                    backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)`,
                    backgroundSize: '30px 30px'
                }}></div>
            </div>
            
            {/* Glowing Border Animation */}
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${gradient} animate-shimmer`}></div>
            
            <div className="relative p-6">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <div className={`p-3 rounded-xl bg-gradient-to-br ${gradient} shadow-lg`}>
                            <Zap size={24} className="text-white" />
                        </div>
                        <div>
                            <h3 className={`text-2xl font-black ${isUnit1 ? 'text-blue-900' : 'text-red-900'} tracking-tight`}>
                                {unitName}
                            </h3>
                            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Performance Metrics</p>
                        </div>
                    </div>
                    
                    {/* Trophy Badge */}
                    <div className={`p-3 rounded-full bg-gradient-to-br ${gradient} shadow-lg animate-pulse-slow`}>
                        <Trophy size={20} className="text-white" />
                    </div>
                </div>
                
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <ModernStatCard 
                        label="Highest PLF" 
                        value={data.plf.value} 
                        date={data.plf.date}
                        unit="%" 
                        type="max"
                        gradient="from-green-500 to-emerald-600"
                        icon={Gauge}
                    />
                    <ModernStatCard 
                        label="Lowest Aux Power" 
                        value={data.aux.value} 
                        date={data.aux.date}
                        unit="%" 
                        type="min"
                        gradient="from-blue-500 to-cyan-600"
                        icon={Percent}
                    />
                    <ModernStatCard 
                        label="Best Heat Rate" 
                        value={data.heatRate.value} 
                        date={data.heatRate.date}
                        unit="kcal/kWh" 
                        type="min"
                        gradient="from-orange-500 to-red-600"
                        icon={Flame}
                    />
                </div>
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
                setError("Failed to load performance data. " + (err.response?.data?.detail || err.message));
            } finally {
                setLoading(false);
            }
        };

        fetchSummaryData();
    }, [auth]); 

    if (loading) {
        return (
            <div className="flex items-center justify-center p-16">
                <div className="text-center">
                    <div className="relative w-16 h-16 mx-auto mb-4">
                        <div className="absolute inset-0 border-4 border-orange-200 rounded-full"></div>
                        <div className="absolute inset-0 border-4 border-orange-500 rounded-full border-t-transparent animate-spin"></div>
                    </div>
                    <p className="text-sm font-bold text-gray-600">Loading Performance Data...</p>
                    <p className="text-xs text-gray-500 mt-1">Analyzing metrics</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-6 bg-gradient-to-r from-red-50 to-rose-50 border-2 border-red-200 rounded-xl">
                <div className="flex items-center gap-3">
                    <div className="p-3 rounded-full bg-red-100">
                        <TrendingDown size={20} className="text-red-600" />
                    </div>
                    <div>
                        <p className="text-red-800 font-bold">Error Loading Data</p>
                        <p className="text-red-600 text-sm">{error}</p>
                    </div>
                </div>
            </div>
        );
    }
    
    if (!summaryData) return null;

    const currentData = activeView === 'month' ? summaryData.month : summaryData.year;

    return (
        <div className="space-y-6">
            {/* Ultra Modern Header with Toggle */}
            <div className="relative overflow-hidden bg-gradient-to-r from-orange-500 via-orange-600 to-red-600 rounded-2xl shadow-2xl">
                {/* Animated Background Pattern */}
                <div className="absolute inset-0 opacity-20">
                    <div className="absolute inset-0" style={{
                        backgroundImage: `radial-gradient(circle at 2px 2px, white 1px, transparent 0)`,
                        backgroundSize: '30px 30px'
                    }}></div>
                </div>
                
                <div className="relative p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-4 bg-white/20 backdrop-blur-sm rounded-2xl shadow-lg">
                            <Sparkles size={32} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white tracking-tight">Performance Highlights</h2>
                            <p className="text-sm text-white/90 font-semibold">Best achievements across all units</p>
                        </div>
                    </div>
                    
                    {/* Modern Toggle Switch */}
                    <div className="flex gap-2 bg-white/20 backdrop-blur-sm p-1.5 rounded-xl border border-white/30">
                        <button
                            onClick={() => setActiveView('month')}
                            className={`px-5 py-2.5 text-sm font-bold rounded-lg transition-all duration-300 ${
                                activeView === 'month'
                                    ? 'bg-white text-orange-600 shadow-lg'
                                    : 'text-white hover:bg-white/10'
                            }`}
                        >
                            This Month
                        </button>
                        <button
                            onClick={() => setActiveView('year')}
                            className={`px-5 py-2.5 text-sm font-bold rounded-lg transition-all duration-300 ${
                                activeView === 'year'
                                    ? 'bg-white text-orange-600 shadow-lg'
                                    : 'text-white hover:bg-white/10'
                            }`}
                        >
                            This Year
                        </button>
                    </div>
                </div>
            </div>

            {/* Performance Cards */}
            <div className="space-y-6">
                <UnitPerformanceSection 
                    unitName="Unit-1" 
                    data={currentData.unit1}
                />
                <UnitPerformanceSection 
                    unitName="Unit-2" 
                    data={currentData.unit2}
                />
            </div>

            {/* Ultra Modern Quick Stats Summary */}
            <div className="relative overflow-hidden bg-gradient-to-br from-amber-50 via-orange-50 to-red-50 border-2 border-orange-200 rounded-2xl shadow-lg">
                {/* Background Pattern */}
                <div className="absolute inset-0 opacity-10">
                    <div className="absolute inset-0" style={{
                        backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)`,
                        backgroundSize: '20px 20px'
                    }}></div>
                </div>
                
                <div className="relative p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 shadow-lg">
                            <Target size={20} className="text-white" />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-orange-900 uppercase tracking-wide">Quick Summary</h3>
                            <p className="text-xs font-semibold text-orange-700">Overall best performance</p>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-orange-100 shadow-sm hover:shadow-md transition-all">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-green-100">
                                    <Gauge size={18} className="text-green-600" />
                                </div>
                                <span className="text-sm font-bold text-gray-700">Best Combined PLF</span>
                            </div>
                            <span className="text-xl font-black text-gray-900">
                                {Math.max(currentData.unit1.plf.value || 0, currentData.unit2.plf.value || 0).toFixed(2)}%
                            </span>
                        </div>
                        <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-orange-100 shadow-sm hover:shadow-md transition-all">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-red-100">
                                    <Flame size={18} className="text-red-600" />
                                </div>
                                <span className="text-sm font-bold text-gray-700">Best Heat Rate</span>
                            </div>
                            <span className="text-xl font-black text-gray-900">
                                {Math.min(currentData.unit1.heatRate.value || Infinity, currentData.unit2.heatRate.value || Infinity).toFixed(2)}
                            </span>
                        </div>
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
    control: (base) => ({ 
        ...base, 
        minHeight: '40px', 
        borderColor: '#d1d5db',
        borderWidth: '2px',
        borderRadius: '0.75rem',
        '&:hover': { borderColor: '#f97316' }
    }),
    valueContainer: (base) => ({ ...base, padding: '0 12px' }),
    input: (base) => ({ ...base, margin: '0', padding: '0' }),
    option: (base, state) => ({
        ...base,
        backgroundColor: state.isSelected ? '#f97316' : state.isFocused ? '#fed7aa' : 'white',
        color: state.isSelected ? 'white' : '#111827',
        fontWeight: state.isSelected ? '600' : '500',
    }),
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

            const datasetsUnit1Bar = [];
            const datasetsUnit2Bar = [];
            const datasetsTrend = [];
            
            const allDates = [...new Set(reports.map(r => r.report_date))];
            allDates.sort(); 
            const sortedLabels = allDates.map(dateStr => format(parseISO(dateStr), 'MMM d'));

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

                datasetsUnit1Bar.push({
                    label: kpi.label, 
                    data: dataPoints1, 
                    backgroundColor: `${color}CC`, 
                    borderColor: color, 
                    borderWidth: 2,
                    borderRadius: 6,
                    borderSkipped: false,
                });
                datasetsUnit2Bar.push({
                    label: kpi.label, 
                    data: dataPoints2, 
                    backgroundColor: `${color}CC`, 
                    borderColor: color, 
                    borderWidth: 2,
                    borderRadius: 6,
                    borderSkipped: false,
                });

                datasetsTrend.push({
                    label: `Unit-1 - ${kpi.label}`, 
                    data: dataPoints1, 
                    borderColor: color, 
                    backgroundColor: `${color}40`,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: color,
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                });
                datasetsTrend.push({
                    label: `Unit-2 - ${kpi.label}`, 
                    data: dataPoints2, 
                    borderColor: color, 
                    backgroundColor: `${color}20`, 
                    borderDash: [8, 4],
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: color,
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                });
            });

            setBarChartDataUnit1({ labels: sortedLabels, datasets: datasetsUnit1Bar });
            setBarChartDataUnit2({ labels: sortedLabels, datasets: datasetsUnit2Bar });
            setTrendChartData({ labels: sortedLabels, datasets: datasetsTrend });

        } catch (err) {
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
      smooth: true,
      connectNulls: true, 
      data: dataset.data,
      lineStyle: { 
        type: dataset.borderDash ? 'dashed' : 'solid',
        width: 3,
        shadowColor: dataset.borderColor + '40',
        shadowBlur: 10,
        shadowOffsetY: 5,
      },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: dataset.borderColor + '60' },
            { offset: 1, color: dataset.borderColor + '00' } // ✅ FIXED: Added + operator
          ]
        }
      },
      color: dataset.borderColor,
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: {
        borderWidth: 2,
        borderColor: '#fff',
        shadowColor: dataset.borderColor,
        shadowBlur: 4,
      },
      emphasis: {
        focus: 'series',
        itemStyle: { borderWidth: 3, shadowBlur: 10 }
      }
    }));

    return {
      tooltip: { 
        trigger: 'axis', 
        axisPointer: { 
          type: 'cross',
          lineStyle: { type: 'dashed' }
        },
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderColor: '#e5e7eb',
        borderWidth: 1,
        textStyle: { color: '#111827', fontSize: 12, fontWeight: '600' },
        padding: 12,
        extraCssText: 'box-shadow: 0 10px 25px rgba(0,0,0,0.1); border-radius: 8px;'
      },
      legend: { 
        bottom: 10, 
        data: chartData.datasets.map(d => d.label),
        textStyle: { fontSize: 11, fontWeight: '600' },
        padding: [10, 20],
        itemGap: 20,
      },
      grid: { 
        left: '3%', 
        right: '4%', 
        bottom: '15%', 
        top: '5%',
        containLabel: true,
      },
      xAxis: { 
        type: 'category', 
        boundaryGap: false, 
        data: chartData.labels,
        axisLine: { lineStyle: { color: '#e5e7eb', width: 2 } },
        axisLabel: { 
          color: '#6b7280', 
          fontSize: 11, 
          fontWeight: '600',
          rotate: 0,
        },
        splitLine: { show: false }
      },
      yAxis: { 
        type: 'value', 
        name: 'Value',
        nameTextStyle: { 
          color: '#6b7280', 
          fontSize: 12, 
          fontWeight: '700',
          padding: [0, 0, 0, 10]
        },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { 
          color: '#6b7280', 
          fontSize: 11, 
          fontWeight: '600' 
        },
        splitLine: { 
          lineStyle: { 
            type: 'dashed', 
            color: '#e5e7eb',
            width: 1
          } 
        }
      },
      series: series,
      dataZoom: [
        { 
          type: 'inside',
          start: 0,
          end: 100,
          zoomOnMouseWheel: true,
          moveOnMouseMove: true,
        }, 
        { 
          start: 0, 
          end: 100,
          height: 30,
          bottom: 60,
          borderColor: '#e5e7eb',
          fillerColor: 'rgba(249, 115, 22, 0.1)',
          handleStyle: {
            color: '#f97316',
            borderColor: '#f97316'
          },
          textStyle: {
            color: '#6b7280',
            fontSize: 10,
            fontWeight: '600'
          }
        }
      ],
    };
};

const barOptions = (unitName) => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: 'top',
            labels: {
                font: { size: 12, weight: '700' },
                color: '#111827',
                padding: 15,
                usePointStyle: true,
                pointStyle: 'circle',
            }
        },
        title: {
            display: true,
            text: `${unitName} Performance Metrics`, // ✅ FIXED: Added template literal
            font: { size: 16, weight: '900' },
            color: '#111827',
            padding: { top: 10, bottom: 20 }
        },
        tooltip: {
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            titleColor: '#111827',
            bodyColor: '#374151',
            borderColor: '#e5e7eb',
            borderWidth: 1,
            padding: 12,
            bodyFont: { size: 12, weight: '600' },
            titleFont: { size: 13, weight: '700' },
            boxPadding: 6,
            usePointStyle: true,
            callbacks: {
                label: function(context) {
                    let label = context.dataset.label || '';
                    if (label) {
                        label += ': ';
                    }
                    if (context.parsed.y !== null) {
                        label += context.parsed.y.toFixed(2);
                    }
                    return label;
                }
            }
        }
    },
    scales: {
        x: {
            grid: {
                display: false
            },
            ticks: {
                font: { size: 11, weight: '600' },
                color: '#6b7280'
            },
            title: {
                display: true,
                text: 'Date',
                font: { size: 12, weight: '700' },
                color: '#374151',
                padding: { top: 10 }
            }
        },
        y: {
            beginAtZero: true,
            grid: {
                color: '#f3f4f6',
                lineWidth: 1,
                drawBorder: false,
            },
            ticks: {
                font: { size: 11, weight: '600' },
                color: '#6b7280'
            },
            title: {
                display: true,
                text: 'Value',
                font: { size: 12, weight: '700' },
                color: '#374151',
                padding: { bottom: 10 }
            }
        }
    },
    interaction: {
        mode: 'index',
        intersect: false,
    },
});
return (
<div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50/30 to-gray-50 p-6">
{/* Ultra Modern Header */}
<div className="relative overflow-hidden bg-white rounded-2xl border-2 border-gray-200 shadow-xl mb-6">
<div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 via-red-500 to-orange-500"></div>
         <div className="p-5 flex items-center gap-4">
             <div className="p-4 bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl shadow-lg">
                 <Activity size={28} className="text-white" />
             </div>
             <div>
                 <h1 className="text-2xl font-black text-gray-900 tracking-tight">KPI Analytics Dashboard</h1>
                 <p className="text-xs text-gray-600 font-bold uppercase tracking-wider">Performance Monitoring System</p>
             </div>
         </div>
     </div>

     {/* Modern Tabs */}
     <div className="flex gap-3 mb-6">
         <button
             onClick={() => setActiveTab('highlights')}
             className={`group flex items-center gap-3 px-6 py-3 rounded-xl font-bold text-sm transition-all duration-300 ${
                 activeTab === 'highlights'
                     ? 'bg-white text-orange-600 shadow-lg border-2 border-orange-200'
                     : 'bg-white text-gray-600 hover:bg-gray-50 border-2 border-gray-200 hover:border-gray-300'
             }`}
         >
             <Sparkles size={18} className={activeTab === 'highlights' ? 'text-orange-600' : 'text-gray-400 group-hover:text-gray-600'} />
             Performance Highlights
         </button>
         <button
             onClick={() => setActiveTab('charts')}
             className={`group flex items-center gap-3 px-6 py-3 rounded-xl font-bold text-sm transition-all duration-300 ${
                 activeTab === 'charts'
                     ? 'bg-white text-orange-600 shadow-lg border-2 border-orange-200'
                     : 'bg-white text-gray-600 hover:bg-gray-50 border-2 border-gray-200 hover:border-gray-300'
             }`}
         >
             <BarChart3 size={18} className={activeTab === 'charts' ? 'text-orange-600' : 'text-gray-400 group-hover:text-gray-600'} />
             Charts Analysis
         </button>
     </div>

     {/* Content */}
     <div>
         {activeTab === 'highlights' && <PerformanceHighlights auth={auth} />}

         {activeTab === 'charts' && (
             <div className="space-y-6">
                 {/* Modern Controls */}
                 <div className="bg-white border-2 border-gray-200 rounded-2xl shadow-lg p-6">
                     <div className="flex items-center gap-3 mb-4">
                         <div className="p-2 rounded-lg bg-orange-100">
                             <Filter size={18} className="text-orange-600" />
                         </div>
                         <h3 className="text-lg font-black text-gray-900">Analysis Controls</h3>
                     </div>
                     
                     <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                         <div>
                             <label className="block text-xs font-black text-gray-700 uppercase mb-2 flex items-center gap-1.5">
                                 <Calendar size={14} />
                                 Start Date
                             </label>
                             <input 
                                 type="date"
                                 value={startDate}
                                 onChange={e => setStartDate(e.target.value)}
                                 className="w-full border-2 border-gray-300 rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition-all"
                             />
                         </div>
                         <div>
                             <label className="block text-xs font-black text-gray-700 uppercase mb-2 flex items-center gap-1.5">
                                 <Calendar size={14} />
                                 End Date
                             </label>
                             <input 
                                 type="date"
                                 value={endDate}
                                 onChange={e => setEndDate(e.target.value)}
                                 className="w-full border-2 border-gray-300 rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition-all"
                             />
                         </div>
                         <div>
                             <label className="block text-xs font-black text-gray-700 uppercase mb-2 flex items-center gap-1.5">
                                 <Target size={14} />
                                 Select KPIs
                             </label>
                             <Select
                                 options={kpiOptions}
                                 value={selectedKPIs}
                                 onChange={setSelectedKPIs}
                                 isMulti
                                 className="text-sm font-semibold"
                                 styles={compactSelectStyles}
                                 placeholder="Choose KPIs..."
                             />
                         </div>
                         <div>
                             <label className="block text-xs font-black text-gray-700 uppercase mb-2 flex items-center gap-1.5">
                                 <BarChart3 size={14} />
                                 Chart Type
                             </label>
                             <Select
                                 options={chartTypeOptions}
                                 value={chartType}
                                 onChange={setChartType}
                                 className="text-sm font-semibold"
                                 styles={compactSelectStyles}
                                 placeholder="Select type..."
                             />
                         </div>
                     </div>
                 </div>

                 {loading && (
                     <div className="flex items-center justify-center p-16 bg-white rounded-2xl border-2 border-gray-200">
                         <div className="text-center">
                             <div className="relative w-16 h-16 mx-auto mb-4">
                                 <div className="absolute inset-0 border-4 border-orange-200 rounded-full"></div>
                                 <div className="absolute inset-0 border-4 border-orange-500 rounded-full border-t-transparent animate-spin"></div>
                             </div>
                             <p className="text-sm font-bold text-gray-600">Loading chart data...</p>
                         </div>
                     </div>
                 )}
                 
                 {error && (
                     <div className="p-6 bg-gradient-to-r from-red-50 to-rose-50 border-2 border-red-200 rounded-2xl">
                         <div className="flex items-center gap-3">
                             <div className="p-3 rounded-full bg-red-100">
                                 <TrendingDown size={20} className="text-red-600" />
                             </div>
                             <div>
                                 <p className="text-red-800 font-bold">Error Loading Chart</p>
                                 <p className="text-red-600 text-sm">{error}</p>
                             </div>
                         </div>
                     </div>
                 )}

                 {!loading && !error && selectedKPIs.length > 0 && (
                     <div className="space-y-6">
                         {chartType.value === 'bar' ? (
                             <>
                                 {/* Unit-1 Bar Chart */}
                                 <div className="bg-white border-2 border-blue-200 rounded-2xl shadow-lg overflow-hidden">
                                     <div className="bg-gradient-to-r from-blue-500 to-indigo-600 p-4">
                                         <div className="flex items-center gap-3">
                                             <div className="p-2 bg-white/20 rounded-lg">
                                                 <Zap size={20} className="text-white" />
                                             </div>
                                             <h3 className="text-lg font-black text-white">Unit-1 Performance Analysis</h3>
                                         </div>
                                     </div>
                                     <div className="p-6">
                                         <div className="h-96">
                                             {barChartDataUnit1.datasets.length > 0 ? (
                                                 <Bar options={barOptions('Unit-1')} data={barChartDataUnit1} />
                                             ) : (
                                                 <div className="flex items-center justify-center h-full text-gray-400 font-semibold">No data available</div>
                                             )}
                                         </div>
                                     </div>
                                 </div>
                                 
                                 {/* Unit-2 Bar Chart */}
                                 <div className="bg-white border-2 border-red-200 rounded-2xl shadow-lg overflow-hidden">
                                     <div className="bg-gradient-to-r from-red-500 to-rose-600 p-4">
                                         <div className="flex items-center gap-3">
                                             <div className="p-2 bg-white/20 rounded-lg">
                                                 <Zap size={20} className="text-white" />
                                             </div>
                                             <h3 className="text-lg font-black text-white">Unit-2 Performance Analysis</h3>
                                         </div>
                                     </div>
                                     <div className="p-6">
                                         <div className="h-96">
                                             {barChartDataUnit2.datasets.length > 0 ? (
                                                 <Bar options={barOptions('Unit-2')} data={barChartDataUnit2} />
                                             ) : (
                                                 <div className="flex items-center justify-center h-full text-gray-400 font-semibold">No data available</div>
                                             )}
                                         </div>
                                     </div>
                                 </div>
                             </>
                         ) : (
                             /* Trend Chart */
                             <div className="bg-white border-2 border-purple-200 rounded-2xl shadow-lg overflow-hidden">
                                 <div className="bg-gradient-to-r from-purple-500 via-indigo-600 to-blue-600 p-4">
                                     <div className="flex items-center gap-3">
                                         <div className="p-2 bg-white/20 rounded-lg">
                                             <LineChart size={20} className="text-white" />
                                         </div>
                                         <div>
                                             <h3 className="text-lg font-black text-white">Trend Analysis Dashboard</h3>
                                             <p className="text-xs text-white/90 font-semibold">Comparative performance over time</p>
                                         </div>
                                     </div>
                                 </div>
                                 <div className="p-6 bg-gradient-to-br from-white to-gray-50">
                                     <div className="h-[500px]">
                                         {trendChartData.datasets.length > 0 ? (
                                             <ReactECharts
                                                 option={getEChartsTrendOption(trendChartData)}
                                                 style={{ height: '100%', width: '100%' }}
                                             />
                                         ) : (
                                             <div className="flex items-center justify-center h-full text-gray-400 font-semibold">No data available</div>
                                         )}
                                     </div>
                                 </div>
                             </div>
                         )}
                     </div>
                 )}
             </div>
         )}
     </div>

     {/* Animations */}
     <style>{`
         @keyframes shimmer {
             0% { transform: translateX(-100%); opacity: 0.6; }
             100% { transform: translateX(100%); opacity: 0.6; }
         }
         
         @keyframes pulse-slow {
             0%, 100% { opacity: 1; transform: scale(1); }
             50% { opacity: 0.8; transform: scale(1.05); }
         }
         
         .animate-shimmer {
             animation: shimmer 3s ease-in-out infinite;
         }
         
         .animate-pulse-slow {
             animation: pulse-slow 3s ease-in-out infinite;
         }
     `}</style>
 </div>
);
}