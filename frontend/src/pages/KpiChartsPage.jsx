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
  Target,
  Flame,
  ArrowUpCircle,
  ArrowDownCircle,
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
    { value: 'avg_gcv_coal_kcal_kg', label: 'Avg. GCV Coal', icon: Award, color: 'cyan', gradient: 'from-cyan-500 to-cyan-600' },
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
// COMPACT METRIC CARD
// ==================================================================
const MetricCard = ({ label, value, date, unit, type = 'max', gradient = 'from-orange-500 to-orange-600', icon: Icon }) => {
    const isMax = type === 'max';
    const BadgeIcon = isMax ? ArrowUpCircle : ArrowDownCircle;
    
    return (
        <div className="bg-white rounded-lg border border-gray-200 p-3 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                    {Icon && (
                        <div className={`p-1.5 rounded-md bg-gradient-to-br ${gradient}`}>
                            <Icon size={14} className="text-white" />
                        </div>
                    )}
                    <span className="text-xs font-semibold text-gray-600">{label}</span>
                </div>
                <BadgeIcon size={14} className={`${isMax ? 'text-green-600' : 'text-blue-600'}`} />
            </div>
            
            <div className="flex items-baseline gap-1.5 mb-1.5">
                <span className="text-2xl font-bold text-gray-900">{formatNum(value, 2, '-')}</span>
                <span className="text-xs font-medium text-gray-500">{unit}</span>
            </div>
            
            {date && (
                <div className="flex items-center gap-1 text-xs text-gray-500">
                    <Calendar size={10} />
                    <span>{date}</span>
                </div>
            )}
        </div>
    );
};

