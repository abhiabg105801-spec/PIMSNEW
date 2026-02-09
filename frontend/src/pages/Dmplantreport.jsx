// ======================================================================
// DM PLANT REPORT - COMPLETE FRONTEND WITH CORPORATE THEME
// ======================================================================

import React, { useState, useEffect } from "react";
import axios from "axios";
import { FileText, Download, Calendar, RefreshCw } from "lucide-react";

const DMPlantReportComplete = () => {
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const api = axios.create({
    baseURL: "/api/dm-report",
    headers: { Authorization: `Bearer ${localStorage.getItem("authToken") || ""}` }
  });

  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await api.get("/data", { params: { report_date: reportDate } });
      setData(res.data);
    } catch (err) {
      console.error(err);
      alert("Failed to load report");
    }
    setLoading(false);
  };

  const downloadPDF = async () => {
    try {
      const res = await api.get("/pdf", { 
        params: { report_date: reportDate }, 
        responseType: "blob" 
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `DM_Plant_Report_${reportDate}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error(err);
      alert("Failed to generate PDF");
    }
  };

  useEffect(() => { loadReport(); }, []);

  return (
    <div style={{ 
      minHeight: "100vh", 
      background: "linear-gradient(to bottom right, #f8fafc, #e2e8f0)",
      padding: "16px" 
    }}>
      
      {/* HEADER */}
      <div style={{ 
        backgroundColor: "white", 
        border: "2px solid #cbd5e1", 
        borderRadius: "12px", 
        padding: "16px", 
        marginBottom: "16px",
        boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
        display: "flex", 
        alignItems: "center", 
        justifyContent: "space-between" 
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ 
            padding: "10px", 
            background: "linear-gradient(135deg, #f97316, #ea580c)", 
            borderRadius: "10px", 
            boxShadow: "0 2px 8px rgba(249,115,22,0.3)"
          }}>
            <FileText size={24} style={{ color: "white" }} />
          </div>
          <div>
            <h1 style={{ 
              fontSize: "20px", 
              fontWeight: "bold", 
              margin: 0,
              background: "linear-gradient(to right, #f97316, #ea580c)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent"
            }}>
              DM PLANT REPORT
            </h1>
            <p style={{ 
              fontSize: "12px", 
              color: "#64748b", 
              margin: 0,
              fontWeight: "600"
            }}>
              JSL Stainless Ltd., KNIC, Jajpur Road, Orissa
            </p>
          </div>
        </div>
        
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <Calendar size={16} style={{ color: "#64748b" }} />
          <input 
            type="date" 
            value={reportDate} 
            onChange={(e) => setReportDate(e.target.value)} 
            style={{ 
              padding: "6px 12px", 
              fontSize: "13px",
              fontWeight: "600",
              border: "2px solid #cbd5e1", 
              borderRadius: "6px",
              outline: "none",
              transition: "all 0.2s"
            }}
            onFocus={(e) => e.target.style.borderColor = "#f97316"}
            onBlur={(e) => e.target.style.borderColor = "#cbd5e1"}
          />
          <button 
            onClick={loadReport} 
            disabled={loading} 
            style={{ 
              padding: "6px 16px", 
              background: loading ? "#94a3b8" : "linear-gradient(135deg, #64748b, #475569)", 
              color: "white", 
              fontSize: "13px", 
              fontWeight: "bold", 
              borderRadius: "6px", 
              border: "none", 
              cursor: loading ? "not-allowed" : "pointer",
              display: "flex", 
              alignItems: "center", 
              gap: "6px",
              boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
              transition: "all 0.2s"
            }}
            onMouseEnter={(e) => !loading && (e.target.style.transform = "translateY(-1px)")}
            onMouseLeave={(e) => e.target.style.transform = "translateY(0)"}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            {loading ? "Loading..." : "Load"}
          </button>
          <button 
            onClick={downloadPDF} 
            style={{ 
              padding: "6px 16px", 
              background: "linear-gradient(135deg, #f97316, #ea580c)", 
              color: "white", 
              fontSize: "13px", 
              fontWeight: "bold", 
              borderRadius: "6px", 
              border: "none", 
              cursor: "pointer",
              display: "flex", 
              alignItems: "center", 
              gap: "6px",
              boxShadow: "0 2px 8px rgba(249,115,22,0.3)",
              transition: "all 0.2s"
            }}
            onMouseEnter={(e) => {
              e.target.style.transform = "translateY(-1px)";
              e.target.style.boxShadow = "0 4px 12px rgba(249,115,22,0.4)";
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = "translateY(0)";
              e.target.style.boxShadow = "0 2px 8px rgba(249,115,22,0.3)";
            }}
          >
            <Download size={14} />
            PDF
          </button>
        </div>
      </div>

      {data && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <Page1UnitTables unit1={data.unit1} unit2={data.unit2} />
          <Page2AnalysisTables cooling={data.cooling_tower} analysis={data.analysis} />
          <Page3ProductionTables 
            production={data.production} 
            chemical={data.chemical} 
            design={data.design_params} 
            reportDate={reportDate} 
          />
        </div>
      )}
    </div>
  );
};

// ===============================================
// UTILITY COMPONENTS
// ===============================================
const SectionHeader = ({ title, color = "#64748b" }) => (
  <div style={{ 
    background: `linear-gradient(135deg, ${color}, ${adjustColor(color, -20)})`,
    padding: "10px 16px", 
    borderRadius: "8px 8px 0 0",
    boxShadow: "0 2px 4px rgba(0,0,0,0.1)"
  }}>
    <span style={{ 
      fontSize: "14px", 
      fontWeight: "bold", 
      color: "white",
      textTransform: "uppercase",
      letterSpacing: "0.5px"
    }}>
      {title}
    </span>
  </div>
);

const adjustColor = (color, amount) => {
  const num = parseInt(color.replace("#", ""), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amount));
  const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amount));
  return "#" + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
};

// ===============================================
// PAGE 1: UNIT TABLES
// ===============================================
const Page1UnitTables = ({ unit1, unit2 }) => {
  const locations = ["Condensate", "Drum Water", "Feed Water", "Hot Reheated", "Saturated", "Super Heated"];
  const params = [
    { key: "ph", label: "pH" },
    { key: "conductivity", label: "Cond." },
    { key: "N2H4", label: "N₂H₄" },
    { key: "SiO2", label: "SiO₂" },
    { key: "DO", label: "DO" },
    { key: "TDS", label: "TDS" },
    { key: "PO4", label: "PO₄" },
    { key: "Hardness", label: "Hard." },
    { key: "Fe", label: "Fe" }
  ];

  const UnitTable = ({ title, data }) => (
    <div style={{ 
      backgroundColor: "white", 
      border: "2px solid #cbd5e1", 
      borderRadius: "12px", 
      overflow: "hidden",
      boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
      marginBottom: "16px"
    }}>
      <SectionHeader title={title} color="#64748b" />
      
      <div style={{ overflowX: "auto" }}>
        <table style={{ 
          width: "100%", 
          fontSize: "11px", 
          borderCollapse: "collapse" 
        }}>
          <thead>
            <tr style={{ background: "linear-gradient(to right, #f1f5f9, #e2e8f0)" }}>
              <th style={headerCellStyle}>Location</th>
              <th style={headerCellStyle}>Value</th>
              {params.map(p => (
                <th key={p.key} style={headerCellStyle}>{p.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {locations.map((loc, idx) => {
              const stats = data[loc] || {};
              return (
                <React.Fragment key={loc}>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f8fafc" }}>
                    <td rowSpan={3} style={{
                      ...cellStyle,
                      fontWeight: "700",
                      backgroundColor: "#f1f5f9",
                      color: "#334155"
                    }}>
                      {loc}
                    </td>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#3b82f6" }}>Avg</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.avg ?? "-"}
                      </td>
                    ))}
                  </tr>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f8fafc" }}>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#10b981" }}>Max</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.max ?? "-"}
                      </td>
                    ))}
                  </tr>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f8fafc" }}>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#f59e0b" }}>Min</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.min ?? "-"}
                      </td>
                    ))}
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <>
      <UnitTable title="UNIT-1 CHEMICAL TEST RESULTS" data={unit1} />
      <UnitTable title="UNIT-2 CHEMICAL TEST RESULTS" data={unit2} />
    </>
  );
};

// ===============================================
// PAGE 2: ANALYSIS TABLES
// ===============================================
const Page2AnalysisTables = ({ cooling, analysis }) => (
  <>
    <CoolingTowerTable data={cooling} />
    <ProximateAnalysisTables 
      prox_u1={analysis.proximate_u1} 
      prox_u2={analysis.proximate_u2} 
    />
    <SieveAndCombustibleTables 
      sieve_u1={analysis.sieve_u1} 
      sieve_u2={analysis.sieve_u2} 
      combustible={analysis.combustible} 
    />
  </>
);

const CoolingTowerTable = ({ data }) => {
  const areas = ["Circulating Water", "CT Make Up Water"];
  const params = [
    { key: "temperature", label: "Temp" },
    { key: "turbidity", label: "Turb" },
    { key: "pH", label: "pH" },
    { key: "p_alkanity", label: "P-alk" },
    { key: "mo_caco3", label: "MO" },
    { key: "cah_caco3", label: "CaH" },
    { key: "mgh_caco3", label: "MgH" },
    { key: "th_caco3", label: "TH" },
    { key: "ci_caco3", label: "Cl" },
    { key: "conductivity", label: "Cond" },
    { key: "tds", label: "TDS" },
    { key: "sio2", label: "SiO₂" },
    { key: "po4", label: "PO₄" },
    { key: "coc", label: "COC" }
  ];

  return (
    <div style={{ 
      backgroundColor: "white", 
      border: "2px solid #cbd5e1", 
      borderRadius: "12px", 
      overflow: "hidden",
      boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
      marginBottom: "16px"
    }}>
      <SectionHeader title="COOLING TOWER ANALYSIS" color="#f97316" />
      
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: "10px", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "linear-gradient(to right, #f1f5f9, #e2e8f0)" }}>
              <th style={headerCellStyle}>Area</th>
              <th style={headerCellStyle}>Value</th>
              {params.map(p => (
                <th key={p.key} style={headerCellStyle}>{p.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {areas.map((area, idx) => {
              const stats = data[area] || {};
              return (
                <React.Fragment key={area}>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f8fafc" }}>
                    <td rowSpan={3} style={{
                      ...cellStyle,
                      fontWeight: "700",
                      backgroundColor: "#fef3c7",
                      color: "#78350f"
                    }}>
                      {area}
                    </td>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#3b82f6" }}>Avg</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.avg ?? "-"}
                      </td>
                    ))}
                  </tr>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f8fafc" }}>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#10b981" }}>Max</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.max ?? "-"}
                      </td>
                    ))}
                  </tr>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f8fafc" }}>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#f59e0b" }}>Min</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.min ?? "-"}
                      </td>
                    ))}
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const ProximateAnalysisTables = ({ prox_u1, prox_u2 }) => {
  const u1_rows = [...prox_u1.slice(0, 4)];
  while (u1_rows.length < 4) {
    u1_rows.push({ shift: "", time: "", collection_point: "", moisture: "", 
                   ash: "", vm: "", fc: "", gcv: "", remarks: "" });
  }
  
  const u2_rows = [...prox_u2.slice(0, 4)];
  while (u2_rows.length < 4) {
    u2_rows.push({ shift: "", time: "", collection_point: "", moisture: "", 
                   ash: "", vm: "", fc: "", gcv: "", remarks: "" });
  }

  return (
    <div style={{ 
      backgroundColor: "white", 
      border: "2px solid #cbd5e1", 
      borderRadius: "12px", 
      overflow: "hidden",
      boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
      marginBottom: "16px"
    }}>
      <SectionHeader title="PROXIMATE ANALYSIS" color="#64748b" />
      
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: "10px", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "linear-gradient(135deg, #f97316, #ea580c)" }}>
              <th colSpan={9} style={{ ...headerCellStyle, color: "white" }}>UNIT-1</th>
              <th colSpan={7} style={{ ...headerCellStyle, color: "white" }}>UNIT-2</th>
            </tr>
            <tr style={{ background: "linear-gradient(to right, #f1f5f9, #e2e8f0)" }}>
              <th style={headerCellStyle}>Shift</th>
              <th style={headerCellStyle}>Time</th>
              <th style={headerCellStyle}>Point</th>
              <th style={headerCellStyle}>Moist%</th>
              <th style={headerCellStyle}>Ash%</th>
              <th style={headerCellStyle}>VM%</th>
              <th style={headerCellStyle}>FC%</th>
              <th style={headerCellStyle}>GCV</th>
              <th style={headerCellStyle}>Rmks</th>
              <th style={headerCellStyle}>Point</th>
              <th style={headerCellStyle}>Moist%</th>
              <th style={headerCellStyle}>Ash%</th>
              <th style={headerCellStyle}>VM%</th>
              <th style={headerCellStyle}>FC%</th>
              <th style={headerCellStyle}>GCV</th>
              <th style={headerCellStyle}>Rmks</th>
            </tr>
          </thead>
          <tbody>
            {u1_rows.map((u1, i) => {
              const u2 = u2_rows[i];
              return (
                <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f8fafc" }}>
                  <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#fef3c7" }}>
                    {u1.shift}
                  </td>
                  <td style={cellStyle}>{u1.time}</td>
                  <td style={cellStyle}>{u1.collection_point}</td>
                  <td style={cellStyle}>{u1.moisture || ""}</td>
                  <td style={cellStyle}>{u1.ash || ""}</td>
                  <td style={cellStyle}>{u1.vm || ""}</td>
                  <td style={cellStyle}>{u1.fc || ""}</td>
                  <td style={cellStyle}>{u1.gcv || ""}</td>
                  <td style={{ ...cellStyle, fontSize: "9px" }}>{u1.remarks || ""}</td>
                  <td style={cellStyle}>{u2.collection_point}</td>
                  <td style={cellStyle}>{u2.moisture || ""}</td>
                  <td style={cellStyle}>{u2.ash || ""}</td>
                  <td style={cellStyle}>{u2.vm || ""}</td>
                  <td style={cellStyle}>{u2.fc || ""}</td>
                  <td style={cellStyle}>{u2.gcv || ""}</td>
                  <td style={{ ...cellStyle, fontSize: "9px" }}>{u2.remarks || ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const SieveAndCombustibleTables = ({ sieve_u1, sieve_u2, combustible }) => {
  const s1_rows = [...sieve_u1.slice(0, 10)];
  while (s1_rows.length < 10) {
    s1_rows.push({ shift: "", time: "", collection_point: "", 
                   size_200: "", size_100: "", size_50: "" });
  }
  
  const s2_rows = [...sieve_u2.slice(0, 10)];
  while (s2_rows.length < 10) {
    s2_rows.push({ shift: "", time: "", collection_point: "", 
                   size_200: "", size_100: "", size_50: "" });
  }

  const comb_rows = combustible.slice(0, 10);

  return (
    <div style={{ 
      display: "grid", 
      gridTemplateColumns: "2fr 1fr", 
      gap: "16px" 
    }}>
      {/* SIEVE TABLE */}
      <div style={{ 
        backgroundColor: "white", 
        border: "2px solid #cbd5e1", 
        borderRadius: "12px", 
        overflow: "hidden",
        boxShadow: "0 4px 6px rgba(0,0,0,0.1)"
      }}>
        <SectionHeader title="SIEVE ANALYSIS" color="#64748b" />
        
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: "10px", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "linear-gradient(135deg, #f97316, #ea580c)" }}>
                <th colSpan={6} style={{ ...headerCellStyle, color: "white" }}>UNIT-1</th>
                <th colSpan={5} style={{ ...headerCellStyle, color: "white" }}>UNIT-2</th>
              </tr>
              <tr style={{ background: "linear-gradient(to right, #f1f5f9, #e2e8f0)" }}>
                <th style={headerCellStyle}>Shift</th>
                <th style={headerCellStyle}>Time</th>
                <th style={headerCellStyle}>Point</th>
                <th style={headerCellStyle}>200M</th>
                <th style={headerCellStyle}>100M</th>
                <th style={headerCellStyle}>&gt;50M</th>
                <th style={headerCellStyle}>Shift</th>
                <th style={headerCellStyle}>Point</th>
                <th style={headerCellStyle}>200M</th>
                <th style={headerCellStyle}>100M</th>
                <th style={headerCellStyle}>&gt;50M</th>
              </tr>
            </thead>
            <tbody>
              {s1_rows.map((s1, i) => {
                const s2 = s2_rows[i];
                return (
                  <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f8fafc" }}>
                    <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#fef3c7" }}>
                      {s1.shift}
                    </td>
                    <td style={cellStyle}>{s1.time}</td>
                    <td style={cellStyle}>{s1.collection_point}</td>
                    <td style={cellStyle}>{s1.size_200 || ""}</td>
                    <td style={cellStyle}>{s1.size_100 || ""}</td>
                    <td style={cellStyle}>{s1.size_50 || ""}</td>
                    <td style={cellStyle}>{s2.shift}</td>
                    <td style={cellStyle}>{s2.collection_point}</td>
                    <td style={cellStyle}>{s2.size_200 || ""}</td>
                    <td style={cellStyle}>{s2.size_100 || ""}</td>
                    <td style={cellStyle}>{s2.size_50 || ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* COMBUSTIBLE TABLE */}
      <div style={{ 
        backgroundColor: "white", 
        border: "2px solid #cbd5e1", 
        borderRadius: "12px", 
        overflow: "hidden",
        boxShadow: "0 4px 6px rgba(0,0,0,0.1)"
      }}>
        <SectionHeader title="COMBUSTIBLE ANALYSIS" color="#f97316" />
        
        <table style={{ width: "100%", fontSize: "10px", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "linear-gradient(to right, #f1f5f9, #e2e8f0)" }}>
              <th style={headerCellStyle}>Parameter</th>
              <th style={headerCellStyle}>U#1</th>
              <th style={headerCellStyle}>U#2</th>
              <th style={headerCellStyle}>Station</th>
            </tr>
          </thead>
          <tbody>
            {comb_rows.map((c, i) => {
              const param = c.bah ? "UBC%(FlyAsh)" : c.ah ? "UBC%(ECOAsh)" : "UBC%(BotAsh)";
              const val = c.bah || c.ah || c.esp || "";
              return (
                <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f8fafc" }}>
                  <td style={{ ...cellStyle, textAlign: "left", fontWeight: "600" }}>{param}</td>
                  <td style={cellStyle}>{val}</td>
                  <td style={cellStyle}></td>
                  <td style={cellStyle}>{c.station || ""}</td>
                </tr>
              );
            })}
            {[...Array(Math.max(0, 10 - comb_rows.length))].map((_, i) => (
              <tr key={`empty-${i}`} style={{ 
                backgroundColor: (comb_rows.length + i) % 2 === 0 ? "white" : "#f8fafc" 
              }}>
                <td style={cellStyle}></td>
                <td style={cellStyle}></td>
                <td style={cellStyle}></td>
                <td style={cellStyle}></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ===============================================
// PAGE 3: PRODUCTION + CHEMICAL + DESIGN
// ===============================================
const Page3ProductionTables = ({ production, chemical, design, reportDate }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
    <ProductionTable data={production} reportDate={reportDate} />
    <ChemicalInventoryTable data={chemical} />
    <DesignParametersTable data={design} />
  </div>
);

const ProductionTable = ({ data, reportDate }) => {
  const first = new Date(reportDate);
  first.setDate(1);
  
  return (
    <div style={{ 
      backgroundColor: "white", 
      border: "2px solid #cbd5e1", 
      borderRadius: "12px", 
      overflow: "hidden",
      boxShadow: "0 4px 6px rgba(0,0,0,0.1)"
    }}>
      <SectionHeader title="PRODUCTION & CONSUMPTION REPORT" color="#64748b" />
      
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: "10px", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "linear-gradient(to right, #f1f5f9, #e2e8f0)" }}>
              <th style={headerCellStyle}>Shift</th>
              <th style={headerCellStyle}>Prod(T)</th>
              <th style={headerCellStyle}>2x125MW</th>
              <th style={headerCellStyle}>14MW</th>
              <th style={headerCellStyle}>COBP</th>
              <th style={headerCellStyle}>Total</th>
              <th style={headerCellStyle}>T1%</th>
              <th style={headerCellStyle}>T2%</th>
              <th style={headerCellStyle}>T1(MT)</th>
              <th style={headerCellStyle}>T2(MT)</th>
              <th style={headerCellStyle}>Tot(MT)</th>
              <th style={headerCellStyle}></th>
              <th style={headerCellStyle}>Day</th>
              <th style={headerCellStyle}>Month</th>
              <th style={headerCellStyle}>Year</th>
            </tr>
          </thead>
          <tbody>
            {["A", "B", "C"].map((shift, i) => {
              const s = data.shifts[shift];
              const label = i === 0 ? "Prod." : i === 1 ? "Cons." : "2X125";
              const day = i === 0 ? data.cumulative.day_prod : 
                         i === 1 ? data.cumulative.day_cons : 
                         data.cumulative.day_2x125;
              const month = i === 0 ? data.cumulative.month_prod : 
                           i === 1 ? data.cumulative.month_cons : 
                           data.cumulative.month_2x125;
              const year = i === 0 ? data.cumulative.year_prod : 
                          i === 1 ? data.cumulative.year_cons : 
                          data.cumulative.year_2x125;
              return (
                <tr key={shift} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f8fafc" }}>
                  <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#fef3c7" }}>
                    {shift}
                  </td>
                  <td style={cellStyle}>{s.produced || 0}</td>
                  <td style={cellStyle}>{s.cons_2x125 || 0}</td>
                  <td style={cellStyle}>{s.cons_14mw || 0}</td>
                  <td style={cellStyle}>{s.cons_cobp || 0}</td>
                  <td style={cellStyle}>{s.total || 0}</td>
                  <td style={cellStyle}></td>
                  <td style={cellStyle}></td>
                  <td style={cellStyle}></td>
                  <td style={cellStyle}></td>
                  <td style={cellStyle}></td>
                  <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#e0f2fe" }}>
                    {label}
                  </td>
                  <td style={cellStyle}>{day}</td>
                  <td style={cellStyle}>{month}</td>
                  <td style={cellStyle}>{year}</td>
                </tr>
              );
            })}
            <tr style={{ backgroundColor: "white", fontWeight: "700" }}>
              <td style={{ ...cellStyle, backgroundColor: "#f97316", color: "white" }}>Total</td>
              <td style={cellStyle}>{data.day_total.produced || 0}</td>
              <td style={cellStyle}>{data.day_total.cons_2x125 || 0}</td>
              <td style={cellStyle}>{data.day_total.cons_14mw || 0}</td>
              <td style={cellStyle}>{data.day_total.cons_cobp || 0}</td>
              <td style={cellStyle}>{data.day_total.total || 0}</td>
              <td style={cellStyle}></td>
              <td style={cellStyle}></td>
              <td style={cellStyle}></td>
              <td style={cellStyle}></td>
              <td style={cellStyle}></td>
              <td style={{ ...cellStyle, backgroundColor: "#e0f2fe" }}>14MW</td>
              <td style={cellStyle}>{data.cumulative.day_14mw}</td>
              <td style={cellStyle}>{data.cumulative.month_14mw}</td>
              <td style={cellStyle}>{data.cumulative.year_14mw}</td>
            </tr>
            <tr style={{ backgroundColor: "#f8fafc" }}>
              <td colSpan={11} style={cellStyle}></td>
              <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#e0f2fe" }}>COBP</td>
              <td style={cellStyle}>{data.cumulative.day_cobp}</td>
              <td style={cellStyle}>{data.cumulative.month_cobp}</td>
              <td style={cellStyle}>{data.cumulative.year_cobp}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

const ChemicalInventoryTable = ({ data }) => (
  <div style={{ 
    backgroundColor: "white", 
    border: "2px solid #cbd5e1", 
    borderRadius: "12px", 
    overflow: "hidden",
    boxShadow: "0 4px 6px rgba(0,0,0,0.1)"
  }}>
    <SectionHeader title="CHEMICAL INVENTORY" color="#f97316" />
    
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", fontSize: "10px", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "linear-gradient(135deg, #f97316, #ea580c)" }}>
            <th style={{ ...headerCellStyle, color: "white" }}></th>
            <th colSpan={2} style={{ ...headerCellStyle, color: "white" }}>DM PLANT</th>
            <th colSpan={6} style={{ ...headerCellStyle, color: "white" }}>BOILER</th>
            <th colSpan={4} style={{ ...headerCellStyle, color: "white" }}>COOLING TOWER</th>
            <th style={{ ...headerCellStyle, color: "white" }}></th>
          </tr>
          <tr style={{ background: "linear-gradient(to right, #f1f5f9, #e2e8f0)" }}>
            <th style={headerCellStyle}></th>
            <th style={headerCellStyle}>HCL</th>
            <th style={headerCellStyle}>NaOH</th>
            <th style={headerCellStyle}>TSP</th>
            <th style={headerCellStyle}>NH₃</th>
            <th style={headerCellStyle}>N₂H₄</th>
            <th style={headerCellStyle}>H₂SO₄</th>
            <th style={headerCellStyle}>Hypo</th>
            <th style={headerCellStyle}>OrgPO₄</th>
            <th style={headerCellStyle}>SHMP</th>
            <th style={headerCellStyle}>TER</th>
            <th style={headerCellStyle}>ZnCl₂</th>
            <th style={headerCellStyle}>BDEOPO</th>
            <th style={headerCellStyle}>Rmks</th>
          </tr>
        </thead>
        <tbody>
          {["initial", "received", "consumed", "final"].map((type, i) => {
            const label = type === "initial" ? "Initial" : 
                         type === "received" ? "Received" : 
                         type === "consumed" ? "Consumed" : "Final";
            return (
              <tr key={type} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f8fafc" }}>
                <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#e0f2fe" }}>
                  {label}
                </td>
                <td style={cellStyle}>{data.dm_plant.HCL[type] || 0}</td>
                <td style={cellStyle}>{data.dm_plant.NaOH[type] || 0}</td>
                <td style={cellStyle}>{data.boiler.TSP[type] || 0}</td>
                <td style={cellStyle}>{data.boiler.Ammonia[type] || 0}</td>
                <td style={cellStyle}>{data.boiler.Hydrazine[type] || 0}</td>
                <td style={cellStyle}>{data.boiler.H2SO4[type] || 0}</td>
                <td style={cellStyle}>{data.boiler.Hypo[type] || 0}</td>
                <td style={cellStyle}>{data.boiler.Organo_Phosphate[type] || 0}</td>
                <td style={cellStyle}>{data.cooling_tower.SHMP[type] || 0}</td>
                <td style={cellStyle}>{data.cooling_tower.TER_Polymer[type] || 0}</td>
                <td style={cellStyle}>{data.cooling_tower.Zinc_Chloride[type] || 0}</td>
                <td style={cellStyle}>{data.cooling_tower.BD_EOPO[type] || 0}</td>
                <td style={cellStyle}></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </div>
);

const DesignParametersTable = ({ data }) => (
  <div style={{ 
    backgroundColor: "white", 
    border: "2px solid #cbd5e1", 
    borderRadius: "12px", 
    overflow: "hidden",
    boxShadow: "0 4px 6px rgba(0,0,0,0.1)"
  }}>
    <SectionHeader title="DESIGN PARAMETERS" color="#64748b" />
    
    <div style={{ padding: "12px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
      {Object.entries(data).map(([loc, params]) => (
        <table key={loc} style={{ fontSize: "10px", borderCollapse: "collapse" }}>
          <thead style={{ background: "linear-gradient(135deg, #f97316, #ea580c)" }}>
            <tr>
              <th colSpan={4} style={{ 
                ...headerCellStyle, 
                textAlign: "left", 
                color: "white",
                fontWeight: "bold"
              }}>
                {loc}
              </th>
            </tr>
            <tr style={{ background: "linear-gradient(to right, #f1f5f9, #e2e8f0)" }}>
              <th style={headerCellStyle}>Parameter</th>
              <th style={headerCellStyle}>Min</th>
              <th style={headerCellStyle}>Max</th>
              <th style={headerCellStyle}>Unit</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(params).map(([param, vals], i) => {
              const unit = param === "conductivity" ? "µS/cm" : 
                          param === "ph" ? "" : "ppm";
              return (
                <tr key={param} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f9fafb" }}>
                  <td style={{ ...cellStyle, textAlign: "left" }}>{param}</td>
                  <td style={cellStyle}>{vals.min}</td>
                  <td style={cellStyle}>{vals.max}</td>
                  <td style={{ ...cellStyle, fontSize: "9px" }}>{unit}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
    </div>
  </div>
);

// ===============================================
// COMMON STYLES
// ===============================================
const headerCellStyle = {
  border: "1px solid #cbd5e1",
  padding: "8px 6px",
  fontWeight: "bold",
  fontSize: "10px",
  textAlign: "center",
  color: "#334155"
};

const cellStyle = {
  border: "1px solid #e2e8f0",
  padding: "6px",
  textAlign: "center",
  fontSize: "10px",
  color: "#475569"
};

export default DMPlantReportComplete;