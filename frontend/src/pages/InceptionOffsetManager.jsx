// InceptionOffsetManager.jsx

import React, { useState, useEffect } from "react";

const API_URL = "http://localhost:8080/api";

export default function InceptionOffsetManager({ auth }) {
  const [unit1, setUnit1] = useState({ mw_offset: "", hours_offset: "", date: "" });
  const [unit2, setUnit2] = useState({ mw_offset: "", hours_offset: "", date: "" });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadOffsets();
  }, []);

  const loadOffsets = async () => {
    setLoading(true);
    setError(null);
    try {
      const [res1, res2] = await Promise.all([
        fetch(`${API_URL}/dpr/inception/get-offset/Unit-1`, {
          headers: { Authorization: auth },
        }),
        fetch(`${API_URL}/dpr/inception/get-offset/Unit-2`, {
          headers: { Authorization: auth },
        }),
      ]);

      if (!res1.ok || !res2.ok) {
        throw new Error("Failed to load offsets");
      }

      const data1 = await res1.json();
      const data2 = await res2.json();

      setUnit1({
        mw_offset: data1.inception_mw_offset || "",
        hours_offset: data1.inception_hours_offset || "",
        date: data1.inception_date || "",
      });

      setUnit2({
        mw_offset: data2.inception_mw_offset || "",
        hours_offset: data2.inception_hours_offset || "",
        date: data2.inception_date || "",
      });

      // Set edit permission (both should return same permission)
      setCanEdit(data1.can_edit || false);
    } catch (err) {
      console.error("Failed to load offsets", err);
      setError("Failed to load inception offsets. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const saveOffset = async (unit, data) => {
    if (!canEdit) {
      alert("❌ You don't have permission to edit inception offsets. Only Admin/HOD can modify.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        unit,
        inception_mw_offset: parseFloat(data.mw_offset) || 0,
        inception_hours_offset: parseFloat(data.hours_offset) || 0,
        inception_date: data.date || null,
      };

      const response = await fetch(`${API_URL}/dpr/inception/update-offset`, {
        method: "POST",
        headers: {
          Authorization: auth,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Failed to save offset");
      }

      const result = await response.json();
      alert(`✅ ${result.message}`);
      
      // Reload to confirm saved values
      await loadOffsets();
    } catch (err) {
      console.error("Failed to save", err);
      setError(err.message);
      alert(`❌ ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{
      maxWidth: "1000px",
      margin: "20px auto",
      padding: "24px",
      background: "white",
      borderRadius: "8px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
    }}>
      <h2 style={{ fontSize: "24px", fontWeight: "bold", marginBottom: "12px", color: "#1f2937" }}>
        Inception Offset Management
      </h2>
      <p style={{ fontSize: "14px", color: "#6b7280", marginBottom: "24px" }}>
        Set hardcoded offset values for generation and running hours from before the system was implemented.
        {!canEdit && <span style={{ color: "#dc2626", fontWeight: "600" }}> (View Only - Admin/HOD access required to edit)</span>}
      </p>

      {error && (
        <div style={{
          padding: "12px",
          marginBottom: "16px",
          background: "#fee2e2",
          border: "1px solid #fecaca",
          borderRadius: "6px",
          color: "#991b1b"
        }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: "center", padding: "40px", color: "#6b7280" }}>
          Loading inception offsets...
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Unit-1 */}
          <div style={{
            border: "2px solid #bfdbfe",
            borderRadius: "8px",
            padding: "20px",
            background: "#eff6ff"
          }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "16px", color: "#1e40af" }}>
              Unit-1
            </h3>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "16px"
            }}>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  MW Offset (MWh)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={unit1.mw_offset}
                  onChange={(e) => setUnit1({ ...unit1, mw_offset: e.target.value })}
                  disabled={!canEdit}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px",
                    background: canEdit ? "white" : "#f3f4f6",
                    cursor: canEdit ? "text" : "not-allowed"
                  }}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Running Hours Offset
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={unit1.hours_offset}
                  onChange={(e) => setUnit1({ ...unit1, hours_offset: e.target.value })}
                  disabled={!canEdit}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px",
                    background: canEdit ? "white" : "#f3f4f6",
                    cursor: canEdit ? "text" : "not-allowed"
                  }}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Inception Date (Optional)
                </label>
                <input
                  type="date"
                  value={unit1.date}
                  onChange={(e) => setUnit1({ ...unit1, date: e.target.value })}
                  disabled={!canEdit}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px",
                    background: canEdit ? "white" : "#f3f4f6",
                    cursor: canEdit ? "text" : "not-allowed"
                  }}
                />
              </div>
            </div>
            {canEdit && (
              <button
                onClick={() => saveOffset("Unit-1", unit1)}
                disabled={saving}
                style={{
                  marginTop: "16px",
                  padding: "10px 20px",
                  background: saving ? "#93c5fd" : "#2563eb",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: saving ? "not-allowed" : "pointer",
                  transition: "background 0.2s"
                }}
                onMouseOver={(e) => !saving && (e.target.style.background = "#1d4ed8")}
                onMouseOut={(e) => !saving && (e.target.style.background = "#2563eb")}
              >
                {saving ? "Saving..." : "Save Unit-1"}
              </button>
            )}
          </div>

          {/* Unit-2 */}
          <div style={{
            border: "2px solid #bbf7d0",
            borderRadius: "8px",
            padding: "20px",
            background: "#f0fdf4"
          }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "16px", color: "#15803d" }}>
              Unit-2
            </h3>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "16px"
            }}>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  MW Offset (MWh)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={unit2.mw_offset}
                  onChange={(e) => setUnit2({ ...unit2, mw_offset: e.target.value })}
                  disabled={!canEdit}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px",
                    background: canEdit ? "white" : "#f3f4f6",
                    cursor: canEdit ? "text" : "not-allowed"
                  }}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Running Hours Offset
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={unit2.hours_offset}
                  onChange={(e) => setUnit2({ ...unit2, hours_offset: e.target.value })}
                  disabled={!canEdit}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px",
                    background: canEdit ? "white" : "#f3f4f6",
                    cursor: canEdit ? "text" : "not-allowed"
                  }}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Inception Date (Optional)
                </label>
                <input
                  type="date"
                  value={unit2.date}
                  onChange={(e) => setUnit2({ ...unit2, date: e.target.value })}
                  disabled={!canEdit}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px",
                    background: canEdit ? "white" : "#f3f4f6",
                    cursor: canEdit ? "text" : "not-allowed"
                  }}
                />
              </div>
            </div>
            {canEdit && (
              <button
                onClick={() => saveOffset("Unit-2", unit2)}
                disabled={saving}
                style={{
                  marginTop: "16px",
                  padding: "10px 20px",
                  background: saving ? "#86efac" : "#16a34a",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: saving ? "not-allowed" : "pointer",
                  transition: "background 0.2s"
                }}
                onMouseOver={(e) => !saving && (e.target.style.background = "#15803d")}
                onMouseOut={(e) => !saving && (e.target.style.background = "#16a34a")}
              >
                {saving ? "Saving..." : "Save Unit-2"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}