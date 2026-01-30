import React, { useState, useEffect } from "react";
import { Save, RefreshCw, Truck, Download, Filter, X, Edit2, Calendar, FileText, Package, Gauge } from "lucide-react";
import * as XLSX from 'xlsx';

/* =============================
   COMPACT INPUT COMPONENTS
============================= */

const CompactInput = ({ label, value, onChange, type = "text", unit = "", required = false, placeholder = "" }) => (
  <div className="flex items-center gap-2 py-1.5 border-b border-gray-200 hover:bg-gray-50 px-2 transition-colors">
    <label className="text-[10px] font-semibold text-gray-600 min-w-[100px] uppercase tracking-wide">
      {label} {required && <span className="text-orange-500">*</span>}
    </label>
    <div className="flex items-center gap-1 flex-1">
      <input
        type={type}
        value={value ?? ""}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        className="flex-1 px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-white"
      />
      {unit && <span className="text-[9px] text-gray-500 font-medium min-w-[35px]">{unit}</span>}
    </div>
  </div>
);

const CompartmentInput = ({ compartment, index, onChange }) => (
  <div className="flex items-center gap-2 py-1.5 border-b border-gray-200 hover:bg-gray-50 px-2 transition-colors">
    <label className="text-[10px] font-semibold text-gray-600 min-w-[100px] uppercase tracking-wide">
      Comp {index + 1}
    </label>
    <div className="flex items-center gap-1 flex-1">
      <input
        type="number"
        step="0.01"
        value={compartment.dip ?? ""}
        onChange={(e) => onChange(index, 'dip', e.target.value)}
        placeholder="Dip"
        className="flex-1 px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 bg-white"
      />
      <div className="text-xs font-semibold text-green-700 min-w-[70px] text-right">
        {compartment.kl || "0.00"} KL
      </div>
    </div>
  </div>
);

