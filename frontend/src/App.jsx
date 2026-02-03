import React, { useState, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  useLocation,
} from "react-router-dom";

import Login from "./pages/Login";
import Reports from "./pages/Reports";
import PlantShutdownPage from "./pages/PlantShutdownPage";
import KpiChartsPage from "./pages/KpiChartsPage";
import KpiRangeViewer from "./pages/KpiRangeViewer";
import AdminPanel from "./pages/AdminPanel";
import UserMenu from "./components/UserMenu";
import DesignDataPage from "./pages/DesignDataPage";
import LogicDiagramPage from "./pages/LogicDiagramPage";
import FloatingMessageBox from "./components/FloatingMessageBox";
import TotalizerEntry from "./pages/TotalizerEntry";
import FuelUnloadingPage from "./pages/FuelDashboard";
import DMPlantPage from "./pages/UniversalPIMSPage";
import ChemicalStockPage from "./pages/ChemicalStockPage";
import AdminTotalizerConfigPage from './pages/AdminTotalizerConfigPage';
import KPIOffsetManagementPage from './pages/KPIOffsetManagementPage';
import InceptionOffsetManager from './pages/InceptionOffsetManager';

/* ================= JWT DECODE ================= */
function decodeJWT(token) {
  try {
    const base64 = token.split(".")[1];
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

export default function App() {
  const [authHeader, setAuthHeader] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem("authToken");
    if (saved) setAuthHeader(`Bearer ${saved}`);
  }, []);

  const handleLogin = (token) => {
    const jwt = token.replace("Bearer ", "");
    localStorage.setItem("authToken", jwt);
    setAuthHeader(token);
  };

  const handleLogout = () => {
    localStorage.removeItem("authToken");
    setAuthHeader(null);
  };

  if (!authHeader) return <Login onLogin={handleLogin} />;

  return (
    <BrowserRouter>
      <Layout authHeader={authHeader} onLogout={handleLogout} />
    </BrowserRouter>
  );
}

/* ======================================================
   MAIN LAYOUT - DARK STYLISH THEME
====================================================== */

