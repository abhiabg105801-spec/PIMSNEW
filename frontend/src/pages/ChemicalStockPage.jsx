// =======================================================
// CHEMICAL STOCK MANAGEMENT PAGE (Enhanced Professional UI)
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
  TrendingUp,
  TrendingDown,
  RefreshCw,
  DollarSign,
  Box,
  ShoppingCart,
  ArrowUpCircle,
  ArrowDownCircle,
  BarChart3,
  FileText,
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
 * Professional Modal
 */
const Modal = ({ open, title, onClose, children, size = "md" }) => {
  if (!open) return null;
  
  const sizeClasses = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl"
  };
  
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className={`bg-white ${sizeClasses[size]} w-full rounded-lg shadow-2xl border border-gray-200 flex flex-col max-h-[90vh] transform transition-all`}>
        {/* Modal Header */}
        <div className="flex justify-between items-center px-5 py-3 border-b border-gray-200 bg-gradient-to-r from-orange-500 to-orange-600">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center">
            <Package size={16} className="mr-2" />
            {title}
          </h3>
          <button
            onClick={onClose}
            className="text-white hover:bg-white/20 p-1 rounded transition"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>
        {/* Modal Body */}
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

/**
 * Enhanced Input Row
 */
const InputRow = ({ label, value, onChange, type = "text", placeholder = "", readOnly = false, required = false }) => (
  <div className="flex flex-col space-y-1.5">
    <label className="text-[11px] font-bold text-gray-700 uppercase tracking-wide">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <input
      type={type}
      value={value}
      onChange={readOnly ? null : (e) => onChange(e.target.value)}
      placeholder={placeholder}
      readOnly={readOnly}
      step={type === "number" ? "0.01" : undefined}
      className={`w-full border-2 rounded-lg px-3 py-2 text-sm transition-all ${
        readOnly 
          ? 'bg-gray-50 border-gray-200 text-gray-500 cursor-not-allowed' 
          : 'bg-white border-gray-300 hover:border-orange-300 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200'
      }`}
    />
  </div>
);

/**
 * Action Button
 */
const ActionButton = ({ icon: Icon, onClick, className, title, disabled = false }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`p-1.5 rounded-lg transition-all hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    title={title}
  >
    <Icon size={15} />
  </button>
);

/**
 * Enhanced Stat Card
 */
const StatCard = ({ icon: Icon, label, value, color = "orange", trend, gradient = false }) => {
  const colorClasses = {
    orange: { bg: "bg-orange-50", icon: "text-orange-600", gradient: "from-orange-500 to-orange-600" },
    blue: { bg: "bg-blue-50", icon: "text-blue-600", gradient: "from-blue-500 to-blue-600" },
    green: { bg: "bg-green-50", icon: "text-green-600", gradient: "from-green-500 to-green-600" },
    red: { bg: "bg-red-50", icon: "text-red-600", gradient: "from-red-500 to-red-600" },
    purple: { bg: "bg-purple-50", icon: "text-purple-600", gradient: "from-purple-500 to-purple-600" },
  };

  const colors = colorClasses[color];

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-all p-4 group hover:border-orange-300">
      <div className="flex items-center justify-between mb-3">
        <div className={`p-2.5 rounded-lg ${gradient ? `bg-gradient-to-br ${colors.gradient} text-white` : `${colors.bg} ${colors.icon}`}`}>
          <Icon size={20} strokeWidth={2.5} />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center text-xs font-bold px-2 py-1 rounded-full ${
            trend > 0 ? 'bg-red-100 text-red-700' : trend < 0 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
          }`}>
            {trend > 0 ? <TrendingUp size={12} className="mr-1" /> : trend < 0 ? <TrendingDown size={12} className="mr-1" /> : null}
            <span>{trend > 0 ? '+' : ''}{trend}%</span>
          </div>
        )}
      </div>
      <div>
        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1">{label}</div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
      </div>
    </div>
  );
};

