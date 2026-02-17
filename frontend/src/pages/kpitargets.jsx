import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine
} from "recharts";

const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const QUARTERS = {
  1:{name:"Q1",label:"Apr–Jun",months:[4,5,6]},
  2:{name:"Q2",label:"Jul–Sep",months:[7,8,9]},
  3:{name:"Q3",label:"Oct–Dec",months:[10,11,12]},
  4:{name:"Q4",label:"Jan–Mar",months:[1,2,3]},
};
const PLANTS = ["Unit-1","Unit-2","Station"];
const PLANT_COLORS = {"Unit-1":"#f97316","Unit-2":"#3b82f6","Station":"#10b981"};

const KPI_CONFIG = [
  {key:"plf_percent",label:"PLF",unit:"%",agg:"avg",lowerBetter:false,target:85,color:"#3b82f6",icon:"⚡"},
  {key:"plant_availability_percent",label:"Plant Availability",unit:"%",agg:"avg",lowerBetter:false,target:90,color:"#10b981",icon:"✓"},
  {key:"aux_power_percent",label:"Aux Power",unit:"%",agg:"avg",lowerBetter:true,target:8.5,color:"#8b5cf6",icon:"🔌"},
  {key:"heat_rate",label:"Heat Rate",unit:"kcal/kWh",agg:"avg",lowerBetter:true,target:2450,color:"#ef4444",icon:"🔥"},
  {key:"specific_coal",label:"Specific Coal",unit:"kg/kWh",agg:"avg",lowerBetter:true,target:0.72,color:"#d97706",icon:"🪨"},
  {key:"gcv",label:"GCV",unit:"kcal/kg",agg:"avg",lowerBetter:false,target:3500,color:"#0ea5e9",icon:"📈"},
  {key:"stack_emission",label:"Stack Emission",unit:"mg/Nm³",agg:"avg",lowerBetter:true,target:100,color:"#6b7280",icon:"💨"},
  {key:"specific_oil",label:"Specific Oil",unit:"ml/kWh",agg:"avg",lowerBetter:true,target:2.5,color:"#f59e0b",icon:"🛢️"},
  {key:"sp_raw_water_l_per_kwh",label:"Sp. Raw Water",unit:"L/kWh",agg:"avg",lowerBetter:true,target:3.2,color:"#06b6d4",icon:"💧"},
];

const getQuarter = m => m>=4&&m<=6?1:m>=7&&m<=9?2:m>=10&&m<=12?3:4;

