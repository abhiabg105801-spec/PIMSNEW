import React, { useState, useEffect } from "react";
import { Save, RefreshCw, TrendingDown, Database, Edit } from "lucide-react";

const RowInput = ({ label, value, onChange, type = "text", disabled = false }) => (
  <div className="flex border-b border-zinc-200">
    <div className="w-56 bg-zinc-50 px-3 py-2 text-[11px] font-bold uppercase text-zinc-600">
      {label}
    </div>
    <input
      type={type}
      value={value ?? ""}
      onChange={onChange}
      disabled={disabled}
      className={`flex-1 px-3 py-2 text-sm outline-none transition-colors
        ${disabled ? "bg-zinc-100 text-zinc-500" : "focus:bg-blue-50"}`}
    />
  </div>
);

export default function ConsumptionModule({ api, tankStatus, selectedOilType, onRefresh }) {
  const today = new Date().toISOString().slice(0, 10);

  const emptyForm = {
    plant: "JSLO",
    area: "2x125 MW CPP",
    oil_type: selectedOilType,
    tank_name: "Tank-1",
    unit: "Unit-1",  // ✅ ADDED: Default unit selection
    purpose: "",
    equipment_id: "",
    tank_initial_meter: "",
    tank_final_meter: "",
    kl_per_meter: "50",
    kl_consumed: "",
    consumption_date: today,
    consumption_time: new Date().toTimeString().slice(0, 5),
    shift: "",
    operator_name: "",
    remarks: "",
  };

  const [form, setForm] = useState(emptyForm);
  const [history, setHistory] = useState([]);
  const [editId, setEditId] = useState(null);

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
  }, [form.tank_name, tankStatus]);

  // Auto-calculate consumption
  useEffect(() => {
    const initial = parseFloat(form.tank_initial_meter) || 0;
    const final = parseFloat(form.tank_final_meter) || 0;
    const klPerMeter = parseFloat(form.kl_per_meter) || 50;

    const meterDiff = initial - final;
    const calculatedKL = meterDiff * klPerMeter;

    if (!form.kl_consumed || form.kl_consumed === "") {
      setForm((f) => ({ ...f, kl_consumed: calculatedKL.toFixed(2) }));
    }
  }, [form.tank_initial_meter, form.tank_final_meter, form.kl_per_meter]);

  const loadTankInitialLevel = async () => {
    if (!tankStatus || !form.tank_name) return;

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

  const saveEntry = async () => {
    try {
      const payload = {};
      Object.keys(form).forEach((k) => {
        const val = form[k];
        payload[k] = val === "" ? null : val;
      });

      await api.post("/consumption", payload);
      alert("Fuel Consumption Saved");
      fetchHistory();
      onRefresh();
      resetForm();
    } catch (err) {
      console.error("Save failed", err);
      alert(err.response?.data?.detail || "Failed to save consumption entry");
    }
  };

  const loadRow = (r) => {
    setEditId(r.id);
    setForm({ ...emptyForm, ...r });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-white border border-zinc-200 rounded-lg p-4 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 text-white rounded-lg shadow">
            <TrendingDown size={18} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-800">Fuel Consumption Entry</h2>
            <p className="text-xs text-zinc-500">{editId ? "Edit Mode" : "New Entry"}</p>
          </div>
        </div>
      </div>

      {/* FORM */}
      <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-4 py-2 bg-zinc-100 border-b text-xs font-bold">
          Consumption Details
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-zinc-200">
          {/* LEFT COLUMN */}
          <div className="bg-white">
            <RowInput
              label="Plant"
              value={form.plant}
              onChange={(e) => setForm({ ...form, plant: e.target.value })}
            />
            <RowInput
              label="Area"
              value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })}
            />
            <RowInput
              label="Oil Type"
              value={form.oil_type}
              onChange={(e) => setForm({ ...form, oil_type: e.target.value })}
            />

            {/* ✅ UNIT SELECTION */}
            <div className="flex border-b border-zinc-200">
              <div className="w-56 bg-zinc-50 px-3 py-2 text-[11px] font-bold uppercase text-zinc-600">
                Unit (125 MW)
              </div>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="flex-1 px-3 py-2 text-sm outline-none focus:bg-blue-50"
              >
                <option value="Unit-1">Unit-1 (125 MW #1)</option>
                <option value="Unit-2">Unit-2 (125 MW #2)</option>
              </select>
            </div>

            {/* Tank Selection */}
            <div className="flex border-b border-zinc-200">
              <div className="w-56 bg-zinc-50 px-3 py-2 text-[11px] font-bold uppercase text-zinc-600">
                Tank Selection
              </div>
              <select
                value={form.tank_name}
                onChange={(e) => setForm({ ...form, tank_name: e.target.value })}
                className="flex-1 px-3 py-2 text-sm outline-none focus:bg-blue-50"
              >
                <option value="Tank-1">Tank-1</option>
                <option value="Tank-2">Tank-2</option>
              </select>
            </div>

            {/* Purpose */}
            <div className="flex border-b border-zinc-200">
              <div className="w-56 bg-zinc-50 px-3 py-2 text-[11px] font-bold uppercase text-zinc-600">
                Purpose/Equipment
              </div>
              <select
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                className="flex-1 px-3 py-2 text-sm outline-none focus:bg-blue-50"
              >
                <option value="">Select Purpose</option>
                <option value="Boiler">Boiler</option>
                <option value="DG Set">DG Set</option>
                <option value="Startup">Startup</option>
                <option value="Testing">Testing</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <RowInput
              label="Equipment ID"
              value={form.equipment_id}
              onChange={(e) => setForm({ ...form, equipment_id: e.target.value })}
            />
          </div>

          {/* RIGHT COLUMN */}
          <div className="bg-white">
            <RowInput
              label="Date"
              type="date"
              value={form.consumption_date}
              onChange={(e) => setForm({ ...form, consumption_date: e.target.value })}
            />
            <RowInput
              label="Time"
              type="time"
              value={form.consumption_time}
              onChange={(e) => setForm({ ...form, consumption_time: e.target.value })}
            />

            <div className="flex border-b border-zinc-200">
              <div className="w-56 bg-zinc-50 px-3 py-2 text-[11px] font-bold uppercase text-zinc-600">
                Shift
              </div>
              <select
                value={form.shift}
                onChange={(e) => setForm({ ...form, shift: e.target.value })}
                className="flex-1 px-3 py-2 text-sm outline-none focus:bg-blue-50"
              >
                <option value="">Select Shift</option>
                <option value="A">A Shift</option>
                <option value="B">B Shift</option>
                <option value="C">C Shift</option>
              </select>
            </div>

            <RowInput
              label="Operator Name"
              value={form.operator_name}
              onChange={(e) => setForm({ ...form, operator_name: e.target.value })}
            />
          </div>
        </div>
      </div>

      {/* TANK LEVEL & CONSUMPTION */}
      <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-4 py-2 bg-blue-50 border-b text-xs font-bold text-blue-800">
          Tank Level & Consumption Calculation
        </div>

        <RowInput
          label="Tank Initial Level (m)"
          value={form.tank_initial_meter}
          onChange={(e) => setForm({ ...form, tank_initial_meter: e.target.value })}
          disabled={true}
        />
        <RowInput
          label="Tank Final Level (m)"
          value={form.tank_final_meter}
          onChange={(e) => setForm({ ...form, tank_final_meter: e.target.value })}
        />
        <RowInput
          label="KL per Meter"
          value={form.kl_per_meter}
          onChange={(e) => setForm({ ...form, kl_per_meter: e.target.value })}
        />

        <div className="px-4 py-3 bg-blue-50 border-t border-blue-200">
          <div className="flex justify-between items-center">
            <span className="text-sm font-bold text-zinc-700">Calculated Consumption:</span>
            <span className="text-2xl font-bold text-blue-700">
              {form.kl_consumed || "0.00"} KL
            </span>
          </div>
        </div>

        <RowInput
          label="KL Consumed (Editable)"
          value={form.kl_consumed}
          onChange={(e) => setForm({ ...form, kl_consumed: e.target.value })}
        />

        <RowInput
          label="Remarks"
          value={form.remarks}
          onChange={(e) => setForm({ ...form, remarks: e.target.value })}
        />
      </div>

      {/* ACTION BUTTONS */}
      <div className="flex justify-end gap-2">
        <button
          onClick={resetForm}
          className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold
                     bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded"
        >
          <RefreshCw size={14} /> Reset
        </button>
        <button
          onClick={saveEntry}
          className="flex items-center gap-1 px-5 py-1.5 text-xs font-bold
                      text-white rounded shadow bg-blue-600 hover:bg-blue-700"
        >
          <Save size={14} /> Save
        </button>
      </div>

      {/* HISTORY */}
      <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-4 py-2 bg-zinc-100 border-b flex items-center gap-2 text-xs font-bold">
          <Database size={14} /> Consumption History
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-max w-full text-xs">
            <thead className="bg-zinc-200">
              <tr>
                <th className="p-2 border">Edit</th>
                <th className="p-2 border">Date</th>
                <th className="p-2 border">Unit</th>
                <th className="p-2 border">Tank</th>
                <th className="p-2 border">Purpose</th>
                <th className="p-2 border">Initial (m)</th>
                <th className="p-2 border">Final (m)</th>
                <th className="p-2 border">KL Consumed</th>
                <th className="p-2 border">Shift</th>
              </tr>
            </thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.id} className="hover:bg-blue-50">
                  <td className="p-2 border text-center">
                    <button onClick={() => loadRow(r)}>
                      <Edit size={14} className="text-blue-600" />
                    </button>
                  </td>
                  <td className="p-2 border text-center">{r.consumption_date}</td>
                  <td className="p-2 border text-center">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                      r.unit === "Unit-1" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"
                    }`}>
                      {r.unit}
                    </span>
                  </td>
                  <td className="p-2 border text-center">{r.tank_name}</td>
                  <td className="p-2 border text-center">{r.purpose}</td>
                  <td className="p-2 border text-center">{r.tank_initial_meter}</td>
                  <td className="p-2 border text-center">{r.tank_final_meter}</td>
                  <td className="p-2 border text-center font-bold text-blue-700">
                    {r.kl_consumed}
                  </td>
                  <td className="p-2 border text-center">{r.shift}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}