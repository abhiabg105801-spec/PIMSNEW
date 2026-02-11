import React, { useState, useEffect } from "react";
import {
  EyeIcon,
  EyeSlashIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
} from "@heroicons/react/24/outline";

const COMPANY_LOGO = "/Logo-Dark.png";
const BG_IMAGE = "/pims-bg.png";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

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

      if (!response.ok) throw new Error("Invalid credentials");

      const data = await response.json();
      onLogin(`Bearer ${data.access_token}`);
    } catch {
      setError("Invalid credentials. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex relative text-white overflow-hidden">

      {/* ================= FULLSCREEN BACKGROUND ================= */}
<div
  className="absolute inset-0 bg-cover bg-center bg-no-repeat"
  style={{
    backgroundImage: `url(${BG_IMAGE})`,
  }}
/>

{/* Soft dark overlay for readability */}
<div className="absolute inset-0 bg-black/55" />

      {/* ================= JSL LOGO (TOP RIGHT) ================= */}
      <div className="absolute top-6 right-10 z-30">
        <img src={COMPANY_LOGO} alt="JSL Logo" className="h-12 opacity-95" />
      </div>

      {/* ================= LEFT HERO TEXT ================= */}
      <div className="relative z-20 w-1/2 hidden lg:flex flex-col justify-center px-20">
        <h1 className="text-4xl font-extrabold tracking-tight">
          <span className="text-gray-300">PIMS</span>{" "}
          <span className="text-orange-500">SYSTEM</span>
        </h1>

        <h2 className="mt-3 text-xl font-semibold text-gray-300">
          captive power plant
        </h2>

        <p className="mt-5 text-gray-400 max-w-md text-sm leading-relaxed">
          Daily KPIs • Performance Monitoring • Lab Data •  
          PDF/Excel Reports • Historical Trends • Logic Diagram
        </p>

        <div className="mt-4 text-sm text-orange-400 font-semibold">
          2 × 125 MW CPP + 14 MW • DM Plant
        </div>
      </div>

      {/* ================= SMALL LOGIN CARD ================= */}
      <div className="relative z-30 flex-1 flex items-center justify-center px-6">
        <div
          className={`w-full max-w-xs transition-all duration-500 ${
            mounted ? "opacity-100 scale-100" : "opacity-0 scale-95"
          }`}
        >
          <div className="bg-slate-900/85 rounded-xl shadow-2xl border border-orange-500/30 overflow-hidden">

            {/* Header */}
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 text-center">
              <h2 className="text-white font-bold text-sm tracking-wide">
                Secure Login
              </h2>
            </div>

            {/* Form */}
            <div className="px-6 py-6">
              <form onSubmit={handleLogin} className="space-y-4">

                <div>
                  <label className="text-[10px] uppercase text-gray-400 font-semibold">
                    User ID
                  </label>
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-800 border border-slate-600 rounded-md focus:border-orange-500 outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase text-gray-400 font-semibold">
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showPass ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-600 rounded-md pr-9 focus:border-orange-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500"
                    >
                      {showPass ? (
                        <EyeSlashIcon className="w-4 h-4" />
                      ) : (
                        <EyeIcon className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="text-[11px] bg-red-900/40 border border-red-500 text-red-300 px-2 py-1 rounded">
                    {error}
                  </div>
                )}

                <button
                  disabled={loading}
                  className="w-full py-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white text-xs font-bold rounded-md flex items-center justify-center gap-1 shadow-md"
                >
                  {loading ? (
                    <span className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <>
                      LOGIN <ArrowRightIcon className="w-3 h-3" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-4 pt-3 border-t border-slate-700 text-[10px] text-center text-gray-400 flex items-center justify-center gap-1">
                <ShieldCheckIcon className="w-3 h-3 text-green-400" />
                Secure Access
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="absolute bottom-4 inset-x-0 text-center text-[11px] text-gray-400 z-20">
        Jindal Stainless Limited • Jajpur, Odisha • © 2026
      </footer>
    </div>
  );
}
