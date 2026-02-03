// src/pages/AdminTotalizerConfigPage.jsx

import React, { useState, useEffect, useMemo } from "react";
import TotalizerResetModal from "./TotalizerResetModal";
import { MagnifyingGlassIcon, Cog6ToothIcon, CheckCircleIcon, ExclamationCircleIcon } from "@heroicons/react/24/outline";

const TOTALIZER_MASTER = {
  "Unit-1": [
    { id: 1, name: "feeder_a", display_name: "Feeder1A Totalizer", unit: "Unit-1" },
    { id: 2, name: "feeder_b", display_name: "Feeder1B Totalizer", unit: "Unit-1" },
    { id: 3, name: "feeder_c", display_name: "Feeder1C Totalizer", unit: "Unit-1" },
    { id: 4, name: "feeder_d", display_name: "Feeder1D Totalizer", unit: "Unit-1" },
    { id: 5, name: "feeder_e", display_name: "Feeder1E Totalizer", unit: "Unit-1" },
    { id: 6, name: "ldo_flow", display_name: "Unit-1 : LDO FLOW", unit: "Unit-1" },
    { id: 7, name: "dm7", display_name: "Unit-1 : DM7 Water", unit: "Unit-1" },
    { id: 8, name: "dm11", display_name: "Unit-1 : DM11 Water", unit: "Unit-1" },
    { id: 9, name: "main_steam", display_name: "Unit-1 : Main Steam Used", unit: "Unit-1" },
    { id: 10, name: "feed_water", display_name: "Unit-1 : Feed Water Totalizer", unit: "Unit-1" },
  ],
  "Unit-2": [
    { id: 11, name: "feeder_a", display_name: "Feeder2A Totalizer", unit: "Unit-2" },
    { id: 12, name: "feeder_b", display_name: "Feeder2B Totalizer", unit: "Unit-2" },
    { id: 13, name: "feeder_c", display_name: "Feeder2C Totalizer", unit: "Unit-2" },
    { id: 14, name: "feeder_d", display_name: "Feeder2D Totalizer", unit: "Unit-2" },
    { id: 15, name: "feeder_e", display_name: "Feeder2E Totalizer", unit: "Unit-2" },
    { id: 16, name: "ldo_flow", display_name: "Unit-2 : LDO FLOW", unit: "Unit-2" },
    { id: 17, name: "dm7", display_name: "Unit-2 : DM7 Water", unit: "Unit-2" },
    { id: 18, name: "dm11", display_name: "Unit-2 : DM11 Water", unit: "Unit-2" },
    { id: 19, name: "main_steam", display_name: "Unit-2 : Main Steam Used", unit: "Unit-2" },
    { id: 20, name: "feed_water", display_name: "Unit-2 : Feed Water Totalizer", unit: "Unit-2" },
  ],
  "Station": [
    { id: 21, name: "raw_water", display_name: "Station : Raw Water Totalizer", unit: "Station" },
  ],
  "Energy-Meter": [
    { id: 22, name: "unit1_gen", display_name: "Unit-1 Generation", unit: "Energy-Meter" },
    { id: 23, name: "unit2_gen", display_name: "Unit-2 Generation", unit: "Energy-Meter" },
    { id: 24, name: "1lsr01_ic1", display_name: "1LSR01 I/C-1", unit: "Energy-Meter" },
    { id: 25, name: "1lsr02_ic1", display_name: "1LSR02 I/C-1", unit: "Energy-Meter" },
    { id: 26, name: "2lsr01_ic1", display_name: "2LSR01 I/C-1", unit: "Energy-Meter" },
    { id: 27, name: "2lsr02_ic1", display_name: "2LSR02 I/C-1", unit: "Energy-Meter" },
    { id: 28, name: "rlsr01", display_name: "RLSR01", unit: "Energy-Meter" },
    { id: 29, name: "rlsr02", display_name: "RLSR02", unit: "Energy-Meter" },
    { id: 30, name: "rlsr03", display_name: "RLSR03", unit: "Energy-Meter" },
    { id: 31, name: "rlsr04", display_name: "RLSR04", unit: "Energy-Meter" },
    { id: 32, name: "1lsr01_ic2_tie", display_name: "1LSR01 I/C-2 (TIE)", unit: "Energy-Meter" },
    { id: 33, name: "1lsr02_ic2_tie", display_name: "1LSR02 I/C-2 (TIE)", unit: "Energy-Meter" },
    { id: 34, name: "2lsr01_ic2_tie", display_name: "2LSR01 I/C-2 (TIE)", unit: "Energy-Meter" },
    { id: 35, name: "2lsr02_ic2_tie", display_name: "2LSR02 I/C-2 (TIE)", unit: "Energy-Meter" },
    { id: 36, name: "SST_10", display_name: "SST_10", unit: "Energy-Meter" },
    { id: 37, name: "UST_15", display_name: "UST_15", unit: "Energy-Meter" },
    { id: 38, name: "UST_25", display_name: "UST-25", unit: "Energy-Meter" },
  ],
};

