// FuelDashboard.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import { Droplet, TrendingUp, TrendingDown, Activity, AlertCircle } from "lucide-react";
import TankVisualization from "./TankVisualization";
import UnloadingModule from "./UnloadingModule";
import ConsumptionModule from "./ConsumptionModule";

export default function FuelDashboard({ auth }) {
  const api = axios.create({
    baseURL: "/api/fuel",
    headers: {
      Authorization: auth || localStorage.getItem("authToken")
        ? `Bearer ${localStorage.getItem("authToken")}`
        : "",
    },
  });

  const [activeTab, setActiveTab] = useState("overview");
  const [tankStatus, setTankStatus] = useState(null);
  const [selectedPlant, setSelectedPlant] = useState("JSLO");
  const [selectedOilType, setSelectedOilType] = useState("LDO");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

   useEffect(() => {
    fetchTankStatus();
    // No interval - only on mount and when dependencies change
  }, [selectedPlant, selectedOilType, activeTab]);

  const fetchTankStatus = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const res = await api.get("/tanks/status", {
        params: { plant: selectedPlant, oil_type: selectedOilType },
      });
      
      console.log("Tank status response:", res.data);
      setTankStatus(res.data);
    } catch (err) {
      console.error("Failed to fetch tank status", err);
      setError(err.response?.data?.detail || err.message || "Failed to fetch tank status");
    } finally {
      setLoading(false);
    }
  };

  const refreshData = () => {
    fetchTankStatus();
  };

  // Show error state
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-zinc-100 p-6">
        <div className="max-w-2xl mx-auto mt-20">
          <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertCircle className="text-red-600" size={24} />
              <h3 className="text-lg font-bold text-red-800">Error Loading Data</h3>
            </div>
            <p className="text-red-700 mb-4">{error}</p>
            <button
              onClick={fetchTankStatus}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-zinc-100 p-6">
      {/* HEADER */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-zinc-800 flex items-center gap-3">
              <div className="p-3 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl shadow-lg">
                <Droplet className="text-white" size={28} />
              </div>
              CPP Fuel Management System
            </h1>
            <p className="text-sm text-zinc-600 mt-1">
              2x125 MW Combined Power Plant - JSLO
            </p>
          </div>

          <div className="flex gap-2">
            <select
              value={selectedOilType}
              onChange={(e) => setSelectedOilType(e.target.value)}
              className="px-4 py-2 border border-zinc-300 rounded-lg bg-white text-sm font-medium"
            >
              <option value="LDO">LDO</option>
              <option value="HSD">HSD</option>
            </select>
          </div>
        </div>

        {/* TAB NAVIGATION */}
        <div className="flex gap-2 border-b border-zinc-200">
          {[
            { id: "overview", label: "Tank Overview", icon: Activity },
            { id: "unloading", label: "Fuel Unloading", icon: TrendingUp },
            { id: "consumption", label: "Fuel Consumption", icon: TrendingDown },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-6 py-3 font-medium text-sm transition-all
                ${
                  activeTab === tab.id
                    ? "text-orange-600 border-b-2 border-orange-600 bg-orange-50"
                    : "text-zinc-600 hover:text-zinc-800 hover:bg-zinc-50"
                }`}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-orange-500 border-t-transparent mx-auto mb-4" />
            <p className="text-zinc-600">Loading tank data...</p>
          </div>
        </div>
      ) : (
        <>
          {activeTab === "overview" && (
            <TankVisualization
              tankStatus={tankStatus}
              selectedOilType={selectedOilType}
            />
          )}

          {activeTab === "unloading" && (
            <UnloadingModule
              api={api}
              tankStatus={tankStatus}
              selectedOilType={selectedOilType}
              onRefresh={refreshData}
            />
          )}

          {activeTab === "consumption" && (
            <ConsumptionModule
              api={api}
              tankStatus={tankStatus}
              selectedOilType={selectedOilType}
              onRefresh={refreshData}
            />
          )}
        </>
      )}
    </div>
  );
}