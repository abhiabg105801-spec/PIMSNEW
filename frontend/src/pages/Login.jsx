import React, { useState, useEffect } from "react";
import { 
  EyeIcon, 
  EyeSlashIcon, 
  ShieldCheckIcon,
  ArrowRightIcon,
  BoltIcon
} from "@heroicons/react/24/outline";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("http://localhost:8080/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        throw new Error("Invalid credentials");
      }

      const data = await response.json();
      onLogin(`Bearer ${data.access_token}`);
    } catch (err) {
      setError("Invalid credentials. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden">
      
      {/* Background Image with Overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        {/* Power Plant Illustration */}
        <div className="absolute inset-0 opacity-30">
          <svg 
            className="w-full h-full" 
            viewBox="0 0 1400 900" 
            preserveAspectRatio="xMidYMid slice"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="smoke1" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" style={{ stopColor: '#fff', stopOpacity: 0 }} />
                <stop offset="50%" style={{ stopColor: '#fff', stopOpacity: 0.3 }} />
                <stop offset="100%" style={{ stopColor: '#fff', stopOpacity: 0 }} />
              </linearGradient>
              <linearGradient id="glow" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" style={{ stopColor: '#ff6f00', stopOpacity: 0.6 }} />
                <stop offset="50%" style={{ stopColor: '#ff8f00', stopOpacity: 0.8 }} />
                <stop offset="100%" style={{ stopColor: '#ff6f00', stopOpacity: 0.6 }} />
              </linearGradient>
            </defs>

            {/* Ground */}
            <rect x="0" y="750" width="1400" height="150" fill="#1e293b" opacity="0.8" />
            <line x1="0" y1="750" x2="1400" y2="750" stroke="url(#glow)" strokeWidth="2" />

            {/* Main Building - Turbine House */}
            <rect x="300" y="550" width="350" height="200" fill="#334155" stroke="#475569" strokeWidth="3" />
            <rect x="320" y="570" width="310" height="160" fill="none" stroke="#64748b" strokeWidth="1" opacity="0.5" />
            
            {/* Windows on turbine house */}
            {[...Array(6)].map((_, i) => (
              <g key={i}>
                <rect x={340 + i * 50} y="590" width="30" height="40" fill="#fbbf24" opacity="0.6" stroke="#f59e0b" strokeWidth="1">
                  <animate attributeName="opacity" values="0.6;0.9;0.6" dur={`${2 + i * 0.3}s`} repeatCount="indefinite" />
                </rect>
                <rect x={340 + i * 50} y="650" width="30" height="40" fill="#fbbf24" opacity="0.4" stroke="#f59e0b" strokeWidth="1">
                  <animate attributeName="opacity" values="0.4;0.7;0.4" dur={`${2.5 + i * 0.3}s`} repeatCount="indefinite" />
                </rect>
              </g>
            ))}

            {/* Boiler House */}
            <rect x="670" y="450" width="250" height="300" fill="#334155" stroke="#475569" strokeWidth="3" />
            <rect x="690" y="470" width="210" height="260" fill="none" stroke="#64748b" strokeWidth="1" opacity="0.5" />
            
            {/* Boiler Details */}
            <circle cx="795" cy="580" r="60" fill="none" stroke="#f59e0b" strokeWidth="3" opacity="0.7">
              <animate attributeName="opacity" values="0.7;1;0.7" dur="3s" repeatCount="indefinite" />
            </circle>
            <circle cx="795" cy="580" r="45" fill="none" stroke="#fbbf24" strokeWidth="2" opacity="0.5" />

            {/* Chimney Stack 1 */}
            <rect x="150" y="250" width="80" height="500" fill="#334155" stroke="#475569" strokeWidth="3" />
            <rect x="160" y="260" width="60" height="480" fill="none" stroke="#64748b" strokeWidth="1" opacity="0.5" />
            <rect x="140" y="230" width="100" height="30" fill="#475569" stroke="#64748b" strokeWidth="2" />
            
            {/* Chimney Stack 2 */}
            <rect x="950" y="300" width="70" height="450" fill="#334155" stroke="#475569" strokeWidth="3" />
            <rect x="960" y="310" width="50" height="430" fill="none" stroke="#64748b" strokeWidth="1" opacity="0.5" />
            <rect x="940" y="280" width="90" height="25" fill="#475569" stroke="#64748b" strokeWidth="2" />

            {/* Animated Smoke from Chimneys */}
            <g opacity="0.7">
              <ellipse cx="190" cy="200" rx="35" ry="50" fill="url(#smoke1)">
                <animate attributeName="cy" values="200;100;50" dur="8s" repeatCount="indefinite" />
                <animate attributeName="rx" values="35;50;60" dur="8s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.7;0.3;0" dur="8s" repeatCount="indefinite" />
              </ellipse>
              <ellipse cx="190" cy="220" rx="30" ry="45" fill="url(#smoke1)">
                <animate attributeName="cy" values="220;120;70" dur="9s" repeatCount="indefinite" />
                <animate attributeName="rx" values="30;45;55" dur="9s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.6;0.2;0" dur="9s" repeatCount="indefinite" />
              </ellipse>
            </g>

            <g opacity="0.7">
              <ellipse cx="985" cy="250" rx="30" ry="45" fill="url(#smoke1)">
                <animate attributeName="cy" values="250;150;80" dur="7s" repeatCount="indefinite" />
                <animate attributeName="rx" values="30;45;55" dur="7s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.7;0.3;0" dur="7s" repeatCount="indefinite" />
              </ellipse>
            </g>

            {/* Cooling Tower */}
            <path d="M 1050 550 Q 1050 480, 1100 420 Q 1150 480, 1150 550 Q 1150 620, 1100 680 Q 1050 620, 1050 550 Z" 
                  fill="#334155" stroke="#475569" strokeWidth="3" />
            <ellipse cx="1100" cy="420" rx="50" ry="15" fill="#475569" stroke="#64748b" strokeWidth="2" />
            <ellipse cx="1100" cy="680" rx="50" ry="15" fill="#1e293b" stroke="#475569" strokeWidth="2" />
            
            {/* Steam from Cooling Tower */}
            <g opacity="0.6">
              <ellipse cx="1100" cy="380" rx="40" ry="50" fill="url(#smoke1)">
                <animate attributeName="cy" values="380;280;200" dur="6s" repeatCount="indefinite" />
                <animate attributeName="rx" values="40;60;80" dur="6s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.6;0.3;0" dur="6s" repeatCount="indefinite" />
              </ellipse>
            </g>

            {/* Power Lines */}
            <line x1="100" y1="300" x2="50" y2="250" stroke="#fbbf24" strokeWidth="2" opacity="0.8" strokeDasharray="5,5">
              <animate attributeName="stroke-dashoffset" values="0;-10" dur="1s" repeatCount="indefinite" />
            </line>
            <line x1="100" y1="320" x2="50" y2="270" stroke="#fbbf24" strokeWidth="2" opacity="0.8" strokeDasharray="5,5">
              <animate attributeName="stroke-dashoffset" values="0;-10" dur="1.2s" repeatCount="indefinite" />
            </line>
            <line x1="100" y1="340" x2="50" y2="290" stroke="#fbbf24" strokeWidth="2" opacity="0.8" strokeDasharray="5,5">
              <animate attributeName="stroke-dashoffset" values="0;-10" dur="0.9s" repeatCount="indefinite" />
            </line>

            {/* Power Symbol */}
            <g transform="translate(30, 270)">
              <circle cx="0" cy="0" r="30" fill="none" stroke="#ff6f00" strokeWidth="3" opacity="0.8">
                <animate attributeName="opacity" values="0.8;1;0.8" dur="2s" repeatCount="indefinite" />
              </circle>
              <path d="M -10 -12 L 10 0 L -10 12 L -5 0 Z" fill="#ff6f00" opacity="0.9" />
            </g>

            {/* Coal Conveyor */}
            <rect x="200" y="720" width="450" height="25" fill="#475569" stroke="#64748b" strokeWidth="2" />
            <rect x="210" y="725" width="430" height="15" fill="none" stroke="#64748b" strokeWidth="1" opacity="0.5" />
            
            {/* Conveyor support structures */}
            <line x1="250" y1="720" x2="250" y2="750" stroke="#475569" strokeWidth="4" />
            <line x1="400" y1="720" x2="400" y2="750" stroke="#475569" strokeWidth="4" />
            <line x1="550" y1="720" x2="550" y2="750" stroke="#475569" strokeWidth="4" />

            {/* Transformer Station */}
            <rect x="1200" y="650" width="120" height="100" fill="#334155" stroke="#475569" strokeWidth="2" />
            <circle cx="1260" cy="700" r="20" fill="none" stroke="#fbbf24" strokeWidth="2" opacity="0.7">
              <animate attributeName="opacity" values="0.7;1;0.7" dur="1.5s" repeatCount="indefinite" />
            </circle>
          </svg>
        </div>

        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900/80 via-slate-900/60 to-slate-900/90"></div>
      </div>

      {/* Plant Info Banner - Top */}
      <div className="absolute top-0 left-0 right-0 z-10">
        <div className="bg-gradient-to-r from-slate-900/95 via-slate-800/95 to-slate-900/95 backdrop-blur-md border-b border-orange-500/30">
          <div className="max-w-6xl mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg flex items-center justify-center shadow-lg">
                    <BoltIcon className="w-7 h-7 text-white" />
                  </div>
                  <div>
                    <h1 className="text-xl font-black text-white tracking-tight">JSL CAPTIVE POWER PLANT</h1>
                    <p className="text-orange-400 text-sm font-bold">2×125 MW + 14 MW WHR • Total 264 MW</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 rounded-lg border border-slate-700">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-lg shadow-green-500/50"></div>
                <span className="text-green-400 text-xs font-bold tracking-wider">ONLINE</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Login Card */}
      <div className={`relative z-20 w-full max-w-sm transition-all duration-700 ${mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}>
        <div className="bg-white/95 backdrop-blur-xl rounded-xl shadow-2xl border border-white/30 overflow-hidden">
          
          {/* Card Header */}
          <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-4 text-center">
            <h2 className="text-white text-lg font-bold tracking-wide">PIMS LOGIN</h2>
            <p className="text-orange-100 text-xs font-medium mt-0.5">Plant Information Management System</p>
          </div>

          {/* Form */}
          <div className="px-6 py-6">
            <form onSubmit={handleLogin} className="space-y-4">
              
              {/* Username */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  User ID
                </label>
                <input
                  type="text"
                  placeholder="Enter user ID"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all outline-none font-medium text-sm"
                  required
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all outline-none font-medium pr-10 text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-orange-600 transition-colors"
                  >
                    {showPass ? <EyeSlashIcon className="h-5 w-5"/> : <EyeIcon className="h-5 w-5"/>}
                  </button>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-red-600 rounded-full animate-pulse"></div>
                  {error}
                </div>
              )}

              {/* Remember & Forgot */}
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center text-slate-700 cursor-pointer group">
                  <input type="checkbox" className="mr-1.5 w-3.5 h-3.5 accent-orange-600 rounded cursor-pointer" />
                  <span className="font-medium group-hover:text-orange-600 transition-colors">Remember</span>
                </label>
                <a href="#" className="font-bold text-orange-600 hover:text-orange-700 hover:underline transition-colors">
                  Forgot?
                </a>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold text-sm tracking-wider rounded-lg shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 active:scale-95 transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>AUTHENTICATING...</span>
                  </>
                ) : (
                  <>
                    <span>LOGIN</span>
                    <ArrowRightIcon className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Security */}
            <div className="mt-4 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-center gap-2 text-slate-600 text-xs">
                <ShieldCheckIcon className="w-4 h-4 text-green-600" />
                <span className="font-semibold">256-bit Encrypted</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-4 left-0 right-0 text-center text-slate-400 text-xs font-medium z-10">
        JSL Stainless Limited • Jajpur, Odisha • © 2025
      </div>

      {/* Animations */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
}