const normalizeAuthHeader = (auth) => {
  if (!auth) return localStorage.getItem("authToken") || "";
  return auth.startsWith("Bearer ") ? auth : `Bearer ${auth}`;
};

const getTokenPayload = (authHeader) => {
  try {
    const token = authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : authHeader;
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
};

export default function AdminTotalizerConfigPage({ auth }) {
  const authHeader = useMemo(() => normalizeAuthHeader(auth), [auth]);
  
  const [selectedTotalizer, setSelectedTotalizer] = useState(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [configCounts, setConfigCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterUnit, setFilterUnit] = useState("All");
  const [currentUser, setCurrentUser] = useState(null);

  const allTotalizers = Object.values(TOTALIZER_MASTER).flat();

  useEffect(() => {
    const payload = getTokenPayload(authHeader);
    if (payload) {
      setCurrentUser({
        id: payload.user_id || payload.sub,
        username: payload.sub,
        role_id: payload.role_id,
        role_name: payload.role_id === 7 ? "HOD" : payload.role_id === 8 ? "ADMIN" : "User",
        full_name: payload.full_name || payload.sub
      });
    }
  }, [authHeader]);

  useEffect(() => {
    loadConfigCounts();
  }, []);

  const loadConfigCounts = async () => {
    setLoading(true);
    try {
      const counts = {};
      for (const totalizer of allTotalizers) {
        try {
          const response = await fetch(
            `http://localhost:8080/api/admin/totalizers/${totalizer.id}/configs`,
            { headers: { Authorization: authHeader } }
          );
          if (response.ok) {
            const data = await response.json();
            counts[totalizer.id] = (data.configs || []).length;
          } else {
            counts[totalizer.id] = 0;
          }
        } catch {
          counts[totalizer.id] = 0;
        }
      }
      setConfigCounts(counts);
    } catch (err) {
      console.error("Failed to load config counts:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (totalizer) => {
    if (!totalizer || !totalizer.id) {
      alert("Error: Invalid totalizer data");
      return;
    }
    setSelectedTotalizer(totalizer);
    setShowResetModal(true);
  };

  const filteredTotalizers = allTotalizers.filter(t => {
    const matchesSearch = t.display_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         t.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesUnit = filterUnit === "All" || t.unit === filterUnit;
    return matchesSearch && matchesUnit;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-3 border-orange-500 border-t-transparent mx-auto mb-2"></div>
          <p className="text-xs text-gray-600 font-semibold">Loading...</p>
        </div>
      </div>
    );
  }

  const totalConfigured = Object.values(configCounts).filter(c => c > 0).length;
  const totalTotalizers = allTotalizers.length;

  return (
    <div className="min-h-screen bg-gray-50 p-3">
      <div className="max-w-7xl mx-auto space-y-2">
        
        {/* Compact Header */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-sm font-bold text-gray-900">Totalizer Configuration</h1>
              <p className="text-[10px] text-gray-500 font-semibold">Baseline & Reset Management</p>
            </div>
            <div className="text-right">
              <div className="text-xl font-bold text-orange-600">{totalConfigured}/{totalTotalizers}</div>
              <div className="text-[9px] text-gray-500 font-bold uppercase">Configured</div>
            </div>
          </div>
        </div>

        {/* Compact Filters + Stats */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-2">
          <div className="grid grid-cols-4 gap-2 mb-2">
            <div className="relative col-span-2">
              <MagnifyingGlassIcon className="w-3 h-3 text-gray-400 absolute left-2 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-7 pr-2 py-1.5 border border-gray-300 rounded text-[11px] font-semibold focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
            <select
              value={filterUnit}
              onChange={(e) => setFilterUnit(e.target.value)}
              className="px-2 py-1.5 border border-gray-300 rounded text-[11px] font-semibold focus:ring-1 focus:ring-orange-500 col-span-2"
            >
              <option value="All">All Units</option>
              <option value="Unit-1">Unit-1</option>
              <option value="Unit-2">Unit-2</option>
              <option value="Station">Station</option>
              <option value="Energy-Meter">Energy-Meter</option>
            </select>
          </div>

          {/* Inline Stats */}
          <div className="grid grid-cols-4 gap-2">
            <div className="bg-gray-50 border border-gray-200 rounded px-2 py-1.5 text-center">
              <div className="text-[9px] font-bold text-gray-500 uppercase">Total</div>
              <div className="text-base font-bold text-gray-900">{totalTotalizers}</div>
            </div>
            <div className="bg-green-50 border border-green-200 rounded px-2 py-1.5 text-center">
              <div className="text-[9px] font-bold text-green-600 uppercase">Done</div>
              <div className="text-base font-bold text-green-700">{totalConfigured}</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded px-2 py-1.5 text-center">
              <div className="text-[9px] font-bold text-red-600 uppercase">Pending</div>
              <div className="text-base font-bold text-red-700">{totalTotalizers - totalConfigured}</div>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded px-2 py-1.5 text-center">
              <div className="text-[9px] font-bold text-orange-600 uppercase">Showing</div>
              <div className="text-base font-bold text-orange-700">{filteredTotalizers.length}</div>
            </div>
          </div>
        </div>

        {/* Ultra Compact Table */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="bg-gradient-to-r from-orange-500 to-orange-600 text-white">
                <tr>
                  <th className="px-2 py-1.5 text-left text-[10px] font-bold uppercase">ID</th>
                  <th className="px-2 py-1.5 text-left text-[10px] font-bold uppercase">Unit</th>
                  <th className="px-2 py-1.5 text-left text-[10px] font-bold uppercase">Name</th>
                  <th className="px-2 py-1.5 text-left text-[10px] font-bold uppercase">System</th>
                  <th className="px-2 py-1.5 text-center text-[10px] font-bold uppercase">Status</th>
                  <th className="px-2 py-1.5 text-center text-[10px] font-bold uppercase">Cfg</th>
                  <th className="px-2 py-1.5 text-center text-[10px] font-bold uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredTotalizers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-3 py-6 text-center text-[11px] text-gray-500 font-semibold">
                      No totalizers found
                    </td>
                  </tr>
                ) : (
                  filteredTotalizers.map((totalizer, index) => {
                    const configCount = configCounts[totalizer.id] || 0;
                    const hasConfig = configCount > 0;

                    return (
                      <tr 
                        key={totalizer.id} 
                        className={`group hover:bg-orange-50 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
                      >
                        <td className="px-2 py-1.5 border-b border-gray-100">
                          <span className="font-mono font-bold text-[11px] text-gray-900">{totalizer.id}</span>
                        </td>
                        <td className="px-2 py-1.5 border-b border-gray-100">
                          <span className="inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-gray-100 text-gray-700">
                            {totalizer.unit}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 border-b border-gray-100">
                          <div className="font-bold text-[11px] text-gray-900 truncate max-w-[200px]" title={totalizer.display_name}>
                            {totalizer.display_name}
                          </div>
                        </td>
                        <td className="px-2 py-1.5 border-b border-gray-100">
                          <span className="font-mono text-[10px] text-gray-600">{totalizer.name}</span>
                        </td>
                        <td className="px-2 py-1.5 border-b border-gray-100 text-center">
                          {hasConfig ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-green-100 text-green-700">
                              <CheckCircleIcon className="w-3 h-3" />
                              OK
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-100 text-red-700">
                              <ExclamationCircleIcon className="w-3 h-3" />
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 border-b border-gray-100 text-center">
                          {hasConfig ? (
                            <span className="inline-flex px-2 py-0.5 bg-orange-500 text-white text-[10px] font-bold rounded-full">
                              {configCount}
                            </span>
                          ) : (
                            <span className="text-gray-400 font-bold">-</span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 border-b border-gray-100 text-center">
                          <button
                            onClick={() => handleOpenModal(totalizer)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-orange-500 text-white rounded hover:bg-orange-600 font-bold text-[10px] uppercase transition-all opacity-0 group-hover:opacity-100"
                          >
                            <Cog6ToothIcon className="w-3 h-3" />
                            {hasConfig ? 'Edit' : 'Add'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Compact Footer */}
          {filteredTotalizers.length > 0 && (
            <div className="px-3 py-1.5 bg-gray-100 border-t border-gray-300 text-[10px] text-gray-700 font-bold flex justify-between">
              <span>{filteredTotalizers.length} shown</span>
              <span>{totalConfigured} configured • {totalTotalizers - totalConfigured} pending</span>
            </div>
          )}
        </div>
      </div>

      {showResetModal && selectedTotalizer && selectedTotalizer.id && currentUser && (
        <TotalizerResetModal
          totalizer={selectedTotalizer}
          onClose={() => setShowResetModal(false)}
          onReset={loadConfigCounts}
          authHeader={authHeader}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}