function Layout({ authHeader, onLogout }) {
  const decoded = decodeJWT(authHeader.replace("Bearer ", ""));
  const username = decoded?.sub || "User";
  const roleId = decoded?.role_id || null;

  const dmRoles = [1, 2, 3, 5, 7, 8];

  return (
    <div className="min-h-screen flex flex-col bg-slate-900">
      
      <style>{`
        @keyframes glow-pulse {
          0%, 100% { box-shadow: 0 0 20px rgba(249, 115, 22, 0.3); }
          50% { box-shadow: 0 0 30px rgba(249, 115, 22, 0.5); }
        }
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-glow-pulse { animation: glow-pulse 3s ease-in-out infinite; }
        .dropdown-menu { animation: slide-down 0.2s ease-out; }
      `}</style>

      {/* ================= HEADER ================= */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-slate-900/95 backdrop-blur-xl border-b border-slate-700/50 shadow-2xl">
        
        {/* TOP BAR */}
        <div className="h-16 flex items-center justify-between px-6 relative">
          
          {/* Animated Background Pattern */}
          <div className="absolute inset-0 opacity-5">
            <div className="absolute inset-0" style={{
              backgroundImage: `radial-gradient(circle at 2px 2px, rgba(249, 115, 22, 0.3) 1px, transparent 0)`,
              backgroundSize: '30px 30px'
            }}></div>
          </div>

          {/* Logo Section */}
          <div className="flex items-center gap-4 relative z-10">
            <div className="flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-slate-800 to-slate-700 rounded-lg border border-slate-600/50 shadow-lg">
              <img src="/jsl-logo.png" alt="JSL Logo" className="h-10 brightness-125 drop-shadow-lg" />
              <div className="h-8 w-px bg-slate-600"></div>
              <div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Jindal Stainless</div>
                <div className="text-[10px] font-semibold text-orange-500">Captive Power Plant</div>
              </div>
            </div>
          </div>

          {/* Center Title */}
          <div className="absolute left-1/2 -translate-x-1/2 hidden xl:block">
            <div className="flex items-center gap-4">
              <div className="text-center">
                <h1 className="text-3xl font-black bg-gradient-to-r from-orange-500 via-orange-400 to-orange-500 bg-clip-text text-transparent tracking-tight">
                  CAPTIVE POWER PLANT
                </h1>
                <div className="flex items-center justify-center gap-2 mt-1">
                  <div className="h-px w-8 bg-gradient-to-r from-transparent to-orange-500"></div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                    PIMS • 2×125 MW + 14 MW
                  </p>
                  <div className="h-px w-8 bg-gradient-to-l from-transparent to-orange-500"></div>
                </div>
              </div>
            </div>
          </div>

          {/* User Menu */}
          <div className="relative z-10">
            <UserMenu username={username} onLogout={onLogout} />
          </div>
        </div>

        {/* Glowing Orange Line */}
        <div className="h-1 bg-gradient-to-r from-transparent via-orange-500 to-transparent animate-glow-pulse"></div>

        {/* ================= NAV BAR ================= */}
        <nav className="bg-slate-800/90 backdrop-blur-md border-b border-slate-700/30">
          <div className="max-w-7xl mx-auto flex items-center h-12 gap-1 px-6">

            {/* ===== HOME (KPI CHARTS) ===== */}
            <NavItem to="/charts" label="Home" icon="🏠" />

            {/* ===== 125 MW DROPDOWN ===== */}
            <DropdownMenu 
              label="125 MW" 
              icon="⚡"
              items={[
                { to: "/TotalizerEntry", label: "Daily Data Entry", icon: "📊" },
                { to: "/fuel-unloading", label: "Fuel Unloading", icon: "🚚" },
                { to: "/shutdowns", label: "Shutdown Log", icon: "🔧" },
                { to: "/reports", label: "Report/Trend", icon: "📈" },
              ]}
            />

            {/* ===== DM PLANT DROPDOWN ===== */}
            {dmRoles.includes(roleId) && (
              <DropdownMenu 
                label="DM Plant" 
                icon="💧"
                items={[
                  { to: "/dm-plant", label: "DM Data Entry", icon: "📝" },
                  { to: "/dm-chemical-stock", label: "Chemical Stock", icon: "🧪" },
                ]}
              />
            )}

            <NavItem to="/DesignDataPage" label="Design Data" icon="📐" />
            <NavItem to="/LogicDiagramPage" label="Logic Diagrams" icon="🔀" />

            {/* ===== SETTINGS DROPDOWN ===== */}
            <DropdownMenu 
              label="Settings" 
              icon="⚙️"
              items={[
                { to: "/totalizerreset", label: "Totalizer Reset", icon: "🔄" },
                { to: "/inception_offsets", label: "Inception Offsets", icon: "📅" },
                { to: "/kpi_offsets", label: "KPI Offsets", icon: "📊" },
              ]}
            />

            {username === "admin" && <NavItem to="/admin" label="Admin Panel" icon="👤" />}

          </div>
        </nav>
      </header>

      {/* ================= CONTENT ================= */}
      <main className="flex-1 pt-[113px] pb-1 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
        <Routes>
          <Route path="/" element={<Navigate to="/charts" />} />
          <Route path="/TotalizerEntry" element={<TotalizerEntry auth={authHeader} />} />
          <Route path="/fuel-unloading" element={<FuelUnloadingPage auth={authHeader} />} />
          <Route path="/reports" element={<Reports auth={authHeader} />} />
          <Route path="/shutdowns" element={<PlantShutdownPage auth={authHeader} />} />
          <Route path="/dm-plant" element={<DMPlantPage auth={authHeader} />} />
          <Route path="/dm-chemical-stock" element={<ChemicalStockPage auth={authHeader} />} />
          <Route path="/charts" element={<KpiChartsPage auth={authHeader} />} />
          <Route path="/kpi-data" element={<KpiRangeViewer auth={authHeader} />} />
          <Route path="/DesignDataPage" element={<DesignDataPage auth={authHeader} />} />
          <Route path="/LogicDiagramPage" element={<LogicDiagramPage auth={authHeader} />} />
          <Route path="/totalizerreset" element={<AdminTotalizerConfigPage auth={authHeader} />} />
          <Route path="/inception_offsets" element={<InceptionOffsetManager auth={authHeader} />} />
          <Route path="/kpi_offsets" element={<KPIOffsetManagementPage auth={authHeader} />} />
          <Route path="/admin" element={<AdminPanel auth={authHeader} />} />
        </Routes>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="bg-slate-800/90 backdrop-blur-md border-t border-slate-700/50 py-3">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-400 font-medium">
              © {new Date().getFullYear()} Jindal Stainless Ltd.
            </span>
            <div className="h-4 w-px bg-slate-600"></div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-lg shadow-green-500/50"></div>
              <span className="text-xs text-green-400 font-bold">System Online</span>
            </div>
          </div>
          <a 
            href="mailto:cppsupport@jsl.com" 
            className="text-xs font-bold text-orange-500 hover:text-orange-400 transition-colors flex items-center gap-2"
          >
            <span>📧</span>
            Contact Support
          </a>
        </div>
      </footer>

      <FloatingMessageBox auth={authHeader} />
    </div>
  );
}

/* ================= NAV ITEM COMPONENT ================= */
function NavItem({ to, label, icon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `group relative flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all duration-300
        ${isActive 
          ? "bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-lg shadow-orange-500/30" 
          : "text-slate-300 hover:text-white hover:bg-slate-700/50"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="text-sm">{icon}</span>
          <span>{label}</span>
          {!isActive && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></span>
          )}
        </>
      )}
    </NavLink>
  );
}

/* ================= DROPDOWN MENU COMPONENT - FIXED ================= */
function DropdownMenu({ label, icon, items }) {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const timeoutRef = useRef(null);
  
  const isActive = items.some(item => location.pathname === item.to);

  const handleMouseEnter = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 200);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <div 
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        className={`group flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all duration-300
        ${isActive 
          ? "bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-lg shadow-orange-500/30" 
          : "text-slate-300 hover:text-white hover:bg-slate-700/50"
        }`}
      >
        <span className="text-sm">{icon}</span>
        <span>{label}</span>
        <svg 
          className={`w-3 h-3 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
        {!isActive && (
          <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></span>
        )}
      </button>

      {isOpen && (
        <div 
          className="absolute top-full left-0 mt-1 w-56 bg-slate-800 backdrop-blur-xl border border-slate-600 rounded-lg shadow-2xl overflow-hidden dropdown-menu z-50"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div className="py-1">
            {items.map((item, index) => (
              <NavLink
                key={index}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 text-xs font-semibold transition-all duration-200
                  ${isActive 
                    ? "bg-gradient-to-r from-orange-600/30 to-orange-500/20 text-orange-400 border-l-2 border-orange-500" 
                    : "text-slate-300 hover:text-white hover:bg-slate-700 border-l-2 border-transparent"
                  }`
                }
                onClick={() => setIsOpen(false)}
              >
                <span className="text-base">{item.icon}</span>
                <span className="uppercase tracking-wide">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}