import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle, Zap, Clock, Calendar, FileText, Download,
  Save, RefreshCw, Edit2, Trash2, X, Check, CheckCircle2,
  XCircle, Filter, TrendingUp, Activity, Shield, Power
} from 'lucide-react';

const API_URL = "http://localhost:8080/api";

const StatCard = ({ label, value, icon: Icon, color = "blue", suffix = "" }) => {
  const colorClasses = {
    blue: "from-blue-500 to-blue-600",
    green: "from-green-500 to-green-600",
    orange: "from-orange-500 to-orange-600",
    red: "from-red-500 to-red-600",
    purple: "from-purple-500 to-purple-600"
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-xl p-4 shadow-lg`}>
      <div className="flex items-center justify-between mb-2">
        <Icon size={20} className="text-white/90" />
      </div>
      <div className="text-white text-2xl font-bold">{value}{suffix}</div>
      <div className="text-white/80 text-xs font-semibold uppercase mt-1">{label}</div>
    </div>
  );
};

export default function IslandingLogPage({ auth }) {
  const today = new Date().toISOString().slice(0, 10);
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);

  const authHeader = useMemo(() => {
    if (!auth) return "";
    return auth.startsWith("Bearer ") ? auth : `Bearer ${auth}`;
  }, [auth]);

  // Form state
  const [formData, setFormData] = useState({
    islanding_date: today,
    islanding_time: "",
    reason: "",
    unit1: {
      load_before: "",
      load_after: "",
      sustained: false,
      lightup_datetime: "",
      sync_datetime: ""
    },
    unit2: {
      load_before: "",
      load_after: "",
      sustained: false,
      lightup_datetime: "",
      sync_datetime: ""
    },
    remarks: ""
  });

  const [logs, setLogs] = useState([]);
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editId, setEditId] = useState(null);
  
  // Filters
  const [startDate, setStartDate] = useState(firstDayOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [sustainedFilter, setSustainedFilter] = useState("any");
  const [showFilters, setShowFilters] = useState(true);

  useEffect(() => {
    fetchLogs();
    fetchStatistics();
  }, [startDate, endDate, sustainedFilter]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        start_date: startDate,
        end_date: endDate
      });
      
      if (sustainedFilter !== "any") {
        params.append("sustained_filter", sustainedFilter);
      }
      
      const response = await fetch(`${API_URL}/islanding-log/list?${params}`, {
        headers: { Authorization: authHeader }
      });
      
      if (!response.ok) throw new Error('Failed to fetch logs');
      
      const data = await response.json();
      setLogs(data);
    } catch (error) {
      console.error("Failed to fetch logs:", error);
      alert("Failed to fetch logs: " + error.message);
    }
    setLoading(false);
  };

  const fetchStatistics = async () => {
    try {
      const params = new URLSearchParams({
        start_date: startDate,
        end_date: endDate
      });
      
      const response = await fetch(`${API_URL}/islanding-log/statistics?${params}`, {
        headers: { Authorization: authHeader }
      });
      
      if (!response.ok) throw new Error('Failed to fetch statistics');
      
      const data = await response.json();
      setStatistics(data);
    } catch (error) {
      console.error("Failed to fetch statistics:", error);
    }
  };

  const handleSubmit = async () => {
    if (!formData.islanding_date || !formData.islanding_time || !formData.reason) {
      alert("Please fill in required fields: Date, Time, and Reason");
      return;
    }

    setSaving(true);
    
    try {
      const payload = {
        islanding_date: formData.islanding_date,
        islanding_time: formData.islanding_time,
        reason: formData.reason,
        unit1: {
          load_before: formData.unit1.load_before ? parseFloat(formData.unit1.load_before) : null,
          load_after: formData.unit1.sustained && formData.unit1.load_after ? parseFloat(formData.unit1.load_after) : null,
          sustained: formData.unit1.sustained,
          lightup_datetime: !formData.unit1.sustained && formData.unit1.lightup_datetime ? new Date(formData.unit1.lightup_datetime).toISOString() : null,
          sync_datetime: formData.unit1.sync_datetime ? new Date(formData.unit1.sync_datetime).toISOString() : null
        },
        unit2: {
          load_before: formData.unit2.load_before ? parseFloat(formData.unit2.load_before) : null,
          load_after: formData.unit2.sustained && formData.unit2.load_after ? parseFloat(formData.unit2.load_after) : null,
          sustained: formData.unit2.sustained,
          lightup_datetime: !formData.unit2.sustained && formData.unit2.lightup_datetime ? new Date(formData.unit2.lightup_datetime).toISOString() : null,
          sync_datetime: formData.unit2.sync_datetime ? new Date(formData.unit2.sync_datetime).toISOString() : null
        },
        remarks: formData.remarks
      };

      const url = editMode 
        ? `${API_URL}/islanding-log/update/${editId}`
        : `${API_URL}/islanding-log/create`;
      
      const method = editMode ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader
        },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) throw new Error('Failed to save log');
      
      alert(`✅ Islanding log ${editMode ? 'updated' : 'created'} successfully!`);
      resetForm();
      fetchLogs();
      fetchStatistics();
    } catch (error) {
      console.error("Failed to save log:", error);
      alert("❌ Failed to save log: " + error.message);
    }
    setSaving(false);
  };

  const resetForm = () => {
    setFormData({
      islanding_date: today,
      islanding_time: "",
      reason: "",
      unit1: {
        load_before: "",
        load_after: "",
        sustained: false,
        lightup_datetime: "",
        sync_datetime: ""
      },
      unit2: {
        load_before: "",
        load_after: "",
        sustained: false,
        lightup_datetime: "",
        sync_datetime: ""
      },
      remarks: ""
    });
    setEditMode(false);
    setEditId(null);
  };

  const loadLog = (log) => {
    setFormData({
      islanding_date: log.islanding_date.slice(0, 10),
      islanding_time: log.islanding_time,
      reason: log.reason,
      unit1: {
        load_before: log.unit1_load_before || "",
        load_after: log.unit1_load_after || "",
        sustained: log.unit1_sustained,
        lightup_datetime: log.unit1_lightup_datetime ? log.unit1_lightup_datetime.slice(0, 16) : "",
        sync_datetime: log.unit1_sync_datetime ? log.unit1_sync_datetime.slice(0, 16) : ""
      },
      unit2: {
        load_before: log.unit2_load_before || "",
        load_after: log.unit2_load_after || "",
        sustained: log.unit2_sustained,
        lightup_datetime: log.unit2_lightup_datetime ? log.unit2_lightup_datetime.slice(0, 16) : "",
        sync_datetime: log.unit2_sync_datetime ? log.unit2_sync_datetime.slice(0, 16) : ""
      },
      remarks: log.remarks || ""
    });
    setEditMode(true);
    setEditId(log.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteLog = async (id) => {
    if (!window.confirm("Are you sure you want to delete this islanding log?")) return;
    
    try {
      const response = await fetch(`${API_URL}/islanding-log/delete/${id}`, {
        method: 'DELETE',
        headers: { Authorization: authHeader }
      });
      
      if (!response.ok) throw new Error('Failed to delete log');
      
      alert("✅ Log deleted successfully!");
      fetchLogs();
      fetchStatistics();
      if (editId === id) resetForm();
    } catch (error) {
      console.error("Failed to delete log:", error);
      alert("❌ Failed to delete log: " + error.message);
    }
  };

  const downloadExcel = async () => {
    try {
      const params = new URLSearchParams({
        start_date: startDate,
        end_date: endDate
      });
      
      const response = await fetch(`${API_URL}/islanding-log/export/excel?${params}`, {
        headers: { Authorization: authHeader }
      });
      
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Islanding_Logs_${startDate}_${endDate}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      alert("✅ Excel downloaded successfully!");
    } catch (error) {
      console.error("Export failed:", error);
      alert("❌ Export failed: " + error.message);
    }
  };

  const getRowHighlight = (log) => {
    if (log.unit1_sustained && log.unit2_sustained) {
      return 'bg-green-50 border-l-4 border-green-500';
    } else if (!log.unit1_sustained && !log.unit2_sustained) {
      return 'bg-red-50 border-l-4 border-red-500';
    } else if (log.unit1_sustained || log.unit2_sustained) {
      return 'bg-yellow-50 border-l-4 border-yellow-500';
    }
    return '';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-100 via-orange-50 to-gray-100 p-4">
      <div className="max-w-[1900px] mx-auto space-y-4">
        
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-orange-600 to-orange-800 p-3 rounded-xl shadow-lg">
                <AlertTriangle size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">Plant Islanding Log Management</h1>
                <p className="text-xs text-gray-500 font-medium">Track islanding events and unit recovery status</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
                  showFilters 
                    ? 'bg-orange-600 text-white shadow-lg' 
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                <Filter size={14} className="inline mr-1" /> 
                {showFilters ? 'Hide' : 'Show'} Filters
              </button>
              
              <button
                onClick={fetchLogs}
                disabled={loading}
                className="bg-gradient-to-br from-blue-600 to-blue-700 text-white px-4 py-2 text-xs rounded-lg font-bold shadow-md hover:from-blue-700 hover:to-blue-800 disabled:opacity-50"
              >
                <RefreshCw size={14} className={`inline mr-1 ${loading ? 'animate-spin' : ''}`} />
                {loading ? 'Loading...' : 'Refresh'}
              </button>
              
              <button
                onClick={downloadExcel}
                disabled={logs.length === 0}
                className="bg-gradient-to-br from-green-600 to-green-700 text-white px-4 py-2 text-xs rounded-lg font-bold shadow-md hover:from-green-700 hover:to-green-800 disabled:opacity-50"
              >
                <Download size={14} className="inline mr-1" /> Export Excel
              </button>
            </div>
          </div>
        </div>

        {/* Statistics Cards */}
        {statistics && (
          <div className="grid grid-cols-6 gap-4">
            <StatCard 
              label="Total Events"
              value={statistics.total_events}
              icon={AlertTriangle}
              color="orange"
            />
            <StatCard 
              label="Unit-1 Sustained"
              value={statistics.unit1_sustained_count}
              icon={CheckCircle2}
              color="green"
            />
            <StatCard 
              label="Unit-2 Sustained"
              value={statistics.unit2_sustained_count}
              icon={CheckCircle2}
              color="green"
            />
            <StatCard 
              label="Both Sustained"
              value={statistics.both_sustained_count}
              icon={Shield}
              color="blue"
            />
            <StatCard 
              label="Both Tripped"
              value={statistics.both_not_sustained_count}
              icon={XCircle}
              color="red"
            />
            <StatCard 
              label="Avg Load U1"
              value={statistics.avg_load_before_unit1?.toFixed(1) || "—"}
              icon={Power}
              color="purple"
              suffix=" MW"
            />
          </div>
        )}

        {/* Filters */}
        {showFilters && (
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-5">
            <div className="grid grid-cols-4 gap-4">
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase mb-2 block">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full text-xs border-2 border-gray-300 rounded-lg px-3 py-2 font-semibold"
                />
              </div>
              
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase mb-2 block">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full text-xs border-2 border-gray-300 rounded-lg px-3 py-2 font-semibold"
                />
              </div>
              
              <div className="col-span-2">
                <label className="text-xs font-bold text-gray-700 uppercase mb-2 block">Sustained Filter</label>
                <div className="flex gap-2">
                  {[
                    { value: "any", label: "All Events" },
                    { value: "both", label: "Both Sustained" },
                    { value: "unit1", label: "Unit-1 Only" },
                    { value: "unit2", label: "Unit-2 Only" },
                    { value: "none", label: "Both Tripped" }
                  ].map(option => (
                    <button
                      key={option.value}
                      onClick={() => setSustainedFilter(option.value)}
                      className={`flex-1 px-3 py-2 text-xs font-bold rounded-lg transition ${
                        sustainedFilter === option.value
                          ? 'bg-orange-600 text-white shadow-lg'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Entry Form */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-bold text-gray-900 uppercase flex items-center">
              <FileText size={16} className="mr-2 text-orange-600" />
              {editMode ? 'Edit Islanding Log' : 'Add New Islanding Event'}
            </h2>
            
            {editMode && (
              <button
                onClick={resetForm}
                className="px-3 py-1.5 text-xs font-bold bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
              >
                <X size={12} className="inline mr-1" /> Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-12 gap-4">
            {/* Event Details */}
            <div className="col-span-12">
              <div className="bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg p-4 border-2 border-orange-200">
                <h3 className="text-xs font-bold text-orange-900 uppercase mb-3">Event Details</h3>
                
                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">Islanding Date *</label>
                    <input
                      type="date"
                      value={formData.islanding_date}
                      onChange={(e) => setFormData({...formData, islanding_date: e.target.value})}
                      className="w-full text-xs border-2 border-orange-300 rounded-lg px-3 py-2 font-semibold"
                    />
                  </div>
                  
                  <div>
                    <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">Islanding Time *</label>
                    <input
                      type="time"
                      value={formData.islanding_time}
                      onChange={(e) => setFormData({...formData, islanding_time: e.target.value})}
                      className="w-full text-xs border-2 border-orange-300 rounded-lg px-3 py-2 font-semibold"
                    />
                  </div>
                  
                  <div className="col-span-2">
                    <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">Reason for Islanding *</label>
                    <input
                      type="text"
                      value={formData.reason}
                      onChange={(e) => setFormData({...formData, reason: e.target.value})}
                      placeholder="e.g., Grid disturbance, Line fault, etc."
                      className="w-full text-xs border-2 border-orange-300 rounded-lg px-3 py-2 font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Unit-1 Details */}
            <div className="col-span-6">
              <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 border-2 border-blue-300">
                <h3 className="text-xs font-bold text-blue-900 uppercase mb-3 flex items-center">
                  <Zap size={14} className="mr-2" /> Unit-1 Details
                </h3>
                
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-blue-700 uppercase block mb-1">Load Before (MW)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.unit1.load_before}
                        onChange={(e) => setFormData({...formData, unit1: {...formData.unit1, load_before: e.target.value}})}
                        className="w-full text-xs border-2 border-blue-300 rounded-lg px-3 py-2 font-semibold"
                      />
                    </div>
                    
                    <div>
                      <label className="text-[10px] font-bold text-blue-700 uppercase block mb-1">Unit Sustained?</label>
                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => setFormData({...formData, unit1: {...formData.unit1, sustained: true}})}
                          className={`flex-1 px-3 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1 ${
                            formData.unit1.sustained
                              ? 'bg-green-600 text-white'
                              : 'bg-gray-200 text-gray-700'
                          }`}
                        >
                          <Check size={12} /> Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({...formData, unit1: {...formData.unit1, sustained: false}})}
                          className={`flex-1 px-3 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1 ${
                            !formData.unit1.sustained
                              ? 'bg-red-600 text-white'
                              : 'bg-gray-200 text-gray-700'
                          }`}
                        >
                          <X size={12} /> No
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  {formData.unit1.sustained && (
                    <div>
                      <label className="text-[10px] font-bold text-blue-700 uppercase block mb-1">Load After (MW)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.unit1.load_after}
                        onChange={(e) => setFormData({...formData, unit1: {...formData.unit1, load_after: e.target.value}})}
                        className="w-full text-xs border-2 border-blue-300 rounded-lg px-3 py-2 font-semibold"
                      />
                    </div>
                  )}
                  
                  {!formData.unit1.sustained && (
                    <div>
                      <label className="text-[10px] font-bold text-blue-700 uppercase block mb-1">Lightup Date & Time</label>
                      <input
                        type="datetime-local"
                        value={formData.unit1.lightup_datetime}
                        onChange={(e) => setFormData({...formData, unit1: {...formData.unit1, lightup_datetime: e.target.value}})}
                        className="w-full text-xs border-2 border-blue-300 rounded-lg px-3 py-2 font-semibold"
                      />
                    </div>
                  )}
                  
                  <div>
                    <label className="text-[10px] font-bold text-blue-700 uppercase block mb-1">Sync with Grid Date & Time</label>
                    <input
                      type="datetime-local"
                      value={formData.unit1.sync_datetime}
                      onChange={(e) => setFormData({...formData, unit1: {...formData.unit1, sync_datetime: e.target.value}})}
                      className="w-full text-xs border-2 border-blue-300 rounded-lg px-3 py-2 font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Unit-2 Details */}
            <div className="col-span-6">
              <div className="bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg p-4 border-2 border-purple-300">
                <h3 className="text-xs font-bold text-purple-900 uppercase mb-3 flex items-center">
                  <Zap size={14} className="mr-2" /> Unit-2 Details
                </h3>
                
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-purple-700 uppercase block mb-1">Load Before (MW)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.unit2.load_before}
                        onChange={(e) => setFormData({...formData, unit2: {...formData.unit2, load_before: e.target.value}})}
                        className="w-full text-xs border-2 border-purple-300 rounded-lg px-3 py-2 font-semibold"
                      />
                    </div>
                    
                    <div>
                      <label className="text-[10px] font-bold text-purple-700 uppercase block mb-1">Unit Sustained?</label>
                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => setFormData({...formData, unit2: {...formData.unit2, sustained: true}})}
                          className={`flex-1 px-3 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1 ${
                            formData.unit2.sustained
                              ? 'bg-green-600 text-white'
                              : 'bg-gray-200 text-gray-700'
                          }`}
                        >
                          <Check size={12} /> Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({...formData, unit2: {...formData.unit2, sustained: false}})}
                          className={`flex-1 px-3 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1 ${
                            !formData.unit2.sustained
                              ? 'bg-red-600 text-white'
                              : 'bg-gray-200 text-gray-700'
                          }`}
                        >
                          <X size={12} /> No
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  {formData.unit2.sustained && (
                    <div>
                      <label className="text-[10px] font-bold text-purple-700 uppercase block mb-1">Load After (MW)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.unit2.load_after}
                        onChange={(e) => setFormData({...formData, unit2: {...formData.unit2, load_after: e.target.value}})}
                        className="w-full text-xs border-2 border-purple-300 rounded-lg px-3 py-2 font-semibold"
                      />
                    </div>
                  )}
                  
                  {!formData.unit2.sustained && (
                    <div>
                      <label className="text-[10px] font-bold text-purple-700 uppercase block mb-1">Lightup Date & Time</label>
                      <input
                        type="datetime-local"
                        value={formData.unit2.lightup_datetime}
                        onChange={(e) => setFormData({...formData, unit2: {...formData.unit2, lightup_datetime: e.target.value}})}
                        className="w-full text-xs border-2 border-purple-300 rounded-lg px-3 py-2 font-semibold"
                      />
                    </div>
                  )}
                  
                  <div>
                    <label className="text-[10px] font-bold text-purple-700 uppercase block mb-1">Sync with Grid Date & Time</label>
                    <input
                      type="datetime-local"
                      value={formData.unit2.sync_datetime}
                      onChange={(e) => setFormData({...formData, unit2: {...formData.unit2, sync_datetime: e.target.value}})}
                      className="w-full text-xs border-2 border-purple-300 rounded-lg px-3 py-2 font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Remarks */}
            <div className="col-span-12">
              <label className="text-xs font-bold text-gray-700 uppercase block mb-2">Remarks</label>
              <textarea
                value={formData.remarks}
                onChange={(e) => setFormData({...formData, remarks: e.target.value})}
                placeholder="Additional notes, observations, corrective actions taken, etc."
                rows={3}
                className="w-full text-xs border-2 border-gray-300 rounded-lg px-3 py-2 font-medium resize-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-5">
            <button
              onClick={resetForm}
              className="px-5 py-2 text-xs font-bold bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
            >
              Reset Form
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className={`px-6 py-2 text-xs font-bold text-white rounded-lg shadow-lg ${
                editMode 
                  ? 'bg-gradient-to-br from-green-600 to-green-700 hover:from-green-700 hover:to-green-800' 
                  : 'bg-gradient-to-br from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800'
              } disabled:opacity-50`}
            >
              <Save size={14} className="inline mr-1" />
              {saving ? 'Saving...' : (editMode ? 'Update Log' : 'Save Log')}
            </button>
          </div>
        </div>

        {/* Logs Table */}
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-3 bg-gradient-to-r from-gray-100 via-orange-50 to-gray-100 border-b-2 border-gray-300">
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide flex items-center justify-between">
              <span>Islanding Event Records</span>
              <span className="text-xs bg-orange-100 text-orange-700 px-3 py-1 rounded-full font-bold">
                {logs.length} Events
              </span>
            </h3>
          </div>

          <div className="overflow-x-auto max-h-[600px]">
            <table className="min-w-full text-[10px]">
              <thead className="bg-gradient-to-r from-gray-800 to-gray-900 text-white sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2 text-left font-bold uppercase">Date/Time</th>
                  <th className="px-3 py-2 text-left font-bold uppercase">Reason</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">U1 Before</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">U1 Status</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">U1 After</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">U1 Sync</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">U2 Before</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">U2 Status</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">U2 After</th>
                  <th className="px-3 py-2 text-center font-bold uppercase">U2 Sync</th>
                  <th className="px-3 py-2 text-center font-bold uppercase sticky right-0 bg-gray-900">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr><td colSpan="11" className="p-6 text-center text-gray-400">Loading...</td></tr>
                ) : logs.length === 0 ? (
                  <tr><td colSpan="11" className="p-6 text-center text-gray-400">No islanding events recorded</td></tr>
                ) : (
                  logs.map((log) => (
                    <tr 
                      key={log.id} 
                      className={`hover:bg-orange-50 transition ${getRowHighlight(log)}`}
                    >
                      <td className="px-3 py-2 font-semibold text-gray-900">
                        <div className="text-xs font-bold">{new Date(log.islanding_date).toLocaleDateString()}</div>
                        <div className="text-[9px] text-gray-600">{log.islanding_time}</div>
                      </td>
                      <td className="px-3 py-2 text-gray-700 max-w-[150px]">
                        <div className="truncate">{log.reason}</div>
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-bold text-gray-900">
                        {log.unit1_load_before?.toFixed(1) || '—'} MW
                      </td>
                      <td className="px-3 py-2 text-center">
                        {log.unit1_sustained ? (
                          <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-[9px] font-bold flex items-center justify-center gap-1 w-fit mx-auto">
                            <CheckCircle2 size={10} /> Sustained
                          </span>
                        ) : (
                          <span className="bg-red-100 text-red-700 px-2 py-1 rounded-full text-[9px] font-bold flex items-center justify-center gap-1 w-fit mx-auto">
                            <XCircle size={10} /> Tripped
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-bold text-gray-900">
                        {log.unit1_load_after?.toFixed(1) || '—'} {log.unit1_load_after ? 'MW' : ''}
                      </td>
                      <td className="px-3 py-2 text-center text-[9px] text-gray-700">
                        {log.unit1_sync_datetime ? new Date(log.unit1_sync_datetime).toLocaleString() : '—'}
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-bold text-gray-900">
                        {log.unit2_load_before?.toFixed(1) || '—'} MW
                      </td>
                      <td className="px-3 py-2 text-center">
                        {log.unit2_sustained ? (
                          <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-[9px] font-bold flex items-center justify-center gap-1 w-fit mx-auto">
                            <CheckCircle2 size={10} /> Sustained
                          </span>
                        ) : (
                          <span className="bg-red-100 text-red-700 px-2 py-1 rounded-full text-[9px] font-bold flex items-center justify-center gap-1 w-fit mx-auto">
                            <XCircle size={10} /> Tripped
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-bold text-gray-900">
                        {log.unit2_load_after?.toFixed(1) || '—'} {log.unit2_load_after ? 'MW' : ''}
                      </td>
                      <td className="px-3 py-2 text-center text-[9px] text-gray-700">
                        {log.unit2_sync_datetime ? new Date(log.unit2_sync_datetime).toLocaleString() : '—'}
                      </td>
                      <td className="px-3 py-2 text-center sticky right-0 bg-inherit">
                        <div className="flex gap-1 justify-center">
                          <button
                            onClick={() => loadLog(log)}
                            className="p-1 hover:bg-blue-100 rounded transition"
                          >
                            <Edit2 size={12} className="text-blue-600" />
                          </button>
                          <button
                            onClick={() => deleteLog(log.id)}
                            className="p-1 hover:bg-red-100 rounded transition"
                          >
                            <Trash2 size={12} className="text-red-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}