// =======================================================
// CHEMICAL STOCK MANAGEMENT PAGE (Totalizer Theme)
// =======================================================

import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  Plus,
  Minus,
  Edit2,
  Save,
  X,
  Trash2,
  Download,
  AlertTriangle,
  Zap,
  Package,
  Search,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Filter,
  Calendar,
  DollarSign,
  Box,
} from "lucide-react";
import * as XLSX from "xlsx";

/* ================= API Setup ================= */
const api = axios.create({
  baseURL: "/api/chemical",
  headers: {
    Authorization: `Bearer ${localStorage.getItem("authToken") || ""}`,
  },
});

/* ================= Shared UI Components ================= */

/**
 * Compact Modal - Totalizer Style
 */
const Modal = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded shadow-lg border border-gray-300 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex justify-between items-center px-4 py-2.5 border-b border-gray-300 bg-gradient-to-r from-orange-500 to-orange-600">
          <h3 className="text-xs font-bold text-white uppercase tracking-wide">{title}</h3>
          <button
            onClick={onClose}
            className="text-white hover:text-red-200 transition"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        {/* Modal Body */}
        <div className="p-4 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

/**
 * Compact Input Row
 */
const InputRow = ({ label, value, onChange, type = "text", placeholder = "", readOnly = false }) => (
  <div className="flex flex-col space-y-1 mb-2">
    <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wide">{label}</label>
    <input
      type={type}
      value={value}
      onChange={readOnly ? null : (e) => onChange(e.target.value)}
      placeholder={placeholder}
      readOnly={readOnly}
      className={`w-full border border-gray-300 rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-orange-400 transition-all ${
        readOnly ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-white'
      }`}
    />
  </div>
);

/**
 * Action Button
 */
const ActionButton = ({ icon: Icon, onClick, className, title }) => (
  <button
    onClick={onClick}
    className={`p-1 rounded transition-all ${className}`}
    title={title}
  >
    <Icon size={14} />
  </button>
);

/**
 * Stat Card Component
 */
