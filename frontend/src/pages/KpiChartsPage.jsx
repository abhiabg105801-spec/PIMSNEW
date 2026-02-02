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
  ArrowUp,
  ArrowDown,
  Percent,
  Clock,
  Gauge,
  ChevronRight,
  Minus
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

// --- KPI Options ---
const kpiOptions = [
    { value: 'generation_mu', label: 'Generation', unit: 'MU', icon: Zap },
    { value: 'plf_percent', label: 'PLF', unit: '%', icon: Gauge },
    { value: 'running_hour', label: 'Running Hour', unit: 'Hr', icon: Clock },
    { value: 'plant_availability_percent', label: 'Plant Availability', unit: '%', icon: Award },
    { value: 'coal_consumption_t', label: 'Coal Consumption', unit: 'T', icon: Flame },
    { value: 'sp_coal_consumption_kg_kwh', label: 'Sp. Coal', unit: 'kg/kWh', icon: Target },
    { value: 'heat_rate', label: 'Heat Rate', unit: 'kcal/kWh', icon: TrendingDown },
    { value: 'aux_power_percent', label: 'Aux. Power', unit: '%', icon: Percent },
];

const chartTypeOptions = [
    { value: 'bar', label: 'Bar Chart', icon: BarChart3 },
    { value: 'trend', label: 'Trend Line', icon: LineChart }
];

const chartColors = ['#f97316', '#6b7280', '#3b82f6', '#ef4444', '#22c55e', '#a855f7'];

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
// MINIMAL CORPORATE METRIC CARD
// ==================================================================
const MetricCard = ({ label, value, date, unit, type = 'max', icon: Icon }) => {
    const isMax = type === 'max';
    
    return (
        <div className="group bg-white border border-gray-200 rounded-lg hover:border-orange-500 hover:shadow-md transition-all duration-200">
            <div className="p-4">
                {/* Icon & Label */}
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        {Icon && (
                            <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center group-hover:bg-orange-50 transition-colors">
                                <Icon size={16} className="text-gray-600 group-hover:text-orange-600 transition-colors" />
                            </div>
                        )}
                        <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">{label}</span>
                    </div>
                    {isMax ? (
                        <ArrowUp size={14} className="text-green-600" />
                    ) : (
                        <ArrowDown size={14} className="text-blue-600" />
                    )}
                </div>
                
                {/* Value */}
                <div className="mb-2">
                    <span className="text-2xl font-bold text-gray-900">{formatNum(value, 2, '-')}</span>
                    <span className="text-sm font-semibold text-gray-500 ml-1">{unit}</span>
                </div>
                
                {/* Date */}
                {date && (
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Calendar size={10} />
                        <span className="font-medium">{date}</span>
                    </div>
                )}
            </div>
            
            {/* Bottom accent line */}
            <div className={`h-0.5 ${isMax ? 'bg-green-500' : 'bg-blue-500'}`}></div>
        </div>
    );
};