// ==================================================================
// COMPACT UNIT SECTION
// ==================================================================
const UnitSection = ({ unitName, monthData, yearData }) => {
    const isUnit1 = unitName === 'Unit-1';
    const gradient = isUnit1 ? 'from-blue-500 to-blue-600' : 'from-red-500 to-red-600';
    const bgColor = isUnit1 ? 'bg-blue-50' : 'bg-red-50';
    
    return (
        <div className={`${bgColor} rounded-lg border-2 ${isUnit1 ? 'border-blue-200' : 'border-red-200'} p-4`}>
            {/* Header */}
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-300">
                <div className={`p-1.5 rounded-lg bg-gradient-to-br ${gradient}`}>
                    <Zap size={16} className="text-white" />
                </div>
                <h3 className="text-sm font-bold text-gray-900">{unitName}</h3>
            </div>
            
            {/* Month Stats */}
            <div className="mb-3">
                <div className="flex items-center gap-1.5 mb-2">
                    <div className="h-0.5 w-8 bg-gradient-to-r from-orange-400 to-orange-500"></div>
                    <span className="text-xs font-bold text-gray-700 uppercase">This Month</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                    <MetricCard 
                        label="PLF" 
                        value={monthData.plf.value} 
                        date={monthData.plf.date}
                        unit="%" 
                        type="max"
                        gradient="from-green-500 to-emerald-600"
                        icon={Gauge}
                    />
                    <MetricCard 
                        label="Aux Power" 
                        value={monthData.aux.value} 
                        date={monthData.aux.date}
                        unit="%" 
                        type="min"
                        gradient="from-blue-500 to-cyan-600"
                        icon={Percent}
                    />
                    <MetricCard 
                        label="Heat Rate" 
                        value={monthData.heatRate.value} 
                        date={monthData.heatRate.date}
                        unit="kcal/kWh" 
                        type="min"
                        gradient="from-orange-500 to-red-600"
                        icon={Flame}
                    />
                </div>
            </div>
            
            {/* Year Stats */}
            <div>
                <div className="flex items-center gap-1.5 mb-2">
                    <div className="h-0.5 w-8 bg-gradient-to-r from-purple-400 to-purple-500"></div>
                    <span className="text-xs font-bold text-gray-700 uppercase">This Year</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                    <MetricCard 
                        label="PLF" 
                        value={yearData.plf.value} 
                        date={yearData.plf.date}
                        unit="%" 
                        type="max"
                        gradient="from-green-500 to-emerald-600"
                        icon={Gauge}
                    />
                    <MetricCard 
                        label="Aux Power" 
                        value={yearData.aux.value} 
                        date={yearData.aux.date}
                        unit="%" 
                        type="min"
                        gradient="from-blue-500 to-cyan-600"
                        icon={Percent}
                    />
                    <MetricCard 
                        label="Heat Rate" 
                        value={yearData.heatRate.value} 
                        date={yearData.heatRate.date}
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
            <div className="flex items-center justify-center p-12">
                <div className="text-center">
                    <div className="relative w-12 h-12 mx-auto mb-3">
                        <div className="absolute inset-0 border-3 border-orange-200 rounded-full"></div>
                        <div className="absolute inset-0 border-3 border-orange-500 rounded-full border-t-transparent animate-spin"></div>
                    </div>
                    <p className="text-sm font-semibold text-gray-600">Loading Performance Data...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center gap-2">
                    <TrendingDown size={18} className="text-red-600" />
                    <div>
                        <p className="text-sm font-semibold text-red-800">Error Loading Data</p>
                        <p className="text-xs text-red-600">{error}</p>
                    </div>
                </div>
            </div>
        );
    }
    
    if (!summaryData) return null;

    return (
        <div className="space-y-4">
            {/* Compact Header */}
            <div className="bg-gradient-to-r from-orange-500 to-red-600 rounded-lg p-3">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-white/20 backdrop-blur-sm rounded-lg">
                        <Activity size={18} className="text-white" />
                    </div>
                    <div>
                        <h2 className="text-base font-bold text-white">Performance Highlights</h2>
                        <p className="text-xs text-white/90">Best achievements - Month & Year comparison</p>
                    </div>
                </div>
            </div>

            {/* Unit Sections */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <UnitSection 
                    unitName="Unit-1" 
                    monthData={summaryData.month.unit1}
                    yearData={summaryData.year.unit1}
                />
                <UnitSection 
                    unitName="Unit-2" 
                    monthData={summaryData.month.unit2}
                    yearData={summaryData.year.unit2}
                />
            </div>

            {/* Overall Summary */}
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-orange-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                    <div className="p-1.5 rounded-lg bg-gradient-to-br from-orange-500 to-red-600">
                        <Target size={14} className="text-white" />
                    </div>
                    <h3 className="text-sm font-bold text-orange-900">Overall Best Performance</h3>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-white rounded-lg border border-orange-100 p-3">
                        <div className="flex items-center gap-2 mb-1">
                            <Gauge size={14} className="text-green-600" />
                            <span className="text-xs font-semibold text-gray-600">Month PLF</span>
                        </div>
                        <span className="text-lg font-bold text-gray-900">
                            {Math.max(summaryData.month.unit1.plf.value || 0, summaryData.month.unit2.plf.value || 0).toFixed(2)}%
                        </span>
                    </div>
                    <div className="bg-white rounded-lg border border-orange-100 p-3">
                        <div className="flex items-center gap-2 mb-1">
                            <Gauge size={14} className="text-green-600" />
                            <span className="text-xs font-semibold text-gray-600">Year PLF</span>
                        </div>
                        <span className="text-lg font-bold text-gray-900">
                            {Math.max(summaryData.year.unit1.plf.value || 0, summaryData.year.unit2.plf.value || 0).toFixed(2)}%
                        </span>
                    </div>
                    <div className="bg-white rounded-lg border border-orange-100 p-3">
                        <div className="flex items-center gap-2 mb-1">
                            <Flame size={14} className="text-red-600" />
                            <span className="text-xs font-semibold text-gray-600">Month HR</span>
                        </div>
                        <span className="text-lg font-bold text-gray-900">
                            {Math.min(summaryData.month.unit1.heatRate.value || Infinity, summaryData.month.unit2.heatRate.value || Infinity).toFixed(2)}
                        </span>
                    </div>
                    <div className="bg-white rounded-lg border border-orange-100 p-3">
                        <div className="flex items-center gap-2 mb-1">
                            <Flame size={14} className="text-red-600" />
                            <span className="text-xs font-semibold text-gray-600">Year HR</span>
                        </div>
                        <span className="text-lg font-bold text-gray-900">
                            {Math.min(summaryData.year.unit1.heatRate.value || Infinity, summaryData.year.unit2.heatRate.value || Infinity).toFixed(2)}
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
    control: (base) => ({ 
        ...base, 
        minHeight: '36px', 
        borderColor: '#d1d5db',
        borderWidth: '1px',
        borderRadius: '0.5rem',
        fontSize: '0.875rem',
        '&:hover': { borderColor: '#f97316' }
    }),
    valueContainer: (base) => ({ ...base, padding: '0 8px' }),
    input: (base) => ({ ...base, margin: '0', padding: '0' }),
    option: (base, state) => ({
        ...base,
        backgroundColor: state.isSelected ? '#f97316' : state.isFocused ? '#fed7aa' : 'white',
        color: state.isSelected ? 'white' : '#111827',
        fontWeight: state.isSelected ? '600' : '500',
        fontSize: '0.875rem',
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
                    borderRadius: 4,
                    borderSkipped: false,
                });
                datasetsUnit2Bar.push({
                    label: kpi.label, 
                    data: dataPoints2, 
                    backgroundColor: `${color}CC`, 
                    borderColor: color, 
                    borderWidth: 2,
                    borderRadius: 4,
                    borderSkipped: false,
                });

                datasetsTrend.push({
                    label: `Unit-1 - ${kpi.label}`, 
                    data: dataPoints1, 
                    borderColor: color, 
                    backgroundColor: `${color}40`,
                    borderWidth: 2.5,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 3,
                    pointHoverRadius: 5,
                    pointBackgroundColor: color,
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                });
                datasetsTrend.push({
                    label: `Unit-2 - ${kpi.label}`, 
                    data: dataPoints2, 
                    borderColor: color, 
                    backgroundColor: `${color}20`, 
                    borderDash: [6, 3],
                    borderWidth: 2.5,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 3,
                    pointHoverRadius: 5,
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
                width: 2.5,
                shadowColor: dataset.borderColor + '40',
                shadowBlur: 8,
                shadowOffsetY: 3,
            },
            areaStyle: {
                color: {
                    type: 'linear',
                    x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [
                        { offset: 0, color: dataset.borderColor + '50' },
                        { offset: 1, color: dataset.borderColor + '00' }
                    ]
                }
            },
            color: dataset.borderColor,
            symbol: 'circle',
            symbolSize: 5,
            itemStyle: {
                borderWidth: 2,
                borderColor: '#fff',
                shadowColor: dataset.borderColor,
                shadowBlur: 3,
            },
            emphasis: {
                focus: 'series',
                itemStyle: { borderWidth: 2.5, shadowBlur: 8 }
            }
        }));

        return {
            tooltip: { 
                trigger: 'axis', 
                axisPointer: { 
                    type: 'cross',
                    lineStyle: { type: 'dashed' }
                },
                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                borderColor: '#e5e7eb',
                borderWidth: 1,
                textStyle: { color: '#111827', fontSize: 11, fontWeight: '600' },
                padding: 10,
                extraCssText: 'box-shadow: 0 4px 12px rgba(0,0,0,0.1); border-radius: 6px;'
            },
            legend: { 
                bottom: 8, 
                data: chartData.datasets.map(d => d.label),
                textStyle: { fontSize: 10, fontWeight: '600' },
                padding: [8, 16],
                itemGap: 15,
            },
            grid: { 
                left: '3%', 
                right: '3%', 
                bottom: '14%', 
                top: '4%',
                containLabel: true,
            },
            xAxis: { 
                type: 'category', 
                boundaryGap: false, 
                data: chartData.labels,
                axisLine: { lineStyle: { color: '#e5e7eb', width: 1 } },
                axisLabel: { 
                    color: '#6b7280', 
                    fontSize: 10, 
                    fontWeight: '500',
                },
                splitLine: { show: false }
            },
            yAxis: { 
                type: 'value', 
                name: 'Value',
                nameTextStyle: { 
                    color: '#6b7280', 
                    fontSize: 11, 
                    fontWeight: '600',
                    padding: [0, 0, 0, 8]
                },
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: { 
                    color: '#6b7280', 
                    fontSize: 10, 
                    fontWeight: '500' 
                },
                splitLine: { 
                    lineStyle: { 
                        type: 'dashed', 
                        color: '#f3f4f6',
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
                }, 
                { 
                    start: 0, 
                    end: 100,
                    height: 24,
                    bottom: 50,
                    borderColor:'#e5e7eb',
fillerColor: 'rgba(249, 115, 22, 0.08)',
handleStyle: {
color: '#f97316',
borderColor: '#f97316'
},
textStyle: {
color: '#6b7280',
fontSize: 9,
fontWeight: '500'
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
                font: { size: 11, weight: '600' },
                color: '#111827',
                padding: 12,
                usePointStyle: true,
                pointStyle: 'circle',
            }
        },
        title: {
            display: true,
            text: `${unitName} Performance Metrics`,
            font: { size: 14, weight: '700' },
            color: '#111827',
            padding: { top: 8, bottom: 16 }
        },
        tooltip: {
            backgroundColor: 'rgba(255, 255, 255, 0.96)',
            titleColor: '#111827',
            bodyColor: '#374151',
            borderColor: '#e5e7eb',
            borderWidth: 1,
            padding: 10,
            bodyFont: { size: 11, weight: '600' },
            titleFont: { size: 12, weight: '700' },
            boxPadding: 5,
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
                font: { size: 10, weight: '500' },
                color: '#6b7280'
            },
            title: {
                display: true,
                text: 'Date',
                font: { size: 11, weight: '600' },
                color: '#374151',
                padding: { top: 8 }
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
                font: { size: 10, weight: '500' },
                color: '#6b7280'
            },
            title: {
                display: true,
                text: 'Value',
                font: { size: 11, weight: '600' },
                color: '#374151',
                padding: { bottom: 8 }
            }
        }
    },
    interaction: {
        mode: 'index',
        intersect: false,
    },
});

