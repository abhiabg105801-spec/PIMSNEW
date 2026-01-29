import React, { useState, useEffect } from "react";
import { Save, RefreshCw, TrendingDown, Database, Edit2, Filter, X, Download, Calendar } from "lucide-react";
import * as XLSX from 'xlsx';

const CompactInput = ({ label, value, onChange, type = "text", unit = "", disabled = false }) => (
  <div className="flex flex-col gap-0.5">
    <label className="text-[9px] font-semibold text-gray-600 uppercase tracking-wide">
      {label}
    </label>
    <div className="flex items-center gap-1">
      <input
        type={type}
        value={value ?? ""}
        onChange={onChange}
        disabled={disabled}
        className={`w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 ${
          disabled ? "bg-gray-100 text-gray-500 cursor-not-allowed" : "bg-white"
        }`}
      />
      {unit && <span className="text-[9px] text-gray-500 font-medium min-w-[30px]">{unit}</span>}
    </div>
  </div>
);

const CompactSelect = ({ label, value, onChange, options, placeholder = "Select..." }) => (
  <div className="flex flex-col gap-0.5">
    <label className="text-[9px] font-semibold text-gray-600 uppercase tracking-wide">
      {label}
    </label>
    <select
      value={value}
      onChange={onChange}
      className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-white"
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  </div>
);

