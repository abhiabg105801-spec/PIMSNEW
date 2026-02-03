import React, { useState, useEffect, useRef } from "react";
import ModalPortal from "./ModalPortal";
import api from "../api";
import { 
  EyeIcon, 
  EyeSlashIcon, 
  ChevronDownIcon, 
  ArrowRightOnRectangleIcon, 
  KeyIcon,
  XMarkIcon,
  UserCircleIcon
} from "@heroicons/react/24/outline";

export default function UserMenu({ username, onLogout }) {
  const [open, setOpen] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const menuRef = useRef(null);

  // --- FORM STATE ---
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: "", msg: "" });

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getStrength = (pass) => {
    if (!pass) return 0;
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;
    return score;
  };
  const strengthScore = getStrength(newPass);

  const resetForm = () => {
    setOldPass(""); setNewPass(""); setConfirmPass("");
    setStatus({ type: "", msg: "" }); setShowModal(false);
  };

  const handlePasswordChange = async () => {
    setStatus({ type: "", msg: "" });
    if (!oldPass || !newPass || !confirmPass) {
      setStatus({ type: "error", msg: "All fields are required." }); return;
    }
    if (newPass !== confirmPass) {
      setStatus({ type: "error", msg: "New passwords do not match." }); return;
    }
    setLoading(true);
    try {
      await api.post("/api/auth/change-password", { old_password: oldPass, new_password: newPass });
      setStatus({ type: "success", msg: "Updated! Logging out..." });
      setTimeout(() => { resetForm(); onLogout(); }, 1500);
    } catch (e) {
      setStatus({ type: "error", msg: e.response?.data?.detail || "Failed." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative z-50" ref={menuRef}>
      
      {/* --- DARK THEME TRIGGER BUTTON --- */}
      <button
        onClick={() => setOpen(!open)}
        className={`
          group flex items-center gap-2 px-3 py-2 rounded-lg
          transition-all duration-300 border
          ${open 
            ? "bg-slate-700 border-orange-500 shadow-lg shadow-orange-500/20" 
            : "bg-slate-800/80 border-slate-600 hover:border-orange-500 hover:bg-slate-700 shadow-md"
          }
        `}
      >
        {/* Avatar with gradient */}
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center font-bold text-sm text-white shadow-md">
          {username ? username.charAt(0).toUpperCase() : "U"}
        </div>
        
        {/* Username */}
        <div className="hidden md:flex flex-col items-start">
          <span className="text-sm font-bold text-white">
            {username}
          </span>
          <span className="text-[9px] text-slate-400 uppercase tracking-wider">Account</span>
        </div>
        
        {/* Chevron */}
        <ChevronDownIcon 
          className={`w-4 h-4 text-slate-400 transition-transform duration-300 ${open ? "rotate-180 text-orange-400" : ""}`} 
        />
      </button>

      {/* --- DARK DROPDOWN MENU --- */}
      {open && (
        <div className="absolute right-0 mt-2 w-56 bg-slate-800 backdrop-blur-xl rounded-lg shadow-2xl border border-slate-700 overflow-hidden dropdown-menu">
          
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-700 bg-slate-750">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center font-bold text-white shadow-md">
                {username ? username.charAt(0).toUpperCase() : "U"}
              </div>
              <div>
                <p className="text-sm font-bold text-white">{username}</p>
                <p className="text-[10px] text-slate-400 uppercase tracking-wider">Logged In</p>
              </div>
            </div>
          </div>

          {/* Menu Items */}
          <div className="p-2">
            <button
              onClick={() => { setShowModal(true); setOpen(false); }}
              className="w-full text-left px-3 py-2.5 text-sm text-slate-300 rounded-lg hover:bg-slate-700 hover:text-white transition-all flex items-center gap-3 group"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center group-hover:bg-orange-500/20 transition-colors">
                <KeyIcon className="w-4 h-4 text-slate-400 group-hover:text-orange-400" />
              </div>
              <div>
                <div className="font-semibold">Change Password</div>
                <div className="text-[10px] text-slate-500">Update security</div>
              </div>
            </button>

            <button
              onClick={onLogout}
              className="w-full text-left px-3 py-2.5 text-sm text-slate-300 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-all flex items-center gap-3 group"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center group-hover:bg-red-500/20 transition-colors">
                <ArrowRightOnRectangleIcon className="w-4 h-4 text-slate-400 group-hover:text-red-400" />
              </div>
              <div>
                <div className="font-semibold">Logout</div>
                <div className="text-[10px] text-slate-500">End session</div>
              </div>
            </button>
          </div>

          {/* Footer */}
          <div className="px-4 py-2 border-t border-slate-700 bg-slate-750">
            <p className="text-[9px] text-slate-500 text-center uppercase tracking-widest">JSL PIMS v2.0</p>
          </div>
        </div>
      )}

      {/* --- MODAL (Updated for consistency) --- */}
      {showModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !loading && resetForm()} />
            <div className="relative w-full max-w-md bg-slate-800 rounded-xl shadow-2xl overflow-hidden border border-slate-700">
              
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-700 flex justify-between items-center bg-gradient-to-r from-slate-800 to-slate-750">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center">
                    <KeyIcon className="w-5 h-5 text-orange-500" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Change Password</h2>
                    <p className="text-xs text-slate-400">Update your security credentials</p>
                  </div>
                </div>
                <button 
                  onClick={resetForm} 
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-4">
                {status.msg && (
                  <div className={`p-3 rounded-lg text-sm flex items-center gap-2 ${
                    status.type === 'error' 
                      ? 'bg-red-500/10 text-red-400 border border-red-500/30' 
                      : 'bg-green-500/10 text-green-400 border border-green-500/30'
                  }`}>
                    <span className="font-semibold">{status.msg}</span>
                  </div>
                )}

                <PasswordField 
                  label="Current Password" 
                  value={oldPass} 
                  onChange={setOldPass} 
                  show={showOld} 
                  toggle={() => setShowOld(!showOld)} 
                  disabled={loading} 
                />

                <div>
                  <PasswordField 
                    label="New Password" 
                    value={newPass} 
                    onChange={setNewPass} 
                    show={showNew} 
                    toggle={() => setShowNew(!showNew)} 
                    disabled={loading} 
                  />
                  {newPass && (
                    <div className="mt-2 space-y-1">
                      <div className="flex gap-1 h-1.5">
                        {[1, 2, 3, 4].map((l) => (
                          <div 
                            key={l} 
                            className={`flex-1 rounded-full transition-all ${
                              strengthScore >= l 
                                ? (strengthScore < 2 ? 'bg-red-500' : strengthScore < 4 ? 'bg-yellow-500' : 'bg-green-500') 
                                : 'bg-slate-700'
                            }`} 
                          />
                        ))}
                      </div>
                      <p className="text-xs text-slate-400">
                        Strength: {strengthScore < 2 ? 'Weak' : strengthScore < 4 ? 'Medium' : 'Strong'}
                      </p>
                    </div>
                  )}
                </div>

                <PasswordField 
                  label="Confirm Password" 
                  value={confirmPass} 
                  onChange={setConfirmPass} 
                  show={showConfirm} 
                  toggle={() => setShowConfirm(!showConfirm)} 
                  disabled={loading} 
                  error={confirmPass && newPass !== confirmPass} 
                />
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-slate-750 border-t border-slate-700 flex justify-end gap-3">
                <button 
                  onClick={resetForm} 
                  className="px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white hover:bg-slate-700 rounded-lg transition-all" 
                  disabled={loading}
                >
                  Cancel
                </button>
                <button 
                  onClick={handlePasswordChange} 
                  disabled={loading} 
                  className="px-6 py-2 text-sm font-bold text-white rounded-lg bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-700 hover:to-orange-600 shadow-lg shadow-orange-500/30 disabled:opacity-50 transition-all"
                >
                  {loading ? "Updating..." : "Update Password"}
                </button>
              </div>

            </div>
          </div>
        </ModalPortal>
      )}

      <style>{`
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .dropdown-menu { animation: slide-down 0.2s ease-out; }
      `}</style>
    </div>
  );
}

// Dark Theme Password Field
function PasswordField({ label, value, onChange, show, toggle, disabled, error }) {
  return (
    <div className="relative group">
      <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wide">
        {label}
      </label>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={`
            w-full pl-4 pr-11 py-2.5 bg-slate-900 border rounded-lg text-sm text-white outline-none transition-all
            ${error 
              ? "border-red-500 focus:border-red-400 focus:ring-2 focus:ring-red-500/20" 
              : "border-slate-700 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
            }
            disabled:opacity-50 disabled:cursor-not-allowed
          `}
          placeholder="••••••••"
        />
        <button 
          type="button" 
          onClick={toggle} 
          tabIndex="-1" 
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-orange-400 transition-colors"
        >
          {show ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
        </button>
      </div>
      {error && (
        <p className="mt-1 text-xs text-red-400">Passwords do not match</p>
      )}
    </div>
  );
}