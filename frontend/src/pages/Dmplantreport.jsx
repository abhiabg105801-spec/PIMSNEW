// EXACT LAYOUT MATCHING UPLOADED IMAGES - DM PLANT REPORT
import React, { useState, useEffect } from "react";
import axios from "axios";
import { FileText, Download, Calendar, RefreshCw } from "lucide-react";

const DMPlantReportExact = () => {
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
      const res = await api.get("/pdf", { params: { report_date: reportDate }, responseType: "blob" });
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
    <div style={{ minHeight: "100vh", backgroundColor: "#f9fafb", padding: "12px" }}>
      {/* Header */}
      <div style={{ backgroundColor: "white", border: "1px solid #d1d5db", borderRadius: "8px", padding: "12px", marginBottom: "12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ padding: "8px", background: "linear-gradient(to bottom right, #f97316, #ea580c)", borderRadius: "8px", color: "white" }}>
            <FileText size={20} />
          </div>
          <div>
            <h1 style={{ fontSize: "16px", fontWeight: "bold", margin: 0 }}>DM Plant Report</h1>
            <p style={{ fontSize: "10px", color: "#6b7280", margin: 0 }}>JSL Stainless Ltd., KNIC, Jajpur Road</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <Calendar size={14} style={{ color: "#6b7280" }} />
          <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} style={{ padding: "4px 8px", fontSize: "12px", border: "1px solid #d1d5db", borderRadius: "4px" }} />
          <button onClick={loadReport} disabled={loading} style={{ padding: "4px 12px", backgroundColor: "#f97316", color: "white", fontSize: "12px", fontWeight: "bold", borderRadius: "4px", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            Load
          </button>
          <button onClick={downloadPDF} style={{ padding: "4px 12px", backgroundColor: "#3b82f6", color: "white", fontSize: "12px", fontWeight: "bold", borderRadius: "4px", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
            <Download size={12} />
            PDF
          </button>
        </div>
      </div>

      {data && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {/* PAGE 1: Unit #1 and Unit #2 */}
          <Page1UnitTables unit1={data.unit1} unit2={data.unit2} />
          
          {/* PAGE 2: Cooling + Analysis */}
          <Page2AnalysisTables cooling={data.cooling_tower} analysis={data.analysis} />
          
          {/* PAGE 3: Production + Chemical + Design */}
          <Page3ProductionTables production={data.production} chemical={data.chemical} design={data.design_params} reportDate={reportDate} />
        </div>
      )}
    </div>
  );
};

// ===============================================
// PAGE 1: UNIT TABLES
// ===============================================
const Page1UnitTables = ({ unit1, unit2 }) => {
  const locations = ["Condensate Water", "Drum Water Water", "Feed Water Water", "Hot Reheated Steam Water", "Saturated Steam Water", "Super Heated Steam Water"];
  const params = [
    { key: "ph", label: "pH" },
    { key: "conductivity", label: "Cond. µmhocm" },
    { key: "N2H4", label: "N2H4 ppm" },
    { key: "SiO2", label: "SiO2 ppm" },
    { key: "DO", label: "DO ppm" },
    { key: "TDS", label: "TDS ppm" },
    { key: "PO4", label: "PO4 ppm" },
    { key: "Hardness", label: "Hardness ppm" },
    { key: "Fe", label: "Fe ppm" }
  ];

  const UnitTable = ({ title, data, subtitle }) => (
    <div style={{ backgroundColor: "white", border: "1px solid #d1d5db", borderRadius: "8px", overflow: "hidden", marginBottom: "12px" }}>
      <div style={{ backgroundColor: "#d1d5db", padding: "6px", textAlign: "center" }}>
        <span style={{ fontSize: "11px", fontWeight: "bold" }}>{title}</span>
      </div>
      <div style={{ backgroundColor: "#FFFF00", padding: "6px", textAlign: "center" }}>
        <span style={{ fontSize: "10px", fontWeight: "bold" }}>{subtitle}</span>
      </div>
      <table style={{ width: "100%", fontSize: "9px", borderCollapse: "collapse" }}>
        <thead style={{ backgroundColor: "#d1d5db" }}>
          <tr>
            <th style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Area :</th>
            <th style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Value</th>
            {params.map(p => (
              <th key={p.key} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>{p.label}</th>
            ))}
            <th style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {locations.map((loc, idx) => {
            const stats = data[loc] || {};
            return (
              <React.Fragment key={loc}>
                <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f3f4f6" }}>
                  <td rowSpan={3} style={{ border: "1px solid black", padding: "4px", fontWeight: "600", textAlign: "left" }}>{loc}</td>
                  <td style={{ border: "1px solid black", padding: "4px", textAlign: "left" }}>Avg Value :</td>
                  {params.map(p => (
                    <td key={p.key} style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>
                      {stats[p.key]?.avg ?? ""}
                    </td>
                  ))}
                  <td rowSpan={3} style={{ border: "1px solid black", padding: "4px", fontSize: "8px" }}>{stats.ph?.remarks || ""}</td>
                </tr>
                <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f3f4f6" }}>
                  <td style={{ border: "1px solid black", padding: "4px", textAlign: "left" }}>Max. Value :</td>
                  {params.map(p => (
                    <td key={p.key} style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>
                      {stats[p.key]?.max ?? ""}
                    </td>
                  ))}
                </tr>
                <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f3f4f6" }}>
                  <td style={{ border: "1px solid black", padding: "4px", textAlign: "left" }}>Min. Value :</td>
                  {params.map(p => (
                    <td key={p.key} style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>
                      {stats[p.key]?.min ?? ""}
                    </td>
                  ))}
                </tr>
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <UnitTable title="Unit #1" subtitle="DATE-WISE CHEMICAL TEST RESULT OF STEAM & WATER AT 2x125 MW JSL CPP" data={unit1} />
      <UnitTable title="Unit #2" subtitle="DATE-WISE CHEMICALTEST RESULT OF STEAM & WATER AT 2x125 MW JSL CPP" data={unit2} />
    </>
  );
};

// ===============================================
// PAGE 2: ANALYSIS TABLES
// ===============================================
const Page2AnalysisTables = ({ cooling, analysis }) => (
  <div style={{ backgroundColor: "white", border: "1px solid #d1d5db", borderRadius: "8px", overflow: "hidden" }}>
    <div style={{ backgroundColor: "#FFFF00", padding: "6px", textAlign: "center" }}>
      <span style={{ fontSize: "11px", fontWeight: "bold" }}>DATE-WISE CHEMICAL TEST RESULT OF CW, CTMU AT 2x125 MW JSL CPP</span>
    </div>
    
    {/* Cooling Tower Table - exact layout */}
    <CoolingTowerTable data={cooling} />
    
    {/* Proximate Analysis - side by side, EXACTLY 4 rows */}
    <ProximateAnalysisTables prox_u1={analysis.proximate_u1} prox_u2={analysis.proximate_u2} />
    
    {/* Sieve + Combustible - side by side, EXACTLY 10 rows */}
    <SieveAndCombustibleTables sieve_u1={analysis.sieve_u1} sieve_u2={analysis.sieve_u2} combustible={analysis.combustible} />
  </div>
);

const CoolingTowerTable = ({ data }) => {
  const areas = ["Circulating Water", "CT Make Up Water"];
  const params = [
    { key: "temperature", label: "Temp Celcius" },
    { key: "turbidity", label: "Turbidity NTU" },
    { key: "pH", label: "pH" },
    { key: "p_alkanity", label: "P-alkanity CaCO3 ppm" },
    { key: "mo_caco3", label: "MO CaCO3 ppm" },
    { key: "cah_caco3", label: "CaH CaCO3 ppm" },
    { key: "mgh_caco3", label: "MgH CaCO3 ppm" },
    { key: "th_caco3", label: "TH CaCO3 ppm" },
    { key: "ci_caco3", label: "Cl CaCO3 ppm" },
    { key: "conductivity", label: "Cond µmhocm" },
    { key: "tds", label: "TDS ppm" },
    { key: "sio2", label: "SiO2 ppm" },
    { key: "po4", label: "PO4 ppm" },
    { key: "coc", label: "COC" }
  ];

  return (
    <table style={{ width: "100%", fontSize: "9px", borderCollapse: "collapse", margin: "8px 0" }}>
      <thead style={{ backgroundColor: "#d1d5db" }}>
        <tr>
          <th style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Area :</th>
          <th style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Value</th>
          {params.map(p => (
            <th key={p.key} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold", fontSize: "8px" }}>{p.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {areas.map((area, idx) => {
          const stats = data[area] || {};
          return (
            <React.Fragment key={area}>
              <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f3f4f6" }}>
                <td rowSpan={3} style={{ border: "1px solid black", padding: "4px", fontWeight: "600" }}>{area}</td>
                <td style={{ border: "1px solid black", padding: "4px", backgroundColor: "#FFFF00", fontWeight: "bold" }}>Avg Value :</td>
                {params.map(p => (
                  <td key={p.key} style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>
                    {stats[p.key]?.avg ?? ""}
                  </td>
                ))}
              </tr>
              <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f3f4f6" }}>
                <td style={{ border: "1px solid black", padding: "4px" }}>Max. Value :</td>
                {params.map(p => (
                  <td key={p.key} style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>
                    {stats[p.key]?.max ?? ""}
                  </td>
                ))}
              </tr>
              <tr style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f3f4f6" }}>
                <td style={{ border: "1px solid black", padding: "4px" }}>Min. Value :</td>
                {params.map(p => (
                  <td key={p.key} style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>
                    {stats[p.key]?.min ?? ""}
                  </td>
                ))}
              </tr>
            </React.Fragment>
          );
        })}
      </tbody>
    </table>
  );
};

const ProximateAnalysisTables = ({ prox_u1, prox_u2 }) => {
  // Ensure EXACTLY 4 rows
  const u1_rows = [...prox_u1.slice(0, 4)];
  while (u1_rows.length < 4) {
    u1_rows.push({ shift: "", time: "", collection_point: "", moisture: "", ash: "", vm: "", fc: "", gcv: "", remarks: "" });
  }
  
  const u2_rows = [...prox_u2.slice(0, 4)];
  while (u2_rows.length < 4) {
    u2_rows.push({ shift: "", time: "", collection_point: "", moisture: "", ash: "", vm: "", fc: "", gcv: "", remarks: "" });
  }

  return (
    <div style={{ padding: "8px" }}>
      <div style={{ backgroundColor: "#d1d5db", padding: "4px", textAlign: "center", fontWeight: "bold", fontSize: "10px" }}>
        Sampling & Analysis
      </div>
      <table style={{ width: "100%", fontSize: "9px", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ backgroundColor: "#FFFF00" }}>
            <th colSpan={9} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Unit # 1 Proximate Analysis Report</th>
            <th colSpan={7} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Unit # 2 Proximate Analysis Report</th>
          </tr>
          <tr style={{ backgroundColor: "#d1d5db" }}>
            <th style={{ border: "1px solid black", padding: "4px" }}>Shift</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Time</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Collection Point</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Moisture %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Ash %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Volatile Matter %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Fixed Carbon %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>GCV (KCAl/KG)</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Remarks</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Collection Point</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Moisture %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Ash %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Volatile Matter %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Fixed Carbon %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>GCV (KCAl/KG)</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {u1_rows.map((u1, i) => {
            const u2 = u2_rows[i];
            return (
              <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f3f4f6" }}>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center", backgroundColor: "#FFFF00", fontWeight: "bold" }}>{u1.shift}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u1.time}</td>
                <td style={{ border: "1px solid black", padding: "4px" }}>{u1.collection_point}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u1.moisture || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u1.ash || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u1.vm || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u1.fc || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u1.gcv || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", fontSize: "8px" }}>{u1.remarks || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px" }}>{u2.collection_point}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u2.moisture || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u2.ash || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u2.vm || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u2.fc || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{u2.gcv || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", fontSize: "8px" }}>{u2.remarks || ""}</td>
              </tr>
            );
          })}
          <tr style={{ backgroundColor: "#FFFF00", fontWeight: "bold" }}>
            <td colSpan={3} style={{ border: "1px solid black", padding: "4px", textAlign: "right" }}>Avg Value :</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px" }}></td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "right" }}>Avg Value :</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px" }}></td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

const SieveAndCombustibleTables = ({ sieve_u1, sieve_u2, combustible }) => {
  // Ensure EXACTLY 10 rows for sieve
  const s1_rows = [...sieve_u1.slice(0, 10)];
  while (s1_rows.length < 10) {
    s1_rows.push({ shift: "", time: "", collection_point: "", size_200: "", size_100: "", size_50: "" });
  }
  
  const s2_rows = [...sieve_u2.slice(0, 10)];
  while (s2_rows.length < 10) {
    s2_rows.push({ shift: "", time: "", collection_point: "", size_200: "", size_100: "", size_50: "" });
  }

  const comb_rows = combustible.slice(0, 3);

  return (
    <div style={{ padding: "8px", display: "grid", gridTemplateColumns: "2fr 1fr", gap: "8px" }}>
      {/* Sieve Table */}
      <table style={{ fontSize: "9px", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ backgroundColor: "#FFFF00" }}>
            <th colSpan={6} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Unit # 1 Sieve Analysis Report</th>
            <th colSpan={5} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Unit # 2 Sieve Analysis Report</th>
          </tr>
          <tr style={{ backgroundColor: "#d1d5db" }}>
            <th style={{ border: "1px solid black", padding: "4px" }}>Shift</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Time</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Collection Point</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>200 Mesh %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>100 Mesh %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>&gt; 50 Mesh %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Shift</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Collection Point</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>200 Mesh %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>100 Mesh %</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>&gt; 50 Mesh %</th>
          </tr>
        </thead>
        <tbody>
          {s1_rows.map((s1, i) => {
            const s2 = s2_rows[i];
            return (
              <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f3f4f6" }}>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center", backgroundColor: "#FFFF00", fontWeight: "bold" }}>{s1.shift}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s1.time}</td>
                <td style={{ border: "1px solid black", padding: "4px" }}>{s1.collection_point}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s1.size_200 || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s1.size_100 || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s1.size_50 || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s2.shift}</td>
                <td style={{ border: "1px solid black", padding: "4px" }}>{s2.collection_point}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s2.size_200 || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s2.size_100 || ""}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s2.size_50 || ""}</td>
              </tr>
            );
          })}
          <tr style={{ backgroundColor: "#FFFF00", fontWeight: "bold" }}>
            <td colSpan={3} style={{ border: "1px solid black", padding: "4px", textAlign: "right" }}>Avg Value :</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td colSpan={2} style={{ border: "1px solid black", padding: "4px", textAlign: "right" }}>Avg Value :</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>0.00</td>
          </tr>
        </tbody>
      </table>

      {/* Combustible Table */}
      <table style={{ fontSize: "9px", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ backgroundColor: "#d1d5db" }}>
            <th colSpan={4} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Combustible Analysis Report</th>
          </tr>
          <tr style={{ backgroundColor: "#d1d5db" }}>
            <th style={{ border: "1px solid black", padding: "4px" }}>Parameter</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Unit # 1</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Unit # 2</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Station</th>
          </tr>
        </thead>
        <tbody>
          {comb_rows.map((c, i) => {
            const param = c.bah ? "UBC % (Fly Ash) :" : c.ah ? "UBC % (ECO Ash):" : "UBC % (Bottom Ash):";
            const val = c.bah || c.ah || c.esp || "";
            return (
              <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f3f4f6" }}>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "left" }}>{param}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{val}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
                <td style={{ border: "1px solid black", padding: "4px" }}>{c.station || ""}</td>
              </tr>
            );
          })}
          {[...Array(Math.max(0, 10 - comb_rows.length))].map((_, i) => (
            <tr key={`empty-${i}`} style={{ backgroundColor: (comb_rows.length + i) % 2 === 0 ? "white" : "#f3f4f6" }}>
              <td style={{ border: "1px solid black", padding: "4px" }}></td>
              <td style={{ border: "1px solid black", padding: "4px" }}></td>
              <td style={{ border: "1px solid black", padding: "4px" }}></td>
              <td style={{ border: "1px solid black", padding: "4px" }}></td>
            </tr>
          ))}
          <tr>
            <td colSpan={4} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Remarks:</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

