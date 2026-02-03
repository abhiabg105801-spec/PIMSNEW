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
  TrendingUp, TrendingDown, Zap, Award, Activity, BarChart3, LineChart,
  Calendar, Filter, Target, Flame, ArrowUp, ArrowDown, Percent, Clock, Gauge
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const kpiOptions = [
    { value: 'generation_mu', label: 'Generation', unit: 'MU', icon: Zap, color: '#8b5cf6' },
    { value: 'plf_percent', label: 'PLF', unit: '%', icon: Gauge, color: '#059669' },
    { value: 'running_hour', label: 'Running Hour', unit: 'Hr', icon: Clock, color: '#0891b2' },
    { value: 'plant_availability_percent', label: 'Plant Availability', unit: '%', icon: Award, color: '#d97706' },
    { value: 'coal_consumption_t', label: 'Coal Consumption', unit: 'T', icon: Flame, color: '#dc2626' },
    { value: 'sp_coal_consumption_kg_kwh', label: 'Sp. Coal', unit: 'kg/kWh', icon: Target, color: '#ea580c' },
    { value: 'heat_rate', label: 'Heat Rate', unit: 'kcal/kWh', icon: TrendingDown, color: '#2563eb' },
    { value: 'aux_power_percent', label: 'Aux. Power', unit: '%', icon: Percent, color: '#7c3aed' },
];

const chartTypeOptions = [
    { value: 'bar', label: 'Bar Chart', icon: BarChart3 },
    { value: 'trend', label: 'Trend Line', icon: LineChart }
];