// ==================================================================
// CORPORATE UNIT SECTION
// ==================================================================
const UnitSection = ({ unitName, monthData, yearData }) => {
    const isUnit1 = unitName === 'Unit-1';
    
    return (
        <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow">
            {/* Header */}
            <div className="border-b border-gray-200 px-5 py-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded flex items-center justify-center ${isUnit1 ? 'bg-orange-500' : 'bg-gray-700'}`}>
                            <Zap size={20} className="text-white" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-gray-900">{unitName}</h3>
                            <p className="text-xs font-medium text-gray-500">Performance Metrics</p>
                        </div>
                    </div>
                </div>
            </div>
            
            <div className="p-5 space-y-5">
                {/* Month Stats */}
                <div>
                    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-200">
                        <div className="w-1 h-4 bg-orange-500 rounded-full"></div>
                        <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Monthly Best</span>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                        <MetricCard 
                            label="PLF" 
                            value={monthData.plf.value} 
                            date={monthData.plf.date}
                            unit="%" 
                            type="max"
                            icon={Gauge}
                        />
                        <MetricCard 
                            label="Aux Power" 
                            value={monthData.aux.value} 
                            date={monthData.aux.date}
                            unit="%" 
                            type="min"
                            icon={Percent}
                        />
                        <MetricCard 
                            label="Heat Rate" 
                            value={monthData.heatRate.value} 
                            date={monthData.heatRate.date}
                            unit="kcal/kWh" 
                            type="min"
                            icon={Flame}
                        />
                    </div>
                </div>
                
                {/* Year Stats */}
                <div>
                    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-200">
                        <div className="w-1 h-4 bg-gray-700 rounded-full"></div>
                        <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Yearly Best</span>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                        <MetricCard 
                            label="PLF" 
                            value={yearData.plf.value} 
                            date={yearData.plf.date}
                            unit="%" 
                            type="max"
                            icon={Gauge}
                        />
                        <MetricCard 
                            label="Aux Power" 
                            value={yearData.aux.value} 
                            date={yearData.aux.date}
                            unit="%" 
                            type="min"
                            icon={Percent}
                        />
                        <MetricCard 
                            label="Heat Rate" 
                            value={yearData.heatRate.value} 
                            date={yearData.heatRate.date}
                            unit="kcal/kWh" 
                            type="min"
                            icon={Flame}
                        />
                    </div>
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
            <div className="flex items-center justify-center p-16 bg-white border border-gray-200 rounded-lg">
                <div className="text-center">
                    <div className="relative w-12 h-12 mx-auto mb-3">
                        <div className="absolute inset-0 border-2 border-gray-200 rounded-full"></div>
                        <div className="absolute inset-0 border-2 border-orange-500 rounded-full border-t-transparent animate-spin"></div>
                    </div>
                    <p className="text-sm font-bold text-gray-700">Loading Performance Data</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-5 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-100 rounded flex items-center justify-center">
                        <TrendingDown size={20} className="text-red-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-red-900">Error Loading Data</p>
                        <p className="text-xs text-red-600 mt-0.5">{error}</p>
                    </div>
                </div>
            </div>
        );
    }
    
    if (!summaryData) return null;

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg px-6 py-5 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                        <Activity size={24} className="text-white" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white">Performance Highlights</h2>
                        <p className="text-sm text-white/90 font-medium">Best achievements - Monthly & Yearly comparison</p>
                    </div>
                </div>
            </div>

            {/* Unit Sections */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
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
            <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm">
                <div className="border-b border-gray-200 px-6 py-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded flex items-center justify-center">
                            <Target size={20} className="text-gray-700" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-gray-900">Overall Best Performance</h3>
                            <p className="text-xs font-medium text-gray-500">Combined achievements across both units</p>
                        </div>
                    </div>
                </div>
                
                <div className="p-6">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {[
                            {
                                label: 'Month PLF',
                                value: Math.max(summaryData.month.unit1.plf.value || 0, summaryData.month.unit2.plf.value || 0),
                                unit: '%',
                                icon: Gauge,
                                color: 'green'
                            },
                            {
                                label: 'Year PLF',
                                value: Math.max(summaryData.year.unit1.plf.value || 0, summaryData.year.unit2.plf.value || 0),
                                unit: '%',
                                icon: Gauge,
                                color: 'green'
                            },
                            {
                                label: 'Month HR',
                                value: Math.min(summaryData.month.unit1.heatRate.value || Infinity, summaryData.month.unit2.heatRate.value || Infinity),
                                unit: 'kcal/kWh',
                                icon: Flame,
                                color: 'blue'
                            },
                            {
                                label: 'Year HR',
                                value: Math.min(summaryData.year.unit1.heatRate.value || Infinity, summaryData.year.unit2.heatRate.value || Infinity),
                                unit: 'kcal/kWh',
                                icon: Flame,
                                color: 'blue'
                            }
                        ].map((item, idx) => (
                            <div key={idx} className="bg-gray-50 border border-gray-200 rounded-lg p-4 hover:border-orange-500 transition-colors group">
                                <div className="flex items-center gap-2 mb-2">
                                    <div className="w-7 h-7 bg-white rounded flex items-center justify-center group-hover:bg-orange-50 transition-colors">
                                        <item.icon size={14} className={`text-${item.color}-600 group-hover:text-orange-600 transition-colors`} />
                                    </div>
                                    <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">{item.label}</span>
                                </div>
                                <div>
                                    <span className="text-xl font-bold text-gray-900">{item.value.toFixed(2)}</span>
                                    <span className="text-xs font-semibold text-gray-500 ml-1">{item.unit}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

// ==================================================================
// MAIN COMPONENT
// ==================================================================
const corporateSelectStyles = {
    control: (base, state) => ({ 
        ...base, 
        minHeight: '40px',
        borderColor: state.isFocused ? '#f97316' : '#d1d5db',
        borderWidth: '2px',
        borderRadius: '0.5rem',
        fontSize: '0.875rem',
        fontWeight: '600',
        boxShadow: state.isFocused ? '0 0 0 3px rgba(249, 115, 22, 0.1)' : 'none',
        '&:hover': { borderColor: '#f97316' },
        transition: 'all 0.2s'
    }),
    valueContainer: (base) => ({ ...base, padding: '2px 12px' }),
    input: (base) => ({ ...base, margin: '0', padding: '0' }),
    option: (base, state) => ({
        ...base,
        backgroundColor: state.isSelected ? '#f97316' : state.isFocused ? '#ffedd5' : 'white',
        color: state.isSelected ? 'white' : '#111827',
        fontWeight: '600',
        fontSize: '0.875rem',
        padding: '10px 12px',
        cursor: 'pointer',
    }),
    multiValue: (base) => ({
        ...base,
        backgroundColor: '#fff7ed',
        borderRadius: '0.375rem',
        border: '1px solid #fed7aa'
    }),
    multiValueLabel: (base) => ({
        ...base,
        color: '#9a3412',
        fontWeight: '700',
        fontSize: '0.75rem'
    }),
    multiValueRemove: (base) => ({
        ...base,
        color: '#c2410c',
        '&:hover': { backgroundColor: '#fb923c', color: 'white' },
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
                    backgroundColor: `${color}DD`, 
                    borderColor: color, 
                    borderWidth: 0,
                    borderRadius: 4,
                });
                datasetsUnit2Bar.push({
                    label: kpi.label, 
                    data: dataPoints2, 
                    backgroundColor: `${color}DD`, 
                    borderColor: color, 
                    borderWidth: 0,
                    borderRadius: 4,
                });

                datasetsTrend.push({
                    label: `Unit-1 - ${kpi.label}`, 
                    data: dataPoints1, 
                    borderColor: color, 
                    backgroundColor: `${color}20`,
                    borderWidth: 2,
                    tension: 0.3,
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
                    backgroundColor: `${color}10`, 
                    borderDash: [6, 3],
                    borderWidth: 2,
                    tension: 0.3,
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
                width: 2,
            },
            areaStyle: {
                color: {
                    type: 'linear',
                    x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [
                        { offset: 0, color: dataset.borderColor + '30' },
                        { offset: 1, color: dataset.borderColor + '05' }
                    ]
                }
            },
            color: dataset.borderColor,
            symbol: 'circle',
            symbolSize: 4,
            itemStyle: {
                borderWidth: 2,
                borderColor: '#fff',
            },
            emphasis: {
                focus: 'series',
                scale: true
            }
        }));

        return {
            tooltip: { 
                trigger: 'axis', 
                axisPointer: { type: 'cross', lineStyle: { type: 'dashed' } },
                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                borderColor: '#e5e7eb',
                borderWidth: 1,
                textStyle: { color: '#111827', fontSize: 11, fontWeight: '600' },
                padding: 10,
            },
            legend: { 
                bottom: 10, 
                data: chartData.datasets.map(d => d.label),
                textStyle: { fontSize: 10, fontWeight: '600' },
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
                axisLine: { lineStyle: { color: '#e5e7eb' } },
                axisLabel: { color: '#6b7280', fontSize: 10, fontWeight: '500' },
                splitLine: { show: false }
            },
            yAxis: { 
                type: 'value', 
                name: 'Value',
                nameTextStyle: { color: '#6b7280', fontSize: 11, fontWeight: '600' },
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: { color: '#6b7280', fontSize: 10, fontWeight: '500' },
                splitLine: { lineStyle: { type: 'dashed', color: '#f3f4f6' } }
            },
            series: series,
            dataZoom: [
                { type: 'inside', start: 0, end: 100 }, 
                { 
                    start: 0, 
                    end: 100,
                    height: 24,
                    bottom: 46,
                    borderColor: '#e5e7eb',
                    fillerColor: 'rgba(249, 115, 22, 0.08)',
                    handleStyle: { color: '#f97316', borderColor: '#f97316' },
                    textStyle: { color: '#6b7280', fontSize: 9, fontWeight: '500' }
                }
            ],
        };
    };

    const barOptions = (unitName) => ({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legen: {
        position: 'top',
        labels: {
        font: { size: 11, weight: '600' },
        color: '#111827',
        padding: 12,
        usePointStyle: true,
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
        usePointStyle: true,
        callbacks: {
        label: function(context) {
        let label = context.dataset.label || '';
        if (label) label += ': ';
        if (context.parsed.y !== null) label += context.parsed.y.toFixed(2);
        return label;
        }
        }
        }
        },
        scales: {
        x: {
        grid: { display: false },
        ticks: { font: { size: 10, weight: '500' }, color: '#6b7280' },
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
        grid: { color: '#f3f4f6', drawBorder: false },
        ticks: { font: { size: 10, weight: '500' }, color: '#6b7280' },
        title: {
        display: true,
        text: 'Value',
        font: { size: 11, weight: '600' },
        color: '#374151',
        padding: { bottom: 8 }
        }
        }
        },
        interaction: { mode: 'index', intersect: false },
        });
return (
    <div className="min-h-screen bg-gray-50 p-5">
        {/* Tabs */}
        <div className="flex gap-2 mb-5">
            <button
                onClick={() => setActiveTab('highlights')}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-bold text-sm transition-all ${
                    activeTab === 'highlights'
                        ? 'bg-orange-500 text-white shadow-sm'
                        : 'bg-white text-gray-700 hover:bg-gray-100 border-2 border-gray-200'
                }`}
            >
                <Activity size={16} />
                Performance Highlights
            </button>
            <button
                onClick={() => setActiveTab('charts')}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-bold text-sm transition-all ${
                    activeTab === 'charts'
                        ? 'bg-orange-500 text-white shadow-sm'
                        : 'bg-white text-gray-700 hover:bg-gray-100 border-2 border-gray-200'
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
                <div className="space-y-5">
                    {/* Controls */}
                    <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm p-5">
                        <div className="flex items-center gap-3 mb-4 pb-4 border-b border-gray-200">
                            <div className="w-10 h-10 bg-gray-100 rounded flex items-center justify-center">
                                <Filter size={18} className="text-gray-700" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-gray-900">Analysis Controls</h3>
                                <p className="text-xs font-medium text-gray-500">Configure visualization parameters</p>
                            </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Start Date</label>
                                <input 
                                    type="date"
                                    value={startDate}
                                    onChange={e => setStartDate(e.target.value)}
                                    className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">End Date</label>
                                <input 
                                    type="date"
                                    value={endDate}
                                    onChange={e => setEndDate(e.target.value)}
                                    className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Select KPIs</label>
                                <Select
                                    options={kpiOptions}
                                    value={selectedKPIs}
                                    onChange={setSelectedKPIs}
                                    isMulti
                                    styles={corporateSelectStyles}
                                    placeholder="Choose KPIs..."
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Chart Type</label>
                                <Select
                                    options={chartTypeOptions}
                                    value={chartType}
                                    onChange={setChartType}
                                    styles={corporateSelectStyles}
                                    placeholder="Select type..."
                                />
                            </div>
                        </div>
                    </div>

                    {loading && (
                        <div className="flex items-center justify-center p-16 bg-white border border-gray-200 rounded-lg">
                            <div className="text-center">
                                <div className="relative w-12 h-12 mx-auto mb-3">
                                    <div className="absolute inset-0 border-2 border-gray-200 rounded-full"></div>
                                    <div className="absolute inset-0 border-2 border-orange-500 rounded-full border-t-transparent animate-spin"></div>
                                </div>
                                <p className="text-sm font-bold text-gray-700">Loading chart data...</p>
                            </div>
                        </div>
                    )}
                    
                    {error && (
                        <div className="p-5 bg-red-50 border border-red-200 rounded-lg">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-red-100 rounded flex items-center justify-center">
                                    <TrendingDown size={20} className="text-red-600" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-red-900">Error Loading Chart</p>
                                    <p className="text-xs text-red-600 mt-0.5">{error}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {!loading && !error && selectedKPIs.length > 0 && (
                        <div className="space-y-5">
                            {chartType.value === 'bar' ? (
                                <>
                                    {/* Unit-1 Bar Chart */}
                                    <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm overflow-hidden">
                                        <div className="bg-orange-500 px-5 py-3 flex items-center gap-3">
                                            <div className="w-8 h-8 bg-white/20 backdrop-blur-sm rounded flex items-center justify-center">
                                                <Zap size={18} className="text-white" />
                                            </div>
                                            <div>
                                                <h3 className="text-base font-bold text-white">Unit-1 Performance Analysis</h3>
                                            </div>
                                        </div>
                                        <div className="p-5">
                                            <div className="h-96">
                                                {barChartDataUnit1.datasets.length > 0 ? (
                                                    <Bar options={barOptions('Unit-1')} data={barChartDataUnit1} />
                                                ) : (
                                                    <div className="flex items-center justify-center h-full text-gray-400 font-semibold text-sm">No data available</div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* Unit-2 Bar Chart */}
                                    <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm overflow-hidden">
                                        <div className="bg-gray-700 px-5 py-3 flex items-center gap-3">
                                            <div className="w-8 h-8 bg-white/20 backdrop-blur-sm rounded flex items-center justify-center">
                                                <Zap size={18} className="text-white" />
                                            </div>
                                            <div>
                                                <h3 className="text-base font-bold text-white">Unit-2 Performance Analysis</h3>
                                            </div>
                                        </div>
                                        <div className="p-5">
                                            <div className="h-96">
                                                {barChartDataUnit2.datasets.length > 0 ? (
                                                    <Bar options={barOptions('Unit-2')} data={barChartDataUnit2} />
                                                ) : (
                                                    <div className="flex items-center justify-center h-full text-gray-400 font-semibold text-sm">No data available</div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                /* Trend Chart */
                                <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm overflow-hidden">
                                    <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-3 flex items-center gap-3">
                                        <div className="w-8 h-8 bg-white/20 backdrop-blur-sm rounded flex items-center justify-center">
                                            <LineChart size={18} className="text-white" />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-bold text-white">Trend Analysis Dashboard</h3>
                                            <p className="text-xs text-white/90 font-medium">Comparative performance over time</p>
                                        </div>
                                    </div>
                                    <div className="p-5">
                                        <div className="h-[500px]">
                                            {trendChartData.datasets.length > 0 ? (
                                                <ReactECharts
                                                    option={getEChartsTrendOption(trendChartData)}
                                                    style={{ height: '100%', width: '100%' }}
                                                />
                                            ) : (
                                                <div className="flex items-center justify-center h-full text-gray-400 font-semibold text-sm">No data available</div>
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