import React, { useEffect, useState, useRef, useMemo } from "react";
import axios from "axios";

// --- Configuration ---
const API_BASE_URL = "http://localhost:8080";
const API_URL = `${API_BASE_URL}/api/shutdowns`;

// --- Icons ---
const Icons = {
  Plus: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>,
  Minus: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4" /></svg>,
  Edit: () => <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>,
  Sync: () => <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>,
  Close: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>,
  Check: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>,
  Refresh: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>,
  Download: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>,
  Clock: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  Filter: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>,
  Search: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>,
  Power: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
};

// --- Totalizer Theme ---
const THEME = {
  primary: "bg-orange-500 hover:bg-orange-600 text-white shadow transition-all text-xs font-bold",
  secondary: "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 transition-all text-xs font-semibold",
  input: "w-full bg-white border border-gray-300 text-gray-800 text-xs rounded px-2 py-1.5 focus:ring-1 focus:ring-orange-400 focus:border-orange-400 outline-none transition-all placeholder-gray-400 disabled:bg-gray-100",
  label: "block text-[10px] font-bold text-gray-600 uppercase tracking-wide mb-1",
  card: "bg-white rounded shadow border border-gray-300 overflow-hidden",
  tableHeader: "px-3 py-2 text-left text-[10px] font-bold text-gray-700 uppercase bg-gray-100 border-b border-gray-300",
  tableCell: "px-3 py-2 text-xs border-b border-gray-200 text-gray-700",
};

/* ---------------------- Shared UI Components ---------------------- */
const Toast = ({ show, type = "success", message }) => {
  if (!show) return null;
  return (
    <div className={`fixed top-6 right-6 px-4 py-2 rounded shadow-lg text-white text-sm font-bold flex items-center gap-2 z-[60] animate-fadeIn ${type === "error" ? "bg-red-500" : "bg-emerald-500"}`}>
      {type === "error" ? "❌" : <Icons.Check />} {message}
    </div>
  );
};

const Modal = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className={`${THEME.card} w-full max-w-3xl max-h-[90vh] overflow-y-auto flex flex-col animate-scaleIn shadow-xl`}>
        <div className="flex justify-between items-center px-4 py-2.5 border-b border-gray-300 bg-gradient-to-r from-orange-500 to-orange-600">
          <h3 className="text-xs font-bold text-white uppercase tracking-wide">{title}</h3>
          <button onClick={onClose} className="text-white hover:text-red-200 transition-colors"><Icons.Close /></button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
};

const CompactInput = ({ label, className = "", ...props }) => (
  <div className={className}>
    <label className={THEME.label}>{label} {props.required && <span className="text-orange-600">*</span>}</label>
    <input className={THEME.input} {...props} />
  </div>
);

const CompactSelect = ({ label, children, className = "", ...props }) => (
  <div className={className}>
    <label className={THEME.label}>{label} {props.required && <span className="text-orange-600">*</span>}</label>
    <select className={THEME.input} {...props}>{children}</select>
  </div>
);

const CompactTextArea = ({ label, className = "", ...props }) => (
  <div className={className}>
    <label className={THEME.label}>{label}</label>
    <textarea
      className={`${THEME.input} resize both min-h-[60px]`}
      {...props}
    />
  </div>
);