// ===============================================
// PAGE 3: PRODUCTION + CHEMICAL + DESIGN
// ===============================================
const Page3ProductionTables = ({ production, chemical, design, reportDate }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
    <ProductionTable data={production} reportDate={reportDate} />
    <ChemicalInventoryTable data={chemical} />
    <DesignParametersTable data={design} />
  </div>
);

const ProductionTable = ({ data, reportDate }) => {
  const first = new Date(reportDate);
  first.setDate(1);
  
  return (
    <div style={{ backgroundColor: "white", border: "1px solid #d1d5db", borderRadius: "8px", overflow: "hidden" }}>
      <table style={{ width: "100%", fontSize: "9px", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ backgroundColor: "#FFFF00" }}>
            <th rowSpan={2} style={{ border: "1px solid black", padding: "4px" }}></th>
            <th colSpan={5} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>DM Water Production and Consumption details (MT)</th>
            <th colSpan={2} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Storage Tank Level %</th>
            <th colSpan={3} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>DM Stock (MT)</th>
            <th colSpan={4} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>Cumulative DM Water Report</th>
          </tr>
          <tr style={{ backgroundColor: "#FFFF00" }}>
            <th colSpan={11} style={{ border: "1px solid black", padding: "2px", fontSize: "8px" }}>From {first.getMonth()+1}/{first.getDate()}/{first.getFullYear()} to {new Date(reportDate).getMonth()+1}/{new Date(reportDate).getDate()}/{new Date(reportDate).getFullYear()}</th>
          </tr>
          <tr style={{ backgroundColor: "#d1d5db" }}>
            <th style={{ border: "1px solid black", padding: "4px" }}>Shift</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Produced (T)</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Cons. 2x125 MW</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Cons.14 MW</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Others/ COBP</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Total Cons</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Tank 1</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Tank 2</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Tank 1</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Tank 2</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Total</th>
            <th style={{ border: "1px solid black", padding: "4px" }}></th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Day (MT)</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Month (MT)</th>
            <th style={{ border: "1px solid black", padding: "4px" }}>Year (MT)</th>
          </tr>
        </thead>
        <tbody>
          {["A", "B", "C"].map((shift, i) => {
            const s = data.shifts[shift];
            const label = i === 0 ? "Prod." : i === 1 ? "Cons." : "2X125 MW";
            const day = i === 0 ? data.cumulative.day_prod : i === 1 ? data.cumulative.day_cons : data.cumulative.day_2x125;
            const month = i === 0 ? data.cumulative.month_prod : i === 1 ? data.cumulative.month_cons : data.cumulative.month_2x125;
            const year = i === 0 ? data.cumulative.year_prod : i === 1 ? data.cumulative.year_cons : data.cumulative.year_2x125;
            return (
              <tr key={shift} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f3f4f6" }}>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center", fontWeight: "bold" }}>{shift}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s.produced || 0}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s.cons_2x125 || 0}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s.cons_14mw || 0}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s.cons_cobp || 0}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{s.total || 0}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center", fontWeight: "bold" }}>{label}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{day}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{month}</td>
                <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{year}</td>
              </tr>
            );
          })}
          <tr style={{ backgroundColor: "white", fontWeight: "bold" }}>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>Day Total :</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.day_total.produced || 0}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.day_total.cons_2x125 || 0}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.day_total.cons_14mw || 0}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.day_total.cons_cobp || 0}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.day_total.total || 0}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}></td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>14 MW</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cumulative.day_14mw}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cumulative.month_14mw}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cumulative.year_14mw}</td>
          </tr>
          <tr style={{ backgroundColor: "#f3f4f6" }}>
            <td colSpan={11} style={{ border: "1px solid black", padding: "4px" }}></td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center", fontWeight: "bold" }}>COBP</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cumulative.day_cobp}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cumulative.month_cobp}</td>
            <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cumulative.year_cobp}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

