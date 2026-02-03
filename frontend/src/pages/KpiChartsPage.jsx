import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Select from 'react-select';
import { Bar, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend
} from 'chart.js';
import { format, subDays, parseISO, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns';
import {
  TrendingUp, TrendingDown, Zap, Activity, BarChart3, LineChart, Calendar
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend);

const kpiOptions = [
    { value: 'generation_mu', label: 'Generation', unit: 'MU' },
    { value: 'plf_percent', label: 'PLF', unit: '%' },
    { value: 'running_hour', label: 'Running Hour', unit: 'Hr' },
    { value: 'plant_availability_percent', label: 'Plant Availability', unit: '%' },
    { value: 'coal_consumption_t', label: 'Coal Consumption', unit: 'T' },
    { value: 'sp_coal_consumption_kg_kwh', label: 'Sp. Coal', unit: 'kg/kWh' },
    { value: 'heat_rate', label: 'Heat Rate', unit: 'kcal/kWh' },
    { value: 'aux_power_percent', label: 'Aux. Power', unit: '%' },
];

const chartTypeOptions = [
    { value: 'bar', label: 'Bar Chart' },
    { value: 'line', label: 'Line Chart' }
];

const unitFilterOptions = [
    { value: 'Unit-1', label: 'Unit-1' },
    { value: 'Unit-2', label: 'Unit-2' },
    { value: 'Station', label: 'Station (Combined)' }
];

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
        date: bestDate ? format(parseISO(bestDate), 'dd MMM') : null
    };
};

// Clean Metric Card with Larger Values
const MetricCard = ({ label, value, date, unit, type = 'max' }) => {
    const isMax = type === 'max';
    
    return (
        <div style={{
            background: '#ffffff',
            border: '1px solid #e0e0e0',
            borderRadius: '4px',
            padding: '16px',
            position: 'relative',
            transition: 'all 0.2s ease',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)'
        }}
        onMouseEnter={e => {
            e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.12)';
            e.currentTarget.style.transform = 'translateY(-2px)';
        }}
        onMouseLeave={e => {
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)';
            e.currentTarget.style.transform = 'translateY(0)';
        }}>
            {/* Top Label */}
            <div style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ 
                        fontSize: '11px', 
                        fontWeight: '600', 
                        color: '#757575',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                    }}>
                        {label}
                    </span>
                    {isMax ? (
                        <TrendingUp size={14} style={{ color: '#4caf50' }} />
                    ) : (
                        <TrendingDown size={14} style={{ color: '#2196f3' }} />
                    )}
                </div>
            </div>
            
            {/* Large Value */}
            <div style={{ marginBottom: '8px' }}>
                <span style={{ 
                    fontSize: '32px', 
                    fontWeight: '600', 
                    color: '#212121',
                    lineHeight: '1'
                }}>
                    {formatNum(value, 2, '-')}
                </span>
                <span style={{ 
                    fontSize: '14px', 
                    fontWeight: '500', 
                    color: '#757575',
                    marginLeft: '6px'
                }}>
                    {unit}
                </span>
            </div>
            
            {/* Date */}
            {date && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={12} style={{ color: '#9e9e9e' }} />
                    <span style={{ fontSize: '10px', fontWeight: '500', color: '#9e9e9e' }}>
                        {date}
                    </span>
                </div>
            )}
        </div>
    );
};