/* ================= Main Component ================= */
export default function ChemicalStockPage() {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);

  // --- State Hooks ---
  const [masters, setMasters] = useState([]);
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(false);

  /* ===== Filters ===== */
  const [fromDate, setFromDate] = useState(today);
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
    unit_cost: "",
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
    weighted_avg_cost: "",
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
        weighted_avg_cost: Number(c.weighted_avg_cost || 0),
      }));
      setMasters(data);

      if (!lowStockAlertShown.current) {
        const low = data.filter((c) => c.available_qty < c.minimum_stock);
        if (low.length) {
          alert(`⚠️ Low Stock Alert!\n\nThe following chemicals are below minimum stock:\n${low.map((c) => `• ${c.chemical_name}: ${c.available_qty.toFixed(2)} (Min: ${c.minimum_stock.toFixed(2)})`).join('\n')}`);
        }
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
        minimum_stock: Number(editValues.minimum_stock),
      });
      setEditingId(null);
      setEditValues({});
      loadMasters();
    } catch (error) {
      console.error("Error saving master", error);
      alert("Failed to update chemical master");
    }
  };

  const handleAddChemical = async () => {
    if (!newChemical.chemical_name) return alert("Chemical name is required");
    try {
      await api.post("/master", {
        chemical_name: newChemical.chemical_name,
        minimum_stock: Number(newChemical.minimum_stock || 0),
        weighted_avg_cost: Number(newChemical.weighted_avg_cost || 0),
      });
      setShowAddModal(false);
      setNewChemical({ chemical_name: "", minimum_stock: "", weighted_avg_cost: "" });
      loadMasters();
    } catch (error) {
      console.error("Error adding chemical", error);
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
    
    const quantity = Number(txnData.quantity);
    if (txnType === "OUT" && quantity > selectedChemical.available_qty) {
      return alert(`Insufficient stock!\nAvailable: ${selectedChemical.available_qty.toFixed(2)}\nRequested: ${quantity.toFixed(2)}`);
    }

    try {
      await api.post("/txn", {
        chemical_id: selectedChemical.id,
        txn_type: txnType,
        txn_date: txnData.date,
        txn_time: txnData.time,
        quantity: quantity,
        unit_cost: txnType === "IN" ? Number(txnData.unit_cost) : undefined,
        feed_point: txnData.feed_point || null,
        feeding_rate: txnData.feeding_rate ? Number(txnData.feeding_rate) : null,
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
        feeding_rate: "", 
        reason: "", 
        remarks: "" 
      });
      loadMasters();
      loadTxns();
    } catch(error) {
      console.error("Transaction Error", error);
      alert("Failed to save transaction");
    }
  };

  const deleteTxn = async (id) => {
    if (!window.confirm("Are you sure you want to delete this transaction?\n\nThis will reverse the stock changes.")) return;
    try {
      await api.delete(`/txn/${id}`);
      loadMasters();
      loadTxns();
    } catch (error) { 
      console.error(error);
      alert("Failed to delete transaction");
    }
  };

  // --- Calculations ---
  const filteredTxns = useMemo(() => {
    let data = txns.filter(t => 
      (!filterChemical || t.chemical_id === Number(filterChemical)) &&
      (!filterType || t.txn_type === filterType)
    ).sort((a, b) => {
      const dateCompare = new Date(`${b.txn_date}T${b.txn_time || '00:00'}`) - new Date(`${a.txn_date}T${a.txn_time || '00:00'}`);
      return dateCompare;
    });

    return data.map(t => {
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
    
    const todayOut = filteredTxns
      .filter(t => t.txn_type === "OUT")
      .reduce((sum, t) => sum + t.net_cost, 0);
    
    const todayIn = filteredTxns
      .filter(t => t.txn_type === "IN")
      .reduce((sum, t) => sum + t.net_cost, 0);

    return { totalChemicals, lowStock, totalValue, todayOut, todayIn };
  }, [masters, filteredTxns]);

  const summaryTotals = useMemo(() => {
    const totalQty = filteredTxns.reduce((sum, t) => sum + Number(t.quantity), 0);
    const totalCost = filteredTxns.reduce((sum, t) => sum + t.net_cost, 0);
    return { totalQty, totalCost };
  }, [filteredTxns]);

  const exportExcel = () => {
    const exportData = filteredTxns.map(t => ({
      Date: t.txn_date,
      Time: t.txn_time?.slice(0, 5),
      Chemical: t.chemical_name,
      Type: t.txn_type,
      Quantity: Number(t.quantity).toFixed(2),
      "Unit Cost (₹)": Number(t.unit_cost).toFixed(2),
      "Net Cost (₹)": t.net_cost.toFixed(2),
      "Feed Point": t.feed_point || "-",
      Reason: t.reason || "-",
      Remarks: t.remarks || "-"
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Transactions");
    XLSX.writeFile(wb, `Chemical_Stock_${fromDate}_${toDate}.xlsx`);
  };
  

  const exportPDF = () => {
  const params = new URLSearchParams({
    start: fromDate,
    end: toDate,
  });
  
  if (filterChemical) {
    params.append('chemical_id', filterChemical);
  }
  
  if (filterType) {
    params.append('txn_type', filterType);
  }
  
  const token = localStorage.getItem("authToken");
  
  // Open PDF in new tab
  window.open(
    `/api/chemical/txn/report/pdf?${params.toString()}`,
    '_blank'
  );
};
  // --- Render ---
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="p-6 max-w-[1600px] mx-auto">
        
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg border-2 border-gray-200 p-5 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-3 rounded-xl text-white shadow-lg">
                <Package size={28} strokeWidth={2.5} />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Chemical Inventory Management</h1>
                <p className="text-sm text-gray-600 font-medium mt-0.5">Real-time Stock Control & Transaction Tracking</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddModal(true)}
                className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white px-5 py-2.5 text-sm rounded-lg flex items-center font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
              >
                <Plus size={18} className="mr-2" strokeWidth={2.5} />
                Add Chemical
              </button>
              <button
                onClick={() => { loadMasters(); loadTxns(); }}
                className="bg-white border-2 border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-orange-400 px-5 py-2.5 text-sm rounded-lg flex items-center font-semibold shadow-md hover:shadow-lg transition-all"
              >
                <RefreshCw size={18} className="mr-2" />
                Refresh
              </button>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
          <StatCard icon={Box} label="Total Chemicals" value={stats.totalChemicals} color="blue" gradient />
          <StatCard icon={AlertTriangle} label="Low Stock Alerts" value={stats.lowStock} color="red" gradient />
          <StatCard icon={DollarSign} label="Inventory Value" value={`₹${stats.totalValue.toLocaleString('en-IN', {maximumFractionDigits: 0})}`} color="green" gradient />
          <StatCard icon={ArrowDownCircle} label="Today's Consumption" value={`₹${stats.todayOut.toLocaleString('en-IN', {maximumFractionDigits: 0})}`} color="orange" gradient />
          <StatCard icon={ArrowUpCircle} label="Today's Receipts" value={`₹${stats.todayIn.toLocaleString('en-IN',{maximumFractionDigits: 0})}`} color="purple" gradient />
</div>    {/* Master Table */}
    <div className="bg-white border-2 border-gray-200 rounded-xl shadow-lg overflow-hidden mb-6">
      <div className="px-5 py-4 border-b-2 border-gray-200 bg-gradient-to-r from-gray-50 to-white">
        <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wider flex items-center">
          <BarChart3 size={18} className="mr-2 text-orange-600" strokeWidth={2.5} />
          Stock Master Registry
        </h2>
      </div>      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-gradient-to-r from-gray-100 to-gray-50 border-b-2 border-gray-300">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wide">Chemical Name</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wide">Available Stock</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wide">Min Stock</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wide">Avg Cost/Unit</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wide">Total Value</th>
              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wide">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {loading ? (
              <tr><td colSpan="6" className="p-8 text-center text-sm text-gray-400 font-medium">Loading inventory data...</td></tr>
            ) : masters.length === 0 ? (
              <tr><td colSpan="6" className="p-8 text-center text-sm text-gray-400 font-medium">No chemicals registered yet</td></tr>
            ) : masters.map((c) => {
              const isLowStock = c.available_qty < c.minimum_stock;
              const isEditing = editingId === c.id;
              const totalValue = c.available_qty * c.weighted_avg_cost;
              return (
                <tr key={c.id} className="hover:bg-orange-50/40 transition-colors group">
                  <td className="px-4 py-3 font-bold text-gray-900 text-sm">
                    {c.chemical_name}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
                      isLowStock ? 'bg-red-100 text-red-700 border border-red-300' : 'bg-green-100 text-green-700 border border-green-300'
                    }`}>
                      {isLowStock && <AlertTriangle size={12} className="mr-1" />}
                      {c.available_qty.toFixed(2)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-700 text-sm">
                    {isEditing ? (
                      <input
                        type="number"
                        value={editValues.minimum_stock}
                        onChange={(e) => setEditValues({ ...editValues, minimum_stock: e.target.value })}
                        className="border-2 border-orange-400 rounded-lg px-2 py-1 w-24 text-right text-xs focus:ring-2 focus:ring-orange-300 outline-none"
                      />
                    ) : c.minimum_stock.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-gray-800 text-sm font-semibold">
                    ₹{c.weighted_avg_cost.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-gray-900 text-sm">
                    ₹{totalValue.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-center items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      {isEditing ? (
                        <>
                          <ActionButton icon={Save} onClick={() => saveMaster(c.id)} className="text-green-600 hover:bg-green-100" title="Save Changes" />
                          <ActionButton icon={X} onClick={() => setEditingId(null)} className="text-gray-500 hover:bg-gray-100" title="Cancel" />
                        </>
                      ) : (
                        <ActionButton 
                          icon={Edit2} 
                          onClick={() => { setEditingId(c.id); setEditValues({ minimum_stock: c.minimum_stock }); }} 
                          className="text-gray-400 hover:text-orange-600 hover:bg-orange-100" 
                          title="Edit Min Stock" 
                        />
                      )}
                      <div className="w-px h-5 bg-gray-300"></div>
                      <ActionButton 
                        icon={Plus} 
                        onClick={() => { setSelectedChemical(c); setTxnType("IN"); setTxnModal(true); }} 
                        className="text-gray-400 hover:text-green-600 hover:bg-green-100" 
                        title="Stock Receiving" 
                      />
                      <ActionButton 
                        icon={Minus} 
                        onClick={() => { setSelectedChemical(c); setTxnType("OUT"); setTxnModal(true); }} 
                        className="text-gray-400 hover:text-red-600 hover:bg-red-100" 
                        title="Stock Issuance" 
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>    {/* Transaction Log */}
    <div className="bg-white border-2 border-gray-200 rounded-xl shadow-lg overflow-hidden">
      <div 
        className="flex justify-between items-center px-5 py-4 border-b-2 border-gray-200 bg-gradient-to-r from-gray-50 to-white cursor-pointer hover:from-gray-100 hover:to-gray-50 transition-all"
        onClick={() => setShowFilters(!showFilters)}
      >
        <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wider flex items-center">
          <Zap size={18} className="mr-2 text-orange-600" strokeWidth={2.5} />
          Transaction Log
        </h2>
        <div className="flex items-center gap-3">
        <button
          onClick={(e) => { e.stopPropagation(); exportExcel(); }}
          className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-4 py-2 text-xs rounded-lg flex items-center font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
        >
          <Download size={14} className="mr-2" />
          Excel
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); exportPDF(); }}
          className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white px-4 py-2 text-xs rounded-lg flex items-center font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
        >
          <FileText size={14} className="mr-2" />
          PDF Report
        </button>
        <button className="text-gray-500 hover:text-orange-600 transition p-1">
          {showFilters ? <Minus size={20} /> : <Plus size={20} />}
        </button>
      </div>
      </div>      {/* Filters */}
      {showFilters && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-5 bg-gradient-to-r from-gray-50 to-white border-b-2 border-gray-200">
          <div>
            <label className="text-xs font-bold text-gray-700 uppercase block mb-2">From Date</label>
            <input 
              type="date" 
              value={fromDate} 
              onChange={(e) => setFromDate(e.target.value)} 
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition-all" 
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-700 uppercase block mb-2">To Date</label>
            <input 
              type="date" 
              value={toDate} 
              onChange={(e) => setToDate(e.target.value)} 
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition-all" 
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-700 uppercase block mb-2">Chemical</label>
            <select 
              value={filterChemical} 
              onChange={(e) => setFilterChemical(e.target.value)} 
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none bg-white transition-all"
            >
              <option value="">All Chemicals</option>
              {masters.map((c) => <option key={c.id} value={c.id}>{c.chemical_name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-gray-700 uppercase block mb-2">Type</label>
            <select 
              value={filterType} 
              onChange={(e) => setFilterType(e.target.value)} 
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none bg-white transition-all"
            >
              <option value="">All Types</option>
              <option value="IN">Stock IN</option>
              <option value="OUT">Stock OUT</option>
            </select>
          </div>
        </div>
      )}      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-gradient-to-r from-gray-100 to-gray-50 border-b-2 border-gray-300">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wide">Date & Time</th>
              <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wide">Chemical</th>
              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wide">Type</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wide">Quantity</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wide">Unit Cost</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wide">Net Cost</th>
              <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wide">Details</th>
              <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wide">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredTxns.length > 0 ? filteredTxns.map((t) => (
              <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <div className="font-semibold text-gray-900 text-sm">{t.txn_date}</div>
                  <div className="text-[10px] text-gray-500 font-mono mt-0.5">{t.txn_time?.slice(0, 5)}</div>
                </td>
                <td className="px-4 py-3 font-bold text-gray-900 text-sm">{t.chemical_name}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                    t.txn_type === "IN" 
                      ? "bg-green-100 text-green-700 border border-green-300" 
                      : "bg-orange-100 text-orange-700 border border-orange-300"
                  }`}>
                    {t.txn_type === "IN" ? "IN ↑" : "OUT ↓"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-gray-900 font-semibold text-sm">
                  {Number(t.quantity).toFixed(2)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-gray-800 text-sm">
                  ₹{Number(t.unit_cost || 0).toFixed(2)}
                </td>
                <td className="px-4 py-3 text-right font-mono font-bold text-gray-900 text-sm">
                  ₹{t.net_cost.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                </td>
                <td className="px-4 py-3 text-gray-700 max-w-xs text-xs">
                  {t.feed_point && <div className="text-[10px] uppercase text-gray-500 font-bold">Point: {t.feed_point}</div>}
                  <div className="truncate">{t.reason || t.remarks || '—'}</div>
                </td>
                <td className="px-4 py-3 text-center">
                  <button 
                    onClick={() => deleteTxn(t.id)} 
                    className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-all"
                    title="Delete Transaction"
                  >
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            )) : (
              <tr><td colSpan="8" className="p-8 text-center text-gray-400 text-sm font-medium">No transactions found for selected period</td></tr>
            )}
          </tbody>          {/* Summary Row */}
          {filteredTxns.length > 0 && (
            <tfoot className="bg-gradient-to-r from-orange-50 to-orange-100 border-t-2 border-orange-300">
              <tr>
                <td colSpan="3" className="px-4 py-3 text-right font-bold text-gray-900 uppercase text-sm tracking-wide">
                  Total:
                </td>
                <td className="px-4 py-3 text-right font-mono font-bold text-gray-900 text-sm">
                  {summaryTotals.totalQty.toFixed(2)}
                </td>
                <td className="px-4 py-3"></td>
                <td className="px-4 py-3 text-right font-mono font-bold text-orange-700 text-base">
                  ₹{summaryTotals.totalCost.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                </td>
                <td colSpan="2"></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>      {filteredTxns.length > 0 && (
        <div className="px-5 py-3 bg-gray-50 border-t-2 border-gray-200 text-xs text-gray-700 font-semibold flex justify-between items-center">
          <span className="flex items-center">
            <BarChart3 size={14} className="mr-2 text-orange-600" />
            Showing {filteredTxns.length} transaction(s)
          </span>
          <span className="font-mono">
            Period: {fromDate} → {toDate}
          </span>
        </div>
      )}
    </div>
  </div>  {/* Transaction Modal */}
  <Modal 
    open={txnModal} 
    title={txnType === 'IN' ? 'Stock Receiving Entry' : 'Stock Issuance Entry'} 
    onClose={() => setTxnModal(false)}
    size="md"
  >
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-orange-50 to-orange-100 p-4 rounded-lg border-2 border-orange-200">
        <div className="flex justify-between items-center">
          <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">Selected Chemical</span>
          <span className="text-base font-bold text-gray-900">{selectedChemical?.chemical_name}</span>
        </div>
        <div className="flex justify-between items-center mt-2 pt-2 border-t border-orange-300">
          <span className="text-xs font-bold text-gray-600 uppercase">Available Stock</span>
          <span className="text-sm font-bold text-orange-700">{selectedChemical?.available_qty?.toFixed(2) || '0.00'}</span>
        </div>
      </div>      <div className="grid grid-cols-2 gap-4">
        <InputRow label="Date" type="date" value={txnData.date} onChange={(v)=>setTxnData({...txnData,date:v})} required />
        <InputRow label="Time" type="time" value={txnData.time} onChange={(v)=>setTxnData({...txnData,time:v})} required />
      </div>      <div className="grid grid-cols-2 gap-4">
        <InputRow label="Quantity" type="number" value={txnData.quantity} onChange={(v)=>setTxnData({...txnData,quantity:v})} placeholder="0.00" required />
        {txnType === 'IN' && (
          <InputRow label="Unit Cost (₹)" type="number" value={txnData.unit_cost} onChange={(v)=>setTxnData({...txnData,unit_cost:v})} placeholder="0.00" required />
        )}
      </div>      {txnType === 'OUT' ? (
        <>
          <InputRow label="Feeding Point" value={txnData.feed_point} onChange={(v)=>setTxnData({...txnData,feed_point:v})} placeholder="e.g., Boiler Feed" />
          <InputRow label="Reason / Batch Number" value={txnData.reason} onChange={(v)=>setTxnData({...txnData,reason:v})} placeholder="Purpose or batch reference" />
        </>
      ) : (
        <InputRow label="PO Number / Supplier" value={txnData.reason} onChange={(v)=>setTxnData({...txnData,reason:v})} placeholder="Purchase order or supplier name" />
      )}      <InputRow label="Remarks" value={txnData.remarks} onChange={(v)=>setTxnData({...txnData,remarks:v})} placeholder="Additional notes (optional)" />      <button 
        onClick={saveTxn} 
        className="w-full mt-4 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold py-3 rounded-lg shadow-lg hover:shadow-xl transition-all transform hover:scale-[1.02] flex items-center justify-center"
      >
        {txnType === 'IN' ? <ArrowUpCircle size={18} className="mr-2" /> : <ArrowDownCircle size={18} className="mr-2" />}
        Confirm {txnType === 'IN' ? 'Receiving' : 'Issuance'}
      </button>
    </div>
  </Modal>  {/* Add Chemical Modal */}
  <Modal open={showAddModal} title="Register New Chemical" onClose={()=>setShowAddModal(false)} size="md">
    <div className="space-y-4">
      <InputRow 
        label="Chemical Name" 
        value={newChemical.chemical_name} 
        onChange={(v)=>setNewChemical({...newChemical,chemical_name:v})} 
        placeholder="e.g., Sulfuric Acid, Hydrazine Hydrate" 
        required 
      />
      <div className="grid grid-cols-2 gap-4">
        <InputRow 
          label="Minimum Stock Level" 
          type="number" 
          value={newChemical.minimum_stock} 
          onChange={(v)=>setNewChemical({...newChemical,minimum_stock:v})} 
          placeholder="0.00" 
          required 
        />
        <InputRow 
          label="Initial Cost/Unit (₹)" 
          type="number" 
          value={newChemical.weighted_avg_cost} 
          onChange={(v)=>setNewChemical({...newChemical,weighted_avg_cost:v})} 
          placeholder="0.00" 
        />
      </div>
      <button 
        onClick={handleAddChemical} 
        className="w-full mt-4 bg-gradient-to-r from-gray-800 to-gray-900 hover:from-gray-900 hover:to-black text-white font-bold py-3 rounded-lg shadow-lg hover:shadow-xl transition-all transform hover:scale-[1.02] flex items-center justify-center"
      >
        <Package size={18} className="mr-2" />
        Create Chemical Record
      </button>
    </div>
  </Modal>
</div>
);
}