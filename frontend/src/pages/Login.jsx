import React, { useState, useEffect } from "react";
import {
  EyeIcon,
  EyeSlashIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
} from "@heroicons/react/24/outline";

const COMPANY_LOGO = "/Logo-Dark.png"; // 👈 CHANGE IF NEEDED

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
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">

      {/* ================= PREMIUM BACKGROUND ================= */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
        {/* Animated mesh */}
        <div className="absolute inset-0 opacity-40 bg-[radial-gradient(circle_at_20%_20%,rgba(255,140,0,0.25),transparent_40%),radial-gradient(circle_at_80%_30%,rgba(255,180,60,0.15),transparent_45%),radial-gradient(circle_at_50%_80%,rgba(255,120,0,0.18),transparent_40%)] animate-pulse" />
        {/* Noise overlay */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZmlsdGVyIGlkPSJuIj48ZmVUdXJidWxlbmNlIHR5cGU9ImZyYWN0YWxOb2lzZSIgYmFzZUZyZXF1ZW5jeT0iLjgiIG51bU9jdGF2ZXM9IjQiLz48L2ZpbHRlcj48cmVjdCB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIGZpbHRlcj0idXJsKCNuKSIgb3BhY2l0eT0iMC4wMyIvPjwvc3ZnPg==')] opacity-30" />
      </div>

      {/* ================= HEADER ================= */}
      <header className="absolute top-0 inset-x-0 z-20">
        <div className="bg-slate-950/90 backdrop-blur border-b border-orange-500/30">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">

            {/* Logo + Title */}
            <div className="flex items-center gap-4">
              <img
                src={COMPANY_LOGO}
                alt="Company Logo"
                className="h-10 w-auto object-contain"
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
              <div>
                <h1 className="text-zinc-400 font-extrabold tracking-tight text-lg">
                  CAPTIVE POWER PLANT
                </h1>
                <p className="text-orange-400 text-xs font-bold">
                  2×125 MW + 14 MW • PIMS
                </p>
              </div>
            </div>

            {/* Status */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-slate-800 border border-slate-700">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-green-400 text-xs font-bold tracking-wider">
                ONLINE
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ================= LOGIN CARD ================= */}
      <div
        className={`relative z-30 w-full max-w-sm transition-all duration-700 ${
          mounted ? "opacity-100 scale-100" : "opacity-0 scale-95"
        }`}
      >
        <div className="bg-white/95 backdrop-blur-xl rounded-xl shadow-2xl border border-white/30 overflow-hidden">

          {/* Card Header */}
          <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-4 text-center">
            <h2 className="text-white font-bold tracking-wide text-lg">
              PIMS LOGIN
            </h2>
            <p className="text-orange-100 text-xs">
              Plant Information Management System
            </p>
          </div>

          {/* Form */}
          <div className="px-6 py-6">
            <form onSubmit={handleLogin} className="space-y-4">

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">
                  User ID
                </label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full mt-1 px-3 py-2.5 text-sm border-2 border-slate-200 rounded-lg focus:border-orange-500 focus:ring-orange-500/20 focus:ring-2 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 text-sm border-2 border-slate-200 rounded-lg pr-10 focus:border-orange-500 focus:ring-orange-500/20 focus:ring-2 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-orange-600"
                  >
                    {showPass ? (
                      <EyeSlashIcon className="w-5 h-5" />
                    ) : (
                      <EyeIcon className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="text-xs bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md">
                  {error}
                </div>
              )}

              <button
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:to-orange-700 text-white font-bold rounded-lg flex items-center justify-center gap-2 shadow-lg"
              >
                {loading ? (
                  <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                ) : (
                  <>
                    LOGIN <ArrowRightIcon className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-4 pt-4 border-t text-xs text-center text-slate-600 flex items-center justify-center gap-2">
              <ShieldCheckIcon className="w-4 h-4 text-green-600" />
              256-bit Encrypted Secure Login
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="absolute bottom-4 inset-x-0 text-center text-xs text-slate-400 z-20">
        Jindal Stainless Limited • Jajpur, Odisha • © 2026
      </footer>
    </div>
  );
}
