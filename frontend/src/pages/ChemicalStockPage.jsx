// =======================================================
// CHEMICAL STOCK MANAGEMENT - ULTRA COMPACT ENHANCED
// =======================================================

import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Plus, Minus, Edit2, Save, X, Trash2, Download, AlertTriangle,
  Package, TrendingUp, TrendingDown, RefreshCw, Box, FileText,
  ArrowUpCircle, ArrowDownCircle, BarChart3,
} from "lucide-react";
import * as XLSX from "xlsx";

const api = axios.create({
  baseURL: "/api/chemical",
  headers: { Authorization: `Bearer ${localStorage.getItem("authToken") || ""}` },
});

/* ================= COMPACT MODAL ================= */
const CompactModal = ({ open, title, onClose, children }) => {
  if (!open) return null;
  
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white max-w-2xl w-full rounded-lg shadow-2xl border border-gray-200 max-h-[90vh] flex flex-col">
        <div className="flex justify-between items-center px-4 py-2 border-b border-gray-200 bg-gradient-to-r from-orange-500 to-orange-600">
          <h3 className="text-xs font-bold text-white uppercase flex items-center">
            <Package size={14} className="mr-2" />
            {title}
          </h3>
          <button onClick={onClose} className="text-white hover:bg-white/20 p-1 rounded" aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="p-4 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

/* ================= COMPACT INPUT ================= */
const CompactInput = ({ label, value, onChange, type = "text", placeholder = "", required = false }) => (
  <div className="flex flex-col space-y-1">
    <label className="text-[10px] font-bold text-gray-700 uppercase">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      step={type === "number" ? "0.01" : undefined}
      className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs hover:border-orange-300 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-200"
    />
  </div>
);

/* ================= STAT CARD ================= */
const StatCard = ({ icon: Icon, label, value, color = "orange" }) => {
  const colors = {
    orange: "from-orange-500 to-orange-600",
    blue: "from-blue-500 to-blue-600",
    green: "from-green-500 to-green-600",
    red: "from-red-500 to-red-600",
    purple: "from-purple-500 to-purple-600",
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-3">
      <div className="flex items-center justify-between mb-2">
        <div className={`p-1.5 rounded-lg bg-gradient-to-br ${colors[color]} text-white`}>
          <Icon size={16} strokeWidth={2.5} />
        </div>
      </div>
      <div className="text-[9px] font-bold text-gray-500 uppercase mb-0.5">{label}</div>
      <div className="text-lg font-bold text-gray-900">{value}</div>
    </div>
  );
};

/* ================= MAIN COMPONENT ================= */
export default function ChemicalStockPage() {
  const today = new Date().toISOString().slice(0, 10);

  const [masters, setMasters] = useState([]);
  const [txns, setTxns] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(false);

  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [filterChemical, setFilterChemical] = useState("");
  const [filterType, setFilterType] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({});

  const [txnModal, setTxnModal] = useState(false);
  const [txnType, setTxnType] = useState("IN");
  const [selectedChemical, setSelectedChemical] = useState(null);
  const [txnData, setTxnData] = useState({
    date: today,
    time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
    quantity: "",
    unit_cost: "",
    feed_point: "",
    reason: "",
    remarks: "",
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [newChemical, setNewChemical] = useState({
    chemical_name: "",
    minimum_stock: "",
    initial_stock: "",
    initial_cost: "",
  });

  const loadMasters = async () => {
    setLoading(true);
    try {
      const res = await api.get("/master");
      setMasters(res.data.map(c => ({
        ...c,
        minimum_stock: Number(c.minimum_stock || 0),
        available_qty: Number(c.available_qty || 0),
        weighted_avg_cost: Number(c.weighted_avg_cost || 0),
      })));
    } catch (error) {
      console.error("Failed to load masters:", error);
    }
    setLoading(false);
  };

  const loadTxns = async () => {
    try {
      const res = await api.get("/txn", { params: { start: fromDate, end: toDate } });
      setTxns(res.data);
    } catch (error) {
      console.error("Failed to load transactions:", error);
    }
  };

  const loadSummary = async () => {
    try {
      const res = await api.get("/summary", { params: { start: fromDate, end: toDate } });
      setSummary(res.data);
    } catch (error) {
      console.error("Failed to load summary:", error);
    }
  };

  useEffect(() => { loadMasters(); }, []);
  useEffect(() => { loadTxns(); loadSummary(); }, [fromDate, toDate]);

  const saveMaster = async (id) => {
    try {
      await api.put(`/master/${id}`, { minimum_stock: Number(editValues.minimum_stock) });
      setEditingId(null);
      setEditValues({});
      loadMasters();
    } catch (error) {
      alert("Failed to update");
    }
  };

  const handleAddChemical = async () => {
    if (!newChemical.chemical_name) return alert("Chemical name is required");
    try {
      await api.post("/master", {
        chemical_name: newChemical.chemical_name,
        minimum_stock: Number(newChemical.minimum_stock || 0),
        initial_stock: Number(newChemical.initial_stock || 0),
        initial_cost: Number(newChemical.initial_cost || 0),
      });
      setShowAddModal(false);
      setNewChemical({ chemical_name: "", minimum_stock: "", initial_stock: "", initial_cost: "" });
      loadMasters();
      loadTxns();
    } catch (error) {
      alert("Failed to add chemical");
    }
  };

  const saveTxn = async () => {
    if (!txnData.date || !txnData.quantity || !selectedChemical) {
      return alert("Please fill all required fields");
    }
    
    if (txnType === "IN" && !txnData.unit_cost) {
      return alert("Unit cost is required for stock receiving");
    }

    try {
      await api.post("/txn", {
        chemical_id: selectedChemical.id,
        txn_type: txnType,
        txn_date: txnData.date,
        txn_time: txnData.time,
        quantity: Number(txnData.quantity),
        unit_cost: txnType === "IN" ? Number(txnData.unit_cost) : undefined,
        feed_point: txnData.feed_point || null,
        reason: txnData.reason || null,
        remarks: txnData.remarks || null,
      });
      setTxnModal(false);
      setSelectedChemical(null);
      setTxnData({ 
        date: today,
        time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
        quantity: "", 
        unit_cost: "",
        feed_point: "", 
        reason: "", 
        remarks: "" 
      });
      loadMasters();
      loadTxns();
      loadSummary();
    } catch(error) {
      alert("Failed to save transaction");
    }
  };

  const deleteTxn = async (id) => {
    if (!window.confirm("Delete this transaction?")) return;
    try {
      await api.delete(`/txn/${id}`);
      loadMasters();
      loadTxns();
      loadSummary();
    } catch (error) {
      alert("Failed to delete");
    }
  };

  const filteredTxns = useMemo(() => {
    return txns.filter(t => 
      (!filterChemical || t.chemical_id === Number(filterChemical)) &&
      (!filterType || t.txn_type === filterType)
    ).sort((a, b) => 
      new Date(`${b.txn_date}T${b.txn_time || '00:00'}`) - new Date(`${a.txn_date}T${a.txn_time || '00:00'}`)
    ).map(t => {
      const chem = masters.find(c => c.id === t.chemical_id);
      return {
        ...t,
        chemical_name: chem?.chemical_name || 'N/A',
        net_cost: Number(t.quantity) * Number(t.unit_cost || 0)
      };
    });
  }, [txns, masters, filterChemical, filterType]);

  const stats = useMemo(() => {
    const totalChemicals = masters.length;
    const lowStock = masters.filter(c => c.available_qty < c.minimum_stock).length;
    const totalValue = masters.reduce((sum, c) => sum + (c.available_qty * c.weighted_avg_cost), 0);
    const todayOut = filteredTxns.filter(t => t.txn_type === "OUT").reduce((sum, t) => sum + t.net_cost, 0);
    const todayIn = filteredTxns.filter(t => t.txn_type === "IN").reduce((sum, t) => sum + t.net_cost, 0);
    return { totalChemicals, lowStock, totalValue, todayOut, todayIn };
  }, [masters, filteredTxns]);

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filteredTxns.map(t => ({
      Date: t.txn_date,
      Time: t.txn_time?.slice(0, 5),
      Chemical: t.chemical_name,
      Type: t.txn_type,
      Quantity: Number(t.quantity).toFixed(2),
      "Prev Stock": Number(t.previous_stock || 0).toFixed(2),
      "Updated Stock": Number(t.updated_stock || 0).toFixed(2),
      "Unit Cost": Number(t.unit_cost).toFixed(2),
      "Net Cost": t.net_cost.toFixed(2),
    })));
    
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Transactions");
    XLSX.writeFile(wb, `Chemical_Stock_${fromDate}_${toDate}.xlsx`);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-3">
      <div className="max-w-[1800px] mx-auto space-y-3">
        
        {/* Compact Header */}
        <div className="bg-white rounded-lg shadow border border-gray-200 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-2 rounded-lg text-white">
              <Package size={20} />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900">Chemical Inventory</h1>
              <p className="text-[10px] text-gray-600 font-medium">Real-time Stock Control</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowAddModal(true)} className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-3 py-1.5 text-xs rounded flex items-center font-bold shadow">
              <Plus size={14} className="mr-1" /> Add Chemical
            </button>
            <button onClick={() => { loadMasters(); loadTxns(); loadSummary(); }} className="bg-white border border-gray-300 text-gray-700 px-3 py-1.5 text-xs rounded flex items-center font-semibold">
              <RefreshCw size={14} className="mr-1" /> Refresh
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-5 gap-3">
          <StatCard icon={Box} label="Total Items" value={stats.totalChemicals} color="blue" />
          <StatCard icon={AlertTriangle} label="Low Stock" value={stats.lowStock} color="red" />
          <StatCard icon={Package} label="Inventory Value" value={`₹${Math.round(stats.totalValue).toLocaleString('en-IN')}`} color="green" />
          <StatCard icon={ArrowDownCircle} label="Consumption" value={`₹${Math.round(stats.todayOut).toLocaleString('en-IN')}`} color="orange" />
          <StatCard icon={ArrowUpCircle} label="Receipts" value={`₹${Math.round(stats.todayIn).toLocaleString('en-IN')}`} color="purple" />
        </div>

        {/* Master Table */}
        <div className="bg-white border border-gray-200 rounded-lg shadow overflow-hidden">
          <div className="px-3 py-2 border-b border-gray-200 bg-gray-50">
            <h2 className="text-xs font-bold text-gray-800 uppercase flex items-center">
              <BarChart3 size={14} className="mr-2 text-orange-600" />
              Stock Master ({fromDate} to {toDate})
            </h2>
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="min-w-full text-[11px]">
              <thead className="bg-gray-100 border-b border-gray-300 sticky top-0">
                <tr>
                  <th className="px-2 py-2 text-left font-bold text-gray-700 uppercase">Chemical</th>
                  <th className="px-2 py-2 text-right font-bold text-gray-700 uppercase">Stock</th>
                  <th className="px-2 py-2 text-right font-bold text-gray-700 uppercase">Min</th>
                  <th className="px-2 py-2 text-right font-bold text-gray-700 uppercase">Avg Cost</th>
                  <th className="px-2 py-2 text-right font-bold text-gray-700 uppercase">Total ₹</th>
                  <th className="px-2 py-2 text-right font-bold text-gray-700 uppercase text-green-700">Received</th>
                  <th className="px-2 py-2 text-right font-bold text-gray-700 uppercase text-orange-700">Consumed</th>
                  <th className="px-2 py-2 text-center font-bold text-gray-700 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr><td colSpan="8" className="p-4 text-center text-gray-400">Loading...</td></tr>
                ) : masters.length === 0 ? (
                  <tr><td colSpan="8" className="p-4 text-center text-gray-400">No chemicals registered</td></tr>
                ) : masters.map((c) => {
                  const isLowStock = c.available_qty < c.minimum_stock;
                  const isEditing = editingId === c.id;
                  const totalValue = c.available_qty * c.weighted_avg_cost;
                  const chemSummary = summary[c.id] || {};
                  
                  return (
                    <tr key={c.id} className="hover:bg-orange-50/40 group">
                      <td className="px-2 py-2 font-bold text-gray-900">{c.chemical_name}</td>
                      <td className="px-2 py-2 text-right">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isLowStock ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                        }`}>
                          {c.available_qty.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right text-gray-700">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editValues.minimum_stock}
                            onChange={(e) => setEditValues({ ...editValues, minimum_stock: e.target.value })}
                            className="border border-orange-400 rounded px-1 py-0.5 w-16 text-right text-[10px]"
                          />
                        ) : c.minimum_stock.toFixed(2)}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-gray-800 font-semibold">₹{c.weighted_avg_cost.toFixed(2)}</td>
                      <td className="px-2 py-2 text-right font-mono font-bold text-gray-900">₹{totalValue.toFixed(0)}</td>
                      <td className="px-2 py-2 text-right">
                        <div className="text-green-700 font-bold">{(chemSummary.total_in_qty || 0).toFixed(1)}</div>
                        <div className="text-[9px] text-green-600 font-mono">₹{(chemSummary.total_in_value || 0).toFixed(0)}</div>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <div className="text-orange-700 font-bold">{(chemSummary.total_out_qty || 0).toFixed(1)}</div>
                        <div className="text-[9px] text-orange-600 font-mono">₹{(chemSummary.total_out_value || 0).toFixed(0)}</div>
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex justify-center gap-1 opacity-60 group-hover:opacity-100">
                          {isEditing ? (
                            <>
                              <button onClick={() => saveMaster(c.id)} className="text-green-600 hover:bg-green-100 p-1 rounded"><Save size={12} /></button>
                              <button onClick={() => setEditingId(null)} className="text-gray-500 hover:bg-gray-100 p-1 rounded"><X size={12} /></button>
                            </>
                          ) : (
                            <button onClick={() => { setEditingId(c.id); setEditValues({ minimum_stock: c.minimum_stock }); }} className="text-gray-400 hover:text-orange-600 p-1 rounded"><Edit2 size={11} /></button>
                          )}
                          <button onClick={() => { setSelectedChemical(c); setTxnType("IN"); setTxnModal(true); }} className="text-gray-400 hover:text-green-600 p-1 rounded"><Plus size={11} /></button>
                          <button onClick={() => { setSelectedChemical(c); setTxnType("OUT"); setTxnModal(true); }} className="text-gray-400 hover:text-red-600 p-1 rounded"><Minus size={11} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Transaction Log */}
        <div className="bg-white border border-gray-200 rounded-lg shadow overflow-hidden">
          <div className="px-3 py-2 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
            <h2 className="text-xs font-bold text-gray-800 uppercase flex items-center">
              <FileText size={14} className="mr-2 text-orange-600" />
              Transaction Log
            </h2>
            <button onClick={exportExcel} className="bg-green-600 text-white px-2 py-1 text-[10px] rounded flex items-center font-bold">
              <Download size={11} className="mr-1" /> Excel
            </button>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-4 gap-2 p-3 bg-gray-50 border-b border-gray-200">
            <div>
              <label className="text-[9px] font-bold text-gray-700 uppercase block mb-1">From</label>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full border border-gray-300 rounded px-2 py-1 text-[10px]" />
            </div>
            <div>
              <label className="text-[9px] font-bold text-gray-700 uppercase block mb-1">To</label>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full border border-gray-300 rounded px-2 py-1 text-[10px]" />
            </div>
            <div>
              <label className="text-[9px] font-bold text-gray-700 uppercase block mb-1">Chemical</label>
              <select value={filterChemical} onChange={(e) => setFilterChemical(e.target.value)} className="w-full border border-gray-300 rounded px-2 py-1 text-[10px]">
                <option value="">All</option>
                {masters.map((c) => <option key={c.id} value={c.id}>{c.chemical_name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[9px] font-bold text-gray-700 uppercase block mb-1">Type</label>
              <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="w-full border border-gray-300 rounded px-2 py-1 text-[10px]">
                <option value="">All</option>
                <option value="IN">IN</option>
                <option value="OUT">OUT</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto max-h-80">
            <table className="min-w-full text-[10px]">
              <thead className="bg-gray-100 border-b border-gray-300 sticky top-0">
                <tr>
                  <th className="px-2 py-1.5 text-left font-bold text-gray-700 uppercase">Date</th>
                  <th className="px-2 py-1.5 text-left font-bold text-gray-700 uppercase">Chemical</th>
                  <th className="px-2 py-1.5 text-center font-bold text-gray-700 uppercase">Type</th>
                  <th className="px-2 py-1.5 text-right font-bold text-gray-700 uppercase">Qty</th>
                  <th className="px-2 py-1.5 text-right font-bold text-gray-700 uppercase">Prev Stock</th>
                  <th className="px-2 py-1.5 text-right font-bold text-gray-700 uppercase">Updated</th>
                  <th className="px-2 py-1.5 text-right font-bold text-gray-700 uppercase">Cost</th>
                  <th className="px-2 py-1.5 text-right font-bold text-gray-700 uppercase">Total ₹</th>
                  <th className="px-2 py-1.5 text-center font-bold text-gray-700 uppercase">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredTxns.length > 0 ? filteredTxns.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50">
                    <td className="px-2 py-1.5">
                      <div className="font-semibold text-gray-900">{t.txn_date}</div>
                      <div className="text-[9px] text-gray-500 font-mono">{t.txn_time?.slice(0, 5)}</div>
                    </td>
                    <td className="px-2 py-1.5 font-bold text-gray-900">{t.chemical_name}</td>
                    <td className="px-2 py-1.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        t.txn_type === "IN" ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"
                      }`}>
                        {t.txn_type}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono text-gray-900 font-semibold">{Number(t.quantity).toFixed(2)}</td>
                    <td className="px-2 py-1.5 text-right font-mono text-gray-600">{Number(t.previous_stock || 0).toFixed(2)}</td>
                    <td className="px-2 py-1.5 text-right font-mono text-gray-900 font-bold">{Number(t.updated_stock || 0).toFixed(2)}</td>
                    <td className="px-2 py-1.5 text-right font-mono text-gray-800">₹{Number(t.unit_cost || 0).toFixed(2)}</td>
                    <td className="px-2 py-1.5 text-right font-mono font-bold text-gray-900">₹{t.net_cost.toFixed(0)}</td>
                    <td className="px-2 py-1.5 text-center">
                      <button onClick={() => deleteTxn(t.id)} className="text-gray-400 hover:text-red-600 p-1 rounded">
                        <Trash2 size={11} />
                      </button>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="9" className="p-4 text-center text-gray-400">No transactions</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Transaction Modal */}
      <CompactModal open={txnModal} title={txnType === 'IN' ? 'Stock IN' : 'Stock OUT'} onClose={() => setTxnModal(false)}>
        <div className="space-y-3">
          <div className="bg-orange-50 p-3 rounded border border-orange-200">
            <div className="flex justify-between text-xs">
              <span className="font-bold text-gray-600">Chemical:</span>
              <span className="font-bold text-gray-900">{selectedChemical?.chemical_name}</span>
            </div>
            <div className="flex justify-between text-xs mt-1">
              <span className="font-bold text-gray-600">Available:</span>
              <span className="font-bold text-orange-700">{selectedChemical?.available_qty?.toFixed(2)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <CompactInput label="Date" type="date" value={txnData.date} onChange={(v)=>setTxnData({...txnData,date:v})} required />
            <CompactInput label="Time" type="time" value={txnData.time} onChange={(v)=>setTxnData({...txnData,time:v})} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <CompactInput label="Quantity" type="number" value={txnData.quantity} onChange={(v)=>setTxnData({...txnData,quantity:v})} required />
            {txnType === 'IN' && (
              <CompactInput label="Unit Cost (₹)" type="number" value={txnData.unit_cost} onChange={(v)=>setTxnData({...txnData,unit_cost:v})} required />
            )}
          </div>

          {txnType === 'OUT' && (
            <CompactInput label="Feed Point" value={txnData.feed_point} onChange={(v)=>setTxnData({...txnData,feed_point:v})} />
          )}

          <CompactInput label="Remarks" value={txnData.remarks} onChange={(v)=>setTxnData({...txnData,remarks:v})} />

          <button onClick={saveTxn} className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white font-bold py-2 rounded flex items-center justify-center text-xs">
            {txnType === 'IN' ? <ArrowUpCircle size={14} className="mr-1" /> : <ArrowDownCircle size={14} className="mr-1" />}
            Confirm {txnType}
          </button>
        </div>
      </CompactModal>

      {/* Add Chemical Modal */}
      <CompactModal open={showAddModal} title="Register Chemical" onClose={()=>setShowAddModal(false)}>
        <div className="space-y-3">
          <CompactInput label="Chemical Name" value={newChemical.chemical_name} onChange={(v)=>setNewChemical({...newChemical,chemical_name:v})} required />
          
          <div className="grid grid-cols-2 gap-3">
            <CompactInput label="Min Stock" type="number" value={newChemical.minimum_stock} onChange={(v)=>setNewChemical({...newChemical,minimum_stock:v})} required />
            <CompactInput label="Initial Stock" type="number" value={newChemical.initial_stock} onChange={(v)=>setNewChemical({...newChemical,initial_stock:v})} placeholder="Opening balance" />
          </div>

          <CompactInput label="Initial Cost/Unit (₹)" type="number" value={newChemical.initial_cost} onChange={(v)=>setNewChemical({...newChemical,initial_cost:v})} placeholder="For initial stock valuation" />

          <button onClick={handleAddChemical} className="w-full bg-gray-800 text-white font-bold py-2 rounded flex items-center justify-center text-xs">
            <Package size={14} className="mr-1" />
            Create Chemical
          </button>
        </div>
      </CompactModal>
    </div>
  );
}