const StatCard = ({ icon: Icon, label, value, color = "orange", trend }) => (
  <div className={`bg-white border border-gray-300 rounded shadow-sm p-3`}>
    <div className="flex items-center justify-between">
      <div className={`p-2 rounded bg-${color}-100`}>
        <Icon size={16} className={`text-${color}-600`} />
      </div>
      {trend && (
        <div className={`flex items-center text-xs font-bold ${trend > 0 ? 'text-red-600' : 'text-green-600'}`}>
          {trend > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
          <span className="ml-1">{Math.abs(trend)}%</span>
        </div>
      )}
    </div>
    <div className="mt-2">
      <div className="text-[10px] font-bold text-gray-500 uppercase">{label}</div>
      <div className="text-lg font-bold text-gray-800">{value}</div>
    </div>
  </div>
);

/* ================= Main Component ================= */
export default function ChemicalStockPage() {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);

  // --- State Hooks ---
  const [masters, setMasters] = useState([]);
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(false);

  /* ===== Filters ===== */
  const [fromDate, setFromDate] = useState(monthStart);
  const [toDate, setToDate] = useState(today);
  const [filterChemical, setFilterChemical] = useState("");
  const [filterType, setFilterType] = useState("");
  const [showFilters, setShowFilters] = useState(true);

  /* ===== Master Edit ===== */
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({});

  /* ===== Transaction Modal ===== */
  const [txnModal, setTxnModal] = useState(false);
  const [txnType, setTxnType] = useState("IN"); 
  const [selectedChemical, setSelectedChemical] = useState(null);
  const [txnData, setTxnData] = useState({
    date: today,
    time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
    quantity: "",
    feed_point: "",
    feeding_rate: "",
    reason: "",
    remarks: "",
  });

  /* ===== Add Chemical Modal ===== */
  const [showAddModal, setShowAddModal] = useState(false);
  const [newChemical, setNewChemical] = useState({
    chemical_name: "",
    minimum_stock: "",
    unit_cost: "",
  });

  const lowStockAlertShown = useRef(false);

  // --- Data Loaders ---
  const loadMasters = async () => {
    setLoading(true);
    try {
      const res = await api.get("/master"); 
      const data = res.data.map(c => ({
        ...c,
        minimum_stock: Number(c.minimum_stock || 0),
        available_qty: Number(c.available_qty || 0),
        unit_cost: Number(c.unit_cost || 0),
      }));
      setMasters(data);

      if (!lowStockAlertShown.current) {
        const low = data.filter((c) => c.available_qty < c.minimum_stock);
        if (low.length) alert(`⚠️ Low Stock Alert: ${low.map((c) => c.chemical_name).join(", ")}`);
        lowStockAlertShown.current = true;
      }
    } catch (error) {
      console.error("Failed to load masters:", error);
    }
    setLoading(false);
  };

  const loadTxns = async () => {
    try {
      const res = await api.get("/txn", {
        params: { start: fromDate, end: toDate },
      });
      setTxns(res.data);
    } catch (error) {
      console.error("Failed to load transactions:", error);
    }
  };

  useEffect(() => {
    loadMasters();
  }, []);

  useEffect(() => {
    loadTxns();
  }, [fromDate, toDate]);

  // --- Handlers ---
  const saveMaster = async (id) => {
    try {
      await api.put(`/master/${id}`, {
        ...editValues,
        minimum_stock: Number(editValues.minimum_stock),
        unit_cost: Number(editValues.unit_cost),
      });
      setEditingId(null);
      setEditValues({});
      loadMasters();
    } catch (error) {
      console.error("Error saving master", error);
    }
  };

  const handleAddChemical = async () => {
    if (!newChemical.chemical_name) return alert("Name required");
    try {
      await api.post("/master", {
        chemical_name: newChemical.chemical_name,
        minimum_stock: Number(newChemical.minimum_stock || 0),
        unit_cost: Number(newChemical.unit_cost || 0),
      });
      setShowAddModal(false);
      setNewChemical({ chemical_name: "", minimum_stock: "", unit_cost: "" });
      loadMasters();
    } catch (error) {
      console.error("Error adding chemical", error);
    }
  };

  const saveTxn = async () => {
    if (!txnData.date || !txnData.quantity || !selectedChemical) return alert("Missing fields");
    
    const quantity = Number(txnData.quantity);
    if (txnType === "OUT" && quantity > selectedChemical.available_qty) {
        return alert(`Insufficient stock. Available: ${selectedChemical.available_qty}`);
    }

    try {
        await api.post("/txn", {
            chemical_id: selectedChemical.id,
            txn_type: txnType,
            txn_date: txnData.date,
            txn_time: txnData.time,
            quantity: quantity,
            feed_point: txnData.feed_point || null,
            feeding_rate: txnData.feeding_rate ? Number(txnData.feeding_rate) : null,
            reason: txnData.reason || null,
            remarks: txnData.remarks || null,
        });
        setTxnModal(false);
        setSelectedChemical(null);
        setTxnData({ ...txnData, quantity: "", feed_point: "", feeding_rate: "", reason: "", remarks: "" });
        loadMasters();
        loadTxns();
    } catch(error) {
        console.error("Txn Error", error);
    }
  };

  const deleteTxn = async (id) => {
    if (!window.confirm("Delete transaction?")) return;
    try {
      await api.delete(`/txn/${id}`);
      loadMasters();
      loadTxns();
    } catch (error) { console.error(error); }
  };

  // --- Calculations ---
  const filteredTxns = useMemo(() => {
    let data = txns.filter(t => 
        (!filterChemical || t.chemical_id === Number(filterChemical)) &&
        (!filterType || t.txn_type === filterType)
    ).sort((a, b) => new Date(`${b.txn_date}T${b.txn_time || '00:00'}`) - new Date(`${a.txn_date}T${a.txn_time || '00:00'}`));

    return data.map(t => ({
        ...t,
        chemical_name: masters.find(c=>c.id===t.chemical_id)?.chemical_name || 'N/A'
    }));
  }, [txns, masters, filterChemical, filterType]);

  const stats = useMemo(() => {
    const totalChemicals = masters.length;
    const lowStock = masters.filter(c => c.available_qty < c.minimum_stock).length;
    const totalValue = masters.reduce((sum, c) => sum + (c.available_qty * c.unit_cost), 0);
    const monthlyCost = txns.filter((t) => t.txn_type === "OUT").reduce((sum, t) => {
      const chem = masters.find((c) => c.id === t.chemical_id);
      return sum + (chem?.unit_cost || 0) * t.quantity;
    }, 0);

    return { totalChemicals, lowStock, totalValue, monthlyCost };
  }, [masters, txns]);

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filteredTxns);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Log");
    XLSX.writeFile(wb, `Chemical_Stock_${fromDate}_${toDate}.xlsx`);
  };

  // --- Render ---
  return (
    <div className="p-4 bg-gray-100 min-h-screen">
      
      {/* Header */}
      <div className="flex items-center justify-between bg-white p-3 rounded shadow border border-gray-300 mb-4">
        <div className="flex items-center gap-2">
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-2 rounded text-white shadow">
            <Package size={18} />
          </div>
          <div>
            <h1 className="text-sm font-bold text-gray-900">Chemical Inventory Management</h1>
            <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide">Stock Control System</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 text-xs rounded flex items-center font-bold shadow transition-all"
          >
            <Plus size={14} className="mr-1" />
            Add Chemical
          </button>
          <button
            onClick={() => { loadMasters(); loadTxns(); }}
            className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-3 py-1.5 text-xs rounded flex items-center font-semibold transition-all"
          >
            <RefreshCw size={14} className="mr-1" />
            Refresh
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-4">
        
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <StatCard icon={Box} label="Total Chemicals" value={stats.totalChemicals} color="blue" />
          <StatCard icon={AlertTriangle} label="Low Stock Items" value={stats.lowStock} color="red" />
          <StatCard icon={DollarSign} label="Total Inventory Value" value={`₹${stats.totalValue.toFixed(2)}`} color="green" />
          <StatCard icon={TrendingDown} label="Monthly Consumption" value={`₹${stats.monthlyCost.toFixed(2)}`} color="orange" />
        </div>

        {/* Master Table */}
        <div className="bg-white border border-gray-300 rounded shadow-sm overflow-hidden">
          <div className="flex justify-between items-center px-4 py-2.5 border-b border-gray-300 bg-gradient-to-r from-gray-50 to-gray-100">
            <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wide flex items-center">
              <Package size={14} className="mr-2 text-orange-600" />
              Inventory Master
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-100 border-b-2 border-gray-300">
                <tr>
                  <th className="px-3 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Chemical Name</th>
                  <th className="px-3 py-2 text-right text-[10px] font-bold text-gray-700 uppercase">Available</th>
                  <th className="px-3 py-2 text-right text-[10px] font-bold text-gray-700 uppercase">Min Stock</th>
                  <th className="px-3 py-2 text-right text-[10px] font-bold text-gray-700 uppercase">Unit Cost</th>
                  <th className="px-3 py-2 text-right text-[10px] font-bold text-gray-700 uppercase">Total Value</th>
                  <th className="px-3 py-2 text-center text-[10px] font-bold text-gray-700 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr><td colSpan="6" className="p-6 text-center text-xs text-gray-400">Loading...</td></tr>
                ) : masters.map((c) => {
                  const isLowStock = c.available_qty < c.minimum_stock;
                  const isEditing = editingId === c.id;
                  const totalValue = c.available_qty * c.unit_cost;
                  return (
                    <tr key={c.id} className="hover:bg-orange-50/30 transition group">
                      <td className="px-3 py-2 font-semibold text-gray-800">
                        {c.chemical_name}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                            isLowStock ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                        }`}>
                            {isLowStock && <AlertTriangle size={10} className="mr-1" />}
                            {c.available_qty.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right text-gray-600">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editValues.minimum_stock}
                            onChange={(e) => setEditValues({ ...editValues, minimum_stock: e.target.value })}
                            className="border border-orange-300 rounded px-2 py-1 w-20 text-right text-xs focus:ring-1 focus:ring-orange-400 outline-none"
                          />
                        ) : c.minimum_stock.toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-right text-gray-600 font-mono">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editValues.unit_cost}
                            onChange={(e) => setEditValues({ ...editValues, unit_cost: e.target.value })}
                            className="border border-orange-300 rounded px-2 py-1 w-20 text-right text-xs focus:ring-1 focus:ring-orange-400 outline-none"
                          />
                        ) : `₹${c.unit_cost.toFixed(2)}`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-gray-800">
                        ₹{totalValue.toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex justify-center items-center gap-1 opacity-50 group-hover:opacity-100 transition">
                            {isEditing ? (
                            <>
                                <ActionButton icon={Save} onClick={() => saveMaster(c.id)} className="text-green-600 hover:bg-green-50" title="Save" />
                                <ActionButton icon={X} onClick={() => setEditingId(null)} className="text-gray-500 hover:bg-gray-100" title="Cancel" />
                            </>
                            ) : (
                            <ActionButton 
                                icon={Edit2} 
                                onClick={() => { setEditingId(c.id); setEditValues({ minimum_stock: c.minimum_stock, unit_cost: c.unit_cost }); }} 
                                className="text-gray-400 hover:text-orange-600 hover:bg-orange-50" 
                                title="Edit" 
                            />
                            )}
                            <div className="w-px h-4 bg-gray-300"></div>
                            <ActionButton 
                                icon={Plus} 
                                onClick={() => { setSelectedChemical(c); setTxnType("IN"); setTxnModal(true); }} 
                                className="text-gray-400 hover:text-green-600 hover:bg-green-50" 
                                title="Stock IN" 
                            />
                            <ActionButton 
                                icon={Minus} 
                                onClick={() => { setSelectedChemical(c); setTxnType("OUT"); setTxnModal(true); }} 
                                className="text-gray-400 hover:text-red-600 hover:bg-red-50" 
                                title="Stock OUT" 
                            />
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
        <div className="bg-white border border-gray-300 rounded shadow-sm overflow-hidden">
          <div 
            className="flex justify-between items-center px-4 py-2.5 border-b border-gray-300 bg-gradient-to-r from-gray-50 to-gray-100 cursor-pointer"
            onClick={() => setShowFilters(!showFilters)}
          >
            <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wide flex items-center">
              <Zap size={14} className="mr-2 text-gray-600" />
              Transaction Log
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); exportExcel(); }}
                className="bg-gray-800 hover:bg-gray-900 text-white px-3 py-1 text-xs rounded flex items-center font-semibold shadow transition-all"
              >
                <Download size={12} className="mr-1" />
                Export
              </button>
              <button className="text-gray-400">
                {showFilters ? <Minus size={16} /> : <Plus size={16} />}
              </button>
            </div>
          </div>

          {/* Filters */}
          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 bg-gray-50 border-b border-gray-200">
              <div>
                <label className="text-[10px] font-bold text-gray-600 uppercase block mb-1">From Date</label>
                <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-orange-400 outline-none" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-600 uppercase block mb-1">To Date</label>
                <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-orange-400 outline-none" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-600 uppercase block mb-1">Chemical</label>
                <select value={filterChemical} onChange={(e) => setFilterChemical(e.target.value)} className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-white">
                  <option value="">All Chemicals</option>
                  {masters.map((c) => <option key={c.id} value={c.id}>{c.chemical_name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-600 uppercase block mb-1">Type</label>
                <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-white">
                  <option value="">All Types</option>
                  <option value="IN">Stock IN</option>
                  <option value="OUT">Stock OUT</option>
                </select>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-100 border-b-2 border-gray-300">
                <tr>
                  <th className="px-3 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Date/Time</th>
                  <th className="px-3 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Chemical</th>
                  <th className="px-3 py-2 text-center text-[10px] font-bold text-gray-700 uppercase">Type</th>
                  <th className="px-3 py-2 text-right text-[10px] font-bold text-gray-700 uppercase">Quantity</th>
                  <th className="px-3 py-2 text-left text-[10px] font-bold text-gray-700 uppercase">Details</th>
                  <th className="px-3 py-2 text-center text-[10px] font-bold text-gray-700 uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredTxns.length > 0 ? filteredTxns.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50 transition">
                    <td className="px-3 py-2">
                      <div className="font-medium text-gray-800">{t.txn_date}</div>
                      <div className="text-[9px] text-gray-400 font-mono">{t.txn_time?.slice(0, 5)}</div>
                    </td>
                    <td className="px-3 py-2 font-semibold text-gray-800">{t.chemical_name}</td>
                    <td className="px-3 py-2 text-center">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          t.txn_type === "IN" ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"
                        }`}>
                            {t.txn_type}
                        </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-gray-800 font-semibold">{Number(t.quantity).toFixed(2)}</td>
                    <td className="px-3 py-2 text-gray-600 max-w-xs truncate">
                        {t.feed_point && <span className="block text-[9px] uppercase text-gray-400">Point: {t.feed_point}</span>}
                        {t.reason || t.remarks || '-'}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button onClick={() => deleteTxn(t.id)} className="text-gray-400 hover:text-red-600 transition">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                )) : (
                    <tr><td colSpan="6" className="p-6 text-center text-gray-400 text-xs">No transactions found.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {filteredTxns.length > 0 && (
            <div className="px-4 py-2 bg-gray-50 border-t border-gray-300 text-[10px] text-gray-600 font-semibold flex justify-between">
              <span>Showing {filteredTxns.length} transaction(s)</span>
              <span>Period: {fromDate} to {toDate}</span>
            </div>
          )}
        </div>
      </div>

      {/* Transaction Modal */}
      <Modal open={txnModal} title={`${txnType === 'IN' ? 'Stock Receiving' : 'Stock Issuance'}`} onClose={() => setTxnModal(false)}>
        <div className="space-y-3">
            <div className="bg-gray-50 p-2 rounded border border-gray-200 flex justify-between items-center">
                <span className="text-[10px] font-bold text-gray-600 uppercase">Chemical</span>
                <span className="text-xs font-bold text-gray-900">{selectedChemical?.chemical_name}</span>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
                <InputRow label="Date" type="date" value={txnData.date} onChange={(v)=>setTxnData({...txnData,date:v})}/>
                <InputRow label="Time" type="time" value={txnData.time} onChange={(v)=>setTxnData({...txnData,time:v})}/>
            </div>
            
            <InputRow label="Quantity" type="number" value={txnData.quantity} onChange={(v)=>setTxnData({...txnData,quantity:v})} placeholder="0.00" />
            
            {txnType === 'OUT' ? (
                <>
                    <InputRow label="Feeding Point" value={txnData.feed_point} onChange={(v)=>setTxnData({...txnData,feed_point:v})} />
                    <InputRow label="Reason / Batch" value={txnData.reason} onChange={(v)=>setTxnData({...txnData,reason:v})} />
                </>
            ) : (
                <InputRow label="PO Number / Supplier" value={txnData.reason} onChange={(v)=>setTxnData({...txnData,reason:v})} />
            )}
            
            <InputRow label="Remarks" value={txnData.remarks} onChange={(v)=>setTxnData({...txnData,remarks:v})} />

            <button 
                onClick={saveTxn} 
                className="w-full mt-4 bg-orange-500 hover:bg-orange-600 text-white font-bold py-2 rounded shadow transition-all"
>
Confirm {txnType === 'IN' ? 'Receiving' : 'Issuance'}
</button>
</div>
</Modal>
  {/* Add Chemical Modal */}
  <Modal open={showAddModal} title="Add New Chemical" onClose={()=>setShowAddModal(false)}>
    <div className="space-y-3">
        <InputRow label="Chemical Name" value={newChemical.chemical_name} onChange={(v)=>setNewChemical({...newChemical,chemical_name:v})} placeholder="e.g. Sulfuric Acid" />
        <div className="grid grid-cols-2 gap-3">
            <InputRow label="Min Stock Level" type="number" value={newChemical.minimum_stock} onChange={(v)=>setNewChemical({...newChemical,minimum_stock:v})} placeholder="0" />
            <InputRow label="Unit Cost (₹)" type="number" value={newChemical.unit_cost} onChange={(v)=>setNewChemical({...newChemical,unit_cost:v})} placeholder="0.00" />
        </div>
        <button 
            onClick={handleAddChemical} 
            className="w-full mt-4 bg-gray-800 hover:bg-gray-900 text-white font-bold py-2 rounded shadow transition-all"
        >
            Create Chemical Record
        </button>
    </div>
  </Modal>
</div>
);
}