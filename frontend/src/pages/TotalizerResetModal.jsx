// TotalizerResetModal.jsx

import React, { useState, useEffect } from "react";
import { PencilIcon, TrashIcon, PlusIcon, CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";

export default function TotalizerResetModal({ totalizer, onClose, onReset, authHeader }) {
  // ✅ Safety check for invalid totalizer
  if (!totalizer || !totalizer.id) {
    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
          <h2 className="text-xl font-bold text-red-600 mb-4">⚠️ Error</h2>
          <p className="text-gray-700 mb-6">Invalid totalizer data. Please close and try again.</p>
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const [activeTab, setActiveTab] = useState("history");
  
  // History data
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  
  // New config form
  const [resetDate, setResetDate] = useState("");
  const [baselineValue, setBaselineValue] = useState("");
  const [oldMeterReading, setOldMeterReading] = useState("");
  const [configType, setConfigType] = useState("reset");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Load existing configs
  useEffect(() => {
    if (totalizer && totalizer.id) {
      loadConfigs();
    }
  }, [totalizer?.id]);

  const loadConfigs = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `http://localhost:8080/api/admin/totalizers/${totalizer.id}/configs`,
        {
          headers: { Authorization: authHeader },
        }
      );
      
      if (response.ok) {
        const data = await response.json();
        setConfigs(data.configs || []);
      } else {
        console.error('Failed to load configs');
        setConfigs([]);
      }
    } catch (err) {
      console.error("Failed to load configs:", err);
      setConfigs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = async () => {
    if (!resetDate || !baselineValue || !reason) {
      alert("Please fill in all required fields (Date, Baseline Value, Reason)");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("http://localhost:8080/api/admin/totalizers/reset", {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          totalizer_id: totalizer.id,
          reset_date: resetDate,
          baseline_value: parseFloat(baselineValue),
          config_type: configType,
          reason,
          notes,
          old_meter_final_reading: oldMeterReading ? parseFloat(oldMeterReading) : null,
        }),
      });

      if (response.ok) {
        alert("✅ Configuration saved successfully");
        
        // Reset form
        setResetDate("");
        setBaselineValue("");
        setOldMeterReading("");
        setReason("");
        setNotes("");
        setConfigType("reset");
        
        // Reload configs and switch to history tab
        await loadConfigs();
        setActiveTab("history");
        
        if (onReset) onReset();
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

  const handleStartEdit = (config) => {
    setEditingId(config.id);
    setEditForm({
      effective_date: config.effective_date,
      baseline_value: config.baseline_value,
      config_type: config.config_type,
      reason: config.reason || "",
      notes: config.notes || "",
      old_meter_final_reading: config.old_meter_final_reading || "",
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleSaveEdit = async (configId) => {
    try {
      const response = await fetch(
        `http://localhost:8080/api/admin/totalizers/configs/${configId}`,
        {
          method: "PUT",
          headers: {
            Authorization: authHeader,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            effective_date: editForm.effective_date,
            baseline_value: parseFloat(editForm.baseline_value),
            config_type: editForm.config_type,
            reason: editForm.reason,
            notes: editForm.notes,
            old_meter_final_reading: editForm.old_meter_final_reading 
              ? parseFloat(editForm.old_meter_final_reading) 
              : null,
          }),
        }
      );

      if (response.ok) {
        alert("✅ Configuration updated successfully");
        setEditingId(null);
        setEditForm({});
        await loadConfigs();
        if (onReset) onReset();
      } else {
        const error = await response.json();
        alert(`❌ Update failed: ${error.detail}`);
      }
    } catch (err) {
      alert(`❌ Error: ${err.message}`);
    }
  };

  const handleDelete = async (configId) => {
    if (!confirm("Are you sure you want to delete this configuration?")) {
      return;
    }

    try {
      const response = await fetch(
        `http://localhost:8080/api/admin/totalizers/configs/${configId}`,
        {
          method: "DELETE",
          headers: { Authorization: authHeader },
        }
      );

      if (response.ok) {
        alert("✅ Configuration deleted successfully");
        await loadConfigs();
        if (onReset) onReset();
      } else {
        const error = await response.json();
        alert(`❌ Delete failed: ${error.detail}`);
      }
    } catch (err) {
      alert(`❌ Error: ${err.message}`);
    }
  };

  const renderHistoryTab = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
        </div>
      );
    }

    if (configs.length === 0) {
      return (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No configurations found for this totalizer</p>
          <button
            onClick={() => setActiveTab("new")}
            className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 inline-flex items-center gap-2"
          >
            <PlusIcon className="w-5 h-5" />
            Add Configuration
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-3 max-h-[500px] overflow-y-auto">
        {configs.map((config) => {
          const isEditing = editingId === config.id;
          const isGoLive = config.config_type === "initial";

          return (
            <div
              key={config.id}
              className={`
                border rounded-lg p-4 transition-all
                ${isGoLive 
                  ? "border-green-300 bg-green-50" 
                  : "border-orange-200 bg-orange-50"
                }
                ${isEditing ? "ring-2 ring-blue-500" : ""}
              `}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`
                      px-2 py-1 rounded text-xs font-bold uppercase
                      ${isGoLive 
                        ? "bg-green-600 text-white" 
                        : "bg-orange-600 text-white"
                      }
                    `}
                  >
                    {config.config_type === "initial" ? "🚀 Go-Live" : "🔄 Reset"}
                  </span>
                  
                  {isEditing ? (
                    <input
                      type="date"
                      value={editForm.effective_date}
                      onChange={(e) =>
                        setEditForm({ ...editForm, effective_date: e.target.value })
                      }
                      className="px-2 py-1 border rounded text-sm font-semibold focus:ring-2 focus:ring-blue-500"
                    />
                  ) : (
                    <span className="text-lg font-bold text-gray-800">
                      {new Date(config.effective_date).toLocaleDateString('en-IN')}
                    </span>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleStartEdit(config)}
                      className="p-1.5 hover:bg-white rounded-lg border border-transparent hover:border-blue-300 transition-all"
                      title="Edit"
                    >
                      <PencilIcon className="w-4 h-4 text-blue-600" />
                    </button>
                    <button
                      onClick={() => handleDelete(config.id)}
                      className="p-1.5 hover:bg-white rounded-lg border border-transparent hover:border-red-300 transition-all"
                      title="Delete"
                    >
                      <TrashIcon className="w-4 h-4 text-red-600" />
                    </button>
                  </div>
                )}
              </div>

              {/* Config Details */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-gray-500 font-semibold mb-1">Baseline Value</div>
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.001"
                      value={editForm.baseline_value}
                      onChange={(e) =>
                        setEditForm({ ...editForm, baseline_value: e.target.value })
                      }
                      className="w-full px-2 py-1 border rounded focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  ) : (
                    <div className="font-bold font-mono text-gray-900">
                      {Number(config.baseline_value).toFixed(3)}
                    </div>
                  )}
                </div>

                {config.old_meter_final_reading !== null && (
                  <div>
                    <div className="text-xs text-gray-500 font-semibold mb-1">
                      Old Meter Reading
                    </div>
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.001"
                        value={editForm.old_meter_final_reading}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            old_meter_final_reading: e.target.value,
                          })
                        }
                        className="w-full px-2 py-1 border rounded focus:ring-2 focus:ring-blue-500 font-mono"
                      />
                    ) : (
                      <div className="font-bold font-mono text-gray-900">
                        {Number(config.old_meter_final_reading).toFixed(3)}
                      </div>
                    )}
                  </div>
                )}

                <div className="col-span-2">
                  <div className="text-xs text-gray-500 font-semibold mb-1">Reason</div>
                  {isEditing ? (
                    <select
                      value={editForm.reason}
                      onChange={(e) =>
                        setEditForm({ ...editForm, reason: e.target.value })
                      }
                      className="w-full px-2 py-1 border rounded focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select reason...</option>
                      <option value="System Go-Live">System Go-Live</option>
                      <option value="Meter Replacement">Meter Replacement</option>
                      <option value="Meter Reset">Meter Reset</option>
                      <option value="Calibration">Calibration</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Other">Other</option>
                    </select>
                  ) : (
                    <div className="font-semibold text-gray-800">{config.reason}</div>
                  )}
                </div>

                {config.notes && (
                  <div className="col-span-2">
                    <div className="text-xs text-gray-500 font-semibold mb-1">Notes</div>
                    {isEditing ? (
                      <textarea
                        value={editForm.notes}
                        onChange={(e) =>
                          setEditForm({ ...editForm, notes: e.target.value })
                        }
                        className="w-full px-2 py-1 border rounded focus:ring-2 focus:ring-blue-500"
                        rows="2"
                      />
                    ) : (
                      <div className="text-gray-700 text-xs bg-white px-2 py-1.5 rounded border">
                        {config.notes}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Metadata */}
              <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-500">
                <div className="flex justify-between">
                  <span>
                    Configured by: <strong>{config.configured_by}</strong>
                  </span>
                  <span>
                    {new Date(config.configured_at).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}
                  </span>
                </div>
              </div>

              {/* Edit Actions */}
              {isEditing && (
                <div className="mt-4 flex gap-2 justify-end">
                  <button
                    onClick={handleCancelEdit}
                    className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-2 text-sm font-semibold"
                  >
                    <XMarkIcon className="w-4 h-4" />
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSaveEdit(config.id)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm font-semibold"
                  >
                    <CheckIcon className="w-4 h-4" />
                    Save Changes
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderNewConfigTab = () => {
    return (
      <div className="space-y-4">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <p className="text-sm text-blue-800">
            <strong>💡 Tip:</strong> Use <strong>"Go-Live"</strong> for initial system setup or 
            <strong> "Reset"</strong> when replacing/resetting a meter during operations.
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5 text-gray-700">
            Configuration Type *
          </label>
          <select
            value={configType}
            onChange={(e) => setConfigType(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          >
            <option value="initial">🚀 Go-Live (Initial Setup)</option>
            <option value="reset">🔄 Reset (Meter Change/Reset)</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5 text-gray-700">
            Effective Date *
          </label>
          <input
            type="date"
            value={resetDate}
            onChange={(e) => setResetDate(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          />
          <p className="text-xs text-gray-500 mt-1">
            Date when this baseline becomes effective (readings will use this as "yesterday")
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5 text-gray-700">
            Baseline Value *
          </label>
          <input
            type="number"
            step="0.001"
            value={baselineValue}
            onChange={(e) => setBaselineValue(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-mono"
            placeholder="0.000"
          />
          <p className="text-xs text-gray-500 mt-1">
            This value will be used as "yesterday's reading" for difference calculation
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5 text-gray-700">
            Old Meter Final Reading
          </label>
          <input
            type="number"
            step="0.001"
            value={oldMeterReading}
            onChange={(e) => setOldMeterReading(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-mono"
            placeholder="Optional - for audit trail"
          />
          <p className="text-xs text-gray-500 mt-1">
            Record the final reading of the old meter before replacement (optional)
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5 text-gray-700">
            Reason *
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          >
            <option value="">Select reason...</option>
            <option value="System Go-Live">System Go-Live</option>
            <option value="Meter Replacement">Meter Replacement</option>
            <option value="Meter Reset">Meter Reset</option>
            <option value="Calibration">Calibration</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5 text-gray-700">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            rows="3"
            placeholder="Additional details, maintenance info, etc..."
          />
        </div>

        <button
          onClick={handleCreateNew}
          disabled={submitting}
          className="w-full px-4 py-3 bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-lg hover:from-orange-700 hover:to-orange-800 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg transition-all"
        >
          {submitting ? "Saving Configuration..." : "Save Configuration"}
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-orange-50 to-amber-50">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-800">
                Totalizer Configuration
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                {totalizer.display_name}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl font-bold w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white transition-all"
            >
              ×
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 bg-gray-50 px-6">
          <button
            onClick={() => setActiveTab("history")}
            className={`
              px-6 py-3 text-sm font-semibold transition-all relative
              ${activeTab === "history"
                ? "text-orange-600 border-b-2 border-orange-600"
                : "text-gray-600 hover:text-gray-800"
              }
            `}
          >
            📋 Configuration History
            {configs.length > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-xs">
                {configs.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("new")}
            className={`
              px-6 py-3 text-sm font-semibold transition-all relative flex items-center gap-2
              ${activeTab === "new"
                ? "text-orange-600 border-b-2 border-orange-600"
                : "text-gray-600 hover:text-gray-800"
              }
            `}
          >
            <PlusIcon className="w-4 h-4" />
            Add New Configuration
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === "history" ? renderHistoryTab() : renderNewConfigTab()}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg hover:bg-white transition-all font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}