/* ============================================================
   MAIN COMPONENT
============================================================ */
export default function ShutdownLogPage({ auth }) {
  const api = useMemo(() => axios.create({ baseURL: API_URL, headers: { Authorization: auth } }), [auth]);

  // Get today and 7 days ago
  const today = new Date().toISOString().split('T')[0];
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  // State
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(true);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  
  // Filters
  const [filters, setFilters] = useState({
    startDate: weekAgo,
    endDate: today,
    unit: "All"
  });

  // Modals
  const [syncModal, setSyncModal] = useState({ open: false, record: null });
  const [detailModal, setDetailModal] = useState({ open: false, record: null });

  // Forms
  const emptyShutdown = {
    unit: "Unit-1", shutdown_type: "Forced Outage", datetime_from: "", responsible_agency: "", 
    reason: "", remarks: "", shift_incharge: "", pretrip_status: "", first_cause: "",
    action_taken: "", restoration_sequence: "", notification_no: "", why_why_done: false
  };
  const [formData, setFormData] = useState(emptyShutdown);
  const [editId, setEditId] = useState(null);
  const fileInputRef = useRef(null);
  const [rcaFile, setRcaFile] = useState(null);

  const emptySync = { 
    sync_datetime: "", sync_shift_incharge: "", oil_used_kl: "", coal_t: "", 
    oil_stabilization_kl: "", import_percent: "", sync_notes: "" 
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
    Object.entries(formData).forEach(([k,v]) => fd.append(k, k === "datetime_from" ? normalizeDT(v) : v));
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
    setFormData({ ...emptyShutdown, ...rec, datetime_from: rec.datetime_from?.slice(0, 16) || "" });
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

  // Filter data
  const filteredData = history;

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <Toast {...toast} />

      <div className="max-w-7xl mx-auto space-y-4">
        
        {/* --- HEADER --- */}
        <div className="flex items-center justify-between bg-white p-3 rounded shadow border border-gray-300">
          <div className="flex items-center gap-2">
             <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-2 rounded text-white shadow">
               <Icons.Power />
             </div>
             <div>
               <h1 className="text-sm font-bold text-gray-900">Shutdown & Synchronisation Log</h1>
               <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide">Plant Availability Tracking System</p>
             </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => { setFormData(emptyShutdown); setEditId(null); setFormOpen(!formOpen); }} className={`${THEME.primary} px-3 py-1.5 rounded flex items-center gap-1`}>
              <Icons.Plus /> New Entry
            </button>
            <button onClick={loadData} className={`${THEME.secondary} px-3 py-1.5 rounded flex items-center gap-1`}>
              <Icons.Refresh /> Refresh
            </button>
          </div>
        </div>

        {/* --- FILTER PANEL --- */}
        <div className={`${THEME.card} border-t-4 border-t-blue-500`}>
          <div 
            className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200 cursor-pointer"
            onClick={() => setFilterOpen(!filterOpen)}
          >
            <span className="text-xs font-bold text-gray-700 uppercase tracking-wide flex items-center gap-2">
              <Icons.Filter /> Filter Records
            </span>
            <button className="text-gray-400 hover:text-gray-600">{filterOpen ? <Icons.Minus /> : <Icons.Plus />}</button>
          </div>
          
          {filterOpen && (
            <div className="p-4 bg-white">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <CompactInput 
                  type="date" 
                  label="From Date" 
                  value={filters.startDate}
                  onChange={e => setFilters({...filters, startDate: e.target.value})}
                />
                <CompactInput 
                  type="date" 
                  label="To Date" 
                  value={filters.endDate}
                  onChange={e => setFilters({...filters, endDate: e.target.value})}
                />
                <CompactSelect 
                  label="Unit" 
                  value={filters.unit}
                  onChange={e => setFilters({...filters, unit: e.target.value})}
                >
                  <option value="All">All Units</option>
                  <option value="Unit-1">Unit-1</option>
                  <option value="Unit-2">Unit-2</option>
                </CompactSelect>
                <div className="flex gap-2">
                  <button 
                    onClick={loadData} 
                    className={`${THEME.primary} px-4 py-2 rounded flex items-center gap-1 flex-1`}
                  >
                    <Icons.Search /> Apply Filter
                  </button>
                  <button 
                    onClick={downloadPDF} 
                    className={`${THEME.secondary} px-4 py-2 rounded flex items-center gap-1`}
                    title="Download PDF"
                  >
                    <Icons.Download />
                  </button>
                </div>
              </div>

              {/* Summary Stats */}
              <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="bg-blue-50 border border-blue-200 rounded px-3 py-2">
                  <div className="text-[10px] font-bold text-blue-600 uppercase">Total Records</div>
                  <div className="text-lg font-bold text-blue-700">{filteredData.length}</div>
                </div>
                <div className="bg-red-50 border border-red-200 rounded px-3 py-2">
                  <div className="text-[10px] font-bold text-red-600 uppercase">Open Outages</div>
                  <div className="text-lg font-bold text-red-700">{filteredData.filter(r => !r.datetime_to).length}</div>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
                  <div className="text-[10px] font-bold text-emerald-600 uppercase">Synced</div>
                  <div className="text-lg font-bold text-emerald-700">{filteredData.filter(r => r.datetime_to).length}</div>
                </div>
                <div className="bg-orange-50 border border-orange-200 rounded px-3 py-2">
                  <div className="text-[10px] font-bold text-orange-600 uppercase">Forced Outages</div>
                  <div className="text-lg font-bold text-orange-700">{filteredData.filter(r => r.shutdown_type === "Forced Outage").length}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* --- LOG ENTRY FORM --- */}
        {formOpen && (
          <div className={`${THEME.card} border-t-4 ${editId ? "border-t-blue-500" : "border-t-orange-500"} animate-fadeIn`}>
            <div className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 border-b border-orange-700">
              <span className="text-xs font-bold text-white uppercase tracking-wide">
                {editId ? "✏️ Edit Shutdown Record" : "📝 Log New Shutdown"}
              </span>
              <button onClick={() => setFormOpen(false)} className="text-white hover:text-red-200">
                <Icons.Close />
              </button>
            </div>
            
            <form onSubmit={handleShutdownSubmit} className="p-4">
              <div className="grid grid-cols-12 gap-3">
                
                {/* Row 1: Basic Info */}
                <CompactSelect className="col-span-6 md:col-span-2" label="Unit" name="unit" value={formData.unit} onChange={e => setFormData({...formData, unit: e.target.value})} required>
                  <option value="Unit-1">Unit-1</option>
                  <option value="Unit-2">Unit-2</option>
                </CompactSelect>

                <CompactSelect className="col-span-6 md:col-span-3" label="Outage Type" name="shutdown_type" value={formData.shutdown_type} onChange={e => setFormData({...formData, shutdown_type: e.target.value})}>
                  <option value="Forced Outage">Forced Outage</option>
                  <option value="Planned Outage">Planned Outage</option>
                  <option value="Strategic Outage">Strategic Outage</option>
                </CompactSelect>

                <CompactInput className="col-span-12 md:col-span-4" type="datetime-local" label="Outage Start" value={formData.datetime_from} onChange={e => setFormData({...formData, datetime_from: e.target.value})} required />
                
                <CompactInput className="col-span-6 md:col-span-3" label="Notification No." value={formData.notification_no} onChange={e => setFormData({...formData, notification_no: e.target.value})} />

                {/* Row 2: Personnel & Status */}
                <CompactInput className="col-span-6 md:col-span-3" label="Shift Incharge" value={formData.shift_incharge} onChange={e => setFormData({...formData, shift_incharge: e.target.value})} />
                <CompactInput className="col-span-6 md:col-span-3" label="Responsible Agency" value={formData.responsible_agency} onChange={e => setFormData({...formData, responsible_agency: e.target.value})} />
                <CompactTextArea className="col-span-6 md:col-span-3" label="Pre-Trip Status" value={formData.pretrip_status} onChange={e => setFormData({...formData, pretrip_status: e.target.value})} />
                <CompactTextArea className="col-span-6 md:col-span-3" label="First Cause" value={formData.first_cause} onChange={e => setFormData({...formData, first_cause: e.target.value})} />

                {/* Row 3: Details */}
                <CompactTextArea className="col-span-12 md:col-span-6" label="Action Taken" value={formData.action_taken} onChange={e => setFormData({...formData, action_taken: e.target.value})} />
                <CompactTextArea className="col-span-12 md:col-span-6" label="Restoration Sequence" value={formData.restoration_sequence} onChange={e => setFormData({...formData, restoration_sequence: e.target.value})} />

                {/* Row 4: Text Areas */}
                <CompactTextArea className="col-span-12 md:col-span-6" label="Reason for Outage" value={formData.reason} onChange={e => setFormData({...formData, reason: e.target.value})} />
                <CompactTextArea className="col-span-12 md:col-span-6" label="Remarks / Observations" value={formData.remarks} onChange={e => setFormData({...formData, remarks: e.target.value})} />
                
                {/* Footer */}
                <div className="col-span-12 flex items-center justify-between pt-2 border-t border-gray-200">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={formData.why_why_done} onChange={e => setFormData({...formData, why_why_done: e.target.checked})} className="rounded text-orange-600 focus:ring-orange-500" />
                      <span className="text-[11px] font-bold text-gray-600 uppercase">RCA Completed</span>
                    </label>
                    <input type="file" ref={fileInputRef} onChange={e => setRcaFile(e.target.files[0])} className="text-[10px] text-gray-500" />
                  </div>
                  
                  <div className="flex gap-2">
                    {editId && <button type="button" onClick={() => {setEditId(null); setFormData(emptyShutdown); setFormOpen(false);}} className="text-xs text-red-500 hover:underline">Cancel</button>}
                    <button type="submit" className={`${THEME.primary} px-5 py-2 rounded`}>
                      {editId ? "Update Record" : "Save Record"}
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
            <table className="w-full">
              <thead>
                <tr>
                  <th className="w-1 bg-gray-100 border-b-2 border-gray-300"></th>
                  <th className={THEME.tableHeader}>Status</th>
                  <th className={THEME.tableHeader}>Unit / Type</th>
                  <th className={THEME.tableHeader}>Outage Start</th>
                  <th className={THEME.tableHeader}>Sync Time</th>
                  <th className={THEME.tableHeader}>Duration</th>
                  <th className={THEME.tableHeader}>Reason</th>
                  <th className={THEME.tableHeader}>Agency</th>
                  <th className={`${THEME.tableHeader} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="9" className="p-6 text-center text-xs text-gray-400 font-medium">Loading...</td></tr>
                ) : filteredData.length === 0 ? (
                  <tr><td colSpan="9" className="p-6 text-center text-xs text-gray-400 font-medium">No records found for selected filters.</td></tr>
                ) : (
                  filteredData.map(row => (
                    <tr key={row.id} className="hover:bg-orange-50/50 group transition-colors">
                      <td className={`w-1 ${row.datetime_to ? 'bg-emerald-500' : 'bg-red-500'}`}></td>
                      <td className={THEME.tableCell}>
                        {row.datetime_to ? 
                          <span className="inline-flex px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-700 uppercase">✓ Synced</span> : 
                          <span className="inline-flex px-2 py-0.5 rounded text-[9px] font-bold bg-red-100 text-red-700 uppercase animate-pulse">● Open</span>
                        }
                      </td>
                      <td className={THEME.tableCell}>
                        <div className="font-bold text-gray-800">{row.unit}</div>
                        <div className="text-[9px] text-gray-500 uppercase">{row.shutdown_type}</div>
                      </td>
                      <td className={THEME.tableCell}>
                        <div className="font-mono text-[11px] text-gray-700">{fmt(row.datetime_from)}</div>
                      </td>
                      <td className={THEME.tableCell}>
                        <div className="font-mono text-[11px] text-gray-600">{fmt(row.datetime_to)}</div>
                      </td>
                      <td className={THEME.tableCell}>
                        <span className="font-mono font-semibold text-orange-600">{row.duration || "-"}</span>
                      </td>
                      <td className={THEME.tableCell}>
                        <div className="truncate max-w-[150px]" title={row.reason}>{row.reason || "-"}</div>
                      </td>
                      <td className={THEME.tableCell}>
                        <div className="truncate max-w-[100px]" title={row.responsible_agency}>{row.responsible_agency || "-"}</div>
                      </td>
                      <td className={`${THEME.tableCell} text-right`}>
                        <div className="flex justify-end gap-1 opacity-50 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => { setDetailModal({open:true, record:row}) }} className="p-1 hover:bg-blue-50 rounded text-blue-600" title="Details">
                            <Icons.Search />
                          </button>
                          <button onClick={() => startEdit(row)} className="p-1 hover:bg-orange-50 rounded text-orange-600" title="Edit">
<Icons.Edit />
</button>
<button onClick={() => startSync(row)} className="p-1 hover:bg-emerald-50 rounded text-emerald-600" title="Sync">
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
      {/* Table Footer with Count */}
      {filteredData.length > 0 && (
        <div className="px-4 py-2 bg-gray-50 border-t border-gray-300 text-[10px] text-gray-600 font-semibold flex justify-between items-center">
          <span>Showing {filteredData.length} record(s)</span>
          <span>From {filters.startDate} to {filters.endDate}</span>
        </div>
      )}
    </div>
  </div>

  {/* --- MODALS --- */}
  
  {/* SYNC MODAL */}
  <Modal open={syncModal.open} onClose={() => setSyncModal({open:false, record:null})} title="Update Synchronization">
    <form onSubmit={handleSyncSubmit} className="space-y-3">
      <CompactInput type="datetime-local" label="Synchronization Date & Time" value={syncData.sync_datetime} onChange={e => setSyncData({...syncData, sync_datetime: e.target.value})} required />
      
      <div className="border-t border-gray-200 pt-2 mt-2">
        <div className="text-[10px] font-bold text-gray-500 uppercase mb-2">Consumption Data</div>
        <div className="grid grid-cols-2 gap-3">
          <CompactInput label="Oil Used (KL)" type="number" step="0.01" value={syncData.oil_used_kl} onChange={e => setSyncData({...syncData, oil_used_kl: e.target.value})} />
          <CompactInput label="Coal Used (T)" type="number" step="0.01" value={syncData.coal_t} onChange={e => setSyncData({...syncData, coal_t: e.target.value})} />
          <CompactInput label="Oil Stabilization (KL)" type="number" step="0.01" value={syncData.oil_stabilization_kl} onChange={e => setSyncData({...syncData, oil_stabilization_kl: e.target.value})} />
          <CompactInput label="Import (%)" type="number" step="0.01" value={syncData.import_percent} onChange={e => setSyncData({...syncData, import_percent: e.target.value})} />
        </div>
      </div>

      <CompactInput label="Sync Shift Incharge" value={syncData.sync_shift_incharge} onChange={e => setSyncData({...syncData, sync_shift_incharge: e.target.value})} />
      <CompactTextArea label="Sync Notes" value={syncData.sync_notes} onChange={e => setSyncData({...syncData, sync_notes: e.target.value})} />
      
      <div className="pt-2 flex justify-end gap-2">
        <button type="button" onClick={() => setSyncModal({open:false, record:null})} className={`${THEME.secondary} px-4 py-2 rounded`}>Cancel</button>
        <button type="submit" className={`${THEME.primary} px-5 py-2 rounded`}>Save & Sync</button>
      </div>
    </form>
  </Modal>

  {/* DETAILS MODAL */}
  <Modal open={detailModal.open} onClose={() => setDetailModal({open:false, record:null})} title="Shutdown Record Details">
    {detailModal.record && (
      <div className="space-y-4 text-xs">
        <div className="flex justify-between items-start bg-gradient-to-r from-orange-50 to-white p-3 rounded border border-orange-200">
          <div>
            <div className="text-[10px] font-bold text-gray-500 uppercase">Unit & Type</div>
            <div className="font-bold text-lg text-gray-800">{detailModal.record.unit}</div>
            <div className="text-xs text-orange-600 font-semibold">{detailModal.record.shutdown_type}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold text-gray-500 uppercase">Total Duration</div>
            <div className="font-mono font-bold text-lg text-orange-600">{detailModal.record.duration || "Ongoing"}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">Timeline</div>
            <div className="space-y-1 text-xs bg-gray-50 p-2 rounded border border-gray-200">
              <div className="flex justify-between"><span className="text-gray-500">Start:</span> <span className="font-mono">{fmt(detailModal.record.datetime_from)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Sync:</span> <span className="font-mono">{fmt(detailModal.record.datetime_to)}</span></div>
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">Personnel</div>
            <div className="space-y-1 text-xs bg-gray-50 p-2 rounded border border-gray-200">
              <div className="flex justify-between"><span className="text-gray-500">Agency:</span> <span>{detailModal.record.responsible_agency || "-"}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Incharge:</span> <span>{detailModal.record.shift_incharge || "-"}</span></div>
            </div>
          </div>
        </div>

        <div>
          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">Reason</div>
          <div className="bg-gray-50 p-2 rounded border border-gray-200 text-gray-700">{detailModal.record.reason || "-"}</div>
        </div>

        <div>
          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">Remarks</div>
          <div className="bg-gray-50 p-2 rounded border border-gray-200 text-gray-700">{detailModal.record.remarks || "-"}</div>
        </div>

        {detailModal.record.rca_file_path && (
          <a href={`${API_BASE_URL}/${detailModal.record.rca_file_path}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-blue-600 hover:underline text-xs font-bold uppercase mt-2">
            <Icons.Download /> Download RCA Document
          </a>
        )}
      </div>
    )}
  </Modal>

</div>
);
}