// Unit Section Header
const UnitSection = ({ unitName, monthData, yearData }) => {
    const isUnit1 = unitName === 'Unit-1';
    
    return (
        <div style={{
            background: '#ffffff',
            border: '1px solid #e0e0e0',
            borderRadius: '4px',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)'
        }}>
            {/* Header */}
            <div style={{
                background: isUnit1 ? '#ff6f00' : '#616161',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
            }}>
                <Zap size={20} style={{ color: '#ffffff' }} />
                <div>
                    <h3 style={{ 
                        fontSize: '14px', 
                        fontWeight: '600', 
                        color: '#ffffff', 
                        margin: 0,
                        letterSpacing: '0.3px'
                    }}>
                        {unitName}
                    </h3>
                </div>
            </div>
            
            <div style={{ padding: '16px' }}>
                {/* Monthly */}
                <div style={{ marginBottom: '20px' }}>
                    <div style={{ 
                        fontSize: '11px', 
                        fontWeight: '600', 
                        color: '#757575',
                        textTransform: 'uppercase',
                        marginBottom: '12px',
                        letterSpacing: '0.5px'
                    }}>
                        Monthly Best
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                        <MetricCard label="PLF" value={monthData.plf.value} date={monthData.plf.date} unit="%" type="max" />
                        <MetricCard label="Aux Power" value={monthData.aux.value} date={monthData.aux.date} unit="%" type="min" />
                        <MetricCard label="Heat Rate" value={monthData.heatRate.value} date={monthData.heatRate.date} unit="kcal/kWh" type="min" />
                    </div>
                </div>
                
                {/* Yearly */}
                <div>
                    <div style={{ 
                        fontSize: '11px', 
                        fontWeight: '600', 
                        color: '#757575',
                        textTransform: 'uppercase',
                        marginBottom: '12px',
                        letterSpacing: '0.5px'
                    }}>
                        Yearly Best
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                        <MetricCard label="PLF" value={yearData.plf.value} date={yearData.plf.date} unit="%" type="max" />
                        <MetricCard label="Aux Power" value={yearData.aux.value} date={yearData.aux.date} unit="%" type="min" />
                        <MetricCard label="Heat Rate" value={yearData.heatRate.value} date={yearData.heatRate.date} unit="kcal/kWh" type="min" />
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
            <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                padding: '40px',
                background: '#ffffff',
                border: '1px solid #e0e0e0',
                borderRadius: '4px'
            }}>
                <div style={{ textAlign: 'center' }}>
                    <div className="spinner" style={{ 
                        width: '40px', 
                        height: '40px', 
                        border: '3px solid #e0e0e0',
                        borderTop: '3px solid #ff6f00',
                        borderRadius: '50%',
                        margin: '0 auto 12px',
                        animation: 'spin 0.8s linear infinite'
                    }}></div>
                    <p style={{ fontSize: '12px', fontWeight: '500', color: '#757575', margin: 0 }}>
                        Loading Performance Data
                    </p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ 
                padding: '16px', 
                background: '#ffebee', 
                border: '1px solid #ef5350',
                borderRadius: '4px'
            }}>
                <p style={{ fontSize: '12px', fontWeight: '500', color: '#c62828', margin: 0 }}>
                    {error}
                </p>
            </div>
        );
    }
    
    if (!summaryData) return null;

    return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <UnitSection unitName="Unit-1" monthData={summaryData.month.unit1} yearData={summaryData.year.unit1} />
            <UnitSection unitName="Unit-2" monthData={summaryData.month.unit2} yearData={summaryData.year.unit2} />
        </div>
    );
};

const selectStyles = {
    control: (base, state) => ({ 
        ...base, 
        minHeight: '36px',
        borderColor: state.isFocused ? '#ff6f00' : '#e0e0e0',
        borderRadius: '4px',
        fontSize: '13px',
        fontWeight: '500',
        boxShadow: state.isFocused ? '0 0 0 2px rgba(255, 111, 0, 0.1)' : 'none',
        '&:hover': { borderColor: '#ff6f00' }
    }),
    option: (base, state) => ({
        ...base,
        backgroundColor: state.isSelected ? '#ff6f00' : state.isFocused ? '#fff3e0' : 'white',
        color: state.isSelected ? 'white' : '#212121',
        fontWeight: '500',
        fontSize: '13px',
        padding: '8px 12px'
    }),
    multiValue: (base) => ({
        ...base,
        backgroundColor: '#fff3e0',
        borderRadius: '3px'
    }),
    multiValueLabel: (base) => ({
        ...base,
        color: '#e65100',
        fontWeight: '600',
        fontSize: '12px'
    }),
    multiValueRemove: (base) => ({
        ...base,
        color: '#ff6f00',
        '&:hover': { backgroundColor: '#ff6f00', color: 'white' }
    })
};