export default function ConsumptionModule({ api, tankStatus, selectedOilType, onRefresh }) {
  const today = new Date().toISOString().slice(0, 10);
  const oneYearAgo = new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().slice(0, 10);

  const emptyForm = {
    plant: "JSLO",
    area: "2x125 MW CPP",
    oil_type: selectedOilType,
    tank_name: "Tank-1",
    unit: "Unit-1",
    purpose: "",
    equipment_id: "",
    tank_initial_meter: "",
    tank_final_meter: "",
    kl_per_meter: "50",
    meter_difference: "",
    kl_consumed: "",
    consumption_date: today,
    consumption_time: new Date().toTimeString().slice(0, 5),
    shift: "",
    operator_name: "",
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
    unit: "",
    tank: "",
    purpose: "",
    shift: "",
  });

  useEffect(() => {
    fetchHistory();
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    setForm((f) => ({ ...f, oil_type: selectedOilType }));
  }, [selectedOilType]);

  // Auto-load tank initial level when tank changes
  useEffect(() => {
    loadTankInitialLevel();
    // eslint-disable-next-line
  }, [form.tank_name, tankStatus, editId]);

  // Auto-calculate consumption
  useEffect(() => {
    const initial = parseFloat(form.tank_initial_meter) || 0;
    const final = parseFloat(form.tank_final_meter) || 0;
    const klPerMeter = parseFloat(form.kl_per_meter) || 50;

    const meterDiff = initial - final;
    const calculatedKL = meterDiff * klPerMeter;

    setForm((f) => ({ 
      ...f, 
      meter_difference: meterDiff.toFixed(2),
      kl_consumed: calculatedKL.toFixed(2) 
    }));
  }, [form.tank_initial_meter, form.tank_final_meter, form.kl_per_meter]);

  // Apply filters
  useEffect(() => {
    let filtered = [...history];

    if (filters.fromDate) {
      filtered = filtered.filter((r) => r.consumption_date >= filters.fromDate);
    }
    if (filters.toDate) {
      filtered = filtered.filter((r) => r.consumption_date <= filters.toDate);
    }
    if (filters.unit) {
      filtered = filtered.filter((r) => r.unit === filters.unit);
    }
    if (filters.tank) {
      filtered = filtered.filter((r) => r.tank_name === filters.tank);
    }
    if (filters.purpose) {
      filtered = filtered.filter((r) => r.purpose === filters.purpose);
    }
    if (filters.shift) {
      filtered = filtered.filter((r) => r.shift === filters.shift);
    }

    setFilteredHistory(filtered);
  }, [history, filters]);

  const loadTankInitialLevel = async () => {
    if (!tankStatus || !form.tank_name || editId) return;

    const tank = tankStatus.tanks.find((t) => t.tank_name === form.tank_name);
    if (tank) {
      setForm((f) => ({
        ...f,
        tank_initial_meter: tank.current_meter_level.toFixed(2),
        kl_per_meter: tank.kl_per_meter.toString(),
      }));
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await api.get("/consumption");
      setHistory(res.data || []);
    } catch (err) {
      console.error("Failed to fetch consumption history", err);
    }
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditId(null);
    loadTankInitialLevel();
  };

  const resetFilters = () => {
    setFilters({
      fromDate: oneYearAgo,
      toDate: today,
      unit: "",
      tank: "",
      purpose: "",
      shift: "",
    });
  };

  const saveEntry = async () => {
    try {
      const payload = {};
      Object.keys(form).forEach((k) => {
        const val = form[k];
        payload[k] = val === "" ? null : val;
      });

      await api.post("/consumption", payload);
      alert(editId ? "✅ Fuel Consumption Updated" : "✅ Fuel Consumption Saved");
      fetchHistory();
      onRefresh();
      resetForm();
      setIsFormCollapsed(true);
    } catch (err) {
      console.error("Save failed", err);
      alert(err.response?.data?.detail || "❌ Failed to save consumption entry");
    }
  };

  const loadRow = (r) => {
    setEditId(r.id);
    setForm({ ...emptyForm, ...r });
    setIsFormCollapsed(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const exportToExcel = () => {
    const dataToExport = filteredHistory.map((r) => ({
      "Date": r.consumption_date,
      "Time": r.consumption_time || "-",
      "Unit": r.unit,
      "Tank": r.tank_name,
      "Purpose": r.purpose || "-",
      "Equipment ID": r.equipment_id || "-",
      "Initial Level (m)": r.tank_initial_meter,
      "Final Level (m)": r.tank_final_meter,
      "Meter Difference": r.meter_difference || "-",
      "KL/Meter": r.kl_per_meter,
      "KL Consumed": r.kl_consumed,
      "Shift": r.shift || "-",
      "Operator": r.operator_name || "-",
      "Remarks": r.remarks || "-",
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Fuel Consumption");

    const fileName = `Fuel_Consumption_${filters.fromDate}_to_${filters.toDate}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const unitOptions = [
    { value: "Unit-1", label: "Unit-1 (125 MW #1)" },
    { value: "Unit-2", label: "Unit-2 (125 MW #2)" },
  ];

  const tankOptions = [
    { value: "Tank-1", label: "Tank-1" },
    { value: "Tank-2", label: "Tank-2" },
  ];

  const purposeOptions = [
    { value: "Boiler", label: "Boiler" },
    { value: "DG Set", label: "DG Set" },
    { value: "Startup", label: "Startup" },
    { value: "Testing", label: "Testing" },
    { value: "Other", label: "Other" },
  ];

  const shiftOptions = [
    { value: "A", label: "A Shift" },
    { value: "B", label: "B Shift" },
    { value: "C", label: "C Shift" },
  ];

  return (
    <div className="space-y-3">
      {/* ================= CORPORATE HEADER ================= */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 rounded-t-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <TrendingDown className="text-white" size={18} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Fuel Consumption Management</h2>
                <p className="text-[10px] text-orange-100">
                  {editId ? "✏️ Edit Entry #" + editId : "➕ Create New Entry"}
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

        {/* ================= COMPACT FORM ================= */}
        {!isFormCollapsed && (
          <div className="p-4 space-y-3">
            {/* Section 1: Basic Info */}
            <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <Database size={14} className="text-orange-500" />
                <h3 className="text-xs font-bold text-gray-700">Basic Information</h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <CompactInput
                  label="Plant"
                  value={form.plant}
                  onChange={(e) => setForm({ ...form, plant: e.target.value })}
                  disabled
                />
                <CompactInput
                  label="Area"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  disabled
                />
                <CompactInput
                  label="Oil Type"
                  value={form.oil_type}
                  onChange={(e) => setForm({ ...form, oil_type: e.target.value })}
                  disabled
                />
                <CompactInput
                  label="Equipment ID"
                  value={form.equipment_id}
                  onChange={(e) => setForm({ ...form, equipment_id: e.target.value })}
                />
              </div>
            </div>

            {/* Section 2: Unit, Tank & Purpose */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-3 border-2 border-orange-300">
                <h3 className="text-xs font-bold text-orange-700 mb-2">🏭 Unit Selection</h3>
                <CompactSelect
                  label="Unit (125 MW)"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  options={unitOptions}
                  placeholder="Select Unit"
                />
              </div>

              <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg p-3 border-2 border-gray-300">
                <h3 className="text-xs font-bold text-gray-700 mb-2">🛢️ Tank Selection</h3>
                <CompactSelect
                  label="Storage Tank"
                  value={form.tank_name}
                  onChange={(e) => setForm({ ...form, tank_name: e.target.value })}
                  options={tankOptions}
                  placeholder="Select Tank"
                />
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-3 border-2 border-blue-300">
                <h3 className="text-xs font-bold text-blue-700 mb-2">🎯 Purpose</h3>
                <CompactSelect
                  label="Usage Purpose"
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  options={purposeOptions}
                  placeholder="Select Purpose"
                />
              </div>
            </div>

            {/* Section 3: Date, Time & Shift */}
            <div className="bg-orange-50 rounded-lg p-3 border border-orange-200">
              <div className="flex items-center gap-2 mb-2">
                <Calendar size={14} className="text-orange-600" />
                <h3 className="text-xs font-bold text-gray-700">Date, Time & Shift Details</h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <CompactInput
                  label="Consumption Date"
                  type="date"
                  value={form.consumption_date}
                  onChange={(e) => setForm({ ...form, consumption_date: e.target.value })}
                />
                <CompactInput
                  label="Consumption Time"
                  type="time"
                  value={form.consumption_time}
                  onChange={(e) => setForm({ ...form, consumption_time: e.target.value })}
                />
                <CompactSelect
                  label="Shift"
                  value={form.shift}
                  onChange={(e) => setForm({ ...form, shift: e.target.value })}
                  options={shiftOptions}
                  placeholder="Select Shift"
                />
                <CompactInput
                  label="Operator Name"
                  value={form.operator_name}
                  onChange={(e) => setForm({ ...form, operator_name: e.target.value })}
                />
              </div>
            </div>

            {/* Section 4: Tank Level & Consumption Calculation */}
            <div className="bg-white rounded-lg p-3 border-2 border-green-300">
              <h3 className="text-xs font-bold text-green-700 mb-2">📊 Tank Level & Consumption Calculation</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <CompactInput
                  label="Initial Level"
                  value={form.tank_initial_meter}
                  onChange={(e) => setForm({ ...form, tank_initial_meter: e.target.value })}
                  unit="m"
                  disabled
                />
                <CompactInput
                  label="Final Level"
                  value={form.tank_final_meter}
                  onChange={(e) => setForm({ ...form, tank_final_meter: e.target.value })}
                  unit="m"
                />
                <CompactInput
                  label="Meter Diff"
                  value={form.meter_difference}
                  disabled
                  unit="m"
                />
                <CompactInput
                  label="KL per Meter"
                  value={form.kl_per_meter}
                  onChange={(e) => setForm({ ...form, kl_per_meter: e.target.value })}
                />
              </div>
            </div>

            {/* Total Consumption - Prominent */}
            <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-lg p-3 shadow-md">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-white">CALCULATED CONSUMPTION</span>
                <span className="text-2xl font-bold text-white">{form.kl_consumed || "0.00"} KL</span>
              </div>
            </div>

            {/* Manual Override & Remarks */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <CompactInput
                label="KL Consumed (Manual Override)"
                value={form.kl_consumed}
                onChange={(e) => setForm({ ...form, kl_consumed: e.target.value })}
                unit="KL"
              />
              <CompactInput
                label="Remarks"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              />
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
              <Database className="text-white" size={16} />
              <h3 className="text-sm font-bold text-white">Consumption Records</h3>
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
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-green-600 hover:bg-green-700 text-white rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download size={12} /> Export
              </button>
            </div>
          </div>

          {/* Filter Panel */}
          {showFilters && (
            <div className="mt-3 p-3 bg-white/10 rounded-lg backdrop-blur-sm">
              <div className="grid grid-cols-2 md:grid-cols-7 gap-2">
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
                    onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
                    className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                  />
                </div>
                <div>
                  <label className="text-[9px] text-white/80 font-semibold block mb-1">UNIT</label>
                  <select
                    value={filters.unit}
                    onChange={(e) => setFilters({ ...filters, unit: e.target.value })}
                    className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                  >
                    <option value="">All Units</option>
                    <option value="Unit-1">Unit-1</option>
                    <option value="Unit-2">Unit-2</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] text-white/80 font-semibold block mb-1">TANK</label>
                  <select
                    value={filters.tank}
                    onChange={(e) => setFilters({ ...filters, tank: e.target.value })}
                    className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                  >
                    <option value="">All Tanks</option>
                    <option value="Tank-1">Tank-1</option>
                    <option value="Tank-2">Tank-2</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] text-white/80 font-semibold block mb-1">PURPOSE</label>
                  <select
                    value={filters.purpose}
                    onChange={(e) => setFilters({ ...filters, purpose: e.target.value })}
                    className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                  >
                    <option value="">All Purposes</option>
                    <option value="Boiler">Boiler</option>
                    <option value="DG Set">DG Set</option>
                    <option value="Startup">Startup</option>
                    <option value="Testing">Testing</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] text-white/80 font-semibold block mb-1">SHIFT</label>
                  <select
                    value={filters.shift}
                    onChange={(e) => setFilters({ ...filters, shift: e.target.value })}
                    className="w-full px-2 py-1 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                  >
                    <option value="">All Shifts</option>
                    <option value="A">A Shift</option>
                    <option value="B">B Shift</option>
                    <option value="C">C Shift</option>
                  </select>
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
                <th className="p-2 text-left font-bold text-gray-700">Date & Time</th>
                <th className="p-2 text-center font-bold text-gray-700">Unit</th>
                <th className="p-2 text-center font-bold text-gray-700">Tank</th>
                <th className="p-2 text-center font-bold text-gray-700">Purpose</th>
                <th className="p-2 text-right font-bold text-gray-700">Initial</th>
                <th className="p-2 text-right font-bold text-gray-700">Final</th>
                <th className="p-2 text-right font-bold text-gray-700">Diff</th>
                <th className="p-2 text-right font-bold text-gray-700 bg-green-50">KL Consumed</th>
                <th className="p-2 text-center font-bold text-gray-700">Shift</th>
                <th className="p-2 text-left font-bold text-gray-700">Operator</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="11" className="p-8 text-center text-gray-500 italic">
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
                      <div className="font-semibold text-gray-800">{r.consumption_date}</div>
                      <div className="text-[9px] text-gray-500">{r.consumption_time || "-"}</div>
                    </td>
                    <td className="p-2 text-center">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[9px] ${
                          r.unit === "Unit-1"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        {r.unit}
                      </span>
                    </td>
                    <td className="p-2 text-center">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[9px] ${
                          r.tank_name === "Tank-1"
                            ? "bg-orange-100 text-orange-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {r.tank_name}
                      </span>
                    </td>
                    <td className="p-2 text-center text-gray-600">{r.purpose || "-"}</td>
                    <td className="p-2 text-right text-gray-700">{r.tank_initial_meter}</td>
                    <td className="p-2 text-right text-gray-700">{r.tank_final_meter}</td>
                    <td className="p-2 text-right text-blue-600 font-semibold">{r.meter_difference || "-"}</td>
                    <td className="p-2 text-right font-bold text-green-700 bg-green-50">
                      {r.kl_consumed}
                    </td>
                    <td className="p-2 text-center">
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded text-[9px] font-bold">
                        {r.shift || "-"}
                      </span>
                    </td>
                    <td className="p-2 text-gray-600 text-[9px]">{r.operator_name || "-"}</td>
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