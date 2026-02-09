// ======================================================================
// UNIVERSAL PIMS PAGE — FINAL CORRECT CHEMICAL MATRIX LOGIC
// Location: Condensate/Drum Water, Parameter: ph/conductivity
// ======================================================================

import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import PIMS_CONFIG from "../config/pims_config";
import {
  Save,
  RefreshCw,
  Trash2,
  Copy,
  FileText,
  Activity,
  Clock,
  MapPin,
  Database,
  Download,
  ChevronRight,
  Menu,
  X,
  Filter,
  Eye,
  EyeOff,
  FileSpreadsheet,
} from "lucide-react";

/* ================= COMPACT TABLE INPUT ================= */
const PimsTableInput = ({
  label,
  type = "text",
  value,
  onChange,
  options = [],
  isLast,
}) => (
  <div className={`flex items-stretch ${!isLast ? "border-b border-gray-200" : ""}`}>
    <div className="w-[140px] shrink-0 bg-gray-50 border-r border-gray-200 px-3 py-2 flex items-center">
      <span className="text-[11px] font-semibold text-gray-700">{label}</span>
    </div>
    <div className="flex-1">
      {type === "select" ? (
        <select
          value={value ?? ""}
          onChange={onChange}
          className="w-full h-full px-3 py-2 text-xs text-gray-800 outline-none focus:bg-orange-50 focus:ring-1 focus:ring-inset focus:ring-orange-400"
        >
          <option value="">-- Select --</option>
          {options.map((op) => (
            <option key={op} value={op}>{op}</option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea
          value={value ?? ""}
          onChange={onChange}
          rows={2}
          className="w-full h-full px-3 py-2 text-xs text-gray-800 outline-none resize-none focus:bg-orange-50 focus:ring-1 focus:ring-inset focus:ring-orange-400"
          placeholder="Enter remarks..."
        />
      ) : (
        <input
          type={type}
          value={value ?? ""}
          onChange={onChange}
          className="w-full h-full px-3 py-2 text-xs text-gray-800 outline-none focus:bg-orange-50 focus:ring-1 focus:ring-inset focus:ring-orange-400"
          placeholder="..."
        />
      )}
    </div>
  </div>
);

/* ================= COMPACT SECTION HEADER ================= */
const SectionHeader = ({ title, icon: Icon, right }) => (
  <div className="flex items-center justify-between px-3 py-2 bg-gradient-to-r from-gray-600 to-gray-700 border-b border-gray-700">
    <div className="flex items-center gap-2">
      <Icon size={14} className="text-white" strokeWidth={2.5} />
      <h3 className="text-xs font-bold text-white uppercase">{title}</h3>
    </div>
    {right}
  </div>
);

/* ================= RAW HELPERS ================= */
const pivotRawData = (rows, config) => {
  const cols = new Set();
  const map = {};

  rows.forEach((r) => {
    // For chemical matrix: create unique key per sample+location
    // Each location gets its own row
    let rowKey;
    
    if (config.matrix && r.location) {
      // Key format: "SAMPLE_NO|LOCATION" 
      // This creates separate rows for each location
      rowKey = `${r.sample_no}|${r.location}`;
    } else {
      rowKey = r.sample_no;
    }

    if (!map[rowKey]) {
      map[rowKey] = {
        sample_no: r.sample_no,
        date: r.date,
        time: r.time?.slice(0, 5),
        shift: r.shift || "-",
        plant: r.plant,
        broad_area: r.broad_area,
        main_area: r.main_area,
        location: r.location || "",  // Location appears in Location column
      };
    }

    // Parameters become columns (pH, Conductivity, N2H4, etc.)
    cols.add(r.parameter);
    map[rowKey][r.parameter] = r.value;
  });

  return {
    columns: Array.from(cols),
    data: Object.values(map),
  };
};

const calcStats = (data, cols) => {
  const stats = {};
  cols.forEach((c) => {
    const nums = data.map((r) => Number(r[c])).filter((v) => !isNaN(v));
    stats[c] = {
      avg: nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) : "",
      min: nums.length ? Math.min(...nums).toFixed(2) : "",
      max: nums.length ? Math.max(...nums).toFixed(2) : "",
    };
  });
  return stats;
};

/* ================= EXCEL EXPORT ================= */
const exportToExcel = (data, shownCols, stats, module, fromDate, toDate) => {
  const headers = ["Sample No", "Date", "Time", "Shift", "Plant", "Broad Area", "Main Area", "Location", ...shownCols];
  
  const rows = data.map(r => [
    r.sample_no,
    r.date,
    r.time,
    r.shift,
    r.plant || "",
    r.broad_area || "",
    r.main_area || "",
    r.location || "",
    ...shownCols.map(c => r[c] ?? "")
  ]);
  
  const avgRow = ["AVERAGE", "", "", "", "", "", "", "", ...shownCols.map(c => stats[c].avg)];
  const minRow = ["MINIMUM", "", "", "", "", "", "", "", ...shownCols.map(c => stats[c].min)];
  const maxRow = ["MAXIMUM", "", "", "", "", "", "", "", ...shownCols.map(c => stats[c].max)];
  
  const wsData = [headers, ...rows, [], avgRow, minRow, maxRow];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  
  ws['!cols'] = [
    { wch: 15 }, { wch: 12 }, { wch: 8 }, { wch: 6 }, { wch: 12 }, 
    { wch: 12 }, { wch: 15 }, { wch: 15 },
    ...shownCols.map(() => ({ wch: 12 }))
  ];
  
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Data");
  
  const filename = `${module}_${fromDate}_to_${toDate}.xlsx`;
  XLSX.writeFile(wb, filename);
};

/* ================= MAIN COMPONENT ================= */
export default function UniversalPIMSPage({ auth }) {
  const MODULE_KEYS = Object.keys(PIMS_CONFIG);
  const [module, setModule] = useState(MODULE_KEYS[0]);
  const config = PIMS_CONFIG[module];

  const today = new Date().toISOString().slice(0, 10);

  const [formData, setFormData] = useState({});
  const [rawRows, setRawRows] = useState([]);
  const [sampleNo, setSampleNo] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [visibleCols, setVisibleCols] = useState({});
  const [showCols, setShowCols] = useState(false);
  const [matrixData, setMatrixData] = useState({});

  /* ================= API ================= */
  const api = useMemo(
    () =>
      axios.create({
        baseURL: "/api/dm",
        headers: {
          Authorization:
            auth || localStorage.getItem("authToken")
              ? `Bearer ${localStorage.getItem("authToken")}`
              : "",
        },
      }),
    [auth]
  );

  /* ================= INIT ================= */
  useEffect(() => {
    initForm();
    // eslint-disable-next-line
  }, [module]);

  const initForm = () => {
    setEditMode(false);
    setSampleNo(null);

    const now = new Date();
    const fd = {};

    config.topPanel?.forEach((f) => {
      fd[f.key] =
        f.type === "date"
          ? now.toISOString().slice(0, 10)
          : f.type === "time"
          ? now.toTimeString().slice(0, 5)
          : "";
    });

    config.locationPanel?.forEach((f) => (fd[f.key] = ""));
    config.parameterPanels?.forEach((p) =>
      p.fields.forEach((f) => (fd[f.key] = ""))
    );

    if (config.matrix) {
      const md = {};
      config.matrix.params.forEach((p) => {
        md[p.key] = {};
        config.matrix.locations.forEach((l) => {
          md[p.key][l] = "";
        });
      });
      setMatrixData(md);
    } else {
      setMatrixData({});
    }

    setFormData(fd);
    fetchRange();
  };

  /* ================= RAW DATA OPS ================= */
  const fetchRange = async () => {
    const res = await api.get("/raw-range", {
      params: { start: fromDate, end: toDate, module },
    });
    setRawRows(res.data.rows || []);
  };

  const copyPrevious = async () => {
    const last = await api.get("/last", { params: { module } });
    if (!last.data.sample_no) {
      alert("No previous entry found");
      return;
    }
    const res = await api.get("/entry", {
      params: { sample_no: last.data.sample_no },
    });
    const rows = res.data.rows;
    if (!rows?.length) return;

    const now = new Date();
    const fd = {};
    config.topPanel?.forEach((f) => {
      fd[f.key] =
        f.type === "date"
          ? now.toISOString().slice(0, 10)
          : f.type === "time"
          ? now.toTimeString().slice(0, 5)
          : "";
    });
    config.locationPanel?.forEach((f) => (fd[f.key] = rows[0][f.key] ?? ""));
    config.parameterPanels?.forEach((p) =>
      p.fields.forEach((f) => (fd[f.key] = ""))
    );
    
    if (config.matrix) {
      const md = {};
      config.matrix.params.forEach((p) => {
        md[p.key] = {};
        config.matrix.locations.forEach((l) => {
          md[p.key][l] = "";
        });
      });
      
      rows.forEach((r) => {
        if (r.location && md[r.parameter]) {
          md[r.parameter][r.location] = r.value ?? "";
        } else {
          fd[r.parameter] = r.value ?? "";
        }
      });
      
      setMatrixData(md);
    } else {
      rows.forEach((r) => (fd[r.parameter] = r.value ?? ""));
    }

    setFormData(fd);
    setEditMode(false);
    setSampleNo(null);
  };

  const saveEntry = async () => {
    setSaving(true);
    try {
      const dateValue = formData.sampling_date ?? formData.entry_date ?? formData.date;
      if (!dateValue) {
        alert("Date is required");
        setSaving(false);
        return;
      }
      const timeValue = formData.sampling_time ?? formData.entry_time ?? formData.time ?? "00:00";
      const shiftValue = formData.shift || null;

      const payload = {
        module,
        date: dateValue,
        time: timeValue,
        shift: shiftValue,
        plant: formData.plant || null,
        broad_area: formData.broad_area || null,
        main_area: formData.main_area || null,
        main_collection_area: formData.main_collection_area || null,
        exact_collection_area: formData.exact_area || formData.exact_collection_area || null,
        sample_no: editMode ? sampleNo : undefined,
        entries: [],
      };

      // Standard parameter panels
      config.parameterPanels?.forEach((p) =>
        p.fields.forEach((f) => {
          const v = formData[f.key];
          if (v !== "" && v !== null && v !== undefined) {
            payload.entries.push({
              parameter: f.key,
              value: Number(v),
            });
          }
        })
      );

      // ✅✅✅ FINAL CORRECT CHEMICAL MATRIX LOGIC ✅✅✅
      // Columns in UI are: Condensate, Drum Water, Feed Water (these are LOCATIONS)
      // Rows in UI are: pH, Conductivity, N2H4, etc (these are PARAMETERS)
      // 
      // Storage in DB:
      // - parameter column = "ph", "conductivity", "N2H4"
      // - location column = "Condensate", "Drum Water", "Feed Water"
      if (config.matrix) {
        config.matrix.params.filter(p => p.key !== "remarks").forEach((paramObj) => {
          const paramKey = paramObj.key;  // "ph", "conductivity", etc
          
          config.matrix.locations.forEach((locationName) => {
            // locationName = "Condensate", "Drum Water", "Feed Water"
            const v = matrixData[paramKey]?.[locationName];
            
            if (v !== "" && v !== null && v !== undefined) {
              payload.entries.push({
                parameter: paramKey,      // Store "ph" in parameter column
                value: Number(v),
                location: locationName    // Store "Condensate" in location column
              });
            }
          });
        });
      }

      if (payload.entries.length === 0) {
        alert("Enter at least one parameter value");
        setSaving(false);
        return;
      }

      if (editMode) {
        await api.post("/update", payload);
        alert("Sample updated successfully");
      } else {
        const res = await api.post("/add", payload);
        alert(`Saved successfully\nSample No: ${res.data.sample_no}`);
      }
      fetchRange();
      initForm();
    } catch (e) {
      console.error(e);
      alert("Save failed: " + (e.response?.data?.detail || e.message));
    }
    setSaving(false);
  };

  const loadSample = async (sn) => {
    const res = await api.get("/entry", { params: { sample_no: sn } });
    const rows = res.data.rows;
    if (!rows?.length) return;

    const first = rows[0];
    const fd = {};

    config.topPanel?.forEach((f) => {
      if (f.key === "shift") {
        fd[f.key] = first.shift || "";
      } else {
        fd[f.key] =
          f.type === "date"
            ? first.date
            : f.type === "time"
            ? first.time?.slice(0, 5)
            : first[f.key] ?? "";
      }
    });

    config.locationPanel?.forEach((f) => {
      fd[f.key] = first[f.key] ?? "";
    });

    config.parameterPanels?.forEach((p) =>
      p.fields.forEach((f) => {
        fd[f.key] = "";
      })
    );

    let md = {};
    if (config.matrix) {
      config.matrix.params.forEach((p) => {
        md[p.key] = {};
        config.matrix.locations.forEach((loc) => {
          md[p.key][loc] = "";
        });
      });

      // Load from DB: parameter="ph", location="Condensate"
      // Load into: matrixData["ph"]["Condensate"] = value
      rows.forEach((r) => {
        if (r.location && md[r.parameter]) {
          md[r.parameter][r.location] = r.value ?? "";
        } else {
          fd[r.parameter] = r.value ?? "";
        }
      });

      setMatrixData(md);
    } else {
      rows.forEach((r) => {
        fd[r.parameter] = r.value ?? "";
      });
    }

    setFormData(fd);
    setSampleNo(sn);
    setEditMode(true);
  };

  const deleteSample = async (e, sn) => {
    e.stopPropagation();
    if (!window.confirm(`Delete sample ${sn}?`)) return;
    await api.delete("/delete", { params: { sample_no: sn } });
    fetchRange();
  };

  const downloadPDF = async () => {
    try {
      const res = await api.get("/export-pdf", {
        params: { start: fromDate, end: toDate, module },
        responseType: "blob",
      });
      
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${module}_${fromDate}_to_${toDate}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error(err);
      alert("PDF download failed");
    }
  };

  const { columns, data } = useMemo(
    () => pivotRawData(rawRows, config),
    [rawRows, config]
  );

  useEffect(() => {
    const init = {};
    columns.forEach((c) => (init[c] = true));
    setVisibleCols(init);
  }, [columns]);

  const shownCols = columns.filter((c) => visibleCols[c]);
  const stats = calcStats(data, shownCols);

  /* ================= RENDER ================= */
  return (
    <div className="min-h-screen bg-gray-100">
      
      {/* COMPACT SIDEBAR */}
      <div
        className={`fixed top-0 left-0 h-screen bg-white border-r border-gray-300 flex flex-col shadow-lg transition-all duration-300 ${
          sidebarOpen ? "w-56" : "w-0"
        } z-30 overflow-hidden`}
        style={{ marginTop: '90px' }}
      >
        <div className="p-3 border-b border-gray-300 bg-orange-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Menu className="text-orange-600" size={16} />
            <h2 className="text-xs font-bold text-gray-800 uppercase">Modules</h2>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-1 hover:bg-gray-200 rounded lg:hidden"
          >
            <X size={16} className="text-gray-600" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {MODULE_KEYS.map((m) => (
            <button
              key={m}
              onClick={() => {
                setModule(m);
                if (window.innerWidth < 1024) setSidebarOpen(false);
              }}
              className={`w-full text-left px-3 py-2 text-xs font-semibold rounded transition-all flex items-center justify-between ${
                module === m
                  ? "bg-orange-500 text-white shadow"
                  : "text-gray-700 hover:bg-gray-100 border border-gray-200"
              }`}
            >
              <span className="truncate">{PIMS_CONFIG[m].label}</span>
              {module === m && <ChevronRight size={14} />}
            </button>
          ))}
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div
        className={`transition-all duration-300 ${sidebarOpen ? "lg:ml-56" : "ml-0"}`}
      >
        
        {/* COMPACT TOP BAR */}
        <div className="sticky top-0 bg-white border-b border-gray-300 px-4 py-2 shadow-sm flex items-center justify-between z-20">
          <div className="flex items-center gap-3">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 hover:bg-gray-100 rounded"
              >
                <Menu size={18} className="text-gray-600" />
              </button>
            )}
            
            <div className="flex items-center gap-2">
              <div className="p-2 bg-orange-500 rounded text-white">
                <Activity size={16} />
              </div>
              <div>
                <h1 className="text-sm font-bold text-gray-900">DM Plant Data Entry</h1>
                <span className="text-[10px] font-semibold text-orange-600 uppercase">
                  {PIMS_CONFIG[module].label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={copyPrevious}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded border border-gray-300"
            >
              <Copy size={14} /> Copy Previous
            </button>
            <button
              onClick={initForm}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded border border-gray-300"
            >
              <RefreshCw size={14} /> Reset
            </button>
            <button
              onClick={saveEntry}
              disabled={saving}
              className={`flex items-center gap-1.5 px-4 py-1.5 text-white text-xs font-bold rounded shadow ${
                editMode
                  ? "bg-blue-500 hover:bg-blue-600"
                  : "bg-orange-500 hover:bg-orange-600"
              } disabled:opacity-50`}
            >
              <Save size={14} />
              {saving ? "Saving..." : editMode ? "Update" : "Save"}
            </button>
          </div>
        </div>

        {/* CONTENT AREA */}
        <div className="p-4 space-y-4">
          
          {/* LOG CONTEXT & LOCATION */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            
            {/* Log Context */}
            <div className="bg-white border border-gray-300 rounded shadow-sm overflow-hidden">
              <SectionHeader title="Log Context" icon={Clock} />
              <div className="divide-y divide-gray-200">
                {config.topPanel?.map((f, i, arr) => (
                  <PimsTableInput
                    key={f.key}
                    label={f.label}
                    value={formData[f.key]}
                    type={f.type || "text"}
                    options={f.options}
                    isLast={i === arr.length - 1}
                    onChange={(e) =>
                      setFormData({ ...formData, [f.key]: e.target.value })
                    }
                  />
                ))}
              </div>
            </div>

            {/* Location Details */}
            <div className="bg-white border border-gray-300 rounded shadow-sm overflow-hidden">
              <SectionHeader title="Location Details" icon={MapPin} />
              <div className="divide-y divide-gray-200">
                {config.locationPanel.map((f, idx) => (
                  <PimsTableInput
                    key={f.key}
                    label={f.label}
                    type={f.type}
                    options={f.options || []}
                    value={formData[f.key]}
                    isLast={idx === config.locationPanel.length - 1}
                    onChange={(e) =>
                      setFormData({ ...formData, [f.key]: e.target.value })
                    }
                  />
                ))}
              </div>
            </div>
          </div>

          {/* PARAMETER PANELS */}
          {config.parameterPanels?.map((p, i) => (
            <div key={i} className="bg-white border border-gray-300 rounded shadow-sm overflow-hidden">
              <SectionHeader title={p.title} icon={Database} />
              <div className="grid grid-cols-1 lg:grid-cols-2">
                <div className="divide-y divide-gray-200 border-r border-gray-200">
                  {p.fields
                    .slice(0, Math.ceil(p.fields.length / 2))
                    .map((f, idx, subArr) => (
                      <PimsTableInput
                        key={f.key}
                        label={f.label}
                        type={f.type}
                        value={formData[f.key]}
                        isLast={idx === subArr.length - 1}
                        onChange={(e) =>
                          setFormData({ ...formData, [f.key]: e.target.value })
                        }
                      />
                    ))}
                </div>
                <div className="divide-y divide-gray-200">
                  {p.fields
                    .slice(Math.ceil(p.fields.length / 2))
                    .map((f, idx, subArr) => (
                      <PimsTableInput
                        key={f.key}
                        label={f.label}
                        type={f.type}
                        value={formData[f.key]}
                        isLast={idx === subArr.length - 1}
                        onChange={(e) =>
                          setFormData({ ...formData, [f.key]: e.target.value })
                        }
                      />
                    ))}
                </div>
              </div>
            </div>
          ))}

          {/* CHEMICAL MATRIX */}
          {config.matrix && (
            <div className="bg-white border border-gray-300 rounded shadow-sm overflow-hidden">
              <SectionHeader title="Chemical Matrix Parameters" icon={Database} />
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs border-collapse">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="p-2 border border-gray-300 text-left font-bold text-gray-700">Parameter</th>
                      {config.matrix.locations.map((loc) => (
                        <th key={loc} className="p-2 border border-gray-300 text-center font-bold text-gray-700">
                          {loc}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {config.matrix.params.filter(p => p.key !== "remarks").map((p, idx) => (
                      <tr key={p.key} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        <td className="p-2 border border-gray-300 font-semibold text-gray-700">{p.label}</td>
                        {config.matrix.locations.map((loc) => (
                          <td key={loc} className="p-2 border border-gray-300">
                            <input
                              type="number"
                              step="0.01"
                              value={matrixData[p.key]?.[loc] ?? ""}
                              onChange={(e) =>
                                setMatrixData({
                                  ...matrixData,
                                  [p.key]: {
                                    ...matrixData[p.key],
                                    [loc]: e.target.value,
                                  },
                                })
                              }
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:bg-orange-50 focus:ring-1 focus:ring-orange-400"
                              placeholder="0.00"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* RAW ENTRIES TABLE */}
          <div className="bg-white border border-gray-300 rounded shadow-sm overflow-hidden">
            <SectionHeader
              title="Raw Data Log"
              icon={FileText}
              right={
                <div className="flex gap-2">
                  <button
                    onClick={() => exportToExcel(data, shownCols, stats, module, fromDate, toDate)}
                    className="p-1.5 rounded bg-green-600 text-white hover:bg-green-700"
                    title="Export to Excel"
                  >
                    <FileSpreadsheet size={14} />
                  </button>
                  <button
                    onClick={downloadPDF}
                    className="p-1.5 rounded bg-red-600 text-white hover:bg-red-700"
                    title="Export to PDF"
                  >
                    <Download size={14} />
                  </button>
                  <button
                    onClick={() => setShowCols(!showCols)}
                    className={`p-1.5 rounded ${
                      showCols ? "bg-white/30" : "bg-white/20"
                    } text-white hover:bg-white/40`}
                  >
                    {showCols ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              }
            />

            {/* Filter Bar */}
            <div className="p-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center gap-3">
              <Filter size={14} className="text-gray-500" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="text-xs border border-gray-300 rounded px-2 py-1 focus:ring-1 focus:ring-orange-400"
              />
              <span className="text-gray-400 text-xs">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="text-xs border border-gray-300 rounded px-2 py-1 focus:ring-1 focus:ring-orange-400"
              />
              <button
                onClick={fetchRange}
                className="px-3 py-1 bg-orange-500 text-white text-xs font-bold rounded hover:bg-orange-600"
              >
                Load Data
              </button>
            </div>

            {/* Column Toggle */}
            {showCols && (
              <div className="p-3 bg-orange-50 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 border-b border-orange-200">
                {columns.map((c) => (
                  <label key={c} className="text-[10px] font-medium text-gray-700 flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={visibleCols[c]}
                      onChange={() =>
                        setVisibleCols({ ...visibleCols, [c]: !visibleCols[c] })
                      }
                      className="rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                    />
                    <span className="truncate">{c}</span>
                  </label>
                ))}
              </div>
            )}

            {/* Data Table */}
            <div className="overflow-x-auto overflow-y-auto max-h-[400px]">
              <table className="min-w-max w-full text-[11px] border-collapse">
                <thead className="bg-gray-100 sticky top-0 z-10">
                  <tr>
                    <th className="p-2 border-b-2 border-r border-gray-300 sticky left-0 z-20 bg-gray-100 w-10"></th>
                    <th className="p-2 border-b-2 border-r border-gray-300 sticky left-[40px] z-20 bg-gray-100 text-gray-700 font-bold text-left min-w-[100px]">
                      Sample
                    </th>
                    <th className="p-2 border-b-2 border-r border-gray-300 sticky left-[140px] z-20 bg-gray-100 text-gray-700 font-bold text-left min-w-[80px]">
                      Date
                    </th>
                    <th className="p-2 border-b-2 border-r border-gray-300 sticky left-[220px] z-20 bg-gray-100 text-gray-700 font-bold text-left min-w-[60px]">
                      Time
                    </th>
                    <th className="p-2 border-b-2 border-r border-gray-300 sticky left-[280px] z-20 bg-gray-100 text-gray-700 font-bold text-center min-w-[50px]">
                      Shift
                    </th>
                    <th className="p-2 border-b-2 border-r border-gray-200 text-gray-600 font-semibold text-left">Plant</th>
                    <th className="p-2 border-b-2 border-r border-gray-200 text-gray-600 font-semibold text-left">Broad Area</th>
                    <th className="p-2 border-b-2 border-r border-gray-200 text-gray-600 font-semibold text-left">Main Area</th>
                    <th className="p-2 border-b-2 border-r border-gray-200 text-gray-600 font-semibold text-left">Location</th>
                    {shownCols.map((c) => (
                      <th key={c} className="p-2 border-b-2 border-r border-gray-200 bg-orange-50 text-orange-800 font-bold text-center min-w-[80px]">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="bg-white">
                  {data.map((r, idx) => (
                    <tr
                      key={r.sample_no}
                      onClick={() => loadSample(r.sample_no)}
                      className={`cursor-pointer hover:bg-orange-50 group border-b border-gray-100 ${
                        idx % 2 === 0 ? "bg-white" : "bg-gray-50"
                      }`}
                    >
                      <td className="p-2 border-r border-gray-200 sticky left-0 bg-inherit group-hover:bg-orange-50 z-10 text-center">
                        <button
                          onClick={(e) => deleteSample(e, r.sample_no)}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded"
                        >
                          <Trash2 size={12} className="text-red-500" />
                        </button>
                      </td>
                      <td className="p-2 border-r border-gray-200 sticky left-[40px] bg-inherit group-hover:bg-orange-50 z-10 font-bold text-gray-800">
                        {r.sample_no}
                      </td>
                      <td className="p-2 border-r border-gray-200 sticky left-[140px] bg-inherit group-hover:bg-orange-50 z-10 text-gray-600">
                        {r.date}
                      </td>
                      <td className="p-2 border-r border-gray-200 sticky left-[220px] bg-inherit group-hover:bg-orange-50 z-10 text-gray-600">
                        {r.time}
                      </td>
                      <td className="p-2 border-r border-gray-200 sticky left-[280px] bg-inherit group-hover:bg-orange-50 z-10 text-center font-bold text-orange-600">
                        {r.shift}
                      </td>
                      <td className="p-2 border-r border-gray-100 text-gray-700 truncate">{r.plant}</td>
                      <td className="p-2 border-r border-gray-100 text-gray-700 truncate">{r.broad_area}</td>
                      <td className="p-2 border-r border-gray-100 text-gray-700 truncate">{r.main_area}</td>
                      <td className="p-2 border-r border-gray-100 text-gray-700 truncate">{r.location}</td>
                      {shownCols.map((c) => (
                        <td key={c} className="p-2 border-r border-gray-100 text-center font-mono text-gray-800">
                          {r[c] ?? "-"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>

                <tfoot className="bg-orange-100 font-bold sticky bottom-0 z-10">
                  <tr>
                    <td colSpan={9} className="p-2 border-r border-orange-300 text-right text-orange-800 uppercase text-[10px] font-black">
                      Average
                    </td>
                    {shownCols.map((c) => (
                      <td key={c} className="p-2 border-r border-orange-200 text-center text-orange-700 font-bold">
                        {stats[c].avg}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td colSpan={9} className="p-2 border-r border-orange-300 text-right text-orange-800 uppercase text-[10px] font-black">
                      Minimum
                    </td>
                    {shownCols.map((c) => (
                      <td key={c} className="p-2 border-r border-orange-200 text-center text-orange-700 font-bold">
                        {stats[c].min}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td colSpan={9} className="p-2 border-r border-orange-300 text-right text-orange-800 uppercase text-[10px] font-black">
                      Maximum
                    </td>
                    {shownCols.map((c) => (
                      <td key={c} className="p-2 border-r border-orange-200 text-center text-orange-700 font-bold">
                        {stats[c].max}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}