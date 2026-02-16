import React, { useState, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  useLocation,
} from "react-router-dom";
import {
  Home,
  Zap,
  Truck,
  Wrench,
  LineChart,
  Droplets,
  FlaskConical,
  FileText,
  GitBranch,
  Settings,
  RotateCcw,
  CalendarClock,
  SlidersHorizontal,
  UserCog,
  ChevronDown,
  BarChart3,
  FileSpreadsheet,
  Mail,
} from "lucide-react";

/* ================= PAGES ================= */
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
import AdminTotalizerConfigPage from "./pages/AdminTotalizerConfigPage";
import KPIOffsetManagementPage from "./pages/KPIOffsetManagementPage";
import InceptionOffsetManager from "./pages/InceptionOffsetManager";
import DMWaterPage from './pages/DMWaterPage';
import DMPlantReport from './pages/DMPlantReport';
import KPITargetsPage from './pages/kpitargets';
import KPIRawPage from './pages/kpirawdata';
import IslandPage from './pages/Island';

/* ================= JWT ================= */
function decodeJWT(token) {
  try {
    return JSON.parse(atob(token.split(".")[1]));
  } catch {
    return null;
  }
}

/* ================= APP ================= */
export default function App() {
  const [authHeader, setAuthHeader] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem("authToken");
    if (saved) setAuthHeader(`Bearer ${saved}`);
  }, []);

  const handleLogin = (token) => {
    localStorage.setItem("authToken", token.replace("Bearer ", ""));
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

/* ================= LAYOUT ================= */
function Layout({ authHeader, onLogout }) {
  const decoded = decodeJWT(authHeader.replace("Bearer ", ""));
  const username = decoded?.sub || "User";
  const roleId = decoded?.role_id;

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
        {/* TOP BAR - SLIM */}
        <div className="h-12 flex items-center justify-between px-6 relative">
          {/* Animated Background Pattern */}
          <div className="absolute inset-0 opacity-5">
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: `radial-gradient(circle at 2px 2px, rgba(249, 115, 22, 0.3) 1px, transparent 0)`,
                backgroundSize: "30px 30px",
              }}
            ></div>
          </div>

          {/* Logo Section - Compact */}
          <div className="flex items-center gap-3 relative z-10">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-slate-800 to-slate-700 rounded-lg border border-slate-600/50 shadow-lg">
              <img
                src="/jsl-logo.png"
                alt="JSL Logo"
                className="h-7 brightness-125 drop-shadow-lg"
              />
              <div className="h-6 w-px bg-slate-600"></div>
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Jindal Stainless
                </div>
                <div className="text-[9px] font-semibold text-orange-500">
                  Captive Power Plant
                </div>
              </div>
            </div>
          </div>

          {/* Center Title - Simplified */}
          <div className="absolute left-1/2 -translate-x-1/2 hidden lg:block">
            <h1 className="text-2xl font-black bg-gradient-to-r from-orange-500 via-orange-400 to-orange-500 bg-clip-text text-transparent tracking-tight">
              CAPTIVE POWER PLANT | PIMS
            </h1>
          </div>

          {/* User Menu */}
          <div className="relative z-10">
            <UserMenu username={username} onLogout={onLogout} />
          </div>
        </div>

        {/* Glowing Orange Line - Thinner */}
        <div className="h-0.5 bg-gradient-to-r from-transparent via-orange-500 to-transparent animate-glow-pulse"></div>

        {/* ================= NAV BAR - SLIM ================= */}
        <nav className="bg-slate-800/90 backdrop-blur-md border-b border-slate-700/30">
          <div className="flex items-center justify-center h-9 gap-1 px-6">
            <NavItem to="/charts" label="Home" Icon={Home} />

            <DropdownMenu
              label="125 MW"
              Icon={Zap}
              items={[
                { to: "/TotalizerEntry", label: "Daily Data Entry", Icon: BarChart3 },
                { to: "/fuel-unloading", label: "Fuel Unloading", Icon: Truck },
                { to: "/shutdowns", label: "Shutdown Log", Icon: Wrench },
                { to: "/reports", label: "Report/Trend", Icon: LineChart },
                { to: "/kpi-targets", label: "KPI Targets", Icon: LineChart },
                { to: "/KPIRawPage", label: "KPI Raw Data", Icon: FileSpreadsheet },
                { to: "/islanding-log", label: "Islanding Log", Icon: Zap },
              ]}
            />

            {dmRoles.includes(roleId) && (
              <DropdownMenu
                label="DM Plant"
                Icon={Droplets}
                items={[
                  { to: "/dm-plant", label: "DM Data Entry", Icon: BarChart3 },
                  { to: "/dm-water", label: "DM Water", Icon: BarChart3 },
                  { to: "/dm-report", label: "DM Report", Icon: BarChart3 },
                  { to: "/dm-chemical-stock", label: "Chemical Stock", Icon: FlaskConical },
                ]}
              />
            )}

            <NavItem to="/DesignDataPage" label="Design Data" Icon={FileText} />
            <NavItem to="/LogicDiagramPage" label="Logic Diagrams" Icon={GitBranch} />

            <DropdownMenu
              label="Settings"
              Icon={Settings}
              items={[
                { to: "/totalizerreset", label: "Totalizer Reset", Icon: RotateCcw },
                { to: "/inception_offsets", label: "Inception Offsets", Icon: CalendarClock },
                { to: "/kpi_offsets", label: "KPI Offsets", Icon: SlidersHorizontal },
              ]}
            />

            {username === "admin" && (
              <NavItem to="/admin" label="Admin Panel" Icon={UserCog} />
            )}
          </div>
        </nav>
      </header>

      {/* ================= CONTENT ================= */}
      <main className="flex-1 pt-[85px] pb-1 bg-white">
        <Routes>
          <Route path="/" element={<Navigate to="/charts" />} />
          <Route path="/charts" element={<KpiChartsPage auth={authHeader} />} />
          <Route path="/TotalizerEntry" element={<TotalizerEntry auth={authHeader} />} />
          <Route path="/fuel-unloading" element={<FuelUnloadingPage auth={authHeader} />} />
          <Route path="/shutdowns" element={<PlantShutdownPage auth={authHeader} />} />
          <Route path="/reports" element={<Reports auth={authHeader} />} />
          <Route path="/dm-plant" element={<DMPlantPage auth={authHeader} />} />
          <Route path="/dm-chemical-stock" element={<ChemicalStockPage auth={authHeader} />} />
          <Route path="/DesignDataPage" element={<DesignDataPage auth={authHeader} />} />
          <Route path="/LogicDiagramPage" element={<LogicDiagramPage auth={authHeader} />} />
          <Route path="/totalizerreset" element={<AdminTotalizerConfigPage auth={authHeader} />} />
          <Route path="/inception_offsets" element={<InceptionOffsetManager auth={authHeader} />} />
          <Route path="/kpi_offsets" element={<KPIOffsetManagementPage auth={authHeader} />} />
          <Route path="/admin" element={<AdminPanel auth={authHeader} />} />
          <Route path="/dm-water" element={<DMWaterPage auth={authHeader} />} />
          <Route path="/dm-report" element={<DMPlantReport auth={authHeader} />} />
          <Route path="/kpi-targets" element={<KPITargetsPage auth={authHeader} />} />
          <Route path="/KPIRawPage" element={<KPIRawPage auth={authHeader} />} />
          <Route path="/islanding-log" element={<IslandPage auth={authHeader} />} />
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
          
        </div>
      </footer>

      <FloatingMessageBox auth={authHeader} />
    </div>
  );
}

