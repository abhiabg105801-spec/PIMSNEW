// src/pages/AdminTotalizerConfigPage.jsx

import React, { useState, useEffect } from "react";
import TotalizerResetModal from "./TotalizerResetModal";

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
    { id: 22, name: "unit1_gen", display_name: "Unit-1 Generation" },
    { id: 23, name: "unit2_gen", display_name: "Unit-2 Generation" },
    { id: 24, name: "1lsr01_ic1", display_name: "1LSR01 I/C-1" },
    { id: 25, name: "1lsr02_ic1", display_name: "1LSR02 I/C-1" },
    { id: 26, name: "2lsr01_ic1", display_name: "2LSR01 I/C-1" },
    { id: 27, name: "2lsr02_ic1", display_name: "2LSR02 I/C-1" },
    { id: 28, name: "rlsr01", display_name: "RLSR01" },
    { id: 29, name: "rlsr02", display_name: "RLSR02" },
    { id: 30, name: "rlsr03", display_name: "RLSR03" },
    { id: 31, name: "rlsr04", display_name: "RLSR04" },
    { id: 32, name: "1lsr01_ic2_tie", display_name: "1LSR01 I/C-2 (TIE)" },
    { id: 33, name: "1lsr02_ic2_tie", display_name: "1LSR02 I/C-2 (TIE)" },
    { id: 34, name: "2lsr01_ic2_tie", display_name: "2LSR01 I/C-2 (TIE)" },
    { id: 35, name: "2lsr02_ic2_tie", display_name: "2LSR02 I/C-2 (TIE)" },
    { id: 36, name: "SST_10", display_name: "SST_10" },
    { id: 37, name: "UST_15", display_name: "UST_15" },
    { id: 38, name: "UST_25", display_name: "UST-25" },
  ],
};

export default function AdminTotalizerConfigPage({ auth }) {
  const [selectedTotalizer, setSelectedTotalizer] = useState(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [configCounts, setConfigCounts] = useState({});
  const [loading, setLoading] = useState(true);

  const authHeader = auth?.startsWith("Bearer ") ? auth : `Bearer ${auth}`;

  // Get all totalizers as flat list
  const allTotalizers = Object.values(TOTALIZER_MASTER).flat();

  useEffect(() => {
    loadConfigCounts();
  }, []);

  const loadConfigCounts = async () => {
    setLoading(true);
    try {
      // Load config counts for each totalizer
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
    console.log("Opening modal for totalizer:", totalizer);
    
    // ✅ Ensure totalizer has id field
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
    loadConfigCounts(); // Reload counts after changes
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800">Totalizer Configuration Management</h1>
        <p className="text-gray-600 mt-2">
          Configure baselines and reset values for all totalizers
        </p>
      </div>

      {/* Group by Unit */}
      {Object.entries(TOTALIZER_MASTER).map(([unit, totalizers]) => (
        <div key={unit} className="mb-8">
          <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
            <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-lg text-sm">
              {unit}
            </span>
            <span className="text-sm text-gray-500">({totalizers.length} totalizers)</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {totalizers.map((totalizer) => {
              const configCount = configCounts[totalizer.id] || 0;
              const hasConfig = configCount > 0;

              return (
                <div
                  key={totalizer.id}
                  className={`
                    border rounded-lg p-4 transition-all hover:shadow-lg
                    ${hasConfig 
                      ? 'bg-green-50 border-green-300' 
                      : 'bg-white border-gray-300'
                    }
                  `}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="font-bold text-gray-800 text-sm">
                        {totalizer.display_name}
                      </h3>
                      <p className="text-xs text-gray-500 mt-1">
                        ID: {totalizer.id} • {totalizer.name}
                      </p>
                    </div>
                    
                    {hasConfig && (
                      <span className="px-2 py-1 bg-green-600 text-white text-xs font-bold rounded">
                        {configCount}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => handleOpenModal(totalizer)}
                    className={`
                      w-full px-4 py-2 rounded-lg font-semibold text-sm transition-all
                      ${hasConfig
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : 'bg-orange-600 text-white hover:bg-orange-700'
                      }
                    `}
                  >
                    {hasConfig ? `View ${configCount} Config${configCount > 1 ? 's' : ''}` : 'Add Configuration'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* ✅ CRITICAL: Only render modal when both conditions are true */}
      {showResetModal && selectedTotalizer && selectedTotalizer.id && (
        <TotalizerResetModal
          totalizer={selectedTotalizer}
          onClose={handleCloseModal}
          onReset={handleResetComplete}
          authHeader={authHeader}
        />
      )}
    </div>
  );
}