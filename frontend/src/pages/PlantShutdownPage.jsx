import React, { useEffect, useState, useRef, useMemo } from "react";
import axios from "axios";

// --- Configuration ---
const API_BASE_URL = "http://localhost:8080";
const API_URL = `${API_BASE_URL}/api/shutdowns`;

// --- Agency Options ---
const AGENCY_OPTIONS = [
  "MMD", "EMD", "C&I", "MRSS", "OPERATION", "OTHER"
];

// --- Icons ---
const Icons = {
  Plus: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>,
  Edit: () => <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>,
  Sync: () => <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>,
  Close: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>,
  Check: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>,
  Refresh: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>,
  Download: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>,
  Filter: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>,
  Search: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>,
  Power: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>,
  Eye: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>,
  FileText: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
  Table: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
};

// --- Theme ---
const THEME = {
  primary: "bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white shadow-sm transition-all text-xs font-bold",
  secondary: "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition-all text-xs font-bold",
  input: "w-full bg-white border border-gray-300 text-gray-800 text-xs rounded px-2.5 py-1.5 focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none transition-all placeholder-gray-400 disabled:bg-gray-100 font-medium",
  label: "block text-[10px] font-bold text-gray-600 uppercase tracking-wide mb-1",
  card: "bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden",
};

/* ---------------------- UI Components ---------------------- */
const Toast = ({ show, type = "success", message }) => {
  if (!show) return null;
  return (
    <div className={`fixed top-4 right-4 px-4 py-2.5 rounded-lg shadow-lg text-white text-xs font-bold flex items-center gap-2 z-[60] animate-fadeIn ${type === "error" ? "bg-red-500" : "bg-green-500"}`}>
      {type === "error" ? "❌" : <Icons.Check />} {message}
    </div>
  );
};

const Modal = ({ open, onClose, title, children, size = "max-w-3xl" }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className={`${THEME.card} w-full ${size} max-h-[90vh] overflow-y-auto flex flex-col animate-scaleIn`}>
        <div className="flex justify-between items-center px-4 py-2.5 border-b border-gray-200 bg-gradient-to-r from-orange-500 to-orange-600">
          <h3 className="text-xs font-bold text-white uppercase tracking-wide">{title}</h3>
          <button onClick={onClose} className="text-white hover:text-red-200 transition-colors"><Icons.Close /></button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
};

const Input = ({ label, className = "", ...props }) => (
  <div className={className}>
    <label className={THEME.label}>{label} {props.required && <span className="text-orange-600">*</span>}</label>
    <input className={THEME.input} {...props} />
  </div>
);

const Select = ({ label, children, className = "", ...props }) => (
  <div className={className}>
    <label className={THEME.label}>{label} {props.required && <span className="text-orange-600">*</span>}</label>
    <select className={THEME.input} {...props}>{children}</select>
  </div>
);

const TextArea = ({ label, className = "", ...props }) => (
  <div className={className}>
    <label className={THEME.label}>{label}</label>
    <textarea className={`${THEME.input} resize-y min-h-[60px]`} {...props} />
  </div>
);