const DB_RECORDS = [
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:97.767,report_date:"2026-01-15",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:0.833,report_date:"2026-01-14",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:0.4,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:3.7,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:88.5,report_date:"2025-12-15",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:91.2,report_date:"2025-11-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:85.4,report_date:"2025-10-20",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:89.7,report_date:"2025-09-05",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:92.3,report_date:"2025-08-12",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:87.1,report_date:"2025-07-18",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:86.8,report_date:"2025-06-22",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:90.5,report_date:"2025-05-30",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:88.9,report_date:"2025-04-14",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:87.6,report_date:"2025-03-25",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plf_percent",kpi_value:89.4,report_date:"2025-02-08",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plant_availability_percent",kpi_value:100.0,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plant_availability_percent",kpi_value:0.0,report_date:"2026-01-15",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plant_availability_percent",kpi_value:0.0,report_date:"2026-01-14",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"plant_availability_percent",kpi_value:95.2,report_date:"2025-12-20",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"aux_power_percent",kpi_value:29.167,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Unit-1",kpi_name:"aux_power_percent",kpi_value:32.0,report_date:"2026-01-14",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"aux_power_percent",kpi_value:0.256,report_date:"2026-01-15",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"aux_power_percent",kpi_value:0.0,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"aux_power_percent",kpi_value:7.8,report_date:"2025-12-05",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"aux_power_percent",kpi_value:8.1,report_date:"2025-11-12",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"specific_coal",kpi_value:4.583333,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Unit-1",kpi_name:"specific_coal",kpi_value:2.12012,report_date:"2026-01-14",kpi_type:"auto"},
  {plant_name:"Unit-1",kpi_name:"specific_coal",kpi_value:0.709171,report_date:"2026-01-15",kpi_type:"auto"},
  {plant_name:"Unit-1",kpi_name:"specific_coal",kpi_value:2.477,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"specific_coal",kpi_value:0.68,report_date:"2025-12-18",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"specific_coal",kpi_value:0.71,report_date:"2025-11-22",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"heat_rate",kpi_value:2380,report_date:"2025-12-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"heat_rate",kpi_value:2420,report_date:"2025-11-15",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"gcv",kpi_value:3580,report_date:"2025-12-08",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"gcv",kpi_value:3520,report_date:"2025-11-20",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"specific_oil",kpi_value:0.916667,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Unit-1",kpi_name:"specific_oil",kpi_value:0.14,report_date:"2026-01-14",kpi_type:"auto"},
  {plant_name:"Unit-1",kpi_name:"specific_oil",kpi_value:0.004266,report_date:"2026-01-15",kpi_type:"auto"},
  {plant_name:"Unit-1",kpi_name:"specific_oil",kpi_value:0.0,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"specific_oil",kpi_value:2.1,report_date:"2025-12-12",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"stack_emission",kpi_value:333.0,report_date:"2026-01-14",kpi_type:"manual"},
  {plant_name:"Unit-1",kpi_name:"stack_emission",kpi_value:69.0,report_date:"2026-01-15",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"stack_emission",kpi_value:11.0,report_date:"2026-02-02",kpi_type:"manual"},
  {plant_name:"Unit-1",kpi_name:"stack_emission",kpi_value:85,report_date:"2025-12-25",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"sp_raw_water_l_per_kwh",kpi_value:2.9,report_date:"2025-12-14",kpi_type:"dpr_saved"},
  {plant_name:"Unit-1",kpi_name:"sp_raw_water_l_per_kwh",kpi_value:3.0,report_date:"2025-11-28",kpi_type:"dpr_saved"},
  {plant_name:"Unit-2",kpi_name:"plf_percent",kpi_value:0.367,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Unit-2",kpi_name:"plf_percent",kpi_value:0.667,report_date:"2026-01-14",kpi_type:"dpr_saved"},
  {plant_name:"Unit-2",kpi_name:"plf_percent",kpi_value:93.733,report_date:"2026-01-15",kpi_type:"dpr_saved"},
  {plant_name:"Unit-2",kpi_name:"plf_percent",kpi_value:3.8,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-2",kpi_name:"plf_percent",kpi_value:90.1,report_date:"2025-12-18",kpi_type:"dpr_saved"},
  {plant_name:"Unit-2",kpi_name:"plant_availability_percent",kpi_value:100.0,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Unit-2",kpi_name:"aux_power_percent",kpi_value:40.909,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Unit-2",kpi_name:"specific_coal",kpi_value:5.0,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Unit-2",kpi_name:"heat_rate",kpi_value:180.875,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Unit-2",kpi_name:"gcv",kpi_value:125.0,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Station",kpi_name:"plf_percent",kpi_value:0.3833,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Station",kpi_name:"plf_percent",kpi_value:0.75,report_date:"2026-01-14",kpi_type:"dpr_saved"},
  {plant_name:"Station",kpi_name:"plf_percent",kpi_value:95.75,report_date:"2026-01-15",kpi_type:"dpr_saved"},
  {plant_name:"Station",kpi_name:"plf_percent",kpi_value:3.75,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Station",kpi_name:"plf_percent",kpi_value:89.2,report_date:"2025-12-20",kpi_type:"dpr_saved"},
  {plant_name:"Station",kpi_name:"plant_availability_percent",kpi_value:50.0,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Station",kpi_name:"aux_power_percent",kpi_value:34.782,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Station",kpi_name:"specific_coal",kpi_value:4.7826,report_date:"2026-01-12",kpi_type:"auto"},
  {plant_name:"Station",kpi_name:"heat_rate",kpi_value:244.5,report_date:"2026-02-10",kpi_type:"dpr_saved"},
  {plant_name:"Station",kpi_name:"gcv",kpi_value:125.0,report_date:"2026-02-10",kpi_type:"dpr_saved"},
];

const initTargets = () => {
  const t = {};
  PLANTS.forEach(p => KPI_CONFIG.forEach(k => {
    for(let m=1;m<=12;m++) t[`${p}|${k.key}|${m}|2026`] = k.target;
  }));
  return t;
};

const queryMonth = (plant, kpiKey, month, year) => {
  const rows = DB_RECORDS.filter(r =>
    r.plant_name===plant && r.kpi_name===kpiKey &&
    parseInt(r.report_date.slice(5,7))===month &&
    parseInt(r.report_date.slice(0,4))===year
  );
  if(!rows.length) return null;
  return rows.reduce((a,b)=>a+b.kpi_value,0)/rows.length;
};

const queryQuarter = (plant, kpiKey, quarter, year) => {
  const vals = QUARTERS[quarter].months.map(m=>queryMonth(plant,kpiKey,m,year)).filter(v=>v!==null);
  return vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : null;
};

const queryRange = (plant, kpiKey, startDate, endDate) =>
  DB_RECORDS.filter(r => r.plant_name===plant && r.kpi_name===kpiKey && r.report_date>=startDate && r.report_date<=endDate);

const getRolling12Months = (refYear, refMonth) => {
  const result = [];
  for(let i=11;i>=0;i--) {
    let m=refMonth-i, y=refYear;
    while(m<=0){m+=12;y--;}
    result.push({month:m,year:y,label:MONTHS_SHORT[m-1]});
  }
  return result;
};

const getRolling4Quarters = (refYear, refQuarter) => {
  const result = [];
  for(let i=3;i>=0;i--) {
    let q=refQuarter-i, y=refYear;
    while(q<=0){q+=4;y--;}
    result.push({quarter:q,year:y,label:`Q${q}`});
  }
  return result;
};

const Variance = ({val,lowerBetter}) => {
  if(val===null||val===undefined) return <span style={{color:"#9ca3af"}}>—</span>;
  const good = lowerBetter ? val<=0 : val>=0;
  return (
    <span style={{
      display:"inline-flex",alignItems:"center",gap:2,
      padding:"3px 8px",borderRadius:6,fontSize:12,fontWeight:700,
      background:good?"#f0fdf4":"#fef2f2",color:good?"#15803d":"#b91c1c",
    }}>
      {val>0?"+":""}{val.toFixed(3)}
    </span>
  );
};

const ChartTip = ({active,payload,label}) => {
  if(!active||!payload?.length) return null;
  return (
    <div style={{background:"#1e293b",border:"1px solid #334155",borderRadius:8,padding:"8px 12px",fontSize:11}}>
      <div style={{color:"#94a3b8",marginBottom:4,fontWeight:600}}>{label}</div>
      {payload.map((p,i)=>(
        <div key={i} style={{color:p.color,fontWeight:700,display:"flex",justifyContent:"space-between",gap:16}}>
          <span>{p.name}</span><span>{typeof p.value==="number"?p.value.toFixed(3):p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ── Full Screen KPI Cards (from Component 1 style) ──────────────────────────
const FullScreenKPICards = ({tableData, plant, periodLabel, stats, onClose}) => {
  const plantColor = PLANT_COLORS[plant] || "#f97316";
  return (
    <div style={{
      position:"fixed",inset:0,zIndex:9999,
      background:"linear-gradient(135deg,#f8fafc 0%,#ffffff 50%,#f1f5f9 100%)",
      display:"flex",flexDirection:"column",
      fontFamily:"'Inter','Segoe UI',-apple-system,sans-serif",
      overflow:"hidden",
    }}>
      <style>{`
        @keyframes slideInUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn2{from{opacity:0}to{opacity:1}}
        @keyframes pulse2{0%,100%{opacity:1}50%{opacity:.8}}
        .kpi-card-fs{animation:slideInUp 0.4s cubic-bezier(0.16,1,0.3,1) backwards;transition:all 0.3s cubic-bezier(0.4,0,0.2,1)}
        .kpi-card-fs:nth-child(1){animation-delay:.05s}.kpi-card-fs:nth-child(2){animation-delay:.1s}
        .kpi-card-fs:nth-child(3){animation-delay:.15s}.kpi-card-fs:nth-child(4){animation-delay:.2s}
        .kpi-card-fs:nth-child(5){animation-delay:.25s}.kpi-card-fs:nth-child(6){animation-delay:.3s}
        .kpi-card-fs:nth-child(7){animation-delay:.35s}.kpi-card-fs:nth-child(8){animation-delay:.4s}
        .kpi-card-fs:nth-child(9){animation-delay:.45s}
        .kpi-card-fs:hover{transform:translateY(-4px);box-shadow:0 16px 48px rgba(0,0,0,.12)!important}
      `}</style>

      {/* Header */}
      <div style={{
        background:"#ffffff",
        borderBottom:"4px solid",
        borderImage:`linear-gradient(90deg,${plantColor},${plantColor}aa) 1`,
        boxShadow:"0 4px 20px rgba(0,0,0,.08)",
        padding:"20px 40px",
        display:"flex",alignItems:"center",justifyContent:"space-between",
        animation:"fadeIn2 0.3s ease-out",
      }}>
        <div style={{display:"flex",alignItems:"center",gap:24}}>
          <div style={{
            width:72,height:72,borderRadius:16,
            background:`linear-gradient(135deg,${plantColor},${plantColor}dd)`,
            display:"flex",alignItems:"center",justifyContent:"center",
            boxShadow:`0 8px 24px ${plantColor}40`,fontSize:36,position:"relative",overflow:"hidden",
          }}>
            <div style={{position:"absolute",inset:0,background:"radial-gradient(circle at 30% 30%,rgba(255,255,255,.3),transparent)"}}/>
            <span style={{position:"relative",zIndex:1}}>🎯</span>
          </div>
          <div>
            <div style={{
              fontSize:32,fontWeight:900,color:"#0f172a",letterSpacing:"-0.02em",lineHeight:1.2,
              background:`linear-gradient(135deg,${plantColor},#0f172a)`,
              WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",backgroundClip:"text",
            }}>{plant} KPI Dashboard</div>
            <div style={{fontSize:16,color:"#64748b",fontWeight:600,marginTop:4,letterSpacing:"0.02em"}}>
              JSL Captive Power Plant · 264 MW · Jajpur, Odisha
            </div>
          </div>
        </div>

        <div style={{
          background:`linear-gradient(135deg,${plantColor}15,${plantColor}08)`,
          border:`2px solid ${plantColor}40`,borderRadius:16,padding:"16px 32px",
          boxShadow:"0 4px 16px rgba(0,0,0,.06)",
        }}>
          <div style={{fontSize:14,color:plantColor,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:4}}>
            Reporting Period
          </div>
          <div style={{fontSize:28,fontWeight:900,color:"#0f172a",letterSpacing:"-0.01em"}}>{periodLabel}</div>
        </div>

        <div style={{display:"flex",alignItems:"center",gap:20}}>
          <div style={{
            display:"flex",gap:16,padding:"12px 24px",
            background:"linear-gradient(135deg,#f8fafc,#ffffff)",
            borderRadius:12,border:"1px solid #e2e8f0",
          }}>
            {[
              {label:"Tracked",val:stats.withData,color:"#3b82f6",border:true},
              {label:"Achieved",val:stats.met,color:"#10b981",border:true},
              {label:"Success",val:stats.rate+"%",color:plantColor,border:false},
            ].map((s,i)=>(
              <div key={i} style={{textAlign:"center",paddingRight:i<2?16:0,borderRight:s.border?"2px solid #e2e8f0":"none"}}>
                <div style={{fontSize:11,color:"#64748b",fontWeight:700,textTransform:"uppercase",letterSpacing:"0.05em"}}>{s.label}</div>
                <div style={{fontSize:24,fontWeight:900,color:s.color,marginTop:2}}>{s.val}</div>
              </div>
            ))}
          </div>
          <button onClick={onClose} style={{
            background:"linear-gradient(135deg,#ef4444,#dc2626)",color:"#ffffff",border:"none",
            borderRadius:12,padding:"14px 28px",fontSize:15,fontWeight:800,cursor:"pointer",
            boxShadow:"0 4px 16px rgba(239,68,68,.3)",transition:"all 0.2s",letterSpacing:"0.02em",
          }}
            onMouseEnter={e=>{e.target.style.transform="translateY(-2px)";e.target.style.boxShadow="0 6px 20px rgba(239,68,68,.4)"}}
            onMouseLeave={e=>{e.target.style.transform="translateY(0)";e.target.style.boxShadow="0 4px 16px rgba(239,68,68,.3)"}}
          >✕ CLOSE</button>
        </div>
      </div>

      {/* Cards Grid */}
      <div style={{flex:1,overflow:"auto",padding:"32px 40px 40px",background:"linear-gradient(to bottom,#ffffff 0%,#f8fafc 100%)"}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:24,maxWidth:1800,margin:"0 auto"}}>
          {tableData.map((kpi)=>{
            const variancePct = kpi.target ? (kpi.variance/kpi.target*100) : 0;
            const statusBg = kpi.isGood
              ? "linear-gradient(135deg,#dcfce7 0%,#bbf7d0 100%)"
              : "linear-gradient(135deg,#fee2e2 0%,#fecaca 100%)";
            const statusBorder = kpi.isGood ? "#86efac" : "#fca5a5";
            const statusIcon = kpi.isGood ? "✓" : "✗";
            const statusText = kpi.isGood ? "TARGET MET" : "BELOW TARGET";
            const statusColor = kpi.isGood ? "#166534" : "#991b1b";
            const fmtVal = v => v==null ? "—" : v.toFixed(v>=1000?0:v>=10?1:2);

            return (
              <div key={kpi.key} className="kpi-card-fs" style={{
                background:"#ffffff",borderRadius:20,padding:"28px 32px",
                border:"2px solid #e2e8f0",boxShadow:"0 8px 32px rgba(0,0,0,.08)",
                position:"relative",overflow:"hidden",
              }}>
                <div style={{
                  position:"absolute",top:0,right:0,width:120,height:120,
                  background:`linear-gradient(135deg,${kpi.color}15,transparent)`,
                  borderRadius:"0 20px 0 100%",
                }}/>
                <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:24,position:"relative"}}>
                  <div style={{display:"flex",alignItems:"center",gap:16,flex:1}}>
                    <div style={{
                      width:64,height:64,borderRadius:16,
                      background:`linear-gradient(135deg,${kpi.color}20,${kpi.color}10)`,
                      border:`2px solid ${kpi.color}40`,
                      display:"flex",alignItems:"center",justifyContent:"center",
                      fontSize:32,boxShadow:`0 4px 16px ${kpi.color}20`,flexShrink:0,
                    }}>{kpi.icon}</div>
                    <div style={{flex:1}}>
                      <div style={{fontSize:22,fontWeight:900,color:"#0f172a",lineHeight:1.2,letterSpacing:"-0.01em",marginBottom:4}}>{kpi.label}</div>
                      <div style={{fontSize:14,color:"#64748b",fontWeight:600,letterSpacing:"0.02em"}}>{kpi.unit}</div>
                    </div>
                  </div>
                  {kpi.achieved!==null && (
                    <div style={{
                      width:48,height:48,borderRadius:12,background:statusBg,
                      border:`2px solid ${statusBorder}`,
                      display:"flex",alignItems:"center",justifyContent:"center",
                      fontSize:24,fontWeight:900,color:statusColor,
                      boxShadow:`0 4px 12px ${kpi.isGood?"rgba(16,185,129,.2)":"rgba(239,68,68,.2)"}`,
                    }}>{statusIcon}</div>
                  )}
                </div>

                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:20}}>
                  {[
                    {label:"Target",val:fmtVal(kpi.target),bg:"linear-gradient(135deg,#fef3c7,#fde68a)",border:"2px solid #fcd34d",labelColor:"#92400e",valColor:"#78350f"},
                    {label:"Achieved",val:kpi.achieved!==null?fmtVal(kpi.achieved):"N/A",
                      bg:kpi.achieved!==null?(kpi.isGood?"linear-gradient(135deg,#d1fae5,#a7f3d0)":"linear-gradient(135deg,#fee2e2,#fecaca)"):"linear-gradient(135deg,#f3f4f6,#e5e7eb)",
                      border:kpi.achieved!==null?(kpi.isGood?"2px solid #6ee7b7":"2px solid #fca5a5"):"2px solid #d1d5db",
                      labelColor:kpi.achieved!==null?(kpi.isGood?"#065f46":"#991b1b"):"#6b7280",
                      valColor:kpi.achieved!==null?(kpi.isGood?"#047857":"#dc2626"):"#9ca3af"},
                    {label:"Variance",val:kpi.variance!==null?((kpi.variance>0?"+":"")+fmtVal(kpi.variance)):"—",
                      bg:kpi.variance!==null?(kpi.isGood?"linear-gradient(135deg,#dbeafe,#bfdbfe)":"linear-gradient(135deg,#ffedd5,#fed7aa)"):"linear-gradient(135deg,#f3f4f6,#e5e7eb)",
                      border:kpi.variance!==null?(kpi.isGood?"2px solid #93c5fd":"2px solid #fdba74"):"2px solid #d1d5db",
                      labelColor:kpi.variance!==null?(kpi.isGood?"#1e40af":"#9a3412"):"#6b7280",
                      valColor:kpi.variance!==null?(kpi.isGood?"#1e3a8a":"#c2410c"):"#9ca3af"},
                  ].map((cell,i)=>(
                    <div key={i} style={{background:cell.bg,borderRadius:12,padding:"16px",border:cell.border,textAlign:"center"}}>
                      <div style={{fontSize:11,color:cell.labelColor,fontWeight:800,textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:8}}>{cell.label}</div>
                      <div style={{fontSize:28,fontWeight:900,color:cell.valColor,fontFamily:"'SF Mono','Consolas',monospace",lineHeight:1}}>{cell.val}</div>
                    </div>
                  ))}
                </div>

                {kpi.achieved!==null && (
                  <div style={{
                    background:statusBg,border:`2px solid ${statusBorder}`,borderRadius:10,
                    padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",
                  }}>
                    <div style={{fontSize:13,fontWeight:800,color:statusColor,letterSpacing:"0.05em"}}>
                      {statusIcon} {statusText}
                    </div>
                    {kpi.variance!==null && (
                      <div style={{fontSize:13,fontWeight:800,color:statusColor,letterSpacing:"0.02em"}}>
                        {variancePct>0?"+":""}{variancePct.toFixed(1)}%
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div style={{
        background:"#ffffff",borderTop:"1px solid #e2e8f0",padding:"16px 40px",
        display:"flex",alignItems:"center",justifyContent:"space-between",
        boxShadow:"0 -4px 16px rgba(0,0,0,.04)",
      }}>
        <div style={{fontSize:13,color:"#64748b",fontWeight:600,letterSpacing:"0.02em"}}>
          JSL Stainless Limited · Captive Power Plant · Real-time KPI Monitoring System
        </div>
        <div style={{display:"flex",alignItems:"center",gap:12,fontSize:12,color:"#94a3b8",fontWeight:600}}>
          <div style={{width:8,height:8,borderRadius:"50%",background:"#10b981",boxShadow:"0 0 8px #10b981",animation:"pulse2 2s ease-in-out infinite"}}/>
          Live Data · Updated {new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}
        </div>
      </div>
    </div>
  );
};

// ── MAIN ──────────────────────────────────────────────────────────────────────
export default function KPIDashboard() {
  const canEdit = true; // HOD role

  const [activeMainTab, setActiveMainTab] = useState("performance");
  const [plant, setPlant]     = useState("Unit-1");
  const [viewMode, setViewMode] = useState("monthly");
  const [selMonth, setMonth]  = useState(2);
  const [selYear, setYear]    = useState(2026);
  const [selQtr, setQtr]      = useState(4);
  const [targets, setTargets] = useState(initTargets);
  const [editCell, setEditCell] = useState(null);
  const [editVal, setEditVal]  = useState("");
  const [saved, setSaved]      = useState(null);
  const [barKpi, setBarKpi]    = useState("plf_percent");
  const [trendKpi, setTrendKpi]= useState("plf_percent");
  const [fullScreen, setFullScreen] = useState(false);
  const editRef = useRef();

  const col = PLANT_COLORS[plant];
  const periodLabel = viewMode==="monthly"
    ? `${MONTHS_SHORT[selMonth-1]} ${selYear}`
    : `${QUARTERS[selQtr].name} (${QUARTERS[selQtr].label}) ${selYear}`;

  const tableData = useMemo(() => KPI_CONFIG.map(k => {
    const tKey = `${plant}|${k.key}|${selMonth}|${selYear}`;
    const target = viewMode==="monthly"
      ? (targets[tKey]??k.target)
      : (() => {
          const ms=QUARTERS[selQtr].months;
          return ms.map(m=>targets[`${plant}|${k.key}|${m}|${selYear}`]??k.target).reduce((a,b)=>a+b,0)/ms.length;
        })();
    const achieved = viewMode==="monthly"
      ? queryMonth(plant,k.key,selMonth,selYear)
      : queryQuarter(plant,k.key,selQtr,selYear);
    const variance = achieved!==null&&target!=null ? achieved-target : null;
    const isGood = achieved!==null&&target!=null
      ? (k.lowerBetter ? achieved<=target : achieved>=target) : null;
    return {...k,target,achieved,variance,isGood};
  }), [plant,viewMode,selMonth,selYear,selQtr,targets]);

  const stats = useMemo(() => {
    const withData = tableData.filter(d=>d.achieved!==null);
    const met = withData.filter(d=>d.isGood===true).length;
    return {total:tableData.length,withData:withData.length,met,rate:withData.length?Math.round(met/withData.length*100):0};
  }, [tableData]);

  const highlightsData = useMemo(() => {
    const rolling12 = getRolling12Months(selYear,selMonth);
    const monthlyBest = {};
    KPI_CONFIG.forEach(k => {
      let best=null, bestDate=null;
      rolling12.forEach(({month,year}) => {
        const val=queryMonth(plant,k.key,month,year);
        if(val===null) return;
        const tKey=`${plant}|${k.key}|${month}|${year}`;
        const target=targets[tKey]??k.target;
        const isBetter=k.lowerBetter?(best===null||val<best.value):(best===null||val>best.value);
        if(isBetter){best={value:val,target,met:k.lowerBetter?val<=target:val>=target};bestDate=`${MONTHS_SHORT[month-1]} ${year}`;}
      });
      if(best) monthlyBest[k.key]={...best,date:bestDate,kpi:k};
    });
    const yearlyBest = {};
    KPI_CONFIG.forEach(k => {
      const allRows=[...queryRange(plant,k.key,"2025-01-01","2025-12-31"),...queryRange(plant,k.key,"2026-01-01","2026-12-31")];
      if(!allRows.length) return;
      let best=null,bestDate=null;
      allRows.forEach(r => {
        const isBetter=k.lowerBetter?(best===null||r.kpi_value<best.value):(best===null||r.kpi_value>best.value);
        if(isBetter){
          const d=new Date(r.report_date),m=d.getMonth()+1,y=d.getFullYear();
          const target=targets[`${plant}|${k.key}|${m}|${y}`]??k.target;
          best={value:r.kpi_value,target,met:k.lowerBetter?r.kpi_value<=target:r.kpi_value>=target};
          bestDate=r.report_date;
        }
      });
      if(best) yearlyBest[k.key]={...best,date:bestDate,kpi:k};
    });
    return {monthlyBest,yearlyBest};
  }, [plant,selMonth,selYear,targets]);

  const mkChartData = (kpiKey) => {
    const kCfg=KPI_CONFIG.find(k=>k.key===kpiKey);
    if(viewMode==="monthly") {
      return getRolling12Months(selYear,selMonth).map(({month,year,label}) => {
        const achieved=queryMonth(plant,kpiKey,month,year);
        const target=targets[`${plant}|${kpiKey}|${month}|${year}`]??kCfg?.target??0;
        return {label,target:parseFloat(target.toFixed(3)),achieved:achieved!==null?parseFloat(achieved.toFixed(3)):null};
      });
    } else {
      return getRolling4Quarters(selYear,selQtr).map(({quarter,year,label}) => {
        const achieved=queryQuarter(plant,kpiKey,quarter,year);
        const ms=QUARTERS[quarter].months;
        const target=ms.map(m=>targets[`${plant}|${kpiKey}|${m}|${year}`]??kCfg?.target??0).reduce((a,b)=>a+b,0)/ms.length;
        return {label,target:parseFloat(target.toFixed(3)),achieved:achieved!==null?parseFloat(achieved.toFixed(3)):null};
      });
    }
  };

  const barChartData = useMemo(()=>mkChartData(barKpi),[plant,viewMode,selMonth,selYear,selQtr,barKpi,targets]);
  const trendChartData = useMemo(()=>mkChartData(trendKpi),[plant,viewMode,selMonth,selYear,selQtr,trendKpi,targets]);

  const commitEdit = () => {
    if(!editCell) return;
    const v=parseFloat(editVal);
    if(isNaN(v)){setEditCell(null);return;}
    if(viewMode==="quarterly") {
      const ms=QUARTERS[selQtr].months, parts=editCell.split("|");
      setTargets(prev=>{const n={...prev};ms.forEach(m=>{n[`${parts[0]}|${parts[1]}|${m}|${parts[3]}`]=v;});return n;});
    } else {
      setTargets(prev=>({...prev,[editCell]:v}));
    }
    setSaved("Target saved ✓");
    setTimeout(()=>setSaved(null),2000);
    setEditCell(null);
  };

  const selStyle = {padding:"5px 8px",borderRadius:6,border:"1px solid #d1d5db",background:"#fff",fontSize:12,fontWeight:600,cursor:"pointer",color:"#374151"};
  const kpiOptions = KPI_CONFIG.map(k=>({value:k.key,label:k.label}));

  const PlantTabs = () => (
    <div style={{display:"flex",gap:3,marginBottom:12,background:"#e2e8f0",borderRadius:10,padding:3}}>
      {PLANTS.map(p=>{
        const active=plant===p,c=PLANT_COLORS[p];
        return <button key={p} onClick={()=>setPlant(p)} style={{
          flex:1,padding:"9px 0",border:"none",borderRadius:8,cursor:"pointer",
          background:active?"#fff":"transparent",color:active?c:"#64748b",
          fontWeight:active?800:500,fontSize:13,transition:"all .15s",
          boxShadow:active?"0 2px 8px rgba(0,0,0,.12)":"none",
          borderBottom:active?`3px solid ${c}`:"3px solid transparent",
        }}>{p}</button>;
      })}
    </div>
  );

  return (
    <div style={{fontFamily:"'Segoe UI',sans-serif",background:"#f1f5f9",minHeight:"100vh",padding:12}}>
      <style>{`
        @keyframes fadeIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
        .krow:hover{background:#eff6ff!important}.krow{transition:background .12s}
        input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none}
        .hl-card{transition:transform .2s,box-shadow .2s}.hl-card:hover{transform:translateY(-4px);box-shadow:0 12px 24px rgba(0,0,0,.15)!important}
      `}</style>

      {fullScreen && (
        <FullScreenKPICards
          tableData={tableData}
          plant={plant}
          periodLabel={periodLabel}
          stats={stats}
          onClose={()=>setFullScreen(false)}
        />
      )}

      {/* HEADER */}
      <div style={{
        background:"linear-gradient(135deg,#0f172a 0%,#1e293b 60%,#334155 100%)",
        borderRadius:12,padding:"12px 18px",marginBottom:12,
        boxShadow:"0 4px 16px rgba(0,0,0,.25)",
        display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8,
      }}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <div style={{
            width:40,height:40,borderRadius:10,
            background:"linear-gradient(135deg,#f97316,#ea580c)",
            display:"flex",alignItems:"center",justifyContent:"center",
            fontSize:20,boxShadow:"0 2px 10px rgba(249,115,22,.5)",
          }}>🎯</div>
          <div>
            <div style={{fontSize:16,fontWeight:800,color:"#fff",letterSpacing:.3}}>KPI Target vs Achievement</div>
            <div style={{fontSize:10,color:"#94a3b8"}}>JSL CPP · 264 MW · Jajpur — FY {selYear}</div>
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
          <div style={{background:"#1e293b",borderRadius:8,padding:3,display:"flex",gap:2}}>
            {["monthly","quarterly"].map(v=>(
              <button key={v} onClick={()=>setViewMode(v)} style={{
                padding:"5px 12px",border:"none",borderRadius:6,cursor:"pointer",
                background:viewMode===v?"#fff":"transparent",
                color:viewMode===v?(v==="monthly"?"#2563eb":"#ea580c"):"#94a3b8",
                fontWeight:viewMode===v?800:500,fontSize:11,transition:"all .15s",
                boxShadow:viewMode===v?"0 1px 4px rgba(0,0,0,.15)":"none",
              }}>{v==="monthly"?"📅 Monthly":"📊 Quarterly"}</button>
            ))}
          </div>
          {viewMode==="monthly"
            ? <select value={selMonth} onChange={e=>setMonth(+e.target.value)} style={selStyle}>
                {MONTHS_SHORT.map((m,i)=><option key={i} value={i+1}>{m}</option>)}
              </select>
            : <select value={selQtr} onChange={e=>setQtr(+e.target.value)} style={selStyle}>
                {Object.entries(QUARTERS).map(([q,d])=><option key={q} value={q}>{d.name} ({d.label})</option>)}
              </select>}
          <select value={selYear} onChange={e=>setYear(+e.target.value)} style={selStyle}>
            {[2024,2025,2026].map(y=><option key={y} value={y}>{y}</option>)}
          </select>
          <button onClick={()=>setFullScreen(true)} style={{
            background:"linear-gradient(135deg,#7c3aed,#6d28d9)",color:"#fff",
            border:"none",padding:"6px 12px",borderRadius:8,cursor:"pointer",
            fontWeight:700,fontSize:11,boxShadow:"0 2px 6px rgba(109,40,217,.4)",
          }}>⛶ Full Screen</button>
        </div>
      </div>

      {/* MAIN TABS */}
      <div style={{display:"flex",gap:3,marginBottom:12,background:"#e2e8f0",borderRadius:10,padding:3}}>
        {[{id:"performance",icon:"📊",label:"Performance"},{id:"highlights",icon:"⭐",label:"Highlights"}].map(t=>{
          const active=activeMainTab===t.id;
          return <button key={t.id} onClick={()=>setActiveMainTab(t.id)} style={{
            flex:1,padding:"9px 0",border:"none",borderRadius:8,cursor:"pointer",
            background:active?"#fff":"transparent",color:active?"#f97316":"#64748b",
            fontWeight:active?800:500,fontSize:13,transition:"all .15s",
            boxShadow:active?"0 2px 8px rgba(0,0,0,.12)":"none",
            borderBottom:active?"3px solid #f97316":"3px solid transparent",
          }}>{t.icon} {t.label}</button>;
        })}
      </div>

      {/* HIGHLIGHTS TAB */}
      {activeMainTab==="highlights" && (
        <div>
          <PlantTabs/>
          {[
            {title:"🏆 Monthly Best (Last 12 Months)",data:Object.values(highlightsData.monthlyBest)},
            {title:"🥇 Yearly Best (2025–2026)",data:Object.values(highlightsData.yearlyBest)},
          ].map(({title,data})=>(
            <div key={title} style={{marginBottom:16}}>
              <h3 style={{fontSize:14,fontWeight:800,color:"#1e293b",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
                {title}
              </h3>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:10}}>
                {data.map((item,i)=>(
                  <div key={i} className="hl-card" style={{
                    background:`linear-gradient(135deg,${item.kpi.color}15,${item.kpi.color}05)`,
                    borderRadius:10,padding:"14px 16px",
                    border:`2px solid ${item.met?"#4ade80":"#f87171"}40`,
                    boxShadow:"0 2px 8px rgba(0,0,0,.08)",
                  }}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                      <span style={{fontSize:28}}>{item.kpi.icon}</span>
                      <div style={{flex:1}}>
                        <div style={{fontSize:11,fontWeight:800,color:item.kpi.color}}>{item.kpi.label}</div>
                        <div style={{fontSize:9,color:"#6b7280"}}>{item.date}</div>
                      </div>
                    </div>
                    <div style={{fontSize:24,fontWeight:900,color:item.met?"#16a34a":"#dc2626",fontFamily:"monospace"}}>
                      {item.value.toFixed(3)}
                    </div>
                    <div style={{fontSize:10,color:"#6b7280",marginTop:2}}>
                      Target: {item.target.toFixed(3)} {item.kpi.unit}
                    </div>
                    <div style={{marginTop:6}}>
                      <span style={{
                        fontSize:9,padding:"3px 8px",borderRadius:99,fontWeight:700,
                        background:item.met?"#dcfce7":"#fee2e2",color:item.met?"#166534":"#991b1b",
                      }}>{item.met?"✓ Target Met":"✗ Missed"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PERFORMANCE TAB */}
      {activeMainTab==="performance" && (
        <div>
          <PlantTabs/>

          {/* Summary cards */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:12}}>
            {[
              {label:"Total KPIs",val:stats.total,sub:"tracked",color:"#3b82f6",bg:"#eff6ff",bc:"#bfdbfe"},
              {label:"Targets Met",val:stats.met,sub:`of ${stats.withData} with data`,color:"#16a34a",bg:"#f0fdf4",bc:"#bbf7d0"},
              {label:"Achievement",val:stats.rate+"%",sub:"success rate",color:"#ea580c",bg:"#fff7ed",bc:"#fed7aa"},
              {label:"Period",val:periodLabel,sub:viewMode==="monthly"?"Monthly View":"Quarterly View",color:"#7c3aed",bg:"#f5f3ff",bc:"#ddd6fe"},
            ].map((c,i)=>(
              <div key={i} style={{background:c.bg,borderRadius:10,padding:"12px 16px",border:`2px solid ${c.bc}`,boxShadow:"0 1px 4px rgba(0,0,0,.06)"}}>
                <div style={{fontSize:10,fontWeight:700,color:c.color,textTransform:"uppercase",marginBottom:4}}>{c.label}</div>
                <div style={{fontSize:22,fontWeight:800,color:c.color}}>{c.val}</div>
                <div style={{fontSize:10,color:"#6b7280",marginTop:2}}>{c.sub}</div>
              </div>
            ))}
          </div>

          {/* KPI Table */}
          <div style={{background:"#fff",borderRadius:12,marginBottom:12,border:"1px solid #e2e8f0",overflow:"hidden",boxShadow:"0 2px 8px rgba(0,0,0,.06)"}}>
            <div style={{
              display:"flex",alignItems:"center",justifyContent:"space-between",
              padding:"10px 16px",
              background:"linear-gradient(90deg,#f8fafc,#fff7ed,#f8fafc)",
              borderBottom:"2px solid #e2e8f0",
            }}>
              <span style={{fontWeight:800,fontSize:13,color:"#1e293b",display:"flex",alignItems:"center",gap:6}}>
                <span style={{color:col}}>■</span> {plant} · {periodLabel}
              </span>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                {saved && <span style={{fontSize:11,color:"#16a34a",fontWeight:700,background:"#f0fdf4",padding:"3px 8px",borderRadius:6,border:"1px solid #bbf7d0",animation:"fadeIn .2s"}}>{saved}</span>}
                {canEdit && <span style={{fontSize:10,color:"#6b7280",background:"#f1f5f9",padding:"3px 8px",borderRadius:6}}>✎ Click target to edit</span>}
                <button onClick={()=>setFullScreen(true)} style={{
                  background:"linear-gradient(135deg,#7c3aed,#6d28d9)",color:"#fff",
                  border:"none",padding:"5px 10px",borderRadius:7,cursor:"pointer",
                  fontWeight:700,fontSize:10,display:"flex",alignItems:"center",gap:4,
                }}>⛶ Full Screen</button>
              </div>
            </div>
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
                <thead>
                  <tr style={{background:"#1e293b",color:"#fff"}}>
                    {["#","KPI Parameter","Unit",viewMode==="monthly"?"Target (editable)":"Avg Target","Achieved (avg)","Variance"].map((h,i)=>(
                      <th key={i} style={{
                        padding:"10px 12px",textAlign:i<=1?"left":"center",
                        fontWeight:700,fontSize:10,textTransform:"uppercase",letterSpacing:.4,whiteSpace:"nowrap",
                        color:i===2?"#fbbf24":i===3?"#38bdf8":"#e2e8f0",
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tableData.map((row,i)=>{
                    const tKey=`${plant}|${row.key}|${selMonth}|${selYear}`;
                    const editKey=viewMode==="quarterly"?`${plant}|${row.key}|${QUARTERS[selQtr].months[0]}|${selYear}`:tKey;
                    const editing=editCell===editKey;
                    const targetDisplay=viewMode==="monthly"
                      ?(targets[tKey]??row.target)
                      :QUARTERS[selQtr].months.map(m=>targets[`${plant}|${row.key}|${m}|${selYear}`]??row.target).reduce((a,b)=>a+b,0)/QUARTERS[selQtr].months.length;

                    return (
                      <tr key={row.key} className="krow" style={{background:i%2===0?"#fff":"#f8fafc",borderBottom:"1px solid #f1f5f9"}}>
                        <td style={{padding:"9px 12px",color:"#94a3b8",fontWeight:600}}>{i+1}</td>
                        <td style={{padding:"9px 12px"}}>
                          <div style={{display:"flex",alignItems:"center",gap:7}}>
                            <span style={{fontSize:18}}>{row.icon}</span>
                            <span style={{fontWeight:700,color:"#1e293b"}}>{row.label}</span>
                          </div>
                        </td>
                        <td style={{padding:"9px 12px",textAlign:"center",color:"#6b7280",fontWeight:600,fontFamily:"monospace"}}>{row.unit}</td>
                        <td style={{padding:"9px 12px",textAlign:"center"}}>
                          {editing ? (
                            <input ref={editRef} type="number" step="0.001" value={editVal}
                              onChange={e=>setEditVal(e.target.value)}
                              onBlur={commitEdit}
                              onKeyDown={e=>{if(e.key==="Enter")commitEdit();if(e.key==="Escape")setEditCell(null);}}
                              style={{width:80,padding:"3px 6px",borderRadius:5,border:"2px solid #f97316",textAlign:"center",fontSize:12,fontWeight:700,fontFamily:"monospace",outline:"none",background:"#fff7ed"}}
                            />
                          ) : (
                            <span onClick={canEdit?()=>{setEditCell(editKey);setEditVal(targetDisplay);setTimeout(()=>editRef.current?.focus(),50);}:undefined}
                              style={{
                                fontFamily:"monospace",fontWeight:700,color:"#b45309",
                                cursor:canEdit?"pointer":"default",padding:"3px 8px",borderRadius:5,
                                border:canEdit?"1px dashed #fcd34d":"1px solid transparent",
                                background:canEdit?"#fefce8":"transparent",transition:"all .1s",display:"inline-block",
                              }}
                              title={canEdit?"Click to edit target":""}
                            >
                              {targetDisplay.toFixed(3)}{canEdit&&<span style={{fontSize:9,color:"#f59e0b",marginLeft:3}}>✎</span>}
                            </span>
                          )}
                        </td>
                        <td style={{padding:"9px 12px",textAlign:"center",fontFamily:"monospace",fontWeight:800,fontSize:13,color:row.achieved!==null?(row.isGood?"#16a34a":"#dc2626"):"#94a3b8"}}>
                          {row.achieved!==null?row.achieved.toFixed(3):"—"}
                        </td>
                        <td style={{padding:"9px 12px",textAlign:"center"}}>
                          <Variance val={row.variance} lowerBetter={row.lowerBetter}/>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Charts */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            {[
              {title:`📊 Target vs Achieved (Rolling ${viewMode==="monthly"?"12M":"4Q"})`,kpi:barKpi,setKpi:setBarKpi,data:barChartData,type:"bar"},
              {title:`📈 Trend (Rolling ${viewMode==="monthly"?"12M":"4Q"})`,kpi:trendKpi,setKpi:setTrendKpi,data:trendChartData,type:"line"},
            ].map(({title,kpi,setKpi,data,type})=>(
              <div key={type} style={{background:"#fff",borderRadius:12,padding:"14px 16px",border:"1px solid #e2e8f0",boxShadow:"0 2px 8px rgba(0,0,0,.06)"}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
                  <span style={{fontSize:12,fontWeight:800,color:"#1e293b"}}>{title}</span>
                  <select value={kpi} onChange={e=>setKpi(e.target.value)} style={{...selStyle,maxWidth:160}}>
                    {kpiOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <ResponsiveContainer width="100%" height={240}>
                  {type==="bar" ? (
                    <BarChart data={data} margin={{top:4,right:8,left:0,bottom:0}}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false}/>
                      <XAxis dataKey="label" tick={{fontSize:10,fill:"#6b7280"}}/>
                      <YAxis tick={{fontSize:10,fill:"#6b7280"}} width={50}/>
                      <Tooltip content={<ChartTip/>}/>
                      <Legend wrapperStyle={{fontSize:11}}/>
                      <Bar dataKey="target" fill="#fb923c" name="Target" radius={[3,3,0,0]} opacity={0.85}/>
                      <Bar dataKey="achieved" fill={col} name="Achieved" radius={[3,3,0,0]}/>
                    </BarChart>
                  ) : (
                    <LineChart data={data} margin={{top:4,right:8,left:0,bottom:0}}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                      <XAxis dataKey="label" tick={{fontSize:10,fill:"#6b7280"}}/>
                      <YAxis tick={{fontSize:10,fill:"#6b7280"}} width={50}/>
                      <Tooltip content={<ChartTip/>}/>
                      <Legend wrapperStyle={{fontSize:11}}/>
                      <Line type="monotone" dataKey="target" stroke="#fb923c" strokeWidth={2} dot={{r:4,fill:"#fb923c"}} name="Target" strokeDasharray="5 3"/>
                      <Line type="monotone" dataKey="achieved" stroke={col} strokeWidth={2.5} dot={{r:4,fill:col}} name="Achieved" connectNulls={false}/>
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{marginTop:10,padding:"6px 12px",background:"#fff",borderRadius:8,border:"1px solid #e2e8f0",display:"flex",justifyContent:"space-between",alignItems:"center",fontSize:10,color:"#94a3b8"}}>
        <span>📊 Charts show rolling last {viewMode==="monthly"?"12 months":"4 quarters"} · Green = target met · Red = missed</span>
        <span>Achieved = avg of daily records in period · Target = user-defined or default</span>
      </div>
    </div>
  );
}