const ChemicalInventoryTable = ({ data }) => (
  <div style={{ backgroundColor: "white", border: "1px solid #d1d5db", borderRadius: "8px", overflow: "hidden" }}>
    <table style={{ width: "100%", fontSize: "9px", borderCollapse: "collapse" }}>
      <thead>
        <tr style={{ backgroundColor: "#d1d5db" }}>
          <th style={{ border: "1px solid black", padding: "4px" }}></th>
          <th colSpan={2} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>For DM PLANT</th>
          <th colSpan={6} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>For Boiler</th>
          <th colSpan={4} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>For Cooling Tower</th>
          <th style={{ border: "1px solid black", padding: "4px" }}></th>
        </tr>
        <tr style={{ backgroundColor: "#d1d5db" }}>
          <th style={{ border: "1px solid black", padding: "4px" }}></th>
          <th style={{ border: "1px solid black", padding: "4px" }}>HCL</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>NaOH</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>TSP</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>Ammonia</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>Hydrazine</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>H2SO4</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>Hypo</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>Organo Phosphate</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>SHMP</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>TER Polymer</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>Zinc Chloride</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>BD-EOPO</th>
          <th style={{ border: "1px solid black", padding: "4px" }}>Remarks</th>
        </tr>
      </thead>
      <tbody>
        {["initial", "received", "consumed", "final"].map((type, i) => {
          const label = type === "initial" ? "Initial Stock" : type === "received" ? "Received" : type === "consumed" ? "Consumed" : "Final Stock";
          return (
            <tr key={type} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f3f4f6" }}>
              <td style={{ border: "1px solid black", padding: "4px", fontWeight: "bold" }}>{label}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.dm_plant.HCL[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.dm_plant.NaOH[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.boiler.TSP[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.boiler.Ammonia[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.boiler.Hydrazine[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.boiler.H2SO4[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.boiler.Hypo[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.boiler.Organo_Phosphate[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cooling_tower.SHMP[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cooling_tower.TER_Polymer[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cooling_tower.Zinc_Chloride[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{data.cooling_tower.BD_EOPO[type] || 0}</td>
              <td style={{ border: "1px solid black", padding: "4px" }}></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

const DesignParametersTable = ({ data }) => (
  <div style={{ backgroundColor: "white", border: "1px solid #d1d5db", borderRadius: "8px", overflow: "hidden", padding: "8px" }}>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
      {Object.entries(data).map(([loc, params]) => (
        <table key={loc} style={{ fontSize: "9px", borderCollapse: "collapse" }}>
          <thead style={{ backgroundColor: "#d1d5db" }}>
            <tr>
              <th colSpan={4} style={{ border: "1px solid black", padding: "4px", fontWeight: "bold", textAlign: "left" }}>{loc}</th>
            </tr>
            <tr style={{ backgroundColor: "#e5e7eb" }}>
              <th style={{ border: "1px solid black", padding: "4px" }}>Parameter</th>
              <th style={{ border: "1px solid black", padding: "4px" }}>Min Value</th>
              <th style={{ border: "1px solid black", padding: "4px" }}>Max Value</th>
              <th style={{ border: "1px solid black", padding: "4px" }}>U O M</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(params).map(([param, vals], i) => {
              const unit = param === "conductivity" ? "micromhos-cm" : param === "ph" ? "" : "ppm";
              return (
                <tr key={param} style={{ backgroundColor: i % 2 === 0 ? "white" : "#f9fafb" }}>
                  <td style={{ border: "1px solid black", padding: "4px" }}>{param}</td>
                  <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{vals.min}</td>
                  <td style={{ border: "1px solid black", padding: "4px", textAlign: "center" }}>{vals.max}</td>
                  <td style={{ border: "1px solid black", padding: "4px", textAlign: "center", fontSize: "8px" }}>{unit}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
    </div>
  </div>
);

export default DMPlantReportExact;