return (
    <div className="min-h-screen bg-gray-50 p-4">
        {/* Compact Header */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm mb-4">
            <div className="bg-gradient-to-r from-orange-500 to-red-600 h-1 rounded-t-lg"></div>
            <div className="p-3 flex items-center gap-3">
                <div className="p-2 bg-gradient-to-br from-orange-500 to-red-600 rounded-lg">
                    <Activity size={20} className="text-white" />
                </div>
                <div>
                    <h1 className="text-lg font-bold text-gray-900">KPI Analytics Dashboard</h1>
                    <p className="text-xs text-gray-600 font-medium">Performance Monitoring System</p>
                </div>
            </div>
        </div>

        {/* Compact Tabs */}
        <div className="flex gap-2 mb-4">
            <button
                onClick={() => setActiveTab('highlights')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                    activeTab === 'highlights'
                        ? 'bg-white text-orange-600 shadow-sm border border-orange-200'
                        : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                }`}
            >
                <Activity size={16} />
                Performance Highlights
            </button>
            <button
                onClick={() => setActiveTab('charts')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                    activeTab === 'charts'
                        ? 'bg-white text-orange-600 shadow-sm border border-orange-200'
                        : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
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
                    {/* Compact Controls */}
                    <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
                        <div className="flex items-center gap-2 mb-3">
                            <Filter size={16} className="text-orange-600" />
                            <h3 className="text-sm font-bold text-gray-900">Analysis Controls</h3>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Start Date</label>
                                <input 
                                    type="date"
                                    value={startDate}
                                    onChange={e => setStartDate(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">End Date</label>
                                <input 
                                    type="date"
                                    value={endDate}
                                    onChange={e => setEndDate(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Select KPIs</label>
                                <Select
                                    options={kpiOptions}
                                    value={selectedKPIs}
                                    onChange={setSelectedKPIs}
                                    isMulti
                                    styles={compactSelectStyles}
                                    placeholder="Choose KPIs..."
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Chart Type</label>
                                <Select
                                    options={chartTypeOptions}
                                    value={chartType}
                                    onChange={setChartType}
                                    styles={compactSelectStyles}
                                    placeholder="Select type..."
                                />
                            </div>
                        </div>
                    </div>

                    {loading && (
                        <div className="flex items-center justify-center p-12 bg-white rounded-lg border border-gray-200">
                            <div className="text-center">
                                <div className="relative w-12 h-12 mx-auto mb-3">
                                    <div className="absolute inset-0 border-3 border-orange-200 rounded-full"></div>
                                    <div className="absolute inset-0 border-3 border-orange-500 rounded-full border-t-transparent animate-spin"></div>
                                </div>
                                <p className="text-sm font-semibold text-gray-600">Loading chart data...</p>
                            </div>
                        </div>
                    )}
                    
                    {error && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                            <div className="flex items-center gap-2">
                                <TrendingDown size={18} className="text-red-600" />
                                <div>
                                    <p className="text-sm font-semibold text-red-800">Error Loading Chart</p>
                                    <p className="text-xs text-red-600">{error}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {!loading && !error && selectedKPIs.length > 0 && (
                        <div className="space-y-4">
                            {chartType.value === 'bar' ? (
                                <>
                                    {/* Unit-1 Bar Chart */}
                                    <div className="bg-white border border-blue-200 rounded-lg shadow-sm overflow-hidden">
                                        <div className="bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2.5 flex items-center gap-2">
                                            <Zap size={16} className="text-white" />
                                            <h3 className="text-sm font-bold text-white">Unit-1 Performance Analysis</h3>
                                        </div>
                                        <div className="p-4">
                                            <div className="h-80">
                                                {barChartDataUnit1.datasets.length > 0 ? (
                                                    <Bar options={barOptions('Unit-1')} data={barChartDataUnit1} />
                                                ) : (
                                                    <div className="flex items-center justify-center h-full text-gray-400 font-medium text-sm">No data available</div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* Unit-2 Bar Chart */}
                                    <div className="bg-white border border-red-200 rounded-lg shadow-sm overflow-hidden">
                                        <div className="bg-gradient-to-r from-red-500 to-red-600 px-4 py-2.5 flex items-center gap-2">
                                            <Zap size={16} className="text-white" />
                                            <h3 className="text-sm font-bold text-white">Unit-2 Performance Analysis</h3>
                                        </div>
                                        <div className="p-4">
                                            <div className="h-80">
                                                {barChartDataUnit2.datasets.length > 0 ? (
                                                    <Bar options={barOptions('Unit-2')} data={barChartDataUnit2} />
                                                ) : (
                                                    <div className="flex items-center justify-center h-full text-gray-400 font-medium text-sm">No data available</div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                /* Trend Chart */
                                <div className="bg-white border border-purple-200 rounded-lg shadow-sm overflow-hidden">
                                    <div className="bg-gradient-to-r from-purple-500 to-indigo-600 px-4 py-2.5">
                                        <div className="flex items-center gap-2">
                                            <LineChart size={16} className="text-white" />
                                            <div>
                                                <h3 className="text-sm font-bold text-white">Trend Analysis Dashboard</h3>
                                                <p className="text-xs text-white/90">Comparative performance over time</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="p-4 bg-gradient-to-br from-white to-gray-50">
                                        <div className="h-96">
                                            {trendChartData.datasets.length > 0 ? (
                                                <ReactECharts
                                                    option={getEChartsTrendOption(trendChartData)}
                                                    style={{ height: '100%', width: '100%' }}
                                                />
                                            ) : (
                                                <div className="flex items-center justify-center h-full text-gray-400 font-medium text-sm">No data available</div>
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
    </div>
);
}