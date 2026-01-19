// src/pages/KPIOffsetManagementPage.jsx

import React, { useState, useEffect } from "react";
import { PlusIcon, TrashIcon, PencilIcon, FunnelIcon } from "@heroicons/react/24/outline";

const API_URL = "http://localhost:8080/api";

export default function KPIOffsetManagementPage({ auth }) {
  const [offsets, setOffsets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showSingleModal, setShowSingleModal] = useState(false);
  const [editingOffset, setEditingOffset] = useState(null);
  
  // Filters
  const [periodFilter, setPeriodFilter] = useState("all");
  const [plantFilter, setPlantFilter] = useState("all");
  const [searchFilter, setSearchFilter] = useState("");

  const authHeader = auth?.startsWith("Bearer ") ? auth : `Bearer ${auth}`;

  useEffect(() => {
    loadOffsets();
  }, []);

  const loadOffsets = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/admin/kpi-offsets/list`, {
        headers: { Authorization: authHeader },
      });
      
      if (response.ok) {
        const data = await response.json();
        setOffsets(data.offsets || []);
      }
    } catch (err) {
      console.error("Failed to load offsets:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (offsetId) => {
    if (!confirm("Are you sure you want to delete this offset?")) return;

    try {
      const response = await fetch(`${API_URL}/admin/kpi-offsets/${offsetId}`, {
        method: "DELETE",
        headers: { Authorization: authHeader },
      });

      if (response.ok) {
        alert("✅ Offset deleted successfully");
        loadOffsets();
      } else {
        const error = await response.json();
        alert(`❌ Failed: ${error.detail}`);
      }
    } catch (err) {
      alert(`❌ Error: ${err.message}`);
    }
  };

  const handleDeletePeriod = async (periodType, periodStart) => {
    if (!confirm(`Delete ALL offsets for ${periodType} starting ${periodStart}?`)) return;

    try {
      const response = await fetch(
        `${API_URL}/admin/kpi-offsets/period/${periodType}/${periodStart}`,
        {
          method: "DELETE",
          headers: { Authorization: authHeader },
        }
      );

      if (response.ok) {
        const data = await response.json();
        alert(`✅ Deleted ${data.count} offsets`);
        loadOffsets();
      } else {
        alert("❌ Failed to delete period offsets");
      }
    } catch (err) {
      alert(`❌ Error: ${err.message}`);
    }
  };

  // Filter offsets
  const filteredOffsets = offsets.filter((offset) => {
    const matchesPeriod = periodFilter === "all" || offset.period_type === periodFilter;
    const matchesPlant = plantFilter === "all" || offset.plant_name === plantFilter;
    const matchesSearch = 
      offset.kpi_name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      offset.plant_name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      offset.reason?.toLowerCase().includes(searchFilter.toLowerCase());

    return matchesPeriod && matchesPlant && matchesSearch;
  });

  // Group by period
  const groupedOffsets = filteredOffsets.reduce((acc, offset) => {
    const key = `${offset.period_type}-${offset.period_start_date}`;
    if (!acc[key]) {
      acc[key] = {
        period_type: offset.period_type,
        period_start_date: offset.period_start_date,
        period_end_date: offset.period_end_date,
        offsets: [],
      };
    }
    acc[key].offsets.push(offset);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800">KPI Offset Management</h1>
        <p className="text-gray-600 mt-2">
          Configure historical offsets for month/year aggregations
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 mb-6">
        <button
          onClick={() => setShowBulkModal(true)}
          className="px-6 py-3 bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-lg hover:from-orange-700 hover:to-orange-800 font-semibold flex items-center gap-2 shadow-lg"
        >
          <PlusIcon className="w-5 h-5" />
          Bulk Upload (Go-Live Setup)
        </button>
        
        <button
          onClick={() => setShowSingleModal(true)}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold flex items-center gap-2"
        >
          <PlusIcon className="w-5 h-5" />
          Add Single Offset
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-700">
              <FunnelIcon className="w-4 h-4 inline mr-1" />
              Search
            </label>
            <input
              type="text"
              placeholder="Search KPI, Plant, or Reason..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-700">Period Type</label>
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            >
              <option value="all">All Periods</option>
              <option value="month">Month</option>
              <option value="year">Year</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-700">Plant</label>
            <select
              value={plantFilter}
              onChange={(e) => setPlantFilter(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            >
              <option value="all">All Plants</option>
              <option value="Unit-1">Unit-1</option>
              <option value="Unit-2">Unit-2</option>
              <option value="Station">Station</option>
            </select>
          </div>
        </div>
      </div>

      {/* Offsets List */}
      {Object.keys(groupedOffsets).length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <p className="text-gray-500 text-lg mb-4">No KPI offsets configured</p>
          <button
            onClick={() => setShowBulkModal(true)}
            className="px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-semibold"
          >
            Configure First Offset
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.values(groupedOffsets).map((group, idx) => (
            <div key={idx} className="border-2 border-gray-200 rounded-xl overflow-hidden shadow-lg">
              {/* Period Header */}
              <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-4">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="font-bold text-xl uppercase">
                      {group.period_type} Offset
                    </span>
                    <span className="ml-4 text-sm opacity-90">
                      {new Date(group.period_start_date).toLocaleDateString("en-IN")} to{" "}
                      {new Date(group.period_end_date).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="bg-white/20 px-3 py-1 rounded-full text-sm font-semibold">
                      {group.offsets.length} KPIs
                    </span>
                    <button
                      onClick={() => handleDeletePeriod(group.period_type, group.period_start_date)}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg font-semibold text-sm flex items-center gap-2"
                    >
                      <TrashIcon className="w-4 h-4" />
                      Delete All
                    </button>
                  </div>
                </div>
              </div>

              {/* Offsets Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-100 border-b-2">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Plant</th>
                      <th className="px-4 py-3 text-left font-semibold">KPI Name</th>
                      <th className="px-4 py-3 text-right font-semibold">Offset Value</th>
                      <th className="px-4 py-3 text-left font-semibold">Reason</th>
                      <th className="px-4 py-3 text-left font-semibold">Source</th>
                      <th className="px-4 py-3 text-center font-semibold">Configured By</th>
                      <th className="px-4 py-3 text-center font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {group.offsets.map((offset) => (
                      <tr key={offset.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-bold">
                            {offset.plant_name}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-800">
                          {offset.kpi_name}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-orange-600 text-base">
                          {offset.offset_value.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 3,
                          })}
                        </td>
                        <td className="px-4 py-3 text-gray-700 text-xs">
                          {offset.reason || "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-600 text-xs">
                          {offset.source || "—"}
                        </td>
                        <td className="px-4 py-3 text-center text-xs">
                          <div className="font-semibold text-gray-800">{offset.configured_by}</div>
                          <div className="text-gray-500">
                            {new Date(offset.configured_at).toLocaleDateString("en-IN")}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex justify-center gap-2">
                            <button
                              onClick={() => setEditingOffset(offset)}
                              className="p-2 bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                              title="Edit"
                            >
                              <PencilIcon className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(offset.id)}
                              className="p-2 bg-red-100 text-red-700 rounded hover:bg-red-200"
                              title="Delete"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      {showBulkModal && (
        <BulkUploadModal
          onClose={() => setShowBulkModal(false)}
          onSuccess={loadOffsets}
          authHeader={authHeader}
        />
      )}

      {showSingleModal && (
        <SingleOffsetModal
          onClose={() => setShowSingleModal(false)}
          onSuccess={loadOffsets}
          authHeader={authHeader}
        />
      )}

      {editingOffset && (
        <EditOffsetModal
          offset={editingOffset}
          onClose={() => setEditingOffset(null)}
          onSuccess={loadOffsets}
          authHeader={authHeader}
        />
      )}
    </div>
  );
}


// ============================================================================
// BULK UPLOAD MODAL
// ============================================================================

function BulkUploadModal({ onClose, onSuccess, authHeader }) {
  const [formData, setFormData] = useState({
    period_type: "month",
    period_start_date: "",
    period_end_date: "",
    reason: "System go-live",
    source: "Manual records from previous system",
    notes: "",
  });

  const [offsetsJson, setOffsetsJson] = useState(JSON.stringify({
    "Unit-1": {
      "generation": 0,
      "coal_consumption": 0,
      "oil_consumption": 0,
      "aux_power": 0,
    },
    "Unit-2": {
      "generation": 0,
      "coal_consumption": 0,
      "oil_consumption": 0,
      "aux_power": 0,
    },
    "Station": {
      "generation": 0,
      "total_raw_water_used_m3": 0,
      "stn_net_export_mu": 0,
    }
  }, null, 2));

  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    try {
      const offsets = JSON.parse(offsetsJson);
      
      setSubmitting(true);

      const response = await fetch(`${API_URL}/admin/kpi-offsets/bulk`, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          offsets,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        alert(`✅ ${data.message}`);
        onSuccess();
        onClose();
      } else {
        const error = await response.json();
        alert(`❌ Failed: ${error.detail}`);
      }
    } catch (err) {
      alert(`❌ Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b bg-gradient-to-r from-orange-50 to-amber-50">
          <h2 className="text-2xl font-bold text-gray-800">Bulk Upload KPI Offsets</h2>
          <p className="text-sm text-gray-600 mt-1">Configure multiple offsets at once for go-live</p>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-2">Period Type *</label>
              <select
                value={formData.period_type}
                onChange={(e) => setFormData({ ...formData, period_type: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
              >
                <option value="month">Month</option>
                <option value="year">Year</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Reason *</label>
<input
type="text"
value={formData.reason}
onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
/>
</div>
        <div>
          <label className="block text-sm font-semibold mb-2">Period Start Date *</label>
          <input
            type="date"
            value={formData.period_start_date}
            onChange={(e) => setFormData({ ...formData, period_start_date: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Period End Date *</label>
          <input
            type="date"
            value={formData.period_end_date}
            onChange={(e) => setFormData({ ...formData, period_end_date: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-semibold mb-2">Source *</label>
          <input
            type="text"
            value={formData.source}
            onChange={(e) => setFormData({ ...formData, source: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
            placeholder="e.g., Manual records from previous system"
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-semibold mb-2">Notes</label>
          <textarea
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
            rows="2"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-semibold mb-2">Offsets JSON *</label>
        <textarea
          value={offsetsJson}
          onChange={(e) => setOffsetsJson(e.target.value)}
          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 font-mono text-sm"
          rows="15"
        />
        <p className="text-xs text-gray-500 mt-1">
          Enter accumulated values for the period in JSON format
        </p>
      </div>
    </div>

    <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3">
      <button
        onClick={onClose}
        className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-white font-semibold"
      >
        Cancel
      </button>
      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-semibold disabled:opacity-50"
      >
        {submitting ? "Uploading..." : "Upload Offsets"}
      </button>
    </div>
  </div>
</div>
);
}
// ============================================================================
// SINGLE OFFSET MODAL
// ============================================================================
function SingleOffsetModal({ onClose, onSuccess, authHeader }) {
const [formData, setFormData] = useState({
period_type: "month",
period_start_date: "",
period_end_date: "",
plant_name: "Unit-1",
kpi_name: "generation",
offset_value: 0,
reason: "",
source: "",
notes: "",
});
const [submitting, setSubmitting] = useState(false);
const handleSubmit = async () => {
if (!formData.period_start_date || !formData.period_end_date || !formData.reason) {
alert("Please fill in all required fields");
return;
}
setSubmitting(true);

try {
  const response = await fetch(`${API_URL}/admin/kpi-offsets/single`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(formData),
  });

  if (response.ok) {
    alert("✅ Offset created successfully");
    onSuccess();
    onClose();
  } else {
    const error = await response.json();
    alert(`❌ Failed: ${error.detail}`);
  }
} catch (err) {
  alert(`❌ Error: ${err.message}`);
} finally {
  setSubmitting(false);
}
};
return (
<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
<div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl">
<div className="px-6 py-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
<h2 className="text-2xl font-bold text-gray-800">Add Single KPI Offset</h2>
</div>
    <div className="p-6 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold mb-2">Period Type *</label>
          <select
            value={formData.period_type}
            onChange={(e) => setFormData({ ...formData, period_type: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="month">Month</option>
            <option value="year">Year</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Plant *</label>
          <select
            value={formData.plant_name}
            onChange={(e) => setFormData({ ...formData, plant_name: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="Unit-1">Unit-1</option>
            <option value="Unit-2">Unit-2</option>
            <option value="Station">Station</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Period Start *</label>
          <input
            type="date"
            value={formData.period_start_date}
            onChange={(e) => setFormData({ ...formData, period_start_date: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Period End *</label>
          <input
            type="date"
            value={formData.period_end_date}
            onChange={(e) => setFormData({ ...formData, period_end_date: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">KPI Name *</label>
          <input
            type="text"
            value={formData.kpi_name}
            onChange={(e) => setFormData({ ...formData, kpi_name: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., generation"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Offset Value *</label>
          <input
            type="number"
            step="0.001"
            value={formData.offset_value}
            onChange={(e) => setFormData({ ...formData, offset_value: parseFloat(e.target.value) })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-semibold mb-2">Reason *</label>
          <input
            type="text"
            value={formData.reason}
            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Mid-month go-live"
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-semibold mb-2">Source *</label>
          <input
            type="text"
            value={formData.source}
            onChange={(e) => setFormData({ ...formData, source: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Manual records"
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-semibold mb-2">Notes</label>
          <textarea
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            rows="2"
          />
        </div>
      </div>
    </div>

    <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3">
      <button
        onClick={onClose}
        className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-white font-semibold"
      >
        Cancel
      </button>
      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold disabled:opacity-50"
      >
        {submitting ? "Creating..." : "Create Offset"}
      </button>
    </div>
  </div>
</div>
);
}
// ============================================================================
// EDIT OFFSET MODAL
// ============================================================================
function EditOffsetModal({ offset, onClose, onSuccess, authHeader }) {
const [offsetValue, setOffsetValue] = useState(offset.offset_value);
const [reason, setReason] = useState(offset.reason || "");
const [source, setSource] = useState(offset.source || "");
const [notes, setNotes] = useState(offset.notes || "");
const [submitting, setSubmitting] = useState(false);
const handleSubmit = async () => {
setSubmitting(true);
try {
  const response = await fetch(`${API_URL}/admin/kpi-offsets/${offset.id}`, {
    method: "PUT",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      offset_value: offsetValue,
      reason,
      source,
      notes,
    }),
  });

  if (response.ok) {
    alert("✅ Offset updated successfully");
    onSuccess();
    onClose();
  } else {
    const error = await response.json();
    alert(`❌ Failed: ${error.detail}`);
  }
} catch (err) {
  alert(`❌ Error: ${err.message}`);
} finally {
  setSubmitting(false);
}
};
return (
<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
<div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
<div className="px-6 py-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
<h2 className="text-xl font-bold text-gray-800">Edit KPI Offset</h2>
<p className="text-sm text-gray-600 mt-1">
{offset.plant_name} - {offset.kpi_name}
</p>
</div>
    <div className="p-6 space-y-4">
      <div>
        <label className="block text-sm font-semibold mb-2">Offset Value *</label>
        <input
          type="number"
          step="0.001"
          value={offsetValue}
          onChange={(e) => setOffsetValue(parseFloat(e.target.value))}
          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-lg font-bold"
        />
      </div>

      <div>
        <label className="block text-sm font-semibold mb-2">Reason</label>
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-semibold mb-2">Source</label>
        <input
          type="text"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-semibold mb-2">Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          rows="3"
        />
      </div>
    </div>

    <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3">
      <button
        onClick={onClose}
        className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-white font-semibold"
      >
        Cancel
      </button>
      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold disabled:opacity-50"
      >
        {submitting ? "Saving..." : "Save Changes"}
      </button>
    </div>
  </div>
</div>
);
}