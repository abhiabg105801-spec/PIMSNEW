// src/pages/AdminTotalizerConfigPage.jsx

import React, { useState, useEffect } from "react";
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

export default function AdminTotalizerConfigPage({ auth, currentUser }) {
  const [selectedTotalizer, setSelectedTotalizer] = useState(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [configCounts, setConfigCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterUnit, setFilterUnit] = useState("All");

  const authHeader = auth?.startsWith("Bearer ") ? auth : `Bearer ${auth}`;

  // ✅ Fetch current user on mount
  useEffect(() => {
    fetchCurrentUser();
    loadConfigCounts();
  }, []);

  const fetchCurrentUser = async () => {
    try {
      const response = await fetch("http://localhost:8080/api/auth/me", {
        headers: { Authorization: authHeader }
      });
      
      if (response.ok) {
        const userData = await response.json();
        console.log("Fetched user:", userData);
        setCurrentUser(userData);
      } else {
        console.error("Failed to fetch user");
      }
    } catch (err) {
      console.error("Error fetching user:", err);
    }
  };

  // Get all totalizers as flat list
  const allTotalizers = Object.values(TOTALIZER_MASTER).flat();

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
        } catch (err) {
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
      console.error("Invalid totalizer:", totalizer);
      return;
    }
    
    setSelectedTotalizer(totalizer);
    setShowResetModal(true);
  };

  const handleCloseModal = () => {
    setShowResetModal(false);
    setSelectedTotalizer(null);
  };

  const handleResetComplete = () => {
    loadConfigCounts();
  };

  // Filter totalizers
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
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-orange-500 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600 font-semibold">Loading Totalizer Configurations...</p>
        </div>
      </div>
    );
  }

  const totalConfigured = Object.values(configCounts).filter(c => c > 0).length;
  const totalTotalizers = allTotalizers.length;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Totalizer Configuration Management</h1>
              <p className="text-sm text-gray-600 mt-1 font-semibold">
                Configure baselines and reset values for all totalizers
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-orange-600">{totalConfigured}/{totalTotalizers}</div>
              <div className="text-xs text-gray-600 font-semibold uppercase">Configured</div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <MagnifyingGlassIcon className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search totalizers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-semibold text-sm"
              />
            </div>
            <select
              value={filterUnit}
              onChange={(e) => setFilterUnit(e.target.value)}
              className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-semibold text-sm"
            >
              <option value="All">All Units</option>
              <option value="Unit-1">Unit-1</option>
              <option value="Unit-2">Unit-2</option>
              <option value="Station">Station</option>
              <option value="Energy-Meter">Energy-Meter</option>
            </select>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white border-2 border-gray-200 rounded-lg p-4 hover:border-orange-500 transition-colors">
            <div className="text-xs font-bold text-gray-600 uppercase mb-1">Total Totalizers</div>
            <div className="text-2xl font-bold text-gray-900">{totalTotalizers}</div>
          </div>
          <div className="bg-white border-2 border-green-200 rounded-lg p-4 hover:border-green-500 transition-colors">
            <div className="text-xs font-bold text-green-600 uppercase mb-1">Configured</div>
            <div className="text-2xl font-bold text-green-700">{totalConfigured}</div>
          </div>
          <div className="bg-white border-2 border-red-200 rounded-lg p-4 hover:border-red-500 transition-colors">
            <div className="text-xs font-bold text-red-600 uppercase mb-1">Pending</div>
            <div className="text-2xl font-bold text-red-700">{totalTotalizers - totalConfigured}</div>
          </div>
          <div className="bg-white border-2 border-orange-200 rounded-lg p-4 hover:border-orange-500 transition-colors">
            <div className="text-xs font-bold text-orange-600 uppercase mb-1">Showing</div>
            <div className="text-2xl font-bold text-orange-700">{filteredTotalizers.length}</div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border-2 border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gradient-to-r from-orange-500 to-orange-600 text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">ID</th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Unit</th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Totalizer Name</th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">System Name</th>
                  <th className="px-4 py-3 text-center text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Status</th>
                  <th className="px-4 py-3 text-center text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Configs</th>
                  <th className="px-4 py-3 text-center text-xs font-bold uppercase tracking-wider border-b-2 border-orange-700">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredTotalizers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-12 text-center text-gray-500 font-semibold">
                      No totalizers found matching your filters.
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
                        <td className="px-4 py-3 border-b border-gray-200">
                          <span className="font-mono font-bold text-sm text-gray-900">{totalizer.id}</span>
                        </td>
                        <td className="px-4 py-3 border-b border-gray-200">
                          <span className="inline-flex px-2.5 py-1 rounded-md text-xs font-bold uppercase bg-gray-100 text-gray-700 border border-gray-300">
                            {totalizer.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3 border-b border-gray-200">
                          <div className="font-bold text-sm text-gray-900">{totalizer.display_name}</div>
                        </td>
                        <td className="px-4 py-3 border-b border-gray-200">
                          <span className="font-mono text-xs text-gray-600 font-semibold">{totalizer.name}</span>
                        </td>
                        <td className="px-4 py-3 border-b border-gray-200 text-center">
                          {hasConfig ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-green-100 text-green-700 border border-green-300">
                              <CheckCircleIcon className="w-4 h-4" />
                              Configured
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-red-100 text-red-700 border border-red-300">
                              <ExclamationCircleIcon className="w-4 h-4" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 border-b border-gray-200 text-center">
                          {hasConfig ? (
                            <span className="inline-flex px-3 py-1 bg-orange-500 text-white text-sm font-bold rounded-full">
                              {configCount}
                            </span>
                          ) : (
                            <span className="text-gray-400 font-bold">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 border-b border-gray-200 text-center">
                          <button
                            onClick={() => handleOpenModal(totalizer)}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 font-bold text-xs uppercase tracking-wide transition-all shadow-sm opacity-0 group-hover:opacity-100"
                          >
                            <Cog6ToothIcon className="w-4 h-4" />
                            {hasConfig ? 'Manage' : 'Configure'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          {filteredTotalizers.length > 0 && (
            <div className="px-4 py-3 bg-gray-100 border-t-2 border-gray-300 text-xs text-gray-700 font-bold flex justify-between items-center">
              <span>Showing {filteredTotalizers.length} totalizer(s)</span>
              <span>{totalConfigured} configured • {totalTotalizers - totalConfigured} pending</span>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {showResetModal && selectedTotalizer && selectedTotalizer.id && (
        <TotalizerResetModal
          totalizer={selectedTotalizer}
          onClose={handleCloseModal}
          onReset={handleResetComplete}
          authHeader={authHeader}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}