/* ================= NAV ITEM - SLIM ================= */
function NavItem({ to, label, Icon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `group relative flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-300
        ${
          isActive
            ? "bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-lg shadow-orange-500/30"
            : "text-slate-300 hover:text-white hover:bg-slate-700/50"
        }`
      }
    >
      <Icon size={12} />
      <span>{label}</span>
      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></span>
    </NavLink>
  );
}

/* ================= DROPDOWN MENU - SLIM ================= */
function DropdownMenu({ label, Icon, items }) {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const timeoutRef = useRef(null);

  const isActive = items.some((item) => location.pathname === item.to);

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => setIsOpen(false), 200);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return (
    <div
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        className={`group flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all duration-300
        ${
          isActive
            ? "bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-lg shadow-orange-500/30"
            : "text-slate-300 hover:text-white hover:bg-slate-700/50"
        }`}
      >
        <Icon size={12} />
        <span>{label}</span>
        <ChevronDown
          size={12}
          className={`transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
        />
        {!isActive && (
          <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></span>
        )}
      </button>

      {isOpen && (
        <div
          className="absolute top-full left-0 mt-1 w-52 bg-slate-800 backdrop-blur-xl border border-slate-600 rounded-lg shadow-2xl overflow-hidden dropdown-menu z-50"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div className="py-1">
            {items.map((item, index) => (
              <NavLink
                key={index}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 text-[10px] font-semibold transition-all duration-200
                  ${
                    isActive
                      ? "bg-gradient-to-r from-orange-600/30 to-orange-500/20 text-orange-400 border-l-2 border-orange-500"
                      : "text-slate-300 hover:text-white hover:bg-slate-700 border-l-2 border-transparent"
                  }`
                }
                onClick={() => setIsOpen(false)}
              >
                <item.Icon size={12} />
                <span className="uppercase tracking-wide">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}