const unitFilterOptions = [
    { value: 'Unit-1', label: 'Unit-1' },
    { value: 'Unit-2', label: 'Unit-2' },
    { value: 'Station', label: 'Station (Combined)' }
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

// Ultra Compact Metric Card with Color Coding
const MetricCard = ({ label, value, date, unit, type = 'max', icon: Icon, kpiKey }) => {
    const isMax = type === 'max';
    const kpiConfig = kpiOptions.find(k => k.value === kpiKey) || {};
    const mainColor = kpiConfig.color || '#6b7280';
    
    // Create lighter versions for gradient
    const lightColor = mainColor + '15';
    const mediumColor = mainColor + '25';
    
    return (
        <div style={{
            background: `linear-gradient(135deg, ${lightColor} 0%, ${mediumColor} 100%)`,
            border: `1px solid ${mainColor}30`,
            borderRadius: '6px',
            overflow: 'hidden',
            transition: 'all 0.2s',
            position: 'relative'
        }}
        onMouseEnter={e => {
            e.currentTarget.style.borderColor = mainColor;
            e.currentTarget.style.transform = 'translateY(-1px)';
            e.currentTarget.style.boxShadow = `0 4px 12px ${mainColor}30`;
        }}
        onMouseLeave={e => {
            e.currentTarget.style.borderColor = `${mainColor}30`;
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 'none';
        }}>
            {/* Accent bar */}
            <div style={{ height: '2px', background: mainColor }}></div>
            
            <div style={{ padding: '8px 10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        {Icon && (
                            <div style={{ 
                                width: '22px', 
                                height: '22px', 
                                background: `${mainColor}20`,
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <Icon size={12} style={{ color: mainColor }} />
                            </div>
                        )}
                        <span style={{ fontSize: '9px', fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</span>
                    </div>
                    {isMax ? <ArrowUp size={10} style={{ color: '#059669' }} /> : <ArrowDown size={10} style={{ color: '#2563eb' }} />}
                </div>
                
                <div style={{ marginBottom: '4px' }}>
                    <span style={{ fontSize: '18px', fontWeight: '700', color: '#111827' }}>{formatNum(value, 2, '-')}</span>
                    <span style={{ fontSize: '10px', fontWeight: '600', color: '#6b7280', marginLeft: '3px' }}>{unit}</span>
                </div>
                
                {date && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Calendar size={8} style={{ color: '#9ca3af' }} />
                        <span style={{ fontSize: '8px', fontWeight: '600', color: '#9ca3af' }}>{date}</span>
                    </div>
                )}
            </div>
        </div>
    );
};

// Ultra Compact Unit Section
const UnitSection = ({ unitName, monthData, yearData }) => {
    const isUnit1 = unitName === 'Unit-1';
    
    return (
        <div style={{
            background: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            overflow: 'hidden'
        }}>
            <div style={{
                background: isUnit1 
                    ? 'linear-gradient(90deg, #f97316 0%, #ea580c 100%)'
                    : 'linear-gradient(90deg, #4b5563 0%, #374151 100%)',
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
            }}>
                <div style={{ 
                    width: '26px', 
                    height: '26px', 
                    background: 'rgba(255,255,255,0.2)',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}>
                    <Zap size={14} style={{ color: '#fff' }} />
                </div>
                <div>
                    <h3 style={{ fontSize: '12px', fontWeight: '700', color: '#fff', margin: 0, lineHeight: 1 }}>{unitName}</h3>
                    <p style={{ fontSize: '9px', fontWeight: '500', color: 'rgba(255,255,255,0.85)', margin: 0, lineHeight: 1, marginTop: '2px' }}>Performance Metrics</p>
                </div>
            </div>
            
            <div style={{ padding: '10px' }}>
                {/* Monthly */}
                <div style={{ marginBottom: '8px' }}>
                    <div style={{ fontSize: '9px', fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', marginBottom: '6px', paddingLeft: '2px', letterSpacing: '0.3px' }}>Monthly Best</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                        <MetricCard label="PLF" value={monthData.plf.value} date={monthData.plf.date} unit="%" type="max" icon={Gauge} kpiKey="plf_percent" />
                        <MetricCard label="Aux" value={monthData.aux.value} date={monthData.aux.date} unit="%" type="min" icon={Percent} kpiKey="aux_power_percent" />
                        <MetricCard label="HR" value={monthData.heatRate.value} date={monthData.heatRate.date} unit="kcal/kWh" type="min" icon={Flame} kpiKey="heat_rate" />
                    </div>
                </div>
                
                {/* Yearly */}
                <div>
                    <div style={{ fontSize: '9px', fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', marginBottom: '6px', paddingLeft: '2px', letterSpacing: '0.3px' }}>Yearly Best</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                        <MetricCard label="PLF" value={yearData.plf.value} date={yearData.plf.date} unit="%" type="max" icon={Gauge} kpiKey="plf_percent" />
                        <MetricCard label="Aux" value={yearData.aux.value} date={yearData.aux.date} unit="%" type="min" icon={Percent} kpiKey="aux_power_percent" />
                        <MetricCard label="HR" value={yearData.heatRate.value} date={yearData.heatRate.date} unit="kcal/kWh" type="min" icon={Flame} kpiKey="heat_rate" />
                    </div>
                </div>
            </div>
        </div>
    );
};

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
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '30px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ position: 'relative', width: '32px', height: '32px', margin: '0 auto 10px' }}>
                        <div style={{ position: 'absolute', inset: 0, border: '2px solid #e5e7eb', borderRadius: '50%' }}></div>
                        <div style={{ position: 'absolute', inset: 0, border: '2px solid #f97316', borderRadius: '50%', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }}></div>
                    </div>
                    <p style={{ fontSize: '11px', fontWeight: '600', color: '#6b7280', margin: 0 }}>Loading Performance Data</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ padding: '12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '28px', height: '28px', background: '#fee2e2', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <TrendingDown size={14} style={{ color: '#dc2626' }} />
                    </div>
                    <div>
                        <p style={{ fontSize: '11px', fontWeight: '700', color: '#7f1d1d', margin: '0 0 1px 0' }}>Error Loading Data</p>
                        <p style={{ fontSize: '9px', color: '#dc2626', margin: 0 }}>{error}</p>
                    </div>
                </div>
            </div>
        );
    }
    
    if (!summaryData) return null;

    return (
        <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <UnitSection unitName="Unit-1" monthData={summaryData.month.unit1} yearData={summaryData.year.unit1} />
                <UnitSection unitName="Unit-2" monthData={summaryData.month.unit2} yearData={summaryData.year.unit2} />
            </div>

            {/* Overall Summary */}
            <div style={{
                background: '#fff',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                overflow: 'hidden'
            }}>
                <div style={{
                    background: 'linear-gradient(90deg, #1f2937 0%, #111827 100%)',
                    padding: '8px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                }}>
                    <div style={{ 
                        width: '26px', 
                        height: '26px', 
                        background: 'rgba(255,255,255,0.15)',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}>
                        <Target size={14} style={{ color: '#fff' }} />
                    </div>
                    <div>
                        <h3 style={{ fontSize: '12px', fontWeight: '700', color: '#fff', margin: 0, lineHeight: 1 }}>Overall Best Performance</h3>
                        <p style={{ fontSize: '9px', fontWeight: '500', color: 'rgba(255,255,255,0.85)', margin: 0, lineHeight: 1, marginTop: '2px' }}>Combined achievements across both units</p>
                    </div>
                </div>
                
                <div style={{ padding: '10px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                        {[
                            {
                                label: 'Month PLF',
                                value: Math.max(summaryData.month.unit1.plf.value || 0, summaryData.month.unit2.plf.value || 0),
                                unit: '%',
                                icon: Gauge,
                                color: '#059669'
                            },
                            {
                                label: 'Year PLF',
                                value: Math.max(summaryData.year.unit1.plf.value || 0, summaryData.year.unit2.plf.value || 0),
                                unit: '%',
                                icon: Gauge,
                                color: '#047857'
                            },
                            {
                                label: 'Month HR',
                                value: Math.min(summaryData.month.unit1.heatRate.value || Infinity, summaryData.month.unit2.heatRate.value || Infinity),
                                unit: 'kcal/kWh',
                                icon: Flame,
                                color: '#2563eb'
                            },
                            {
                                label: 'Year HR',
                                value: Math.min(summaryData.year.unit1.heatRate.value || Infinity, summaryData.year.unit2.heatRate.value || Infinity),
                                unit: 'kcal/kWh',
                                icon: Flame,
                                color: '#1d4ed8'
                            }
                        ].map((item, idx) => (
                            <div key={idx} style={{
                                background: `linear-gradient(135deg, ${item.color}10 0%, ${item.color}20 100%)`,
                                border: `1px solid ${item.color}30`,
                                borderRadius: '6px',
                                padding: '8px',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={e => {
                                e.currentTarget.style.borderColor = item.color;
                                e.currentTarget.style.transform = 'translateY(-1px)';
                            }}
                            onMouseLeave={e => {
                                e.currentTarget.style.borderColor = `${item.color}30`;
                                e.currentTarget.style.transform = 'translateY(0)';
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                                    <div style={{ 
                                        width: '20px', 
                                        height: '20px', 
                                        background: `${item.color}20`,
                                        borderRadius: '3px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        <item.icon size={11} style={{ color: item.color }} />
                                    </div>
                                    <span style={{ fontSize: '9px', fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.2px' }}>{item.label}</span>
                                </div>
                                <div>
                                    <span style={{ fontSize: '16px', fontWeight: '700', color: '#111827' }}>{item.value.toFixed(2)}</span>
                                    <span style={{ fontSize: '9px', fontWeight: '600', color: '#6b7280', marginLeft: '3px' }}>{item.unit}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

const corporateSelectStyles = {
    control: (base, state) => ({ 
        ...base, 
        minHeight: '32px',
        borderColor: state.isFocused ? '#f97316' : '#d1d5db',
        borderWidth: '1px',
        borderRadius: '5px',
        fontSize: '11px',
        fontWeight: '600',
        boxShadow: state.isFocused ? '0 0 0 2px rgba(249, 115, 22, 0.1)' : 'none',
        '&:hover': { borderColor: '#f97316' },
        transition: 'all 0.2s'
    }),
    valueContainer: (base) => ({ ...base, padding: '2px 6px' }),
    input: (base) => ({ ...base, margin: '0', padding: '0' }),
    option: (base, state) => ({
        ...base,
        backgroundColor: state.isSelected ? '#f97316' : state.isFocused ? '#ffedd5' : 'white',
        color: state.isSelected ? 'white' : '#111827',
        fontWeight: '600',
        fontSize: '11px',
        padding: '6px 8px',
        cursor: 'pointer',
    }),
    multiValue: (base) => ({
        ...base,
        backgroundColor: '#fff7ed',
        borderRadius: '3px',
        border: '1px solid #fed7aa'
    }),
    multiValueLabel: (base) => ({
        ...base,
        color: '#9a3412',
        fontWeight: '700',
        fontSize: '10px',
        padding: '2px 4px'
    }),
    multiValueRemove: (base) => ({
        ...base,
        color: '#c2410c',
        '&:hover': { backgroundColor: '#fb923c', color: 'white' },
    }),
    singleValue: (base) => ({
        ...base,
        fontWeight: '600',
        fontSize: '11px'
    }),
    placeholder: (base) => ({
        ...base,
        fontSize: '11px',
        fontWeight: '500'
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: '32px'
    }),
};

export default function KpiChartsPage({ auth }) {
    const today = new Date();
    const [startDate, setStartDate] = useState(format(subDays(today, 30), 'yyyy-MM-dd'));
    const [endDate, setEndDate] = useState(format(today, 'yyyy-MM-dd'));
    
    const [selectedKPIs, setSelectedKPIs] = useState(defaultKpis);
    const [chartType, setChartType] = useState(chartTypeOptions[0]); 
    const [selectedUnit, setSelectedUnit] = useState(unitFilterOptions[0]);

    const [chartReports, setChartReports] = useState([]);
    const [chartData, setChartData] = useState({ labels: [], datasets: [] });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const API_URL = "http://localhost:8080/api";
    const headers = { Authorization: auth };

    const fetchChartData = async (start, end, kpis, unit) => {
        if (!start || !end || kpis.length === 0) {
            setChartData({ labels: [], datasets: [] });
            setChartReports([]); 
            return;
        }
        setLoading(true);
        setError('');

        const kpiValues = kpis.map(kpi => kpi.value).join(',');
        const units = unit.value === 'Station' ? 'Unit-1,Unit-2' : unit.value;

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
                setChartData({ labels: [], datasets: [] });
                setError('No data found for the selected criteria.');
                return;
            }

            reports.sort((a, b) => new Date(a.report_date) - new Date(b.report_date));
            
            const allDates = [...new Set(reports.map(r => r.report_date))];
            allDates.sort(); 
            const sortedLabels = allDates.map(dateStr => format(parseISO(dateStr), 'MMM d'));

            if (unit.value === 'Station') {
                const datasets = [];
                
                kpis.forEach((kpi, index) => {
                    const colorIndex = index % chartColors.length;
                    const color = chartColors[colorIndex];
                    
                    const aggregatedData = allDates.map(date => {
                        const unit1Report = reports.find(r => r.report_date === date && r.unit === 'Unit-1');
                        const unit2Report = reports.find(r => r.report_date === date && r.unit === 'Unit-2');
                        
                        const val1 = unit1Report ? unit1Report[kpi.value] : null;
                        const val2 = unit2Report ? unit2Report[kpi.value] : null;
                        
                        if (val1 !== null && val2 !== null) {
                            return val1 + val2;
                        } else if (val1 !== null) {
                            return val1;
                        } else if (val2 !== null) {
                            return val2;
                        }
                        return null;
                    });

                    if (chartType.value === 'bar') {
                        datasets.push({
                            label: kpi.label, 
                            data: aggregatedData, 
                            backgroundColor: `${color}DD`, 
                            borderColor: color, 
                            borderWidth: 0,
                            borderRadius: 3,
                        });
                    } else {
                        datasets.push({
                            label: kpi.label, 
                            data: aggregatedData, 
                            borderColor: color, 
                            backgroundColor: `${color}20`,
                            borderWidth: 2,
                            tension: 0.3,
                            fill: true,
                            pointRadius: 2,
                            pointHoverRadius: 4,
                            pointBackgroundColor: color,
                            pointBorderColor: '#fff',
                            pointBorderWidth: 1.5,
                        });
                    }
                });

                setChartData({ labels: sortedLabels, datasets });
            } else {
                const unitReports = reports.filter(r => r.unit === unit.value);
                const datasets = [];
                
                kpis.forEach((kpi, index) => {
                    const colorIndex = index % chartColors.length;
                    const color = chartColors[colorIndex];
                    
                    const dataPoints = allDates.map(date => {
                        const report = unitReports.find(r => r.report_date === date);
                        return report ? report[kpi.value] : null;
                    });

                    if (chartType.value === 'bar') {
                        datasets.push({
                            label: kpi.label, 
                            data: dataPoints, 
                            backgroundColor: `${color}DD`, 
                            borderColor: color, 
                            borderWidth: 0,
                            borderRadius: 3,
                        });
                    } else {
                        datasets.push({
                            label: kpi.label, 
                            data: dataPoints, 
                            borderColor: color, 
                            backgroundColor: `${color}20`,
                            borderWidth: 2,
                            tension: 0.3,
                            fill: true,
                            pointRadius: 2,
                            pointHoverRadius: 4,
                            pointBackgroundColor: color,
                            pointBorderColor: '#fff',
                            pointBorderWidth: 1.5,
                        });
                    }
                });

                setChartData({ labels: sortedLabels, datasets });
            }

        } catch (err) {
            setError(`Failed to fetch chart data. ${err.response?.data?.detail || err.message}`);
            setChartData({ labels: [], datasets: [] });
            setChartReports([]); 
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (startDate && endDate && selectedKPIs.length > 0) {
            fetchChartData(startDate, endDate, selectedKPIs, selectedUnit);
        }
    }, [startDate, endDate, selectedKPIs, selectedUnit, chartType]);

    const getEChartsTrendOption = (data) => {
        if (!data || data.labels.length === 0) return {};
    const series = data.datasets.map(dataset => ({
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
                    { offset: 0, color: dataset.borderColor + '25' },
                    { offset: 1, color: dataset.borderColor + '05' }
                ]
            }
        },
        color: dataset.borderColor,
        symbol: 'circle',
        symbolSize: 4,
        itemStyle: {
            borderWidth: 1.5,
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
            axisPointer: { type: 'cross', lineStyle: { type: 'dashed', width: 1 } },
            backgroundColor: 'rgba(255, 255, 255, 0.96)',
            borderColor: '#e5e7eb',
            borderWidth: 1,
            textStyle: { color: '#111827', fontSize: 10, fontWeight: '600' },
            padding: 8,
        },
        legend: { 
            bottom: 5, 
            data: data.datasets.map(d => d.label),
            textStyle: { fontSize: 10, fontWeight: '600' },
            itemGap: 12,
            itemWidth: 20,
            itemHeight: 10,
        },
        grid: { 
            left: '2%', 
            right: '2%', 
            bottom: '11%', 
            top: '2%',
            containLabel: true,
        },
        xAxis: { 
            type: 'category', 
            boundaryGap: false, 
            data: data.labels,
            axisLine: { lineStyle: { color: '#e5e7eb' } },
            axisLabel: { color: '#6b7280', fontSize: 9, fontWeight: '500' },
            splitLine: { show: false }
        },
        yAxis: { 
            type: 'value', 
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: { color: '#6b7280', fontSize: 9, fontWeight: '500' },
            splitLine: { lineStyle: { type: 'dashed', color: '#f3f4f6' } }
        },
        series: series,
        dataZoom: [
            { type: 'inside', start: 0, end: 100 }, 
            { 
                start: 0, 
                end: 100,
                height: 16,
                bottom: 32,
                borderColor: '#e5e7eb',
                fillerColor: 'rgba(249, 115, 22, 0.08)',
                handleStyle: { color: '#f97316', borderColor: '#f97316' },
                textStyle: { color: '#6b7280', fontSize: 8, fontWeight: '500' }
            }
        ],
    };
};

const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: 'top',
            labels: {
                font: { size: 10, weight: '600' },
                color: '#111827',
                padding: 8,
                usePointStyle: true,
                boxWidth: 6,
                boxHeight: 6,
            }
        },
        title: {
            display: false,
        },
        tooltip: {
            backgroundColor: 'rgba(255, 255, 255, 0.96)',
            titleColor: '#111827',
            bodyColor: '#374151',
            borderColor: '#e5e7eb',
            borderWidth: 1,
            padding: 8,
            bodyFont: { size: 10, weight: '600' },
            titleFont: { size: 11, weight: '700' },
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
            ticks: { font: { size: 9, weight: '500' }, color: '#6b7280' },
        },
        y: {
            beginAtZero: true,
            grid: { color: '#f3f4f6', drawBorder: false },
            ticks: { font: { size: 9, weight: '500' }, color: '#6b7280' },
        }
    },
    interaction: { mode: 'index', intersect: false },
};

return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6', padding: '16px' }}>
        <style>{`
            @keyframes spin {
                to { transform: rotate(360deg); }
            }
        `}</style>
        
        {/* Performance Highlights */}
        <div style={{ marginBottom: '16px' }}>
            <div style={{
                background: 'linear-gradient(90deg, #f97316 0%, #ea580c 100%)',
                borderRadius: '8px',
                padding: '10px 14px',
                marginBottom: '12px',
                boxShadow: '0 2px 6px rgba(249, 115, 22, 0.15)'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ 
                        width: '32px', 
                        height: '32px', 
                        background: 'rgba(255,255,255,0.2)',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}>
                        <Activity size={18} style={{ color: '#fff' }} />
                    </div>
                    <div>
                        <h2 style={{ fontSize: '14px', fontWeight: '700', color: '#fff', margin: 0, lineHeight: 1 }}>Performance Highlights</h2>
                        <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.9)', fontWeight: '500', margin: 0, lineHeight: 1, marginTop: '3px' }}>Best achievements - Monthly & Yearly comparison</p>
                    </div>
                </div>
            </div>
            <PerformanceHighlights auth={auth} />
        </div>

        {/* Charts Section */}
        <div>
            <div style={{
                background: 'linear-gradient(90deg, #1f2937 0%, #111827 100%)',
                borderRadius: '8px',
                padding: '10px 14px',
                marginBottom: '12px',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.1)'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ 
                        width: '32px', 
                        height: '32px', 
                        background: 'rgba(255,255,255,0.1)',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}>
                        <BarChart3 size={18} style={{ color: '#fff' }} />
                    </div>
                    <div>
                        <h2 style={{ fontSize: '14px', fontWeight: '700', color: '#fff', margin: 0, lineHeight: 1 }}>Charts Analysis</h2>
                        <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.9)', fontWeight: '500', margin: 0, lineHeight: 1, marginTop: '3px' }}>Detailed performance trends and comparisons</p>
                    </div>
                </div>
            </div>

            {/* Ultra Compact Controls */}
            <div style={{
                background: '#fff',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                padding: '10px',
                marginBottom: '12px'
            }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '8px', alignItems: 'end' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '9px', fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: '4px' }}>Start Date</label>
                        <input 
                            type="date"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                            style={{
                                width: '100%',
                                border: '1px solid #d1d5db',
                                borderRadius: '5px',
                                padding: '6px 8px',
                                fontSize: '11px',
                                fontWeight: '600',
                                outline: 'none'
                            }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '9px', fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: '4px' }}>End Date</label>
                        <input 
                            type="date"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                            style={{
                                width: '100%',
                                border: '1px solid #d1d5db',
                                borderRadius: '5px',
                                padding: '6px 8px',
                                fontSize: '11px',
                                fontWeight: '600',
                                outline: 'none'
                            }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '9px', fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: '4px' }}>Unit Filter</label>
                        <Select
                            options={unitFilterOptions}
                            value={selectedUnit}
                            onChange={setSelectedUnit}
                            styles={corporateSelectStyles}
                            placeholder="Select unit..."
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '9px', fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: '4px' }}>Chart Type</label>
                        <Select
                            options={chartTypeOptions}
                            value={chartType}
                            onChange={setChartType}
                            styles={corporateSelectStyles}
                            placeholder="Select type..."
                        />
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
                        <label style={{ display: 'block', fontSize: '9px', fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: '4px' }}>Select KPIs</label>
                        <Select
                            options={kpiOptions}
                            value={selectedKPIs}
                            onChange={setSelectedKPIs}
                            isMulti
                            styles={corporateSelectStyles}
                            placeholder="Choose KPIs..."
                        />
                    </div>
                </div>
            </div>

            {loading && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ position: 'relative', width: '32px', height: '32px', margin: '0 auto 10px' }}>
                            <div style={{ position: 'absolute', inset: 0, border: '2px solid #e5e7eb', borderRadius: '50%' }}></div>
                            <div style={{ position: 'absolute', inset: 0, border: '2px solid #f97316', borderRadius: '50%', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }}></div>
                        </div>
                        <p style={{ fontSize: '11px', fontWeight: '600', color: '#6b7280', margin: 0 }}>Loading chart data...</p>
                    </div>
                </div>
            )}
            
            {error && (
                <div style={{ padding: '12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '28px', height: '28px', background: '#fee2e2', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <TrendingDown size={14} style={{ color: '#dc2626' }} />
                        </div>
                        <div>
                            <p style={{ fontSize: '11px', fontWeight: '700', color: '#7f1d1d', margin: '0 0 1px 0' }}>Error Loading Chart</p>
                            <p style={{ fontSize: '9px', color: '#dc2626', margin: 0 }}>{error}</p>
                        </div>
                    </div>
                </div>
            )}

            {!loading && !error && selectedKPIs.length > 0 && (
                <div style={{
                    background: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    overflow: 'hidden'
                }}>
                    <div style={{
                        background: selectedUnit.value === 'Unit-1' 
                            ? 'linear-gradient(90deg, #f97316 0%, #ea580c 100%)'
                            : selectedUnit.value === 'Unit-2'
                            ? 'linear-gradient(90deg, #4b5563 0%, #374151 100%)'
                            : 'linear-gradient(90deg, #059669 0%, #047857 100%)',
                        padding: '8px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ 
                                width: '26px', 
                                height: '26px', 
                                background: 'rgba(255,255,255,0.2)',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                {chartType.value === 'bar' ? <BarChart3 size={14} style={{ color: '#fff' }} /> : <LineChart size={14} style={{ color: '#fff' }} />}
                            </div>
                            <div>
                                <h3 style={{ fontSize: '12px', fontWeight: '700', color: '#fff', margin: 0, lineHeight: 1 }}>
                                    {selectedUnit.value} - {chartType.label}
                                </h3>
                                <p style={{ fontSize: '9px', fontWeight: '500', color: 'rgba(255,255,255,0.85)', margin: 0, lineHeight: 1, marginTop: '2px' }}>
                                    {format(parseISO(startDate), 'MMM d, yyyy')} to {format(parseISO(endDate), 'MMM d, yyyy')}
                                </p>
                            </div>
                        </div>
                        <div style={{ fontSize: '9px', fontWeight: '600', color: 'rgba(255,255,255,0.9)', background: 'rgba(255,255,255,0.15)', padding: '3px 8px', borderRadius: '3px' }}>
                            {selectedKPIs.length} KPI{selectedKPIs.length > 1 ? 's' : ''} Selected
                        </div>
                    </div>
                    <div style={{ padding: '10px' }}>
                        <div style={{ height: '350px' }}>
                            {chartData.datasets.length > 0 ? (
                                chartType.value === 'bar' ? (
                                    <Bar options={barOptions} data={chartData} />
                                ) : (
                                    <ReactECharts
                                        option={getEChartsTrendOption(chartData)}
                                        style={{ height: '100%', width: '100%' }}
                                    />
                                )
                            ) : (
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#9ca3af', fontWeight: '600', fontSize: '11px' }}>No data available</div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    </div>
);
}