export default function UnloadingModule({ api, tankStatus, selectedOilType, onRefresh }) {
  const today = new Date().toISOString().slice(0, 10);
  const oneYearAgo = new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().slice(0, 10);
  const now = new Date().toTimeString().slice(0, 5);

  const emptyForm = {
    plant: "JSLO",
    area: "2x125 MW CPP",
    oil_type: selectedOilType,
    oil_company: "",
    oil_depot: "",
    vehicle_no: "",
    transporter: "",
    gross_wt: "",
    tare_wt: "",
    net_wt: "",
    net_kl: "",
    density: "",
    temperature: "15",
    density_15: "",
    dip1: "",
    dip2: "",
    dip3: "",
    dip4: "",
    vehicle_capacity: "25",
    tank1_initial: "",
    tank1_final: "",
    tank2_initial: "",
    tank2_final: "",
    kl_per_meter_tank1: "50",
    kl_per_meter_tank2: "50",
    boiler_consumption: "",
    receipt_kl: "",
    receiving_date: today,
    receiving_time: now,
    releasing_date: today,
    releasing_time: now,
    delay_reason: "",
    remarks: "",
  };

  const [form, setForm] = useState(emptyForm);
  const [history, setHistory] = useState([]);
  const [filteredHistory, setFilteredHistory] = useState([]);
  const [editId, setEditId] = useState(null);
  const [showFilters, setShowFilters] = useState(true);
  const [isFormCollapsed, setIsFormCollapsed] = useState(false);

  // Filter state with default 1 year range
  const [filters, setFilters] = useState({
    fromDate: oneYearAgo,
    toDate: today,
    vehicle: "",
    oilType: "",
    company: "",
  });

  // Compartments
  const [compartments, setCompartments] = useState([
    { no: 1, dip: "", kl: "" },
    { no: 2, dip: "", kl: "" },
    { no: 3, dip: "", kl: "" },
    { no: 4, dip: "", kl: "" },
  ]);

  useEffect(() => {
    fetchHistory();
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    setForm((f) => ({ ...f, oil_type: selectedOilType }));
  }, [selectedOilType]);

  // Auto-populate tank initial levels
  useEffect(() => {
    if (tankStatus && tankStatus.tanks.length > 0 && !editId) {
      const tank1 = tankStatus.tanks.find((t) => t.tank_name === "Tank-1");
      const tank2 = tankStatus.tanks.find((t) => t.tank_name === "Tank-2");

      setForm((f) => ({
        ...f,
        tank1_initial: tank1 ? tank1.current_meter_level.toFixed(2) : "",
        tank2_initial: tank2 ? tank2.current_meter_level.toFixed(2) : "",
      }));
    }
    // eslint-disable-next-line
  }, [tankStatus, editId]);

  // Calculate receipt KL
  useEffect(() => {
    const tank1Initial = parseFloat(form.tank1_initial) || 0;
    const tank1Final = parseFloat(form.tank1_final) || 0;
    const tank2Initial = parseFloat(form.tank2_initial) || 0;
    const tank2Final = parseFloat(form.tank2_final) || 0;

    const klPerMeter1 = parseFloat(form.kl_per_meter_tank1) || 50;
    const klPerMeter2 = parseFloat(form.kl_per_meter_tank2) || 50;

    const tank1KL = (tank1Final - tank1Initial) * klPerMeter1;
    const tank2KL = (tank2Final - tank2Initial) * klPerMeter2;

    const totalKL = Math.max(0, tank1KL + tank2KL);

    setForm((f) => ({ ...f, receipt_kl: totalKL.toFixed(2) }));
  }, [
    form.tank1_initial,
    form.tank1_final,
    form.tank2_initial,
    form.tank2_final,
    form.kl_per_meter_tank1,
    form.kl_per_meter_tank2,
  ]);

  // Apply filters
  useEffect(() => {
    let filtered = [...history];

    if (filters.fromDate) {
      filtered = filtered.filter((r) => r.receiving_date >= filters.fromDate);
    }
    if (filters.toDate) {
      filtered = filtered.filter((r) => r.receiving_date <= filters.toDate);
    }
    if (filters.vehicle) {
      filtered = filtered.filter((r) =>
        r.vehicle_no?.toLowerCase().includes(filters.vehicle.toLowerCase())
      );
    }
    if (filters.oilType) {
      filtered = filtered.filter((r) => r.oil_type === filters.oilType);
    }
    if (filters.company) {
      filtered = filtered.filter((r) =>
        r.oil_company?.toLowerCase().includes(filters.company.toLowerCase())
      );
    }

    setFilteredHistory(filtered);
  }, [history, filters]);

  const fetchHistory = async () => {
    try {
      const res = await api.get("/unloading");
      setHistory(res.data || []);
    } catch (err) {
      console.error("Failed to fetch history", err);
    }
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditId(null);
    setCompartments([
      { no: 1, dip: "", kl: "" },
      { no: 2, dip: "", kl: "" },
      { no: 3, dip: "", kl: "" },
      { no: 4, dip: "", kl: "" },
    ]);
  };

  const resetFilters = () => {
    setFilters({
      fromDate: oneYearAgo,
      toDate: today,
      vehicle: "",
      oilType: "",
      company: "",
    });
  };

  const updateCompartment = (idx, field, value) => {
    const updated = [...compartments];
    updated[idx][field] = value;

    if (field === 'dip') {
      const dip = Number(value || 0);
      const kl = (dip * 0.01).toFixed(2);
      updated[idx].kl = kl;

      setForm((f) => ({
        ...f,
        [`dip${idx + 1}`]: value,
      }));
    }

    setCompartments(updated);
  };

  const saveEntry = async () => {
    try {
      const payload = {};
      Object.keys(form).forEach((k) => {
        const val = form[k];
        payload[k] = val === "" ? null : val;
      });

      await api.post("/unloading", payload);
      alert(editId ? "✅ Fuel Unloading Updated" : "✅ Fuel Unloading Saved");
      fetchHistory();
      onRefresh();
      resetForm();
      setIsFormCollapsed(true);
    } catch (err) {
      console.error("Save failed", err);
      alert("❌ Failed to save unloading entry");
    }
  };

  const loadRow = (r) => {
    setEditId(r.id);
    setForm({ ...emptyForm, ...r });

    setCompartments([
      { no: 1, dip: r.dip1 ?? "", kl: r.dip1 ? (Number(r.dip1) * 0.01).toFixed(2) : "" },
      { no: 2, dip: r.dip2 ?? "", kl: r.dip2 ? (Number(r.dip2) * 0.01).toFixed(2) : "" },
      { no: 3, dip: r.dip3 ?? "", kl: r.dip3 ? (Number(r.dip3) * 0.01).toFixed(2) : "" },
      { no: 4, dip: r.dip4 ?? "", kl: r.dip4 ? (Number(r.dip4) * 0.01).toFixed(2) : "" },
    ]);

    setIsFormCollapsed(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const exportToExcel = () => {
    const dataToExport = filteredHistory.map((r) => ({
      "Receiving Date": r.receiving_date,
      "Receiving Time": r.receiving_time || "-",
      "Releasing Date": r.releasing_date,
      "Releasing Time": r.releasing_time || "-",
      "Vehicle No": r.vehicle_no,
      "Oil Type": r.oil_type,
      "Oil Company": r.oil_company || "-",
      "Oil Depot": r.oil_depot || "-",
      "Transporter": r.transporter || "-",
      "Gross Weight (T)": r.gross_wt || "-",
      "Tare Weight (T)": r.tare_wt || "-",
      "Net Weight (T)": r.net_wt || "-",
      "Net KL": r.net_kl || "-",
      "Density": r.density || "-",
      "Temperature": r.temperature || "-",
      "Density @15°C": r.density_15 || "-",
      "Compartment 1 Dip": r.dip1 || "-",
      "Compartment 2 Dip": r.dip2 || "-",
      "Compartment 3 Dip": r.dip3 || "-",
      "Compartment 4 Dip": r.dip4 || "-",
      "Tank-1 Initial": r.tank1_initial || "-",
      "Tank-1 Final": r.tank1_final || "-",
      "Tank-2 Initial": r.tank2_initial || "-",
      "Tank-2 Final": r.tank2_final || "-",
      "Total Receipt KL": r.receipt_kl || "-",
      "Boiler Consumption": r.boiler_consumption || "-",
      "Delay Reason": r.delay_reason || "-",
      "Remarks": r.remarks || "-",
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Fuel Unloading");

    const fileName = `Fuel_Unloading_${filters.fromDate}_to_${filters.toDate}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  // Calculate total compartment KL
  const totalCompartmentKL = compartments.reduce((sum, c) => sum + (parseFloat(c.kl) || 0), 0).toFixed(2);

  return (
    <div className="space-y-3">
      {/* ================= HEADER ================= */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 rounded-t-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Truck className="text-white" size={18} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Fuel Unloading Management</h2>
                <p className="text-[10px] text-orange-100">
                  {editId ? `Editing Entry #${editId}` : "Create New Entry"}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setIsFormCollapsed(!isFormCollapsed)}
                className="px-3 py-1.5 text-xs font-semibold bg-white/20 hover:bg-white/30 text-white rounded transition-all"
              >
                {isFormCollapsed ? "Show Form" : "Hide Form"}
              </button>
              {!isFormCollapsed && (
                <>
                  <button
                    onClick={resetForm}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white/20 hover:bg-white/30 text-white rounded transition-all"
                  >
                    <RefreshCw size={12} /> Reset
                  </button>
                  <button
                    onClick={saveEntry}
                    className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-white text-orange-600 rounded hover:bg-orange-50 transition-all shadow-md"
                  >
                    <Save size={12} /> {editId ? "Update" : "Save Entry"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ================= FORM ================= */}
        {!isFormCollapsed && (
          <div className="p-4 space-y-3">
            {/* Row 1: Vehicle & Company Info + Weight Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Vehicle & Company Info */}
              <div className="bg-white rounded-lg border border-gray-300">
                <div className="bg-gray-100 px-3 py-2 border-b border-gray-300 flex items-center gap-2">
                  <Truck size={14} className="text-orange-500" />
                  <h3 className="text-xs font-bold text-gray-700 uppercase">Vehicle & Company</h3>
                </div>
                <div className="divide-y divide-gray-200">
                  <CompactInput
                    label="Vehicle No"
                    value={form.vehicle_no}
                    onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })}
                    placeholder="e.g., OD-05-AB-1234"
                    required
                  />
                  <CompactInput
                    label="Oil Company"
                    value={form.oil_company}
                    onChange={(e) => setForm({ ...form, oil_company: e.target.value })}
                    placeholder="e.g., Indian Oil"
                  />
                  <CompactInput
                    label="Oil Depot"
                    value={form.oil_depot}
                    onChange={(e) => setForm({ ...form, oil_depot: e.target.value })}
                    placeholder="e.g., Bhubaneswar"
                  />
                  <CompactInput
                    label="Transporter"
                    value={form.transporter}
                    onChange={(e) => setForm({ ...form, transporter: e.target.value })}
                    placeholder="Transport company"
                  />
                </div>
              </div>

              {/* Weight Details */}
              <div className="bg-white rounded-lg border border-gray-300">
                <div className="bg-gray-100 px-3 py-2 border-b border-gray-300 flex items-center gap-2">
                  <Gauge size={14} className="text-orange-500" />
                  <h3 className="text-xs font-bold text-gray-700 uppercase">Weight Details</h3>
                </div>
                <div className="divide-y divide-gray-200">
                  <CompactInput
                    label="Gross Weight"
                    value={form.gross_wt}
                    onChange={(e) => setForm({ ...form, gross_wt: e.target.value })}
                    type="number"
                    unit="T"
                  />
                  <CompactInput
                    label="Tare Weight"
                    value={form.tare_wt}
                    onChange={(e) => setForm({ ...form, tare_wt: e.target.value })}
                    type="number"
                    unit="T"
                  />
                  <CompactInput
                    label="Net Weight"
                    value={form.net_wt}
                    onChange={(e) => setForm({ ...form, net_wt: e.target.value })}
                    type="number"
                    unit="T"
                  />
                  <CompactInput
                    label="Net KL"
                    value={form.net_kl}
                    onChange={(e) => setForm({ ...form, net_kl: e.target.value })}
                    type="number"
                    unit="KL"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Quality Parameters + Schedule */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Quality Parameters */}
              <div className="bg-white rounded-lg border border-gray-300">
                <div className="bg-gray-100 px-3 py-2 border-b border-gray-300 flex items-center gap-2">
                  <Gauge size={14} className="text-orange-500" />
                  <h3 className="text-xs font-bold text-gray-700 uppercase">Quality Parameters</h3>
                </div>
                <div className="divide-y divide-gray-200">
                  <CompactInput
                    label="Density"
                    value={form.density}
                    onChange={(e) => setForm({ ...form, density: e.target.value })}
                    type="number"
                    unit="g/cc"
                  />
                  <CompactInput
                    label="Temperature"
                    value={form.temperature}
                    onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                    type="number"
                    unit="°C"
                  />
                  <CompactInput
                    label="Density @15°C"
                    value={form.density_15}
                    onChange={(e) => setForm({ ...form, density_15: e.target.value })}
                    type="number"
                    unit="g/cc"
                  />
                </div>
              </div>

              {/* Schedule */}
              <div className="bg-white rounded-lg border border-gray-300">
                <div className="bg-gray-100 px-3 py-2 border-b border-gray-300 flex items-center gap-2">
                  <Calendar size={14} className="text-orange-500" />
                  <h3 className="text-xs font-bold text-gray-700 uppercase">Schedule</h3>
                </div>
                <div className="divide-y divide-gray-200">
                  <CompactInput
                    label="Receiving Date"
                    type="date"
                    value={form.receiving_date}
                    onChange={(e) => setForm({ ...form, receiving_date: e.target.value })}
                    required
                  />
                  <CompactInput
                    label="Receiving Time"
                    type="time"
                    value={form.receiving_time}
                    onChange={(e) => setForm({ ...form, receiving_time: e.target.value })}
                  />
                  <CompactInput
                    label="Releasing Date"
                    type="date"
                    value={form.releasing_date}
                    onChange={(e) => setForm({ ...form, releasing_date: e.target.value })}
                  />
                  <CompactInput
                    label="Releasing Time"
                    type="time"
                    value={form.releasing_time}
                    onChange={(e) => setForm({ ...form, releasing_time: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Row 3: Tank-1 + Tank-2 + Compartments */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Tank-1 */}
              <div className="bg-white rounded-lg border border-gray-300">
                <div className="bg-orange-50 px-3 py-2 border-b border-orange-200 flex items-center gap-2">
                  <div className="text-xs font-bold text-orange-700 uppercase">🛢️ Tank-1</div>
                </div>
                <div className="divide-y divide-gray-200">
                  <CompactInput
                    label="Initial Level"
                    value={form.tank1_initial}
                    onChange={(e) => setForm({ ...form, tank1_initial: e.target.value })}
                    type="number"
                    unit="m"
                  />
                  <CompactInput
                    label="Final Level"
                    value={form.tank1_final}
                    onChange={(e) => setForm({ ...form, tank1_final: e.target.value })}
                    type="number"
                    unit="m"
                  />
                  <CompactInput
                    label="KL/Meter"
                    value={form.kl_per_meter_tank1}
                    onChange={(e) => setForm({ ...form, kl_per_meter_tank1: e.target.value })}
                    type="number"
                    unit="KL/m"
                  />
                </div>
              </div>

              {/* Tank-2 */}
              <div className="bg-white rounded-lg border border-gray-300">
                <div className="bg-gray-50 px-3 py-2 border-b border-gray-200 flex items-center gap-2">
                  <div className="text-xs font-bold text-gray-700 uppercase">🛢️ Tank-2</div>
                </div>
                <div className="divide-y divide-gray-200">
                  <CompactInput
                    label="Initial Level"
                    value={form.tank2_initial}
                    onChange={(e) => setForm({ ...form, tank2_initial: e.target.value })}
                    type="number"
                    unit="m"
                  />
                  <CompactInput
                    label="Final Level"
                    value={form.tank2_final}
                    onChange={(e) => setForm({ ...form, tank2_final: e.target.value })}
                    type="number"
                    unit="m"
                  />
                  <CompactInput
                    label="KL/Meter"
                    value={form.kl_per_meter_tank2}
                    onChange={(e) => setForm({ ...form, kl_per_meter_tank2: e.target.value })}
                    type="number"
                    unit="KL/m"
                  />
                </div>
              </div>

              {/* Compartments */}
              <div className="bg-white rounded-lg border border-gray-300">
                <div className="bg-gray-50 px-3 py-2 border-b border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Package size={14} className="text-orange-500" />
                    <h3 className="text-xs font-bold text-gray-700 uppercase">Compartments</h3>
                  </div>
                  <div className="text-xs font-bold text-orange-600">
                    {totalCompartmentKL} KL
                  </div>
                </div>
                <div className="divide-y divide-gray-200">
                  {compartments.map((c, idx) => (
                    <CompartmentInput
                      key={c.no}
                      compartment={c}
                      index={idx}
                      onChange={updateCompartment}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Total Receipt - Prominent */}
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg px-4 py-3 shadow-md">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-white uppercase">Total Receipt (Tank Level Difference)</span>
                <span className="text-2xl font-bold text-white">{form.receipt_kl || "0.00"} KL</span>
              </div>
            </div>

            {/* Additional Info */}
            <div className="bg-white rounded-lg border border-gray-300">
              <div className="bg-gray-100 px-3 py-2 border-b border-gray-300">
                <h3 className="text-xs font-bold text-gray-700 uppercase">Additional Information</h3>
              </div>
              <div className="divide-y divide-gray-200">
                <CompactInput
                  label="Oil Consumed"
                  value={form.boiler_consumption}
                  onChange={(e) => setForm({ ...form, boiler_consumption: e.target.value })}
                  type="number"
                  unit="KL"
                />
                <CompactInput
                  label="Delay Reason"
                  value={form.delay_reason}
                  onChange={(e) => setForm({ ...form, delay_reason: e.target.value })}
                  placeholder="Explain any delays"
                />
                <CompactInput
                  label="Remarks"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  placeholder="Additional notes"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ================= HISTORY TABLE ================= */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {/* Table Header with Filters */}
        <div className="bg-gradient-to-r from-gray-700 to-gray-800 px-4 py-3 rounded-t-lg">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <FileText className="text-white" size={16} />
              <h3 className="text-sm font-bold text-white">Unloading Records</h3>
              <span className="px-2 py-0.5 bg-white/20 rounded-full text-[10px] text-white font-bold">
                {filteredHistory.length} entries
              </span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded transition-all ${
                  showFilters
                    ? "bg-orange-500 text-white"
                    : "bg-white/20 hover:bg-white/30 text-white"
                }`}
              >
                <Filter size={12} /> Filters
              </button>
              <button
                onClick={exportToExcel}
                disabled={filteredHistory.length === 0}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white/20 hover:bg-white/30 text-white rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download size={12} /> Export
              </button>
            </div>
          </div>

          {/* Filter Panel */}
          {showFilters && (
            <div className="mt-3 p-3 bg-white/10 rounded-lg backdrop-blur-sm">
              <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
                <div>
                  <label className="text-[9px] text-white/80 font-semibold block mb-1">FROM DATE</label>
                  <input
                    type="date"
                    value={filters.fromDate}
                    onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
                    className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                  />
                </div>
                <div>
                  <label className="text-[9px] text-white/80 font-semibold block mb-1">TO DATE</label>
                  <input
                    type="date"
                    value={filters.toDate}
                    onChange={(e) => setFilters({ ...ilters, toDate: e.target.value })}
className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
/>
</div>
<div>
<label className="text-[9px] text-white/80 font-semibold block mb-1">VEHICLE</label>
<input
type="text"
value={filters.vehicle}
onChange={(e) => setFilters({ ...filters, vehicle: e.target.value })}
placeholder="Search..."
className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
/>
</div>
<div>
<label className="text-[9px] text-white/80 font-semibold block mb-1">FUEL TYPE</label>
<select
value={filters.oilType}
onChange={(e) => setFilters({ ...filters, oilType: e.target.value })}
className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
>
<option value="">All Types</option>
<option value="LDO">LDO</option>
<option value="HSD">HSD</option>
</select>
</div>
<div>
<label className="text-[9px] text-white/80 font-semibold block mb-1">COMPANY</label>
<input
type="text"
value={filters.company}
onChange={(e) => setFilters({ ...filters, company: e.target.value })}
placeholder="Search..."
className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
/>
</div>
<div className="flex items-end">
<button
                 onClick={resetFilters}
                 className="w-full flex items-center justify-center gap-1 px-2 py-1 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded transition-all"
               >
<X size={12} /> Reset
</button>
</div>
</div>
</div>
)}
</div>
    {/* Table */}
    <div className="overflow-x-auto">
      <table className="w-full text-[10px]">
        <thead className="bg-gray-100 border-b-2 border-gray-300">
          <tr>
            <th className="p-2 text-left font-bold text-gray-700 sticky left-0 bg-gray-100 z-10 w-12">
              Edit
            </th>
            <th className="p-2 text-left font-bold text-gray-700">Receiving</th>
            <th className="p-2 text-left font-bold text-gray-700">Releasing</th>
            <th className="p-2 text-left font-bold text-gray-700">Vehicle No</th>
            <th className="p-2 text-center font-bold text-gray-700">Fuel</th>
            <th className="p-2 text-center font-bold text-gray-700">Company</th>
            <th className="p-2 text-center font-bold text-gray-700">Depot</th>
            <th className="p-2 text-right font-bold text-gray-700 bg-orange-50">Receipt KL</th>
            <th className="p-2 text-right font-bold text-gray-700">Tank-1</th>
            <th className="p-2 text-right font-bold text-gray-700">Tank-2</th>
          </tr>
        </thead>
        <tbody>
          {filteredHistory.length === 0 ? (
            <tr>
              <td colSpan="10" className="p-8 text-center text-gray-500 italic">
                No records found for the selected filters
              </td>
            </tr>
          ) : (
            filteredHistory.map((r, idx) => (
              <tr
                key={r.id}
                className={`border-b hover:bg-orange-50 transition-colors ${
                  idx % 2 === 0 ? "bg-white" : "bg-gray-50"
                }`}
              >
                <td className="p-2 sticky left-0 bg-inherit z-10">
                  <button
                    onClick={() => loadRow(r)}
                    className="p-1 hover:bg-orange-100 rounded transition-colors"
                    title="Edit Entry"
                  >
                    <Edit2 size={13} className="text-orange-600" />
                  </button>
                </td>
                <td className="p-2">
                  <div className="font-semibold text-gray-800">{r.receiving_date}</div>
                  <div className="text-[9px] text-gray-500">{r.receiving_time || "-"}</div>
                </td>
                <td className="p-2">
                  <div className="font-semibold text-gray-800">{r.releasing_date}</div>
                  <div className="text-[9px] text-gray-500">{r.releasing_time || "-"}</div>
                </td>
                <td className="p-2 font-mono font-semibold text-gray-800">{r.vehicle_no}</td>
                <td className="p-2 text-center">
                  <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded font-bold text-[9px]">
                    {r.oil_type}
                  </span>
                </td>
                <td className="p-2 text-center text-gray-600">{r.oil_company || "-"}</td>
                <td className="p-2 text-center text-gray-600 text-[9px]">{r.oil_depot || "-"}</td>
                <td className="p-2 text-right font-bold text-orange-700 bg-orange-50">
                  {r.receipt_kl || "0.00"}
                </td>
                <td className="p-2 text-right text-gray-600">{r.tank1_kl_received || "-"}</td>
                <td className="p-2 text-right text-gray-600">{r.tank2_kl_received || "-"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>

    {/* Table Footer */}
    {filteredHistory.length > 0 && (
      <div className="bg-gray-50 px-4 py-2 border-t border-gray-200 flex justify-between items-center">
        <span className="text-[10px] text-gray-600">
          Showing <span className="font-bold">{filteredHistory.length}</span> records
        </span>
        <span className="text-[10px] text-gray-600">
          Date Range: <span className="font-bold">{filters.fromDate}</span> to{" "}
          <span className="font-bold">{filters.toDate}</span>
        </span>
      </div>
    )}
  </div>
</div>
);
}