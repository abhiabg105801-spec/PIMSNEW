import React, { useState, useEffect } from "react";
import { Save, RefreshCw, Truck, Database, Edit, Download, Filter, X } from "lucide-react";
import * as XLSX from 'xlsx';

/* =============================
   COMPACT INPUT COMPONENTS
============================= */

const CompactInput = ({ label, value, onChange, type = "text", unit = "" }) => (
  <div className="flex flex-col gap-1">
    <label className="text-[10px] font-semibold text-zinc-600 uppercase">{label}</label>
    <div className="flex items-center gap-1">
      <input
        type={type}
        value={value ?? ""}
        onChange={onChange}
        className="w-full px-2 py-1.5 text-xs border border-zinc-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
      />
      {unit && <span className="text-[10px] text-zinc-500 font-medium">{unit}</span>}
    </div>
  </div>
);

const TinyInput = ({ value, onChange, placeholder = "" }) => (
  <input
    type="number"
    step="0.01"
    value={value ?? ""}
    onChange={onChange}
    placeholder={placeholder}
    className="w-16 px-1.5 py-1 text-[11px] border border-zinc-300 rounded text-center focus:outline-none focus:ring-1 focus:ring-orange-400"
  />
);

export default function UnloadingModule({ api, tankStatus, selectedOilType, onRefresh }) {
  const today = new Date().toISOString().slice(0, 10);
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
  const [showFilters, setShowFilters] = useState(false);

  // Filter state
  const [filters, setFilters] = useState({
    fromDate: "",
    toDate: "",
    vehicle: "",
    oilType: "",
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
      fromDate: "",
      toDate: "",
      vehicle: "",
      oilType: "",
    });
  };

  const updateDip = (idx, dipVal) => {
    const dip = Number(dipVal || 0);
    const kl = (dip * 0.01).toFixed(2);

    const updated = [...compartments];
    updated[idx] = { ...updated[idx], dip: dipVal, kl };
    setCompartments(updated);

    setForm((f) => ({
      ...f,
      [`dip${idx + 1}`]: dipVal,
    }));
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
    } catch (err) {
      console.error("Save failed", err);
      alert("❌ Failed to save unloading entry");
    }
  };

  const loadRow = (r) => {
    setEditId(r.id);
    setForm({ ...emptyForm, ...r });

    setCompartments([
      { no: 1, dip: r.dip1 ?? "", kl: "" },
      { no: 2, dip: r.dip2 ?? "", kl: "" },
      { no: 3, dip: r.dip3 ?? "", kl: "" },
      { no: 4, dip: r.dip4 ?? "", kl: "" },
    ]);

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
      "Tank-1 Initial": r.tank1_initial || "-",
      "Tank-1 Final": r.tank1_final || "-",
      "Tank-1 KL Received": r.tank1_kl_received || "-",
      "Tank-2 Initial": r.tank2_initial || "-",
      "Tank-2 Final": r.tank2_final || "-",
      "Tank-2 KL Received": r.tank2_kl_received || "-",
      "Total Receipt KL": r.receipt_kl || "-",
      "Boiler Consumption": r.boiler_consumption || "-",
      "Delay Reason": r.delay_reason || "-",
      "Remarks": r.remarks || "-",
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Fuel Unloading");

    const fileName = `Fuel_Unloading_${filters.fromDate || "All"}_to_${
      filters.toDate || today
    }.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  return (
    <div className="space-y-4">
      {/* ================= COMPACT HEADER ================= */}
      <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-xl p-4 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
              <Truck className="text-white" size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Fuel Unloading</h2>
              <p className="text-[10px] text-orange-100">
                {editId ? "✏️ Editing Entry" : "➕ New Entry"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={resetForm}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white/20 hover:bg-white/30 text-white rounded-lg backdrop-blur-sm transition-all"
            >
              <RefreshCw size={12} /> Reset
            </button>
            <button
              onClick={saveEntry}
              className="flex items-center gap-1 px-4 py-1.5 text-xs font-bold bg-white text-orange-600 rounded-lg hover:bg-orange-50 transition-all shadow-md"
            >
              <Save size={12} /> {editId ? "Update" : "Save"}
            </button>
          </div>
        </div>
      </div>

      {/* ================= COMPACT FORM ================= */}
      <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden">
        {/* Tanker & Weight Info */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-zinc-50 border-b">
          <CompactInput
            label="Vehicle No"
            value={form.vehicle_no}
            onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })}
          />
          <CompactInput
            label="Oil Company"
            value={form.oil_company}
            onChange={(e) => setForm({ ...form, oil_company: e.target.value })}
          />
          <CompactInput
            label="Oil Depot"
            value={form.oil_depot}
            onChange={(e) => setForm({ ...form, oil_depot: e.target.value })}
          />
          <CompactInput
            label="Transporter"
            value={form.transporter}
            onChange={(e) => setForm({ ...form, transporter: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-3 lg:grid-cols-6 gap-3 p-4 border-b">
          <CompactInput
            label="Gross Wt"
            value={form.gross_wt}
            onChange={(e) => setForm({ ...form, gross_wt: e.target.value })}
            unit="T"
          />
          <CompactInput
            label="Tare Wt"
            value={form.tare_wt}
            onChange={(e) => setForm({ ...form, tare_wt: e.target.value })}
            unit="T"
          />
          <CompactInput
            label="Net Wt"
            value={form.net_wt}
            onChange={(e) => setForm({ ...form, net_wt: e.target.value })}
            unit="T"
          />
          <CompactInput
            label="Net KL"
            value={form.net_kl}
            onChange={(e) => setForm({ ...form, net_kl: e.target.value })}
            unit="KL"
          />
          <CompactInput
            label="Density"
            value={form.density}
            onChange={(e) => setForm({ ...form, density: e.target.value })}
            unit="gm/cc"
          />
          <CompactInput
            label="Temp"
            value={form.temperature}
            onChange={(e) => setForm({ ...form, temperature: e.target.value })}
            unit="°C"
          />
        </div>

        {/* Receiving & Releasing Date/Time */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-blue-50 border-b">
          <CompactInput
            label="Receiving Date"
            type="date"
            value={form.receiving_date}
            onChange={(e) => setForm({ ...form, receiving_date: e.target.value })}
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

        {/* Compartment Dips - TINY */}
        <div className="p-4 border-b bg-zinc-50">
          <div className="text-[10px] font-semibold text-zinc-600 uppercase mb-2">
            Tanker Compartments (Optional)
          </div>
          <div className="flex gap-3">
            {compartments.map((c, idx) => (
              <div key={c.no} className="flex flex-col items-center gap-1">
                <span className="text-[9px] font-bold text-zinc-500">C{c.no}</span>
                <TinyInput
                  value={c.dip}
                  onChange={(e) => updateDip(idx, e.target.value)}
                  placeholder="Dip"
                />
                <span className="text-[9px] text-zinc-600">{c.kl} KL</span>
              </div>
            ))}
          </div>
        </div>

        {/* Tank Data - Compact Grid */}
        <div className="p-4 border-b">
          <div className="text-[10px] font-semibold text-zinc-600 uppercase mb-3">
            Storage Tank Levels
          </div>
          <div className="grid grid-cols-2 gap-4">
            {/* Tank-1 */}
            <div className="bg-orange-50 rounded-lg p-3 border border-orange-200">
              <div className="text-xs font-bold text-orange-700 mb-2">Tank-1</div>
              <div className="grid grid-cols-2 gap-2">
                <CompactInput
                  label="Initial"
                  value={form.tank1_initial}
                  onChange={(e) => setForm({ ...form, tank1_initial: e.target.value })}
                  unit="m"
                />
                <CompactInput
                  label="Final"
                  value={form.tank1_final}
                  onChange={(e) => setForm({ ...form, tank1_final: e.target.value })}
                  unit="m"
                />
              </div>
              <div className="mt-2">
                <CompactInput
                  label="KL/Meter"
                  value={form.kl_per_meter_tank1}
                  onChange={(e) => setForm({ ...form, kl_per_meter_tank1: e.target.value })}
                />
              </div>
            </div>

            {/* Tank-2 */}
            <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
              <div className="text-xs font-bold text-blue-700 mb-2">Tank-2</div>
              <div className="grid grid-cols-2 gap-2">
                <CompactInput
                  label="Initial"
                  value={form.tank2_initial}
                  onChange={(e) => setForm({ ...form, tank2_initial: e.target.value })}
                  unit="m"
                />
                <CompactInput
                  label="Final"
                  value={form.tank2_final}
                  onChange={(e) => setForm({ ...form, tank2_final: e.target.value })}
                  unit="m"
                />
              </div>
              <div className="mt-2">
                <CompactInput
                  label="KL/Meter"
                  value={form.kl_per_meter_tank2}
                  onChange={(e) => setForm({ ...form, kl_per_meter_tank2: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Total Receipt KL - Prominent */}
        <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 border-b border-green-200">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-zinc-700">Total Receipt (Tank Level)</span>
            <span className="text-3xl font-bold text-green-700">{form.receipt_kl || "0.00"} KL</span>
          </div>
        </div>

        {/* Additional Info */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 p-4">
          <CompactInput
            label="Oil Consumed During Unloading"
            value={form.boiler_consumption}
            onChange={(e) => setForm({ ...form, boiler_consumption: e.target.value })}
            unit="KL"
          />
          <CompactInput
            label="Delay Reason"
            value={form.delay_reason}
            onChange={(e) => setForm({ ...form, delay_reason: e.target.value })}
          />
        </div>

        <div className="p-4">
          <CompactInput
            label="Remarks"
            value={form.remarks}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
          />
        </div>
      </div>

      {/* ================= HISTORY TABLE ================= */}
      <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden">
        {/* Table Header with Filters */}
        <div className="bg-gradient-to-r from-zinc-700 to-zinc-800 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="text-white" size={16} />
              <h3 className="text-sm font-bold text-white">Unloading History</h3>
              <span className="px-2 py-0.5 bg-white/20 rounded-full text-[10px] text-white font-bold">
                {filteredHistory.length} records
              </span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white/20 hover:bg-white/30 text-white rounded-lg transition-all"
              >
                <Filter size={12} /> Filters
              </button>
              <button
                onClick={exportToExcel}
                disabled={filteredHistory.length === 0}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-green-600 hover:bg-green-700 text-white rounded-lg transition-all disabled:opacity-50"
              >
                <Download size={12} /> Excel
              </button>
            </div>
          </div>

          {/* Filter Panel */}
          {showFilters && (
            <div className="mt-3 p-3 bg-white/10 rounded-lg backdrop-blur-sm">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
                <input
                  type="date"
                  value={filters.fromDate}
                  onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
                  placeholder="From Date"
                  className="px-2 py-1.5 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                />
                <input
                  type="date"
                  value={filters.toDate}
                  onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
                  placeholder="To Date"
                  className="px-2 py-1.5 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                />
                <input
                  type="text"
                  value={filters.vehicle}
                  onChange={(e) => setFilters({ ...filters, vehicle: e.target.value })}
                  placeholder="Vehicle No"
                  className="px-2 py-1.5 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                />
                <select
                  value={filters.oilType}
                  onChange={(e) => setFilters({ ...filters, oilType: e.target.value })}
                  className="px-2 py-1.5 text-xs rounded border-0 focus:ring-1 focus:ring-orange-400"
                >
                  <option value="">All Oil Types</option>
                  <option value="LDO">LDO</option>
                  <option value="HSD">HSD</option>
                </select>
                <button
                  onClick={resetFilters}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-bold bg-red-500 hover:bg-red-600 text-white rounded transition-all"
                >
                  <X size={12} /> Clear
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead className="bg-zinc-100 border-b-2 border-zinc-300">
              <tr>
                <th className="p-2 text-left font-bold text-zinc-700 sticky left-0 bg-zinc-100 z-10">
                  Actions
                </th>
                <th className="p-2 text-left font-bold text-zinc-700">Receiving</th>
                <th className="p-2 text-left font-bold text-zinc-700">Releasing</th>
                <th className="p-2 text-left font-bold text-zinc-700">Vehicle</th>
                <th className="p-2 text-center font-bold text-zinc-700">Fuel</th>
                <th className="p-2 text-center font-bold text-zinc-700">Company</th>
                <th className="p-2 text-right font-bold text-zinc-700">Receipt KL</th>
                <th className="p-2 text-right font-bold text-zinc-700">Tank-1 KL</th>
                <th className="p-2 text-right font-bold text-zinc-700">Tank-2 KL</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="9" className="p-8 text-center text-zinc-500 italic">
                    No records found
                  </td>
                </tr>
              ) : (
                filteredHistory.map((r) => (
                  <tr key={r.id} className="border-b hover:bg-orange-50 transition-colors">
                    <td className="p-2 sticky left-0 bg-white z-10">
                      <button
                        onClick={() => loadRow(r)}
                        className="p-1.5 hover:bg-orange-100 rounded transition-colors"
                      >
                        <Edit size={14} className="text-orange-600" />
                      </button>
                    </td>
                    <td className="p-2">
                      <div className="font-medium text-zinc-800">{r.receiving_date}</div>
                      <div className="text-[10px] text-zinc-500">{r.receiving_time || "-"}</div>
                    </td>
                    <td className="p-2">
                      <div className="font-medium text-zinc-800">{r.releasing_date}</div>
                      <div className="text-[10px] text-zinc-500">{r.releasing_time || "-"}</div>
                    </td>
                    <td className="p-2 font-mono text-zinc-800">{r.vehicle_no}</td>
                    <td className="p-2 text-center">
                      <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full font-bold">
                        {r.oil_type}
                      </span>
                    </td>
                    <td className="p-2 text-center text-zinc-600">{r.oil_company || "-"}</td>
                    <td className="p-2 text-right font-bold text-green-700">
                      {r.receipt_kl || "-"}
                    </td>
                    <td className="p-2 text-right text-blue-700">{r.tank1_kl_received || "-"}</td>
                    <td className="p-2 text-right text-purple-700">{r.tank2_kl_received || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}