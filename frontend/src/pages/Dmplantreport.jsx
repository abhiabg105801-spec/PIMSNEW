// ======================================================================
// DM PLANT REPORT - FINAL FRONTEND WITH COMBUSTIBLE U1/U2/STATION
// ======================================================================

import React, { useState, useEffect } from "react";
import axios from "axios";
import { FileText, Download, Calendar, RefreshCw } from "lucide-react";

const DMPlantReportFinal = () => {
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
      backgroundColor: "#f9fafb",
      padding: "20px" 
    }}>
      
      {/* MINIMAL HEADER */}
      <div style={{ 
        backgroundColor: "white", 
        border: "1px solid #d1d5db", 
        borderRadius: "8px", 
        padding: "16px 20px", 
        marginBottom: "20px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
        display: "flex", 
        alignItems: "center", 
        justifyContent: "space-between" 
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div style={{ 
            padding: "10px", 
            backgroundColor: "#374151",
            borderRadius: "6px"
          }}>
            <FileText size={22} style={{ color: "white" }} />
          </div>
          <div>
            <h1 style={{ 
              fontSize: "18px", 
              fontWeight: "bold", 
              margin: 0,
              color: "#111827"
            }}>
              DM PLANT REPORT
            </h1>
            <p style={{ 
              fontSize: "13px", 
              color: "#6b7280", 
              margin: 0,
              fontWeight: "500"
            }}>
              JSL Stainless Ltd.
            </p>
          </div>
        </div>
        
        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <Calendar size={18} style={{ color: "#6b7280" }} />
          <input 
            type="date" 
            value={reportDate} 
            onChange={(e) => setReportDate(e.target.value)} 
            style={{ 
              padding: "8px 12px", 
              fontSize: "14px",
              fontWeight: "500",
              border: "1px solid #d1d5db", 
              borderRadius: "5px",
              outline: "none"
            }}
          />
          <button 
            onClick={loadReport} 
            disabled={loading} 
            style={{ 
              padding: "8px 18px", 
              backgroundColor: loading ? "#9ca3af" : "#374151", 
              color: "white", 
              fontSize: "14px", 
              fontWeight: "600", 
              borderRadius: "5px", 
              border: "none", 
              cursor: loading ? "not-allowed" : "pointer",
              display: "flex", 
              alignItems: "center", 
              gap: "6px"
            }}
          >
            <RefreshCw size={16} />
            {loading ? "Loading..." : "Load"}
          </button>
          <button 
            onClick={downloadPDF} 
            style={{ 
              padding: "8px 18px", 
              backgroundColor: "#374151", 
              color: "white", 
              fontSize: "14px", 
              fontWeight: "600", 
              borderRadius: "5px", 
              border: "none", 
              cursor: "pointer",
              display: "flex", 
              alignItems: "center", 
              gap: "6px"
            }}
          >
            <Download size={16} />
            PDF
          </button>
        </div>
      </div>

      {data && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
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
const SectionHeader = ({ title }) => (
  <div style={{ 
    backgroundColor: "#374151",
    padding: "12px 18px", 
    borderRadius: "6px 6px 0 0"
  }}>
    <span style={{ 
      fontSize: "15px", 
      fontWeight: "bold", 
      color: "white",
      letterSpacing: "0.3px"
    }}>
      {title}
    </span>
  </div>
);

// ===============================================
// PAGE 1: UNIT TABLES
// ===============================================
const Page1UnitTables = ({ unit1, unit2 }) => {
  const locations = ["Condensate", "Drum Water", "Feed Water", "Hot Reheated", "Saturated", "Super Heated"];
  const params = [
    { key: "ph", label: "pH" },
    { key: "conductivity", label: "Cond" },
    { key: "N2H4", label: "N₂H₄" },
    { key: "SiO2", label: "SiO₂" },
    { key: "DO", label: "DO" },
    { key: "TDS", label: "TDS" },
    { key: "PO4", label: "PO₄" },
    { key: "Hardness", label: "Hard" },
    { key: "Fe", label: "Fe" }
  ];

  const UnitTable = ({ title, data }) => (
    <div style={{ 
      backgroundColor: "white", 
      border: "1px solid #d1d5db", 
      borderRadius: "8px", 
      overflow: "hidden",
      boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
      marginBottom: "20px"
    }}>
      <SectionHeader title={title} />
      
      <div style={{ overflowX: "auto" }}>
        <table style={{ 
          width: "100%", 
          fontSize: "13px",
          borderCollapse: "collapse" 
        }}>
          <thead>
            <tr style={{ backgroundColor: "#e5e7eb" }}>
              <th style={headerStyle}>Location</th>
              <th style={headerStyle}></th>
              {params.map(p => (
                <th key={p.key} style={headerStyle}>{p.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {locations.map((loc, idx) => {
              const stats = data[loc] || {};
              return (
                <React.Fragment key={loc}>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f9fafb" }}>
                    <td rowSpan={3} style={{
                      ...cellStyle,
                      fontWeight: "700",
                      backgroundColor: "#f3f4f6",
                      color: "#111827",
                      fontSize: "13px"
                    }}>
                      {loc}
                    </td>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#111827" }}>Avg</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.avg ?? "-"}
                      </td>
                    ))}
                  </tr>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f9fafb" }}>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#111827" }}>Max</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.max ?? "-"}
                      </td>
                    ))}
                  </tr>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f9fafb" }}>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#111827" }}>Min</td>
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
      <UnitTable title="UNIT-1" data={unit1} />
      <UnitTable title="UNIT-2" data={unit2} />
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
      border: "1px solid #d1d5db", 
      borderRadius: "8px", 
      overflow: "hidden",
      boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
      marginBottom: "20px"
    }}>
      <SectionHeader title="COOLING TOWER ANALYSIS" />
      
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ backgroundColor: "#e5e7eb" }}>
              <th style={headerStyle}>Area</th>
              <th style={headerStyle}></th>
              {params.map(p => (
                <th key={p.key} style={headerStyle}>{p.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {areas.map((area, idx) => {
              const stats = data[area] || {};
              return (
                <React.Fragment key={area}>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f9fafb" }}>
                    <td rowSpan={3} style={{
                      ...cellStyle,
                      fontWeight: "700",
                      backgroundColor: "#f3f4f6",
                      color: "#111827",
                      fontSize: "12px"
                    }}>
                      {area}
                    </td>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#111827" }}>Avg</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.avg ?? "-"}
                      </td>
                    ))}
                  </tr>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f9fafb" }}>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#111827" }}>Max</td>
                    {params.map(p => (
                      <td key={p.key} style={cellStyle}>
                        {stats[p.key]?.max ?? "-"}
                      </td>
                    ))}
                  </tr>
                  <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f9fafb" }}>
                    <td style={{ ...cellStyle, fontWeight: "600", color: "#111827" }}>Min</td>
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

  const calcAvg = (rows, key) => {
    const vals = rows.map(r => parseFloat(r[key] || 0)).filter(v => v > 0);
    return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : "0.00";
  };

  return (
    <div style={{ 
      backgroundColor: "white", 
      border: "1px solid #d1d5db", 
      borderRadius: "8px", 
      overflow: "hidden",
      boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
      marginBottom: "20px"
    }}>
      <SectionHeader title="PROXIMATE ANALYSIS" />
      
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ backgroundColor: "#374151" }}>
              <th colSpan={8} style={{ ...headerStyle, color: "white", fontSize: "13px" }}>UNIT-1</th>
              <th colSpan={6} style={{ ...headerStyle, color: "white", fontSize: "13px" }}>UNIT-2</th>
            </tr>
            <tr style={{ backgroundColor: "#e5e7eb" }}>
              <th style={headerStyle}>Shift</th>
              <th style={headerStyle}>Time</th>
              <th style={headerStyle}>Point</th>
              <th style={headerStyle}>Moist%</th>
              <th style={headerStyle}>Ash%</th>
              <th style={headerStyle}>VM%</th>
              <th style={headerStyle}>GCV</th>
              <th style={headerStyle}>Rmks</th>
              <th style={headerStyle}>Point</th>
              <th style={headerStyle}>Moist%</th>
              <th style={headerStyle}>Ash%</th>
              <th style={headerStyle}>VM%</th>
              <th style={headerStyle}>GCV</th>
              <th style={headerStyle}>Rmks</th>
            </tr>
          </thead>
          <tbody>
            {u1_rows.map((u1, i) => {
              const u2 = u2_rows[i];
              return (
                <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f9fafb" }}>
                  <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#f3f4f6" }}>
                    {u1.shift}
                  </td>
                  <td style={cellStyle}>{u1.time}</td>
                  <td style={cellStyle}>{u1.collection_point}</td>
                  <td style={cellStyle}>{u1.moisture || ""}</td>
                  <td style={cellStyle}>{u1.ash || ""}</td>
                  <td style={cellStyle}>{u1.vm || ""}</td>
                  <td style={cellStyle}>{u1.gcv || ""}</td>
                  <td style={{ ...cellStyle, fontSize: "11px" }}>{u1.remarks || ""}</td>
                  <td style={cellStyle}>{u2.collection_point}</td>
                  <td style={cellStyle}>{u2.moisture || ""}</td>
                  <td style={cellStyle}>{u2.ash || ""}</td>
                  <td style={cellStyle}>{u2.vm || ""}</td>
                  <td style={cellStyle}>{u2.gcv || ""}</td>
                  <td style={{ ...cellStyle, fontSize: "11px" }}>{u2.remarks || ""}</td>
                </tr>
              );
            })}
            {/* AVERAGE ROW */}
            <tr style={{ backgroundColor: "#e5e7eb", fontWeight: "bold" }}>
              <td colSpan={3} style={{ ...cellStyle, textAlign: "right", fontWeight: "700" }}>AVERAGE:</td>
              <td style={cellStyle}>{calcAvg(u1_rows, 'moisture')}</td>
              <td style={cellStyle}>{calcAvg(u1_rows, 'ash')}</td>
              <td style={cellStyle}>{calcAvg(u1_rows, 'vm')}</td>
              <td style={cellStyle}>{calcAvg(u1_rows, 'gcv')}</td>
              <td style={cellStyle}></td>
              <td style={{ ...cellStyle, textAlign: "right", fontWeight: "700" }}>AVG:</td>
              <td style={cellStyle}>{calcAvg(u2_rows, 'moisture')}</td>
              <td style={cellStyle}>{calcAvg(u2_rows, 'ash')}</td>
              <td style={cellStyle}>{calcAvg(u2_rows, 'vm')}</td>
              <td style={cellStyle}>{calcAvg(u2_rows, 'gcv')}</td>
              <td style={cellStyle}></td>
            </tr>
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

  const calcAvg = (rows, key) => {
    const vals = rows.map(r => parseFloat(r[key] || 0)).filter(v => v > 0);
    return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : "0.00";
  };

  return (
    <div style={{ 
      display: "grid", 
      gridTemplateColumns: "2fr 1fr", 
      gap: "20px" 
    }}>
      {/* SIEVE TABLE */}
      <div style={{ 
        backgroundColor: "white", 
        border: "1px solid #d1d5db", 
        borderRadius: "8px", 
        overflow: "hidden",
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
      }}>
        <SectionHeader title="SIEVE ANALYSIS" />
        
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ backgroundColor: "#374151" }}>
                <th colSpan={6} style={{ ...headerStyle, color: "white", fontSize: "13px" }}>UNIT-1</th>
                <th colSpan={4} style={{ ...headerStyle, color: "white", fontSize: "13px" }}>UNIT-2</th>
              </tr>
              <tr style={{ backgroundColor: "#e5e7eb" }}>
                <th style={headerStyle}>Shift</th>
                <th style={headerStyle}>Time</th>
                <th style={headerStyle}>Point</th>
                <th style={headerStyle}>200M</th>
                <th style={headerStyle}>100M</th>
                <th style={headerStyle}>&gt;50M</th>
                <th style={headerStyle}>Point</th>
                <th style={headerStyle}>200M</th>
                <th style={headerStyle}>100M</th>
                <th style={headerStyle}>&gt;50M</th>
              </tr>
            </thead>
            <tbody>
              {s1_rows.map((s1, i) => {
                const s2 = s2_rows[i];
                return (
                  <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f9fafb" }}>
                    <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#f3f4f6" }}>
                      {s1.shift}
                    </td>
                    <td style={cellStyle}>{s1.time}</td>
                    <td style={cellStyle}>{s1.collection_point}</td>
                    <td style={cellStyle}>{s1.size_200 || ""}</td>
                    <td style={cellStyle}>{s1.size_100 || ""}</td>
                    <td style={cellStyle}>{s1.size_50 || ""}</td>
                    <td style={cellStyle}>{s2.collection_point}</td>
                    <td style={cellStyle}>{s2.size_200 || ""}</td>
                    <td style={cellStyle}>{s2.size_100 || ""}</td>
                    <td style={cellStyle}>{s2.size_50 || ""}</td>
                  </tr>
                );
              })}
              {/* AVERAGE ROW */}
              <tr style={{ backgroundColor: "#e5e7eb", fontWeight: "bold" }}>
                <td colSpan={3} style={{ ...cellStyle, textAlign: "right", fontWeight: "700" }}>AVERAGE:</td>
                <td style={cellStyle}>{calcAvg(s1_rows, 'size_200')}</td>
                <td style={cellStyle}>{calcAvg(s1_rows, 'size_100')}</td>
                <td style={cellStyle}>{calcAvg(s1_rows, 'size_50')}</td>
                <td style={{ ...cellStyle, textAlign: "right", fontWeight: "700" }}>AVG:</td>
                <td style={cellStyle}>{calcAvg(s2_rows, 'size_200')}</td>
                <td style={cellStyle}>{calcAvg(s2_rows, 'size_100')}</td>
                <td style={cellStyle}>{calcAvg(s2_rows, 'size_50')}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* COMBUSTIBLE TABLE - WITH UNIT-1, UNIT-2, STATION */}
      <div style={{ 
        backgroundColor: "white", 
        border: "1px solid #d1d5db", 
        borderRadius: "8px", 
        overflow: "hidden",
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
      }}>
        <SectionHeader title="COMBUSTIBLE ANALYSIS" />
        
        <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ backgroundColor: "#e5e7eb" }}>
              <th style={headerStyle}>Parameter</th>
              <th style={headerStyle}>Unit-1</th>
              <th style={headerStyle}>Unit-2</th>
              <th style={headerStyle}>Station</th>
            </tr>
          </thead>
          <tbody>
            {comb_rows.map((c, i) => {
              // Determine parameter and values
              let param = "", u1_val = "", u2_val = "";
              
              if (c.unit1_bah || c.unit2_bah) {
                param = "UBC% (BAH)";
                u1_val = c.unit1_bah || "";
                u2_val = c.unit2_bah || "";
              } else if (c.unit1_ah || c.unit2_ah) {
                param = "UBC% (AH)";
                u1_val = c.unit1_ah || "";
                u2_val = c.unit2_ah || "";
              } else if (c.unit1_esp || c.unit2_esp) {
                param = "UBC% (ESP)";
                u1_val = c.unit1_esp || "";
                u2_val = c.unit2_esp || "";
              }
              
              // Calculate station average
              const vals = [];
              if (u1_val && u1_val !== "") vals.push(parseFloat(u1_val));
              if (u2_val && u2_val !== "") vals.push(parseFloat(u2_val));
              const station = vals.length > 0 ? (vals.reduce((a,b) => a+b, 0) / vals.length).toFixed(2) : "";
              
              return (
                <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f9fafb" }}>
                  <td style={{ ...cellStyle, textAlign: "left", fontWeight: "600" }}>{param}</td>
                  <td style={cellStyle}>{u1_val}</td>
                  <td style={cellStyle}>{u2_val}</td>
                  <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#f3f4f6" }}>
                    {station}
                  </td>
                </tr>
              );
            })}
            {[...Array(Math.max(0, 10 - comb_rows.length))].map((_, i) => (
              <tr key={`empty-${i}`} style={{ 
                backgroundColor: (comb_rows.length + i) % 2 === 0 ? "white" : "#f9fafb" 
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
  <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
    <ProductionTable data={production} reportDate={reportDate} />
    <ChemicalInventoryTable data={chemical} />
    <DesignParametersTable data={design} />
  </div>
);

const ProductionTable = ({ data, reportDate }) => {
  return (
    <div style={{ 
      backgroundColor: "white", 
      border: "1px solid #d1d5db", 
      borderRadius: "8px", 
      overflow: "hidden",
      boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
    }}>
      <SectionHeader title="PRODUCTION & CONSUMPTION" />
      
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ backgroundColor: "#e5e7eb" }}>
              <th style={headerStyle}>Shift</th>
              <th style={headerStyle}>Prod</th>
              <th style={headerStyle}>2x125</th>
              <th style={headerStyle}>14MW</th>
              <th style={headerStyle}>COBP</th>
              <th style={headerStyle}>Total</th>
              <th style={headerStyle}>T1%</th>
              <th style={headerStyle}>T1(MT)</th>
              <th style={headerStyle}>T2%</th>
              <th style={headerStyle}>T2(MT)</th>
              <th style={headerStyle}>Tot(MT)</th>
              <th style={headerStyle}></th>
              <th style={headerStyle}>Day</th>
              <th style={headerStyle}>Month</th>
              <th style={headerStyle}>Year</th>
            </tr>
          </thead>
          <tbody>
            {["A", "B", "C"].map((shift, i) => {
              const s = data.shifts[shift];
              const label = i === 0 ? "Prod" : i === 1 ? "Cons" : "2X125";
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
                <tr key={shift} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f9fafb" }}>
                  <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#f3f4f6" }}>
                    {shift}
                  </td>
                  <td style={cellStyle}>{s.produced || 0}</td>
                  <td style={cellStyle}>{s.cons_2x125 || 0}</td>
                  <td style={cellStyle}>{s.cons_14mw || 0}</td>
                  <td style={cellStyle}>{s.cons_cobp || 0}</td>
                  <td style={cellStyle}>{s.total || 0}</td>
                  <td style={cellStyle}>{s.tank1_percent.toFixed(1)}%</td>
                  <td style={cellStyle}>{s.tank1_mt.toFixed(1)}</td>
                  <td style={cellStyle}>{s.tank2_percent.toFixed(1)}%</td>
                  <td style={cellStyle}>{s.tank2_mt.toFixed(1)}</td>
                  <td style={cellStyle}>{s.total_mt.toFixed(1)}</td>
                  <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#e5e7eb" }}>
                    {label}
                  </td>
                  <td style={cellStyle}>{day}</td>
                  <td style={cellStyle}>{month}</td>
                  <td style={cellStyle}>{year}</td>
                </tr>
              );
            })}
            <tr style={{ backgroundColor: "white", fontWeight: "700" }}>
              <td style={{ ...cellStyle, backgroundColor: "#374151", color: "white" }}>Total</td>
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
              <td style={{ ...cellStyle, backgroundColor: "#e5e7eb" }}>14MW</td>
              <td style={cellStyle}>{data.cumulative.day_14mw}</td>
              <td style={cellStyle}>{data.cumulative.month_14mw}</td>
              <td style={cellStyle}>{data.cumulative.year_14mw}</td>
            </tr>
            <tr style={{ backgroundColor: "#f9fafb" }}>
              <td colSpan={11} style={cellStyle}></td>
              <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#e5e7eb" }}>COBP</td>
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
    border: "1px solid #d1d5db", 
    borderRadius: "8px", 
    overflow: "hidden",
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
  }}>
    <SectionHeader title="CHEMICAL INVENTORY" />
    
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ backgroundColor: "#374151" }}>
            <th style={{ ...headerStyle, color: "white" }}></th>
            <th colSpan={2} style={{ ...headerStyle, color: "white" }}>DM PLANT</th>
            <th colSpan={6} style={{ ...headerStyle, color: "white" }}>BOILER</th>
            <th colSpan={4} style={{ ...headerStyle, color: "white" }}>COOLING TOWER</th>
          </tr>
          <tr style={{ backgroundColor: "#e5e7eb" }}>
            <th style={headerStyle}></th>
            <th style={headerStyle}>HCL</th>
            <th style={headerStyle}>NaOH</th>
            <th style={headerStyle}>TSP</th>
            <th style={headerStyle}>NH₃</th>
            <th style={headerStyle}>N₂H₄</th>
            <th style={headerStyle}>H₂SO₄</th>
            <th style={headerStyle}>Hypo</th>
            <th style={headerStyle}>Org</th>
            <th style={headerStyle}>SHMP</th>
            <th style={headerStyle}>TER</th>
            <th style={headerStyle}>ZnCl</th>
            <th style={headerStyle}>BD</th>
          </tr>
        </thead>
        <tbody>
          {["initial", "received", "consumed", "final"].map((type, i) => {
            const label = type === "initial" ? "Initial" : 
                         type === "received" ? "Received" : 
                         type === "consumed" ? "Consumed" : "Final";
            return (
              <tr key={type} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f9fafb" }}>
                <td style={{ ...cellStyle, fontWeight: "700", backgroundColor: "#f3f4f6" }}>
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
    border: "1px solid #d1d5db", 
    borderRadius: "8px", 
    overflow: "hidden",
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
  }}>
    <SectionHeader title="DESIGN PARAMETERS" />
    
    <div style={{ padding: "16px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
      {Object.entries(data).map(([loc, params]) => (
        <table key={loc} style={{ fontSize: "12px", borderCollapse: "collapse" }}>
          <thead style={{ backgroundColor: "#374151" }}>
            <tr>
              <th colSpan={4} style={{ 
                ...headerStyle, 
                textAlign: "left", 
                color: "white",
                fontWeight: "bold",
                fontSize: "13px"
              }}>
                {loc}
              </th>
            </tr>
            <tr style={{ backgroundColor: "#e5e7eb" }}>
              <th style={headerStyle}>Parameter</th>
              <th style={headerStyle}>Min</th>
              <th style={headerStyle}>Max</th>
              <th style={headerStyle}>Unit</th>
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
                  <td style={{ ...cellStyle, fontSize: "11px" }}>{unit}</td>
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
const headerStyle = {
  border: "1px solid #d1d5db",
  padding: "10px 8px",
  fontWeight: "bold",
  fontSize: "13px",
  textAlign: "center",
  color: "#111827"
};

const cellStyle = {
  border: "1px solid #e5e7eb",
  padding: "2px 2px",
  textAlign: "center",
  fontSize: "16px",
  color: "#374151"
};

export default DMPlantReportFinal;