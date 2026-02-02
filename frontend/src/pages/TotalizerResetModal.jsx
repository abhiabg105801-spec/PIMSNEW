// TotalizerResetModal.jsx

import React, { useState, useEffect } from "react";
import { PencilIcon, TrashIcon, PlusIcon, CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";

export default function TotalizerResetModal({ totalizer, onClose, onReset, authHeader, currentUser }) {
  // ✅ Safety check for invalid totalizer
  if (!totalizer || !totalizer.id) {
    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 border-2 border-gray-200">
          <h2 className="text-xl font-bold text-red-600 mb-4">⚠️ Error</h2>
          <p className="text-gray-700 mb-6">Invalid totalizer data. Please close and try again.</p>
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-bold"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const [activeTab, setActiveTab] = useState("history");
  
  // ✅ CORRECTED: Permission check - Admin (role_id 7) and HOD (role_id 8) can modify
  const canModify = currentUser && (currentUser.role_id === 7 || currentUser.role_id === 8);
  
  console.log("Current User:", currentUser);
  console.log("Can Modify:", canModify);
  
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
        console.log("Loaded configs:", data);
        setConfigs(data.configs || []);
      } else {
        console.error('Failed to load configs:', response.status);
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
    if (!canModify) {
      alert("❌ Access Denied: Only Admin and HOD can modify configurations");
      return;
    }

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
    if (!canModify) {
      alert("❌ Access Denied: Only Admin and HOD can modify configurations");
      return;
    }
    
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
    if (!canModify) {
      alert("❌ Access Denied: Only Admin and HOD can modify configurations");
      return;
    }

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
    if (!canModify) {
      alert("❌ Access Denied: Only Admin and HOD can delete configurations");
      return;
    }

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
        <div className="flex items-center justify-center py-16">
          <div className="text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-2 border-orange-500 border-t-transparent mx-auto mb-3"></div>
            <p className="text-sm font-semibold text-gray-600">Loading configurations...</p>
          </div>
        </div>
      );
    }

    if (configs.length === 0) {
      return (
        <div className="text-center py-16">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">📋</span>
          </div>
          <p className="text-gray-600 font-semibold mb-6">No configurations found for this totalizer</p>
          {canModify && (
            <button
              onClick={() => setActiveTab("new")}
              className="px-5 py-2.5 bg-orange-500 text-white rounded-lg hover:bg-orange-600 inline-flex items-center gap-2 font-bold shadow-sm transition-all"
            >
              <PlusIcon className="w-5 h-5" />
              Add Configuration
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="overflow-hidden border-2 border-gray-200 rounded-lg bg-white">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-orange-500 to-orange-600 text-white">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Type</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Effective Date</th>
                <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Baseline Value</th>
                <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Old Reading</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Reason</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Configured By</th>
                {canModify && (
                  <th className="px-4 py-3 text-center text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {configs.map((config, index) => {
                const isEditing = editingId === config.id;
                const isGoLive = config.config_type === "initial";

                return (
                  <React.Fragment key={config.id}>
                    <tr className={`group hover:bg-orange-50 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                      <td className="px-4 py-3 border-b border-gray-200">
                        <span
                          className={`
                            inline-flex px-2.5 py-1 rounded-md text-xs font-bold uppercase
                            ${isGoLive 
                              ? "bg-green-100 text-green-700 border border-green-300" 
                              : "bg-orange-100 text-orange-700 border border-orange-300"
                            }
                          `}
                        >
                          {config.config_type === "initial" ? "🚀 Go-Live" : "🔄 Reset"}
                        </span>
                      </td>
                      <td className="px-4 py-3 border-b border-gray-200">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editForm.effective_date}
                            onChange={(e) =>
                              setEditForm({ ...editForm, effective_date: e.target.value })
                            }
                            className="w-full px-2 py-1.5 border-2 border-gray-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                          />
                        ) : (
                          <span className="text-sm font-bold text-gray-900">
                            {new Date(config.effective_date).toLocaleDateString('en-IN')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right border-b border-gray-200">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.001"
                            value={editForm.baseline_value}
                            onChange={(e) =>
                              setEditForm({ ...editForm, baseline_value: e.target.value })
                            }
                            className="w-full px-2 py-1.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-mono text-right"
                          />
                        ) : (
                          <span className="font-mono font-bold text-gray-900 text-sm">
                            {Number(config.baseline_value).toFixed(3)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right border-b border-gray-200">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.001"
                            value={editForm.old_meter_final_reading || ""}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                old_meter_final_reading: e.target.value,
                              })
                            }
                            className="w-full px-2 py-1.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-mono text-right"
                            placeholder="N/A"
                          />
                        ) : (
                          <span className="font-mono text-sm text-gray-700 font-semibold">
                            {config.old_meter_final_reading !== null && config.old_meter_final_reading !== undefined
                              ? Number(config.old_meter_final_reading).toFixed(3)
                              : "-"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 border-b border-gray-200">
                        {isEditing ? (
                          <select
                            value={editForm.reason}
                            onChange={(e) =>
                              setEditForm({ ...editForm, reason: e.target.value })
                            }
                            className="w-full px-2 py-1.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm font-semibold"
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
                          <span className="text-sm font-semibold text-gray-800">
                            {config.reason || "-"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 border-b border-gray-200">
                        <div className="text-sm">
                          <div className="font-bold text-gray-900">{config.configured_by}</div>
                          <div className="text-xs text-gray-500 font-medium">
                            {new Date(config.configured_at).toLocaleString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              dateStyle: 'short',
                              timeStyle: 'short'
                            })}
                          </div>
                        </div>
                      </td>
                      {canModify && (
                        <td className="px-4 py-3 border-b border-gray-200">
                          {isEditing ? (
                            <div className="flex justify-center gap-1">
                              <button
                                onClick={handleCancelEdit}
                                className="p-2 hover:bg-gray-100 rounded-lg border-2 border-transparent hover:border-gray-300 transition-all"
                                title="Cancel"
                              >
                                <XMarkIcon className="w-4 h-4 text-gray-600" />
                              </button>
                              <button
                                onClick={() => handleSaveEdit(config.id)}
                                className="p-2 hover:bg-green-100 rounded-lg border-2 border-transparent hover:border-green-300 transition-all"
                                title="Save"
                              >
                                <CheckIcon className="w-4 h-4 text-green-600" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => handleStartEdit(config)}
                                className="p-2 hover:bg-orange-100 rounded-lg border-2 border-transparent hover:border-orange-300 transition-all"
                                title="Edit"
                              >
                                <PencilIcon className="w-4 h-4 text-orange-600" />
                              </button>
                              <button
                                onClick={() => handleDelete(config.id)}
                                className="p-2 hover:bg-red-100 rounded-lg border-2 border-transparent hover:border-red-300 transition-all"
                                title="Delete"
                              >
                                <TrashIcon className="w-4 h-4 text-red-600" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                    {/* Notes Row */}
                    {(config.notes || isEditing) && config.notes && (
                      <tr className={`${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <td colSpan={canModify ? 7 : 6} className="px-4 py-2 border-b border-gray-200">
                          <div className="text-xs">
                            <span className="font-bold text-gray-600 uppercase">Notes: </span>
                            {isEditing ? (
                              <textarea
                                value={editForm.notes || ""}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, notes: e.target.value })
                                }
                                className="w-full mt-1 px-2 py-1.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                                rows="2"
                                placeholder="Additional notes..."
                              />
                            ) : (
                              <span className="text-gray-700">{config.notes}</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderNewConfigTab = () => {
    if (!canModify) {
      return (
        <div className="text-center py-16">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🔒</span>
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-2">Access Restricted</h3>
          <p className="text-gray-600 font-semibold">
            Only <span className="text-orange-600">Admin</span> and <span className="text-orange-600">HOD</span> can add or modify configurations.
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Your role: <strong>{currentUser?.role_name || 'Unknown'}</strong> (ID: {currentUser?.role_id})
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-800 font-semibold">
            <strong>💡 Tip:</strong> Use <strong>"Go-Live"</strong> for initial system setup or 
            <strong> "Reset"</strong> when replacing/resetting a meter during operations.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold mb-2 text-gray-700 uppercase tracking-wide">
            Configuration Type *
          </label>
          <select
            value={configType}
            onChange={(e) => setConfigType(e.target.value)}
            className="w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-semibold text-sm"
          >
            <option value="initial">🚀 Go-Live (Initial Setup)</option>
            <option value="reset">🔄 Reset (Meter Change/Reset)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold mb-2 text-gray-700 uppercase tracking-wide">
            Effective Date *
          </label>
          <input
            type="date"
            value={resetDate}
            onChange={(e) => setResetDate(e.target.value)}
            className="w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-semibold"
          />
          <p className="text-xs text-gray-500 mt-1.5 font-medium">
            Date when this baseline becomes effective (readings will use this as "yesterday")
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold mb-2 text-gray-700 uppercase tracking-wide">
            Baseline Value *
          </label>
          <input
            type="number"
            step="0.001"
            value={baselineValue}
            onChange={(e) => setBaselineValue(e.target.value)}
            className="w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-mono font-bold"
            placeholder="0.000"
          />
          <p className="text-xs text-gray-500 mt-1.5 font-medium">
            This value will be used as "yesterday's reading" for difference calculation
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold mb-2 text-gray-700 uppercase tracking-wide">
            Old Meter Final Reading
          </label>
          <input
            type="number"
            step="0.001"
            value={oldMeterReading}
            onChange={(e) => setOldMeterReading(e.target.value)}
            className="w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-mono font-bold"
            placeholder="Optional - for audit trail"
          />
          <p className="text-xs text-gray-500 mt-1.5 font-medium">
            Record the final reading of the old meter before replacement (optional)
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold mb-2 text-gray-700 uppercase tracking-wide">
            Reason *
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-semibold text-sm"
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
          <label className="block text-xs font-bold mb-2 text-gray-700 uppercase tracking-wide">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-medium"
            rows="3"
            placeholder="Additional details, maintenance info, etc..."
          />
        </div>

        <button
          onClick={handleCreateNew}
          disabled={submitting}
          className="w-full px-4 py-3.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-lg hover:from-orange-600 hover:to-orange-700 disabled:opacity-50 disabled:cursor-not-allowed font-bold shadow-sm transition-all text-sm uppercase tracking-wide"
        >
          {submitting ? "Saving Configuration..." : "💾 Save Configuration"}
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col border-2 border-gray-200">
        {/* Header */}
        <div className="px-6 py-4 border-b-2 border-gray-200 bg-gradient-to-r from-orange-500 to-orange-600">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">
                Totalizer Configuration
              </h2>
              <p className="text-sm text-white/90 mt-1 font-semibold">
                {totalizer.display_name}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-white/20 text-2xl font-bold w-10 h-10 flex items-center justify-center rounded-lg transition-all"
            >
              ×
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b-2 border-gray-200 bg-gray-100 px-6">
          <button
            onClick={() => setActiveTab("history")}
            className={`
              px-6 py-3.5 text-sm font-bold transition-all relative uppercase tracking-wide
              ${activeTab === "history"
                ? "text-orange-600 border-b-2 border-orange-600 bg-white"
                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }
            `}
          >
            📋 Configuration History
            {configs.length > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-orange-500 text-white rounded-full text-xs font-bold">
                {configs.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("new")}
            className={`
              px-6 py-3.5 text-sm font-bold transition-all relative flex items-center gap-2 uppercase tracking-wide
              ${activeTab === "new"
                ? "text-orange-600 border-b-2 border-orange-600 bg-white"
                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }
            `}
          >
            <PlusIcon className="w-4 h-4" />
            Add New Configuration
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
          {activeTab === "history" ? renderHistoryTab() : renderNewConfigTab()}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t-2 border-gray-200 bg-gray-100">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg hover:bg-white transition-all font-bold text-gray-700 uppercase tracking-wide text-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}