export default function KpiChartsPage({ auth }) {
    const today = new Date();
    const [startDate, setStartDate] = useState(format(subDays(today, 30), 'yyyy-MM-dd'));
    const [endDate, setEndDate] = useState(format(today, 'yyyy-MM-dd'));
    
    const [selectedKPIs, setSelectedKPIs] = useState(defaultKpis);
    const [chartType, setChartType] = useState(chartTypeOptions[0]); 
    const [selectedUnit, setSelectedUnit] = useState(unitFilterOptions[0]);

    const [chartData, setChartData] = useState({ labels: [], datasets: [] });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const API_URL = "http://localhost:8080/api";
    const headers = { Authorization: auth };

    const fetchChartData = async (start, end, kpis, unit) => {
        if (!start || !end || kpis.length === 0) {
            setChartData({ labels: [], datasets: [] });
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

            if (!reports || reports.length === 0) {
                setChartData({ labels: [], datasets: [] });
                setError('No data found for the selected criteria.');
                return;
            }

            reports.sort((a, b) => new Date(a.report_date) - new Date(b.report_date));
            
            const allDates = [...new Set(reports.map(r => r.report_date))];
            allDates.sort(); 
            const sortedLabels = allDates.map(dateStr => format(parseISO(dateStr), 'dd MMM'));

            const colors = ['#ff6f00', '#616161', '#2196f3', '#4caf50', '#9c27b0', '#f44336'];

            if (unit.value === 'Station') {
                const datasets = [];
                
                kpis.forEach((kpi, index) => {
                    const color = colors[index % colors.length];
                    
                    const aggregatedData = allDates.map(date => {
                        const unit1Report = reports.find(r => r.report_date === date && r.unit === 'Unit-1');
                        const unit2Report = reports.find(r => r.report_date === date && r.unit === 'Unit-2');
                        
                        const val1 = unit1Report ? unit1Report[kpi.value] : null;
                        const val2 = unit2Report ? unit2Report[kpi.value] : null;
                        
                        if (val1 !== null && val2 !== null) return val1 + val2;
                        else if (val1 !== null) return val1;
                        else if (val2 !== null) return val2;
                        return null;
                    });

                    datasets.push({
                        label: kpi.label, 
                        data: aggregatedData, 
                        backgroundColor: color + 'DD',
                        borderColor: color,
                        borderWidth: 2,
                        borderRadius: 4,
                        tension: 0.4,
                        fill: chartType.value === 'line',
                        pointRadius: 3,
                        pointHoverRadius: 5,
                        pointBackgroundColor: color,
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointHoverBorderWidth: 2
                    });
                });

                setChartData({ labels: sortedLabels, datasets });
            } else {
                const unitReports = reports.filter(r => r.unit === unit.value);
                const datasets = [];
                
                kpis.forEach((kpi, index) => {
                    const color = colors[index % colors.length];
                    
                    const dataPoints = allDates.map(date => {
                        const report = unitReports.find(r => r.report_date === date);
                        return report ? report[kpi.value] : null;
                    });

                    datasets.push({
                        label: kpi.label, 
                        data: dataPoints, 
                        backgroundColor: color + 'DD',
                        borderColor: color,
                        borderWidth: 2,
                        borderRadius: 4,
                        tension: 0.4,
                        fill: chartType.value === 'line',
                        pointRadius: 3,
                        pointHoverRadius: 5,
                        pointBackgroundColor: color,
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointHoverBorderWidth: 2
                    });
                });

                setChartData({ labels: sortedLabels, datasets });
            }

        } catch (err) {
            setError(`Failed to fetch chart data. ${err.response?.data?.detail || err.message}`);
            setChartData({ labels: [], datasets: [] });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (startDate && endDate && selectedKPIs.length > 0) {
            fetchChartData(startDate, endDate, selectedKPIs, selectedUnit);
        }
    }, [startDate, endDate, selectedKPIs, selectedUnit, chartType]);

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index',
            intersect: false
        },
        plugins: {
            legend: {
                position: 'top',
                labels: {
                    font: { size: 12, weight: '600' },
                    color: '#212121',
                    padding: 12,
                    usePointStyle: true,
                    boxWidth: 8,
                    boxHeight: 8
                }
            },
            tooltip: {
                backgroundColor: 'rgba(33, 33, 33, 0.95)',
                titleColor: '#ffffff',
                bodyColor: '#ffffff',
                borderColor: '#616161',
                borderWidth: 1,
                padding: 12,
                bodyFont: { size: 12, weight: '500' },
                titleFont: { size: 13, weight: '600' },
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
                grid: { display: false, drawBorder: false },
                ticks: { 
                    font: { size: 11, weight: '500' }, 
                    color: '#757575' 
                }
            },
            y: {
                beginAtZero: true,
                grid: { 
                    color: '#f5f5f5',
                    drawBorder: false 
                },
                ticks: { 
                    font: { size: 11, weight: '500' }, 
                    color: '#757575' 
                }
            }
        }
    };

    return (
        <div style={{ minHeight: '100vh', background: '#fafafa', padding: '20px' }}>
            <style>{`
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            `}</style>
            
            {/* Performance Highlights */}
            <div style={{ marginBottom: '24px' }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    marginBottom: '16px'
                }}>
                    <Activity size={24} style={{ color: '#ff6f00' }} />
                    <h2 style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#212121', 
                        margin: 0,
                        letterSpacing: '0.3px'
                    }}>
                        Performance Highlights
                    </h2>
                </div>
                <PerformanceHighlights auth={auth} />
            </div>

            {/* Charts Section */}
            <div>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    marginBottom: '16px'
                }}>
                    <BarChart3 size={24} style={{ color: '#616161' }} />
                    <h2 style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#212121', 
                        margin: 0,
                        letterSpacing: '0.3px'
                    }}>
                        Trend Analysis
                    </h2>
                </div>

                {/* Controls */}
                <div style={{
                    background: '#ffffff',
                    border: '1px solid #e0e0e0',
                    borderRadius: '4px',
                    padding: '16px',
                    marginBottom: '20px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.08)'
                }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '16px', alignItems: 'end' }}>
                        <div>
                            <label style={{ 
                                display: 'block', 
                                fontSize: '11px', 
                                fontWeight: '600', 
                                color: '#757575',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                marginBottom: '6px'
                            }}>
                                Start Date
                            </label>
                            <input 
                                type="date"
                                value={startDate}
                                onChange={e => setStartDate(e.target.value)}
                                style={{
                                    width: '100%',
                                    border: '1px solid #e0e0e0',
                                    borderRadius: '4px',
                                    padding: '8px 12px',
                                    fontSize: '13px',
                                    fontWeight: '500',
                                    outline: 'none'
                                }}
                            />
                        </div>
                        <div>
                            <label style={{ 
                                display: 'block', 
                                fontSize: '11px', 
                                fontWeight: '600', 
                                color: '#757575',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                marginBottom: '6px'
                            }}>
                                End Date
                            </label>
                            <input 
                                type="date"
                                value={endDate}
                                onChange={e => setEndDate(e.target.value)}
                                style={{
                                    width: '100%',
                                    border: '1px solid #e0e0e0',
                                    borderRadius: '4px',
                                    padding: '8px 12px',
                                    fontSize: '13px',
                                    fontWeight: '500',
                                    outline: 'none'
                                }}
                            />
                        </div>
                        <div>
                            <label style={{ 
                                display: 'block', 
                                fontSize: '11px', 
                                fontWeight: '600', 
                                color: '#757575',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                marginBottom: '6px'
                            }}>
                                Unit Filter
                            </label>
                            <Select
                                options={unitFilterOptions}
                                value={selectedUnit}
                                onChange={setSelectedUnit}
                                styles={selectStyles}
                                placeholder="Select unit..."
                            />
                        </div>
                        <div>
                            <label style={{ 
                                display: 'block', 
                                fontSize: '11px', 
                                fontWeight: '600', 
                                color: '#757575',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                marginBottom: '6px'
                            }}>
                                Chart Type
                            </label>
                            <Select
                                options={chartTypeOptions}
                                value={chartType}
                                onChange={setChartType}
                                styles={selectStyles}
                                placeholder="Select type..."
                            />
                        </div>
                        <div style={{ gridColumn: 'span 2' }}>
                            <label style={{ 
                                display: 'block', 
                                fontSize: '11px', 
                                fontWeight: '600', 
                                color: '#757575',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                marginBottom: '6px'
                            }}>
                                Select KPIs
                            </label>
                            <Select
                                options={kpiOptions}
                                value={selectedKPIs}
                                onChange={setSelectedKPIs}
                                isMulti
                                styles={selectStyles}
                                placeholder="Choose KPIs..."
                            />
                        </div>
                    </div>
                </div>

                {loading && (
                    <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        padding: '60px',
                        background: '#ffffff',
                        border: '1px solid #e0e0e0',
                        borderRadius: '4px'
                    }}>
                        <div style={{ textAlign: 'center' }}>
                            <div className="spinner" style={{ 
                                width: '40px', 
                                height: '40px', 
                                border: '3px solid #e0e0e0',
                                borderTop: '3px solid #ff6f00',
                                borderRadius: '50%',
                                margin: '0 auto 12px',
                                animation: 'spin 0.8s linear infinite'
                            }}></div>
                            <p style={{ fontSize: '12px', fontWeight: '500', color: '#757575', margin: 0 }}>
                                Loading chart data...
                            </p>
                        </div>
                    </div>
                )}
                
                {error && (
                    <div style={{ 
                        padding: '16px', 
                        background: '#ffebee', 
                        border: '1px solid #ef5350',
                        borderRadius: '4px'
                    }}>
                        <p style={{ fontSize: '12px', fontWeight: '500', color: '#c62828', margin: 0 }}>
                            {error}
</p>
</div>
)}
            {!loading && !error && selectedKPIs.length > 0 && (
                <div style={{
                    background: '#ffffff',
                    border: '1px solid #e0e0e0',
                    borderRadius: '4px',
                    overflow: 'hidden',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.08)'
                }}>
                    <div style={{
                        background: selectedUnit.value === 'Unit-1' 
                            ? '#ff6f00'
                            : selectedUnit.value === 'Unit-2'
                            ? '#616161'
                            : '#2196f3',
                        padding: '12px 16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            {chartType.value === 'bar' ? (
                                <BarChart3 size={20} style={{ color: '#ffffff' }} />
                            ) : (
                                <LineChart size={20} style={{ color: '#ffffff' }} />
                            )}
                            <div>
                                <h3 style={{ 
                                    fontSize: '14px', 
                                    fontWeight: '600', 
                                    color: '#ffffff', 
                                    margin: 0,
                                    letterSpacing: '0.3px'
                                }}>
                                    {selectedUnit.value} - {chartType.label}
                                </h3>
                                <p style={{ 
                                    fontSize: '11px', 
                                    fontWeight: '500', 
                                    color: 'rgba(255,255,255,0.9)', 
                                    margin: 0,
                                    marginTop: '2px'
                                }}>
                                    {format(parseISO(startDate), 'dd MMM yyyy')} to {format(parseISO(endDate), 'dd MMM yyyy')}
                                </p>
                            </div>
                        </div>
                        <div style={{ 
                            fontSize: '11px', 
                            fontWeight: '600', 
                            color: '#ffffff',
                            background: 'rgba(255,255,255,0.2)',
                            padding: '4px 12px',
                            borderRadius: '3px'
                        }}>
                            {selectedKPIs.length} KPI{selectedKPIs.length > 1 ? 's' : ''}
                        </div>
                    </div>
                    <div style={{ padding: '20px' }}>
                        <div style={{ height: '400px' }}>
                            {chartData.datasets.length > 0 ? (
                                chartType.value === 'bar' ? (
                                    <Bar options={chartOptions} data={chartData} />
                                ) : (
                                    <Line options={chartOptions} data={chartData} />
                                )
                            ) : (
                                <div style={{ 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    justifyContent: 'center', 
                                    height: '100%',
                                    color: '#9e9e9e',
                                    fontWeight: '500',
                                    fontSize: '13px'
                                }}>
                                    No data available
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    </div>
);
}