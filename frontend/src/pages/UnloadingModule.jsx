import React, { useState, useEffect } from "react";
import { Save, RefreshCw, Truck, Database, Edit } from "lucide-react";

const RowInput = ({ label, value, onChange, type = "text" }) => (
  <div className="flex border-b border-zinc-200">
    <div className="w-56 bg-zinc-50 px-3 py-2 text-[11px] font-bold uppercase text-zinc-600">
      {label}
    </div>
    <input
      type={type}
      value={value ?? ""}
      onChange={onChange}
      className="flex-1 px-3 py-2 text-sm outline-none focus:bg-orange-50 transition-colors"
    />
  </div>
);

export default function UnloadingModule({ api, tankStatus, selectedOilType, onRefresh }) {
  const today = new Date().toISOString().slice(0, 10);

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
    receiving_time: "00:00",
    releasing_date: today,
    releasing_time: "00:00",
    delay_reason: "",
    remarks: "",
  };

  const [form, setForm] = useState(emptyForm);
  const [history, setHistory] = useState([]);
  const [editId, setEditId] = useState(null);

  // Compartments for dip measurement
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
    if (tankStatus && tankStatus.tanks.length > 0) {
      const tank1 = tankStatus.tanks.find((t) => t.tank_name === "Tank-1");
      const tank2 = tankStatus.tanks.find((t) => t.tank_name === "Tank-2");

      if (tank1 && !form.tank1_initial) {
        setForm((f) => ({ ...f, tank1_initial: tank1.current_meter_level.toString() }));
      }
      if (tank2 && !form.tank2_initial) {
        setForm((f) => ({ ...f, tank2_initial: tank2.current_meter_level.toString() }));
      }
    }
    // eslint-disable-next-line
  }, [tankStatus]);

  // Calculate receipt KL from tank levels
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

  const updateDip = (idx, dipVal) => {
    const dip = Number(dipVal || 0);
    const kl = (dip * 0.01).toFixed(2); // Placeholder conversion

    const updated = [...compartments];
    updated[idx] = { ...updated[idx], dip: dipVal, kl };
    setCompartments(updated);

    // Update form dip values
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
      alert(editId ? "Fuel Unloading Updated" : "Fuel Unloading Saved");
      fetchHistory();
      onRefresh();
      resetForm();
    } catch (err) {
      console.error("Save failed", err);
      alert("Failed to save unloading entry");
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

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-white border border-zinc-200 rounded-lg p-4 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-orange-600 text-white rounded-lg shadow">
            <Truck size={18} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-800">Fuel Unloading Entry</h2>
            <p className="text-xs text-zinc-500">{editId ? "Edit Mode" : "New Entry"}</p>
          </div>
        </div>
      </div>

      {/* FORM SECTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT: Tanker Details */}
        <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-4 py-2 bg-zinc-100 border-b text-xs font-bold">
            Tanker Details
          </div>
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
          <RowInput
            label="Oil Company"
            value={form.oil_company}
            onChange={(e) => setForm({ ...form, oil_company: e.target.value })}
          />
          <RowInput
            label="Oil Depot"
            value={form.oil_depot}
            onChange={(e) => setForm({ ...form, oil_depot: e.target.value })}
          />
          <RowInput
            label="Vehicle No"
            value={form.vehicle_no}
            onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })}
          />
          <RowInput
            label="Transporter"
            value={form.transporter}
            onChange={(e) => setForm({ ...form, transporter: e.target.value })}
          />
        </div>

        {/* RIGHT: Weight & Density */}
        <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-4 py-2 bg-zinc-100 border-b text-xs font-bold">
            Weight & Density
          </div>
          <RowInput
            label="Gross Weight (T)"
            value={form.gross_wt}
            onChange={(e) => setForm({ ...form, gross_wt: e.target.value })}
          />
          <RowInput
            label="Tare Weight (T)"
            value={form.tare_wt}
            onChange={(e) => setForm({ ...form, tare_wt: e.target.value })}
          />
          <RowInput
            label="Net Weight (T)"
            value={form.net_wt}
            onChange={(e) => setForm({ ...form, net_wt: e.target.value })}
          />
          <RowInput
            label="Net KL"
            value={form.net_kl}
            onChange={(e) => setForm({ ...form, net_kl: e.target.value })}
          />
          <RowInput
            label="Density (gm/cc)"
            value={form.density}
            onChange={(e) => setForm({ ...form, density: e.target.value })}
          />
          <RowInput
            label="Temperature (°C)"
            value={form.temperature}
            onChange={(e) => setForm({ ...form, temperature: e.target.value })}
          />
          <RowInput
            label="Density @15°C"
            value={form.density_15}
            onChange={(e) => setForm({ ...form, density_15: e.target.value })}
          />
        </div>
      </div>

      {/* COMPARTMENTS (Optional) */}
      <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-4 py-2 bg-zinc-100 border-b text-xs font-bold">
          Tanker Compartment Measurement (Optional)
        </div>
        <table className="w-full text-xs">
          <thead className="bg-zinc-200">
            <tr>
              <th className="p-2 border">Compartment</th>
              <th className="p-2 border">Dip (mm)</th>
              <th className="p-2 border">KL</th>
            </tr>
          </thead>
          <tbody>
            {compartments.map((c, idx) => (
              <tr key={c.no} className="hover:bg-orange-50">
                <td className="p-2 border text-center font-bold">{c.no}</td>
                <td className="p-2 border">
                  <input
                    value={c.dip}
                    onChange={(e) => updateDip(idx, e.target.value)}
                    className="w-full px-2 py-1 border rounded focus:bg-orange-50"
                  />
                </td>
                <td className="p-2 border text-center font-mono">{c.kl || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* STORAGE TANK DATA */}
      <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-4 py-2 bg-zinc-100 border-b text-xs font-bold">
          Storage Tank Data
        </div>

        <div className="grid grid-cols-2 gap-px bg-zinc-200">
          {/* Tank-1 */}
          <div className="bg-white p-4">
            <div className="text-sm font-bold text-zinc-700 mb-3">Tank-1</div>
            <RowInput
              label="Initial (m)"
              value={form.tank1_initial}
              onChange={(e) => setForm({ ...form, tank1_initial: e.target.value })}
            />
            <RowInput
              label="Final (m)"
              value={form.tank1_final}
              onChange={(e) => setForm({ ...form, tank1_final: e.target.value })}
            />
            <RowInput
              label="KL/Meter"
              value={form.kl_per_meter_tank1}
              onChange={(e) => setForm({ ...form, kl_per_meter_tank1: e.target.value })}
            />
          </div>

          {/* Tank-2 */}
          <div className="bg-white p-4">
            <div className="text-sm font-bold text-zinc-700 mb-3">Tank-2</div>
            <RowInput
              label="Initial (m)"
              value={form.tank2_initial}
              onChange={(e) => setForm({ ...form, tank2_initial: e.target.value })}
            />
            <RowInput
              label="Final (m)"
              value={form.tank2_final}
              onChange={(e) => setForm({ ...form, tank2_final: e.target.value })}
            />
            <RowInput
              label="KL/Meter"
              value={form.kl_per_meter_tank2}
              onChange={(e) => setForm({ ...form, kl_per_meter_tank2: e.target.value })}
            />
          </div>
        </div>

        <div className="px-4 py-3 bg-orange-50 border-t border-orange-200">
          <div className="flex justify-between items-center">
            <span className="text-sm font-bold text-zinc-700">
              Total Receipt as per Tank Level:
            </span>
            <span className="text-2xl font-bold text-orange-700">
              {form.receipt_kl || "0.00"} KL
            </span>
          </div>
        </div>

        <RowInput
          label="Oil Consumed During Unloading (KL)"
          value={form.boiler_consumption}
          onChange={(e) => setForm({ ...form, boiler_consumption: e.target.value })}
        />
        <RowInput
          label="Delay Reason"
          value={form.delay_reason}
          onChange={(e) => setForm({ ...form, delay_reason: e.target.value })}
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
          className={`flex items-center gap-1 px-5 py-1.5 text-xs font-bold
                      text-white rounded shadow
                      ${
                        editId
                          ? "bg-blue-600 hover:bg-blue-700"
                          : "bg-orange-600 hover:bg-orange-700"
                      }`}
        >
          <Save size={14} /> {editId ? "Update" : "Save"}
        </button>
      </div>

      {/* HISTORY */}
      <div className="bg-white border border-zinc-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-4 py-2 bg-zinc-100 border-b flex items-center gap-2 text-xs font-bold">
          <Database size={14} /> Unloading History
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-max w-full text-xs">
            <thead className="bg-zinc-200">
              <tr>
                <th className="p-2 border">Edit</th>
                <th className="p-2 border">Date</th>
                <th className="p-2 border">Vehicle</th>
                <th className="p-2 border">Fuel</th>
                <th className="p-2 border">Receipt KL</th>
                <th className="p-2 border">Tank-1 KL</th>
                <th className="p-2 border">Tank-2 KL</th>
              </tr>
            </thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.id} className="hover:bg-orange-50">
                  <td className="p-2 border text-center">
                    <button onClick={() => loadRow(r)}>
                      <Edit size={14} className="text-orange-600" />
                    </button>
                  </td>
                  <td className="p-2 border text-center">{r.receiving_date}</td>
                  <td className="p-2 border text-center">{r.vehicle_no}</td>
                  <td className="p-2 border text-center">{r.oil_type}</td>
                  <td className="p-2 border text-center font-bold">{r.receipt_kl}</td>
                  <td className="p-2 border text-center">{r.tank1_kl_received || "-"}</td>
                  <td className="p-2 border text-center">{r.tank2_kl_received || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}