/* ============================================================
   MAIN COMPONENT
============================================================ */
export default function ShutdownLogPage({ auth }) {
  const api = useMemo(() => axios.create({ baseURL: API_URL, headers: { Authorization: auth } }), [auth]);

  const today = new Date().toISOString().split('T')[0];
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  // State
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  
  // Filters
  const [filters, setFilters] = useState({
    startDate: weekAgo,
    endDate: today,
    unit: "All",
    outageType: "All",
    agency: "All"
  });

  // Modals
  const [syncModal, setSyncModal] = useState({ open: false, record: null });
  const [detailModal, setDetailModal] = useState({ open: false, record: null });

  // Forms
  const emptyShutdown = {
    unit: "Unit-1", 
    shutdown_type: "Forced Outage", 
    datetime_from: "", 
    responsible_agency: "MMD", 
    agency_other: "",
    reason: "", 
    remarks: "", 
    shift_incharge: "", 
    pretrip_status: "", 
    first_cause: "",
    action_taken: "", 
    restoration_sequence: "", 
    notification_no: "", 
    why_why_done: false
  };
  const [formData, setFormData] = useState(emptyShutdown);
  const [editId, setEditId] = useState(null);
  const fileInputRef = useRef(null);
  const [rcaFile, setRcaFile] = useState(null);

  const emptySync = { 
    sync_datetime: "", 
    sync_shift_incharge: "", 
    oil_used_kl: "", 
    coal_t: "", 
    oil_stabilization_kl: "", 
    import_percent: "", 
    sync_notes: "" 
  };
  const [syncData, setSyncData] = useState(emptySync);

  // Helpers
  const notify = (msg, type="success") => {
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3000);
  };
  const normalizeDT = (s) => (s && s.length === 16 ? s + ":00" : s);
  const fmt = (iso) => iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute:'2-digit' }) : "-";

  // Actions
  const loadData = async () => {
    setLoading(true);
    try {
      const params = {
        start_date: filters.startDate,
        end_date: filters.endDate,
      };
      if (filters.unit !== "All") params.unit = filters.unit;

      const res = await api.get("/", { params });
      setHistory(res.data || []);
    } catch { notify("Failed to load history", "error"); }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const handleShutdownSubmit = async (e) => {
    e.preventDefault();
    if(!formData.datetime_from) return notify("Date required", "error");
    
    const fd = new FormData();
    const agencyValue = formData.responsible_agency === "OTHER" 
      ? formData.agency_other 
      : formData.responsible_agency;
    
    Object.entries(formData).forEach(([k,v]) => {
      if (k === 'agency_other') return;
      if (k === 'responsible_agency') {
        fd.append(k, agencyValue);
      } else if (k === "datetime_from") {
        fd.append(k, normalizeDT(v));
      } else {
        fd.append(k, v);
      }
    });
    
    if(rcaFile) fd.append("rca_file", rcaFile);

    try {
      if(editId) await api.put(`/${editId}`, fd);
      else await api.post("/", fd);
      
      notify(editId ? "Record Updated" : "Record Logged");
      setFormData(emptyShutdown);
      setEditId(null);
      setRcaFile(null);
      setFormOpen(false);
      if(fileInputRef.current) fileInputRef.current.value = "";
      loadData();
    } catch(err) { notify(err.response?.data?.detail || "Error", "error"); }
  };

  const handleSyncSubmit = async (e) => {
    e.preventDefault();
    if(new Date(syncData.sync_datetime) <= new Date(syncModal.record.datetime_from)) 
      return notify("Sync time must be after outage start", "error");

    const fd = new FormData();
    fd.append("sync_datetime", normalizeDT(syncData.sync_datetime));
    Object.entries(syncData).forEach(([k, v]) => k !== "sync_datetime" && v && fd.append(k, v));

    try {
      await api.put(`/${syncModal.record.id}/sync`, fd);
      notify("Unit Synced");
      setSyncModal({ open: false, record: null });
      loadData();
    } catch { notify("Sync Failed", "error"); }
  };

  const startEdit = (rec) => {
    const isStandardAgency = AGENCY_OPTIONS.slice(0, -1).includes(rec.responsible_agency);
    setFormData({ 
      ...emptyShutdown, 
      ...rec, 
      datetime_from: rec.datetime_from?.slice(0, 16) || "",
      responsible_agency: isStandardAgency ? rec.responsible_agency : "OTHER",
      agency_other: isStandardAgency ? "" : rec.responsible_agency
    });
    setEditId(rec.id);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startSync = (rec) => {
    setSyncData({ 
      ...emptySync, ...rec, 
      sync_datetime: rec.sync_datetime?.slice(0, 16) || "",
      sync_shift_incharge: rec.sync_shift_incharge || rec.shift_incharge || "" 
    });
    setSyncModal({ open: true, record: rec });
  };

  const downloadPDF = async () => {
    try {
      const params = {
        start_date: filters.startDate,
        end_date: filters.endDate,
      };
      if (filters.unit !== "All") params.unit = filters.unit;

      const response = await api.get("/export/pdf", { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Shutdown_Report_${filters.startDate}_${filters.endDate}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      notify("PDF Downloaded");
    } catch { notify("PDF Download Failed", "error"); }
  };

  const downloadExcel = () => {
    try {
      // Convert filtered data to CSV
      const headers = ["Unit", "Type", "Outage Start", "Sync Time", "Duration", "Notification No", "Reason", "Agency", "Shift Incharge", "Status"];
      const rows = filteredData.map(r => [
        r.unit,
        r.shutdown_type,
        r.datetime_from ? new Date(r.datetime_from).toLocaleString('en-IN') : "-",
        r.datetime_to ? new Date(r.datetime_to).toLocaleString('en-IN') : "-",
        r.duration || "-",
        r.notification_no || "-",
        (r.reason || "-").replace(/,/g, ';'),
        r.responsible_agency || "-",
        r.shift_incharge || "-",
        r.datetime_to ? "Synced" : "Open"
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
      ].join("\n");

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Shutdown_Data_${filters.startDate}_${filters.endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      notify("Excel Downloaded");
    } catch { notify("Excel Download Failed", "error"); }
  };

  // Filter data
  const filteredData = history.filter(record => {
    if (filters.outageType !== "All" && record.shutdown_type !== filters.outageType) return false;
    if (filters.agency !== "All" && record.responsible_agency !== filters.agency) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-3">
      <Toast {...toast} />

      <div className="max-w-[1600px] mx-auto space-y-3">
        
        {/* --- HEADER --- */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg flex items-center justify-center shadow-md">
                <Icons.Power />
              </div>
              <div>
                <h1 className="text-sm font-bold text-gray-900">Shutdown & Synchronisation Log</h1>
                <p className="text-[10px] text-gray-600 font-semibold">2×125 MW CPP | JSL Stainless Limited</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => { setFormData(emptyShutdown); setEditId(null); setFormOpen(!formOpen); }} 
                className={`${THEME.primary} px-3 py-1.5 rounded flex items-center gap-1.5`}
              >
                <Icons.Plus /> New Entry
              </button>
              <button 
                onClick={loadData} 
                className={`${THEME.secondary} px-3 py-1.5 rounded flex items-center gap-1.5`}
              >
                <Icons.Refresh /> Refresh
              </button>
            </div>
          </div>
        </div>

        {/* --- FILTER & STATS --- */}
        <div className={THEME.card}>
          <div className="p-3 bg-gray-50 border-b border-gray-200">
            <div className="grid grid-cols-12 gap-2 items-end">
              <Input 
                className="col-span-6 md:col-span-2"
                type="date" 
                label="From Date" 
                value={filters.startDate}
                onChange={e => setFilters({...filters, startDate: e.target.value})}
              />
              <Input 
                className="col-span-6 md:col-span-2"
                type="date" 
                label="To Date" 
                value={filters.endDate}
                onChange={e => setFilters({...filters, endDate: e.target.value})}
              />
              <Select 
                className="col-span-6 md:col-span-2"
                label="Unit" 
                value={filters.unit}
                onChange={e => setFilters({...filters, unit: e.target.value})}
              >
                <option value="All">All Units</option>
                <option value="Unit-1">Unit-1</option>
                <option value="Unit-2">Unit-2</option>
              </Select>
              <Select 
                className="col-span-6 md:col-span-2"
                label="Outage Type" 
                value={filters.outageType}
                onChange={e => setFilters({...filters, outageType: e.target.value})}
              >
                <option value="All">All Types</option>
                <option value="Forced Outage">Forced Outage</option>
                <option value="Planned Outage">Planned Outage</option>
                <option value="Strategic Outage">Strategic Outage</option>
              </Select>
              <Select 
                className="col-span-6 md:col-span-2"
                label="Agency" 
                value={filters.agency}
                onChange={e => setFilters({...filters, agency: e.target.value})}
              >
                <option value="All">All Agencies</option>
                {AGENCY_OPTIONS.map(agency => (
                  <option key={agency} value={agency}>{agency}</option>
                ))}
              </Select>
              <div className="col-span-6 md:col-span-2 flex gap-1">
                <button 
                  onClick={loadData} 
                  className={`${THEME.primary} px-3 py-1.5 rounded flex items-center gap-1.5 flex-1`}
                >
                  <Icons.Search /> Apply
                </button>
                <button 
                  onClick={downloadPDF} 
                  className={`${THEME.secondary} px-2.5 py-1.5 rounded`}
                  title="Download PDF"
                >
                  <Icons.FileText />
                </button>
                <button 
                  onClick={downloadExcel} 
                  className={`${THEME.secondary} px-2.5 py-1.5 rounded`}
                  title="Download Excel"
                >
                  <Icons.Table />
                </button>
              </div>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="p-3 grid grid-cols-2 md:grid-cols-4 gap-2 bg-white">
            <div className="bg-gradient-to-br from-orange-50 to-white border border-orange-200 rounded-lg px-3 py-2 hover:shadow-md transition-shadow">
              <div className="text-[10px] font-bold text-gray-600 uppercase mb-0.5">Total Records</div>
              <div className="text-xl font-bold text-orange-600">{filteredData.length}</div>
            </div>
            <div className="bg-gradient-to-br from-red-50 to-white border border-red-200 rounded-lg px-3 py-2 hover:shadow-md transition-shadow">
              <div className="text-[10px] font-bold text-red-600 uppercase mb-0.5">Open Outages</div>
              <div className="text-xl font-bold text-red-700">{filteredData.filter(r => !r.datetime_to).length}</div>
            </div>
            <div className="bg-gradient-to-br from-green-50 to-white border border-green-200 rounded-lg px-3 py-2 hover:shadow-md transition-shadow">
              <div className="text-[10px] font-bold text-green-600 uppercase mb-0.5">Synced</div>
              <div className="text-xl font-bold text-green-700">{filteredData.filter(r => r.datetime_to).length}</div>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-white border border-purple-200 rounded-lg px-3 py-2 hover:shadow-md transition-shadow">
              <div className="text-[10px] font-bold text-purple-600 uppercase mb-0.5">Forced Outages</div>
              <div className="text-xl font-bold text-purple-700">{filteredData.filter(r => r.shutdown_type === "Forced Outage").length}</div>
            </div>
          </div>
        </div>

        {/* --- LOG ENTRY FORM --- */}
        {formOpen && (
          <div className={`${THEME.card} animate-fadeIn`}>
            <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 border-b border-orange-700">
              <span className="text-xs font-bold text-white uppercase tracking-wide flex items-center gap-2">
                {editId ? "✏️ Edit Shutdown Record" : "📝 Log New Shutdown"}
              </span>
              <button onClick={() => setFormOpen(false)} className="text-white hover:text-red-200">
                <Icons.Close />
              </button>
            </div>
            
            <form onSubmit={handleShutdownSubmit} className="p-3">
              <div className="grid grid-cols-12 gap-2">
                
                {/* Row 1: Basic Info */}
                <Select className="col-span-6 md:col-span-1" label="Unit" value={formData.unit} onChange={e => setFormData({...formData, unit: e.target.value})} required>
                  <option value="Unit-1">U-1</option>
                  <option value="Unit-2">U-2</option>
                </Select>

                <Select className="col-span-6 md:col-span-2" label="Outage Type" value={formData.shutdown_type} onChange={e => setFormData({...formData, shutdown_type: e.target.value})}>
                  <option value="Forced Outage">Forced Outage</option>
                  <option value="Planned Outage">Planned Outage</option>
                  <option value="Strategic Outage">Strategic Outage</option>
                </Select>

                <Input className="col-span-6 md:col-span-2" type="datetime-local" label="Outage Start" value={formData.datetime_from} onChange={e => setFormData({...formData, datetime_from: e.target.value})} required />
                
                <Input className="col-span-6 md:col-span-2" label="Notification No." value={formData.notification_no} onChange={e => setFormData({...formData, notification_no: e.target.value})} />

                <Input className="col-span-6 md:col-span-2" label="Shift Incharge" value={formData.shift_incharge} onChange={e => setFormData({...formData, shift_incharge: e.target.value})} />
                
                <Select className="col-span-6 md:col-span-2" label="Agency" value={formData.responsible_agency} onChange={e => setFormData({...formData, responsible_agency: e.target.value, agency_other: ""})}>
                  {AGENCY_OPTIONS.map(agency => (
                    <option key={agency} value={agency}>{agency}</option>
                  ))}
                </Select>

                {formData.responsible_agency === "OTHER" && (
                  <Input 
                    className="col-span-6 md:col-span-1" 
                    label="Specify" 
                    value={formData.agency_other} 
                    onChange={e => setFormData({...formData, agency_other: e.target.value})}
                    placeholder="Agency"
                    required
                  />
                )}

                <TextArea className="col-span-6 md:col-span-3" label="Pre-Trip Status" value={formData.pretrip_status} onChange={e => setFormData({...formData, pretrip_status: e.target.value})} />
                <TextArea className="col-span-6 md:col-span-3" label="First Cause" value={formData.first_cause} onChange={e => setFormData({...formData, first_cause: e.target.value})} />

                <TextArea className="col-span-12 md:col-span-3" label="Action Taken" value={formData.action_taken} onChange={e => setFormData({...formData, action_taken: e.target.value})} />
                <TextArea className="col-span-12 md:col-span-3" label="Restoration Sequence" value={formData.restoration_sequence} onChange={e => setFormData({...formData, restoration_sequence: e.target.value})} />

                <TextArea className="col-span-12 md:col-span-3" label="Reason" value={formData.reason} onChange={e => setFormData({...formData, reason: e.target.value})} />
                <TextArea className="col-span-12 md:col-span-3" label="Remarks" value={formData.remarks} onChange={e => setFormData({...formData, remarks: e.target.value})} />
                
                {/* Footer */}
                <div className="col-span-12 flex items-center justify-between pt-2 border-t border-gray-200">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={formData.why_why_done} 
                        onChange={e => setFormData({...formData, why_why_done: e.target.checked})} 
                        className="w-3.5 h-3.5 rounded text-orange-600 focus:ring-orange-500 border-gray-300" 
                      />
                      <span className="text-[10px] font-bold text-gray-700 uppercase">RCA Done</span>
                    </label>
                    <div>
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={e => setRcaFile(e.target.files[0])} 
                        className="text-[10px] text-gray-600 font-medium file:mr-2 file:py-1 file:px-2 file:rounded file:border file:border-gray-300 file:text-[10px] file:font-bold file:bg-white file:text-gray-700 hover:file:bg-gray-50 file:cursor-pointer" 
                      />
                    </div>
                  </div>
              
                  <div className="flex gap-2">
                    {editId && (
                      <button 
                        type="button" 
                        onClick={() => {setEditId(null); setFormData(emptyShutdown); setFormOpen(false);}} 
                        className="text-xs font-bold text-red-600 hover:underline px-2"
                      >
                        Cancel
                      </button>
                    )}
                    <button type="submit" className={`${THEME.primary} px-4 py-1.5 rounded`}>
                      {editId ? "Update" : "Save"}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* --- DATA TABLE --- */}
        <div className={THEME.card}>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="bg-gradient-to-r from-gray-100 to-gray-50 border-b border-gray-300">
                  <th className="w-1"></th>
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Status</th>
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Unit/Type</th>
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Outage Start</th>
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Sync Time</th>
                  <th className="px-2 py-2 text-center text-[10px] font-bold text-gray-700 uppercase">Duration</th>
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Notification</th>
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Reason</th>
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Agency</th>
                  <th className="px-2 py-2 text-right text-[10px] font-bold text-gray-700 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="10" className="p-6 text-center text-xs text-gray-500 font-semibold">Loading...</td></tr>
                ) : filteredData.length === 0 ? (
                  <tr><td colSpan="10" className="p-6 text-center text-xs text-gray-500 font-semibold">No records found.</td></tr>
                ) : (
                  filteredData.map(row => (
                    <tr key={row.id} className="border-b border-gray-200 hover:bg-orange-50 group transition-colors">
                      <td className={`w-1 ${row.datetime_to ? 'bg-green-500' : 'bg-red-500'}`}></td>
                      <td className="px-2 py-2">
                        {row.datetime_to ? 
                          <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700 uppercase border border-green-300">✓</span> : 
                          <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 uppercase animate-pulse border border-red-300">●</span>
                        }
                      </td>
                      <td className="px-2 py-2">
                        <div className="font-bold text-gray-900">{row.unit}</div>
                        <div className="text-[10px] text-gray-600 font-semibold">{row.shutdown_type}</div>
                      </td>
                      <td className="px-2 py-2">
                        <div className="font-mono text-[10px] text-gray-700 font-semibold">{fmt(row.datetime_from)}</div>
                      </td>
                      <td className="px-2 py-2">
                        <div className="font-mono text-[10px] text-gray-600 font-semibold">{fmt(row.datetime_to)}</div>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <span className="font-mono font-bold text-orange-600">{row.duration || "-"}</span>
                      </td>
                      <td className="px-2 py-2">
                        <div className="font-semibold text-gray-700">{row.notification_no || "-"}</div>
                      </td>
                      <td className="px-2 py-2">
                        <div className="truncate max-w-[150px] text-gray-700" title={row.reason}>{row.reason || "-"}</div>
                      </td>
                      <td className="px-2 py-2">
                        <div className="truncate max-w-[80px] font-semibold text-gray-700" title={row.responsible_agency}>{row.responsible_agency || "-"}</div>
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => setDetailModal({open:true, record:row})} className="p-1.5 hover:bg-gray-100 rounded text-gray-600 border border-transparent hover:border-gray-300 transition-all" title="Details">
                            <Icons.Eye />
                          </button>
                          <button onClick={() => startEdit(row)} className="p-1.5 hover:bg-orange-100 rounded text-orange-600 border border-transparent hover:border-orange-300 transition-all" title="Edit">
                            <Icons.Edit />
                          </button>
                          <button onClick={() => startSync(row)} className="p-1.5 hover:bg-green-100 rounded text-green-600 border border-transparent hover:border-green-300 transition-all" title="Sync">
                            <Icons.Sync />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {filteredData.length > 0 && (
            <div className="px-3 py-2 bg-gray-50 border-t border-gray-300 text-[10px] text-gray-700 font-bold flex justify-between items-center">
              <span>Showing {filteredData.length} record(s)</span>
              <span>{filters.startDate} to {filters.endDate}</span>
            </div>
          )}
        </div>
      </div>

      {/* --- SYNC MODAL --- */}
      <Modal open={syncModal.open} onClose={() => setSyncModal({open:false, record:null})} title="Update Synchronization">
        <form onSubmit={handleSyncSubmit} className="space-y-3">
          <Input type="datetime-local" label="Synchronization Time" value={syncData.sync_datetime} onChange={e => setSyncData({...syncData, sync_datetime: e.target.value})} required />
          
          <div className="border-t border-gray-200 pt-3 mt-3">
            <div className="text-[10px] font-bold text-gray-600 uppercase mb-2">Consumption Data</div>
            <div className="grid grid-cols-2 gap-2">
              <Input label="Oil (KL)" type="number" step="0.01" value={syncData.oil_used_kl} onChange={e => setSyncData({...syncData, oil_used_kl: e.target.value})} />
              <Input label="Coal (T)" type="number" step="0.01" value={syncData.coal_t} onChange={e => setSyncData({...syncData, coal_t: e.target.value})} />
              <Input label="Oil Stab. (KL)" type="number" step="0.01" value={syncData.oil_stabilization_kl} onChange={e => setSyncData({...syncData, oil_stabilization_kl: e.target.value})} />
              <Input label="Import (%)" type="number" step="0.01" value={syncData.import_percent} onChange={e => setSyncData({...syncData, import_percent: e.target.value})} />
            </div>
          </div>

          <Input label="Sync Shift Incharge" value={syncData.sync_shift_incharge} onChange={e => setSyncData({...syncData, sync_shift_incharge: e.target.value})} />
          <TextArea label="Sync Notes" value={syncData.sync_notes} onChange={e => setSyncData({...syncData, sync_notes: e.target.value})} />
          
          <div className="pt-2 flex justify-end gap-2 border-t border-gray-200">
            <button type="button" onClick={() => setSyncModal({open:false, record:null})} className={`${THEME.secondary} px-4 py-1.5 rounded`}>Cancel</button>
            <button type="submit" className={`${THEME.primary} px-5 py-1.5 rounded`}>Save</button>
          </div>
        </form>
      </Modal>

      {/* --- DETAILS MODAL --- */}
      <Modal open={detailModal.open} onClose={() => setDetailModal({open:false, record:null})} title="Shutdown Record Details" size="max-w-4xl">
        {detailModal.record && (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-start bg-gradient-to-r from-orange-50 to-white p-3 rounded-lg border border-orange-200">
              <div>
                <div className="text-[10px] font-bold text-gray-600 uppercase mb-0.5">Unit & Type</div>
                <div className="font-bold text-lg text-gray-900">{detailModal.record.unit}</div>
                <div className="text-xs text-orange-600 font-bold">{detailModal.record.shutdown_type}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold text-gray-600 uppercase mb-0.5">Duration</div>
                <div className="font-mono font-bold text-lg text-orange-600">{detailModal.record.duration || "Ongoing"}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[10px] font-bold text-gray-600 uppercase mb-1.5">Timeline</div>
                <div className="space-y-1.5 text-xs bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                  <div className="flex justify-between">
                    <span className="text-gray-600 font-semibold">Start:</span> 
                    <span className="font-mono font-bold">{fmt(detailModal.record.datetime_from)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 font-semibold">Sync:</span> 
                    <span className="font-mono font-bold">{fmt(detailModal.record.datetime_to)}</span>
                  </div>
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-gray-600 uppercase mb-1.5">Info</div>
                <div className="space-y-1.5 text-xs bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                  <div className="flex justify-between">
                    <span className="text-gray-600 font-semibold">Notification:</span> 
                    <span className="font-bold">{detailModal.record.notification_no || "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 font-semibold">Agency:</span> 
                    <span className="font-bold">{detailModal.record.responsible_agency || "-"}</span>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold text-gray-600 uppercase mb-1.5">Reason</div>
              <div className="bg-gray-50 p-2.5 rounded-lg border border-gray-200 text-gray-800 font-medium">{detailModal.record.reason || "-"}</div>
            </div>

            <div>
              <div className="text-[10px] font-bold text-gray-600 uppercase mb-1.5">Remarks</div>
              <div className="bg-gray-50 p-2.5 rounded-lg border border-gray-200 text-gray-800 font-medium">{detailModal.record.remarks || "-"}</div>
            </div>

            {detailModal.record.rca_file_path && (
              <a 
                href={`${API_BASE_URL}/${detailModal.record.rca_file_path}`} 
                target="_blank" 
                rel="noreferrer" 
                className="flex items-center gap-2 text-orange-600 hover:text-orange-700 hover:underline text-xs font-bold uppercase mt-2"
              >
                <Icons.Download /> Download RCA
              </a>
            )}
          </div>
        )}
      </Modal>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-fadeIn { animation: fadeIn 0.3s ease-out; }
        .animate-scaleIn { animation: scaleIn 0.2s ease-out; }
      `}</style>
    </div>
  );
}