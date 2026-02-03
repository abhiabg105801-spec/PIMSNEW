import React, { useState, useEffect } from "react";
import { Save, RefreshCw, TrendingDown, Database, Edit2, Filter, X, Download, Calendar } from "lucide-react";
import * as XLSX from 'xlsx';

const CompactInput = ({ label, value, onChange, type = "text", unit = "", disabled = false, className = "" }) => (
  <div className={`flex flex-col ${className}`}>
    <label className="text-[8px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">
      {label}
    </label>
    <div className="flex items-center gap-1">
      <input
        type={type}
        value={value ?? ""}
        onChange={onChange}
        disabled={disabled}
        className={`w-full px-2 py-1.5 text-[11px] font-medium border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 ${
          disabled ? "bg-gray-100 text-gray-500 cursor-not-allowed" : "bg-white"
        }`}
      />
      {unit && <span className="text-[9px] text-gray-500 font-semibold min-w-[35px]">{unit}</span>}
    </div>
  </div>
);

const CompactSelect = ({ label, value, onChange, options, placeholder = "Select...", className = "" }) => (
  <div className={`flex flex-col ${className}`}>
    <label className="text-[8px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">
      {label}
    </label>
    <select
      value={value}
      onChange={onChange}
      className="w-full px-2 py-1.5 text-[11px] font-medium border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-white"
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

  useEffect(() => {
    loadTankInitialLevel();
    // eslint-disable-next-line
  }, [form.tank_name, tankStatus, editId]);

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
    { value: "Unit-1", label: "Unit-1" },
    { value: "Unit-2", label: "Unit-2" },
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
    <div className="space-y-4">
      {/* ================= HEADER ================= */}
      <div className="bg-white rounded shadow-sm border border-gray-200">
        <div className="bg-orange-500 px-4 py-2.5 rounded-t flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-white/20 rounded">
              <TrendingDown className="text-white" size={16} />
            </div>
            <div>
              <h2 className="text-[13px] font-bold text-white tracking-wide">Fuel Consumption Entry</h2>
              <p className="text-[9px] text-orange-100 font-medium">
                {editId ? `Editing Entry #${editId}` : "Create New Consumption Record"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setIsFormCollapsed(!isFormCollapsed)}
              className="px-3 py-1 text-[11px] font-semibold bg-white/20 hover:bg-white/30 text-white rounded transition-all"
            >
              {isFormCollapsed ? "Show" : "Hide"}
            </button>
            {!isFormCollapsed && (
              <>
                <button
                  onClick={resetForm}
                  className="flex items-center gap-1 px-3 py-1 text-[11px] font-semibold bg-white/20 hover:bg-white/30 text-white rounded transition-all"
                >
                  <RefreshCw size={11} /> Reset
                </button>
                <button
                  onClick={saveEntry}
                  className="flex items-center gap-1 px-3 py-1 text-[11px] font-bold bg-white text-orange-600 rounded hover:bg-orange-50 transition-all shadow"
                >
                  <Save size={11} /> {editId ? "Update" : "Save"}
                </button>
              </>
            )}
          </div>
        </div>

        {/* ================= COMPACT TABLE FORM ================= */}
        {!isFormCollapsed && (
          <div className="p-4">
            <div className="bg-white border border-gray-200 rounded overflow-hidden">
              <table className="w-full text-[11px]">
                <tbody>
                  {/* Row 1: Unit, Tank, Purpose, Equipment */}
                  <tr className="border-b border-gray-200">
                    <td className="bg-gray-50 px-3 py-2 font-semibold text-gray-700 text-[10px] uppercase tracking-wide w-32">
                      Unit & Tank
                    </td>
                    <td className="px-3 py-2" colSpan="3">
                      <div className="grid grid-cols-4 gap-3">
                        <CompactSelect
                          label="Unit"
                          value={form.unit}
                          onChange={(e) => setForm({ ...form, unit: e.target.value })}
                          options={unitOptions}
                          placeholder="Select Unit"
                        />
                        <CompactSelect
                          label="Tank"
                          value={form.tank_name}
                          onChange={(e) => setForm({ ...form, tank_name: e.target.value })}
                          options={tankOptions}
                          placeholder="Select Tank"
                        />
                        <CompactSelect
                          label="Purpose"
                          value={form.purpose}
                          onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                          options={purposeOptions}
                          placeholder="Select Purpose"
                        />
                        <CompactInput
                          label="Equipment ID"
                          value={form.equipment_id}
                          onChange={(e) => setForm({ ...form, equipment_id: e.target.value })}
                        />
                      </div>
                    </td>
                  </tr>

                  {/* Row 2: Date, Time, Shift, Operator */}
                  <tr className="border-b border-gray-200">
                    <td className="bg-gray-50 px-3 py-2 font-semibold text-gray-700 text-[10px] uppercase tracking-wide">
                      Date & Shift
                    </td>
                    <td className="px-3 py-2" colSpan="3">
                      <div className="grid grid-cols-4 gap-3">
                        <CompactInput
                          label="Date"
                          type="date"
                          value={form.consumption_date}
                          onChange={(e) => setForm({ ...form, consumption_date: e.target.value })}
                        />
                        <CompactInput
                          label="Time"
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
                    </td>
                  </tr>

                  {/* Row 3: Tank Levels & Calculation */}
                  <tr className="border-b border-gray-200 bg-blue-50/30">
                    <td className="bg-gray-50 px-3 py-2 font-semibold text-gray-700 text-[10px] uppercase tracking-wide">
                      Tank Levels
                    </td>
                    <td className="px-3 py-2" colSpan="3">
                      <div className="grid grid-cols-4 gap-3">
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
                          label="Meter Difference"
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
                    </td>
                  </tr>

                  {/* Row 4: Total Consumption - RED HIGHLIGHTED */}
                  <tr className="border-b-2 border-red-300 bg-red-50">
                    <td className="bg-red-100 px-3 py-3 font-bold text-red-800 text-[11px] uppercase tracking-wide">
                      Total Consumed
                    </td>
                    <td className="px-3 py-3" colSpan="3">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <CompactInput
                            label="KL Consumed (Manual Override)"
                            value={form.kl_consumed}
                            onChange={(e) => setForm({ ...form, kl_consumed: e.target.value })}
                            unit="KL"
                          />
                        </div>
                        <div className="ml-6 px-6 py-2 bg-red-600 rounded shadow-md">
                          <div className="text-[9px] font-semibold text-red-100 uppercase tracking-wider">
                            Calculated
                          </div>
                          <div className="text-2xl font-bold text-white">
                            {form.kl_consumed || "0.00"}
                          </div>
                          <div className="text-[10px] font-semibold text-red-100">
                            KL
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>

                  {/* Row 5: Remarks */}
                  <tr>
                    <td className="bg-gray-50 px-3 py-2 font-semibold text-gray-700 text-[10px] uppercase tracking-wide">
                      Remarks
                    </td>
                    <td className="px-3 py-2" colSpan="3">
                      <CompactInput
                        label="Additional Notes"
                        value={form.remarks}
                        onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ================= HISTORY TABLE ================= */}
      <div className="bg-white rounded shadow-sm border border-gray-200">
        {/* Table Header with Filters */}
        <div className="bg-gray-700 px-4 py-2.5 rounded-t">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Database className="text-white" size={16} />
              <h3 className="text-[13px] font-bold text-white tracking-wide">Consumption Records</h3>
              <span className="px-2 py-0.5 bg-white/20 rounded-full text-[9px] text-white font-bold">
                {filteredHistory.length}
              </span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-1 px-3 py-1 text-[11px] font-semibold rounded transition-all ${
                  showFilters
                    ? "bg-orange-500 text-white"
                    : "bg-white/20 hover:bg-white/30 text-white"
                }`}
              >
                <Filter size={11} /> Filters
              </button>
              <button
                onClick={exportToExcel}
                disabled={filteredHistory.length === 0}
                className="flex items-center gap-1 px-3 py-1 text-[11px] font-bold bg-green-600 hover:bg-green-700 text-white rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download size={11} /> Export
              </button>
            </div>
          </div>

          {/* Filter Panel */}
          {showFilters && (
            <div className="mt-3 p-3 bg-white/10 rounded backdrop-blur-sm">
              <div className="grid grid-cols-2 md:grid-cols-7 gap-2">
                <div>
                  <label className="text-[8px] text-white/90 font-semibold block mb-1 uppercase tracking-wide">From Date</label>
                  <input
                    type="date"
                    value={filters.fromDate}
                    onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
                    className="w-full px-2 py-1 text-[11px] font-medium rounded border-0 focus:ring-1 focus:ring-orange-400"
                  />
                </div>
                <div>
                  <label className="text-[8px] text-white/90 font-semibold block mb-1 uppercase tracking-wide">To Date</label>
                  <input
                    type="date"
                    value={filters.toDate}
                    onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
                    className="w-full px-2 py-1 text-[11px] font-medium rounded border-0 focus:ring-1 focus:ring-orange-400"
                  />
                </div>
                <div>
                  <label className="text-[8px] text-white/90 font-semibold block mb-1 uppercase tracking-wide">Unit</label>
                  <select
                    value={filters.unit}
                    onChange={(e) => setFilters({ ...filters, unit: e.target.value })}
                    className="w-full px-2 py-1 text-[11px] font-medium rounded border-0 focus:ring-1 focus:ring-orange-400"
                  >
                    <option value="">All</option>
                    <option value="Unit-1">Unit-1</option>
                    <option value="Unit-2">Unit-2</option>
                  </select>
                </div>
                <div>
                  <label className="text-[8px] text-white/90 font-semibold block mb-1 uppercase tracking-wide">Tank</label>
                  <select
                    value={filters.tank}
                    onChange={(e) => setFilters({ ...filters, tank: e.target.value })}
                    className="w-full px-2 py-1 text-[11px] font-medium rounded border-0 focus:ring-1 focus:ring-orange-400"
                  >
                    <option value="">All</option>
                    <option value="Tank-1">Tank-1</option>
                    <option value="Tank-2">Tank-2</option>
                  </select>
                </div>
                <div>
                  <label className="text-[8px] text-white/90 font-semibold block mb-1 uppercase tracking-wide">Purpose</label>
                  <select
                    value={filters.purpose}
                    onChange={(e) => setFilters({ ...filters, purpose: e.target.value })}
                    className="w-full px-2 py-1 text-[11px] font-medium rounded border-0 focus:ring-1 focus:ring-orange-400"
                  >
                    <option value="">All</option>
                    <option value="Boiler">Boiler</option>
                    <option value="DG Set">DG Set</option>
                    <option value="Startup">Startup</option>
                    <option value="Testing">Testing</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-[8px] text-white/90 font-semibold block mb-1 uppercase tracking-wide">Shift</label>
                  <select
                    value={filters.shift}
                    onChange={(e) => setFilters({ ...filters, shift: e.target.value })}
                    className="w-full px-2 py-1 text-[11px] font-medium rounded border-0 focus:ring-1 focus:ring-orange-400"
                  >
                    <option value="">All</option>
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    onClick={resetFilters}
                    className="w-full flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-bold bg-orange-500 hover:bg-orange-600 text-white rounded transition-all"
                  >
                    <X size={11} /> Reset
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
                <th className="p-2 text-left font-bold text-gray-700 sticky left-0 bg-gray-100 z-10 w-12">Edit</th>
                <th className="p-2 text-left font-bold text-gray-700">Date & Time</th>
                <th className="p-2 text-center font-bold text-gray-700">Unit</th>
                <th className="p-2 text-center font-bold text-gray-700">Tank</th>
                <th className="p-2 text-center font-bold text-gray-700">Purpose</th>
                <th className="p-2 text-right font-bold text-gray-700">Initial</th>
                <th className="p-2 text-right font-bold text-gray-700">Final</th>
                <th className="p-2 text-right font-bold text-gray-700">Diff</th>
                <th className="p-2 text-right font-bold text-red-700 bg-red-50">KL Consumed</th>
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
                        <Edit2 size={12} className="text-orange-600" />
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
                            ? "bg-orange-100 text-orange-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {r.unit}
                      </span>
                    </td>
                    <td className="p-2 text-center">
                      <span className="px-2 py-0.5 rounded font-bold text-[9px] bg-blue-100 text-blue-700">
                        {r.tank_name}
                      </span>
                    </td>
                    <td className="p-2 text-center text-gray-600 font-medium">{r.purpose || "-"}</td>
                    <td className="p-2 text-right text-gray-700 font-medium">{r.tank_initial_meter}</td>
                    <td className="p-2 text-right text-gray-700 font-medium">{r.tank_final_meter}</td>
                    <td className="p-2 text-right text-blue-600 font-semibold">{r.meter_difference || "-"}</td>
                    <td className="p-2 text-right font-bold text-red-700 bg-red-50">
                      {r.kl_consumed}
                    </td>
                    <td className="p-2 text-center">
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded text-[9px] font-bold">
                        {r.shift || "-"}
                      </span>
                    </td>
                    <td className="p-2 text-gray-600 text-[9px] font-medium">{r.operator_name || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        {filteredHistory.length > 0 && (
          <div className="bg-gray-50 px-4 py-2 border-t border-gray-200 flex justify-between items-center">
            <span className="text-[10px] text-gray-600 font-medium">
              Showing <span className="font-bold">{filteredHistory.length}</span> records
            </span>
            <span className="text-[10px] text-gray-600 font-medium">
              Date Range: <span className="font-bold">{filters.fromDate}</span> to{" "}
              <span className="font-bold">{filters.toDate}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}