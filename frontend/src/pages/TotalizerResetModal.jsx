// TotalizerResetModal.jsx

import React, { useState, useEffect } from "react";
import { PencilIcon, TrashIcon, PlusIcon, CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";

export default function TotalizerResetModal({ totalizer, onClose, onReset, authHeader, currentUser }) {
  if (!totalizer || !totalizer.id) {
    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-3">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-sm p-4 border border-gray-200">
          <h2 className="text-sm font-bold text-red-600 mb-2">⚠️ Error</h2>
          <p className="text-xs text-gray-700 mb-3">Invalid totalizer data</p>
          <button onClick={onClose} className="w-full px-3 py-1.5 bg-gray-600 text-white rounded text-xs font-bold hover:bg-gray-700">
            Close
          </button>
        </div>
      </div>
    );
  }

  const [activeTab, setActiveTab] = useState("history");
  const canModify = currentUser && (currentUser.role_id === 7 || currentUser.role_id === 8);
  
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  
  const [resetDate, setResetDate] = useState("");
  const [baselineValue, setBaselineValue] = useState("");
  const [oldMeterReading, setOldMeterReading] = useState("");
  const [configType, setConfigType] = useState("reset");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (totalizer && totalizer.id) loadConfigs();
  }, [totalizer?.id]);

  const loadConfigs = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `http://localhost:8080/api/admin/totalizers/${totalizer.id}/configs`,
        { headers: { Authorization: authHeader } }
      );
      if (response.ok) {
        const data = await response.json();
        setConfigs(data.configs || []);
      } else {
        setConfigs([]);
      }
    } catch (err) {
      setConfigs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = async () => {
    if (!canModify) {
      alert("❌ Access Denied: Only Admin and HOD can modify");
      return;
    }

    if (!resetDate || !baselineValue || !reason) {
      alert("Please fill required fields");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("http://localhost:8080/api/admin/totalizers/reset", {
        method: "POST",
        headers: { Authorization: authHeader, "Content-Type": "application/json" },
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
        alert("✅ Saved");
        setResetDate("");
        setBaselineValue("");
        setOldMeterReading("");
        setReason("");
        setNotes("");
        setConfigType("reset");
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
      alert("❌ Access Denied");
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

  const handleSaveEdit = async (configId) => {
    if (!canModify) return;
    try {
      const response = await fetch(
        `http://localhost:8080/api/admin/totalizers/configs/${configId}`,
        {
          method: "PUT",
          headers: { Authorization: authHeader, "Content-Type": "application/json" },
          body: JSON.stringify({
            effective_date: editForm.effective_date,
            baseline_value: parseFloat(editForm.baseline_value),
            config_type: editForm.config_type,
            reason: editForm.reason,
            notes: editForm.notes,
            old_meter_final_reading: editForm.old_meter_final_reading ? parseFloat(editForm.old_meter_final_reading) : null,
          }),
        }
      );

      if (response.ok) {
        alert("✅ Updated");
        setEditingId(null);
        setEditForm({});
        await loadConfigs();
        if (onReset) onReset();
      } else {
        alert("❌ Update failed");
      }
    } catch (err) {
      alert(`❌ Error: ${err.message}`);
    }
  };

  const handleDelete = async (configId) => {
    if (!canModify || !confirm("Delete this config?")) return;
    try {
      const response = await fetch(
        `http://localhost:8080/api/admin/totalizers/configs/${configId}`,
        { method: "DELETE", headers: { Authorization: authHeader } }
      );
      if (response.ok) {
        alert("✅ Deleted");
        await loadConfigs();
        if (onReset) onReset();
      }
    } catch (err) {
      alert(`❌ Error: ${err.message}`);
    }
  };

  const renderHistoryTab = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center py-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-500 border-t-transparent mx-auto mb-2"></div>
            <p className="text-xs font-semibold text-gray-600">Loading...</p>
          </div>
        </div>
      );
    }

    if (configs.length === 0) {
      return (
        <div className="text-center py-8">
          <p className="text-xs text-gray-600 font-semibold mb-3">No configurations found</p>
          {canModify && (
            <button
              onClick={() => setActiveTab("new")}
              className="px-3 py-1.5 bg-orange-500 text-white rounded text-xs font-bold hover:bg-orange-600 inline-flex items-center gap-1"
            >
              <PlusIcon className="w-3 h-3" />
              Add
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="overflow-hidden border border-gray-200 rounded-lg bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead className="bg-gradient-to-r from-orange-500 to-orange-600 text-white">
              <tr>
                <th className="px-2 py-1.5 text-left text-[10px] font-bold uppercase">Type</th>
                <th className="px-2 py-1.5 text-left text-[10px] font-bold uppercase">Date</th>
                <th className="px-2 py-1.5 text-right text-[10px] font-bold uppercase">Baseline</th>
                <th className="px-2 py-1.5 text-right text-[10px] font-bold uppercase">Old</th>
                <th className="px-2 py-1.5 text-left text-[10px] font-bold uppercase">Reason</th>
                <th className="px-2 py-1.5 text-left text-[10px] font-bold uppercase">By</th>
                {canModify && (
                  <th className="px-2 py-1.5 text-center text-[10px] font-bold uppercase">Act</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {configs.map((config, index) => {
                const isEditing = editingId === config.id;
                const isGoLive = config.config_type === "initial";

                return (
                  <React.Fragment key={config.id}>
                    <tr className={`group hover:bg-orange-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                      <td className="px-2 py-1.5 border-b border-gray-100">
                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold ${isGoLive ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"}`}>
                          {isGoLive ? "GL" : "RS"}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 border-b border-gray-100">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editForm.effective_date}
                            onChange={(e) => setEditForm({ ...editForm, effective_date: e.target.value })}
                            className="w-full px-1 py-0.5 border rounded text-[10px] focus:ring-1 focus:ring-orange-500"
                          />
                        ) : (
                          <span className="text-[11px] font-bold text-gray-900">
                            {new Date(config.effective_date).toLocaleDateString('en-IN')}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-right border-b border-gray-100">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.001"
                            value={editForm.baseline_value}
                            onChange={(e) => setEditForm({ ...editForm, baseline_value: e.target.value })}
                            className="w-full px-1 py-0.5 border rounded text-[10px] font-mono text-right focus:ring-1 focus:ring-orange-500"
                          />
                        ) : (
                          <span className="font-mono font-bold text-gray-900 text-[11px]">
                            {Number(config.baseline_value).toFixed(3)}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-right border-b border-gray-100">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.001"
                            value={editForm.old_meter_final_reading || ""}
                            onChange={(e) => setEditForm({ ...editForm, old_meter_final_reading: e.target.value })}
                            className="w-full px-1 py-0.5 border rounded text-[10px] font-mono text-right"
                          />
                        ) : (
                          <span className="font-mono text-[11px] text-gray-700">
                            {config.old_meter_final_reading ? Number(config.old_meter_final_reading).toFixed(3) : "-"}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 border-b border-gray-100">
                        {isEditing ? (
                          <select
                            value={editForm.reason}
                            onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                            className="w-full px-1 py-0.5 border rounded text-[10px]"
                          >
                            <option value="">Select...</option>
                            <option value="System Go-Live">Go-Live</option>
                            <option value="Meter Replacement">Replacement</option>
                            <option value="Meter Reset">Reset</option>
                            <option value="Calibration">Calibration</option>
                            <option value="Maintenance">Maintenance</option>
                            <option value="Other">Other</option>
                          </select>
                        ) : (
                          <span className="text-[11px] font-semibold text-gray-800 truncate block max-w-[100px]" title={config.reason}>
                            {config.reason || "-"}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 border-b border-gray-100">
                        <div className="text-[10px]">
                          <div className="font-bold text-gray-900 truncate max-w-[80px]">{config.configured_by}</div>
                          <div className="text-[9px] text-gray-500">
                            {new Date(config.configured_at).toLocaleDateString('en-IN')}
                          </div>
                        </div>
                      </td>
                      {canModify && (
                        <td className="px-2 py-1.5 border-b border-gray-100">
                          {isEditing ? (
                            <div className="flex justify-center gap-0.5">
                              <button onClick={() => { setEditingId(null); setEditForm({}); }} className="p-1 hover:bg-gray-100 rounded" title="Cancel">
                                <XMarkIcon className="w-3 h-3 text-gray-600" />
                              </button>
                              <button onClick={() => handleSaveEdit(config.id)} className="p-1 hover:bg-green-100 rounded" title="Save">
                                <CheckIcon className="w-3 h-3 text-green-600" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex justify-center gap-0.5 opacity-0 group-hover:opacity-100">
                              <button onClick={() => handleStartEdit(config)} className="p-1 hover:bg-orange-100 rounded" title="Edit">
                                <PencilIcon className="w-3 h-3 text-orange-600" />
                              </button>
                              <button onClick={() => handleDelete(config.id)} className="p-1 hover:bg-red-100 rounded" title="Delete">
                                <TrashIcon className="w-3 h-3 text-red-600" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                    {config.notes && !isEditing && (
                      <tr className={`${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <td colSpan={canModify ? 7 : 6} className="px-2 py-1 border-b border-gray-100">
                          <div className="text-[10px]">
                            <span className="font-bold text-gray-600">Note: </span>
                            <span className="text-gray-700">{config.notes}</span>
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
        <div className="text-center py-8">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-2">
            <span className="text-xl">🔒</span>
          </div>
          <h3 className="text-sm font-bold text-gray-900 mb-1">Access Restricted</h3>
          <p className="text-[11px] text-gray-600">
            Only <span className="text-orange-600 font-bold">Admin</span> & <span className="text-orange-600 font-bold">HOD</span> can modify
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-2 max-w-xl mx-auto">
        <div className="bg-blue-50 border border-blue-200 rounded p-2">
          <p className="text-[10px] text-blue-800 font-semibold">
            <strong>💡</strong> Use <strong>Go-Live</strong> for initial setup or <strong>Reset</strong> for meter changes
          </p>
        </div>

        <div>
          <label className="block text-[10px] font-bold mb-1 text-gray-700 uppercase">Type *</label>
          <select
            value={configType}
            onChange={(e) => setConfigType(e.target.value)}
            className="w-full px-2 py-1.5 border border-gray-300 rounded text-[11px] font-semibold focus:ring-1 focus:ring-orange-500"
          >
            <option value="initial">🚀 Go-Live</option>
            <option value="reset">🔄 Reset</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold mb-1 text-gray-700 uppercase">Date *</label>
          <input
            type="date"
            value={resetDate}
            onChange={(e) => setResetDate(e.target.value)}
            className="w-full px-2 py-1.5 border border-gray-300 rounded text-[11px] font-semibold focus:ring-1 focus:ring-orange-500"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold mb-1 text-gray-700 uppercase">Baseline Value *</label>
          <input
            type="number"
            step="0.001"
            value={baselineValue}
            onChange={(e) => setBaselineValue(e.target.value)}
            className="w-full px-2 py-1.5 border border-gray-300 rounded text-[11px] font-mono font-bold focus:ring-1 focus:ring-orange-500"
            placeholder="0.000"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold mb-1 text-gray-700 uppercase">Old Reading</label>
          <input
            type="number"
            step="0.001"
            value={oldMeterReading}
            onChange={(e) => setOldMeterReading(e.target.value)}
            className="w-full px-2 py-1.5 border border-gray-300 rounded text-[11px] font-mono focus:ring-1 focus:ring-orange-500"
            placeholder="Optional"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold mb-1 text-gray-700 uppercase">Reason *</label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-2 py-1.5 border border-gray-300 rounded text-[11px] font-semibold focus:ring-1 focus:ring-orange-500"
          >
            <option value="">Select...</option>
            <option value="System Go-Live">System Go-Live</option>
            <option value="Meter Replacement">Meter Replacement</option>
            <option value="Meter Reset">Meter Reset</option>
            <option value="Calibration">Calibration</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold mb-1 text-gray-700 uppercase">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-2 py-1.5 border border-gray-300 rounded text-[11px] focus:ring-1 focus:ring-orange-500"
            rows="2"
            placeholder="Optional details..."
          />
        </div>

        <button
          onClick={handleCreateNew}
          disabled={submitting}
          className="w-full px-3 py-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded hover:from-orange-600 hover:to-orange-700 disabled:opacity-50 font-bold text-[11px] uppercase"
        >
          {submitting ? "Saving..." : "💾 Save"}
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-3 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col border border-gray-200">
        {/* Compact Header */}
        <div className="px-4 py-2 border-b border-gray-200 bg-gradient-to-r from-orange-500 to-orange-600">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">Totalizer Config</h2>
              <p className="text-[10px] text-white/90 font-semibold">{totalizer.display_name}</p>
            </div>
            <button onClick={onClose} className="text-white hover:bg-white/20 text-xl font-bold w-7 h-7 flex items-center justify-center rounded">
              ×
            </button>
          </div>
        </div>

        {/* Compact Tabs */}
        <div className="flex border-b border-gray-200 bg-gray-100 px-4">
          <button
            onClick={() => setActiveTab("history")}
            className={`px-4 py-2 text-[11px] font-bold uppercase ${activeTab === "history" ? "text-orange-600 border-b-2 border-orange-600 bg-white" : "text-gray-600 hover:text-gray-900"}`}
          >
            📋 History
            {configs.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 bg-orange-500 text-white rounded-full text-[9px]">
                {configs.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("new")}
            className={`px-4 py-2 text-[11px] font-bold uppercase flex items-center gap-1 ${activeTab === "new" ? "text-orange-600 border-b-2 border-orange-600 bg-white" : "text-gray-600 hover:text-gray-900"}`}
          >
            <PlusIcon className="w-3 h-3" />
            New
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-3 bg-gray-50">
          {activeTab === "history" ? renderHistoryTab() : renderNewConfigTab()}
        </div>

        {/* Compact Footer */}
        <div className="px-4 py-2 border-t border-gray-200 bg-gray-100">
          <button onClick={onClose} className="w-full px-3 py-1.5 border border-gray-300 rounded hover:bg-white font-bold text-gray-700 text-[11px] uppercase">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}