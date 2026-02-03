import React from "react";
import { Droplet, AlertTriangle, TrendingDown, Truck } from "lucide-react";
import { Link } from "react-router-dom";

/* ===============================
   SINGLE TANK DISPLAY - REALISTIC OIL TANK
   =============================== */
const TankDisplay = ({ tank }) => {
  const fillPercentage = tank?.fill_percentage ?? 0;
  const isLow = fillPercentage < 20;
  const isMedium = fillPercentage >= 20 && fillPercentage < 50;

  // Determine liquid color based on fill level
  const getLiquidColor = () => {
    if (isLow) return "#ef4444"; // Red
    if (isMedium) return "#f59e0b"; // Amber
    return "#f97316"; // Orange
  };

  return (
    <div className="bg-white border border-gray-200 rounded shadow-sm hover:shadow-md transition-all">
      {/* Header */}
      <div className="bg-gray-50 border-b border-gray-200 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Droplet className="text-orange-500" size={16} />
          <h3 className="text-[13px] font-bold text-gray-800 tracking-wide">
            {tank.tank_name}
          </h3>
        </div>
        {isLow && (
          <div className="flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded text-[9px] font-bold">
            <AlertTriangle size={11} />
            LOW
          </div>
        )}
      </div>

      {/* Tank Visual - Realistic Oil Tank */}
      <div className="p-4">
        <div className="relative flex justify-center">
          {/* Tank Container */}
          <svg width="180" height="240" viewBox="0 0 180 240" className="drop-shadow-lg">
            {/* Tank Top Cap */}
            <ellipse
              cx="90"
              cy="20"
              rx="50"
              ry="8"
              fill="#4b5563"
              stroke="#374151"
              strokeWidth="2"
            />
            
            {/* Tank Body - Cylindrical */}
            <rect
              x="40"
              y="20"
              width="100"
              height="180"
              fill="url(#tankGradient)"
              stroke="#374151"
              strokeWidth="2"
            />

            {/* Liquid Fill */}
            <defs>
              <linearGradient id="liquidGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={getLiquidColor()} stopOpacity="0.7" />
                <stop offset="50%" stopColor={getLiquidColor()} stopOpacity="0.9" />
                <stop offset="100%" stopColor={getLiquidColor()} stopOpacity="0.7" />
              </linearGradient>
              <linearGradient id="tankGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#e5e7eb" />
                <stop offset="50%" stopColor="#f9fafb" />
                <stop offset="100%" stopColor="#e5e7eb" />
              </linearGradient>
            </defs>

            {/* Liquid */}
            <rect
              x="40"
              y={20 + (180 * (100 - fillPercentage) / 100)}
              width="100"
              height={180 * fillPercentage / 100}
              fill="url(#liquidGradient)"
              opacity="0.9"
            />

            {/* Liquid Surface Ellipse */}
            <ellipse
              cx="90"
              cy={20 + (180 * (100 - fillPercentage) / 100)}
              rx="50"
              ry="8"
              fill={getLiquidColor()}
              opacity="0.8"
            />

            {/* Tank Bottom */}
            <ellipse
              cx="90"
              cy="200"
              rx="50"
              ry="8"
              fill="#374151"
              stroke="#1f2937"
              strokeWidth="2"
            />

            {/* Level Indicators */}
            {[25, 50, 75].map((level) => (
              <g key={level}>
                <line
                  x1="35"
                  y1={20 + (180 * (100 - level) / 100)}
                  x2="145"
                  y2={20 + (180 * (100 - level) / 100)}
                  stroke="#9ca3af"
                  strokeWidth="1"
                  strokeDasharray="3,3"
                />
                <text
                  x="150"
                  y={20 + (180 * (100 - level) / 100) + 4}
                  fill="#6b7280"
                  fontSize="10"
                  fontWeight="600"
                >
                  {level}%
                </text>
              </g>
            ))}

            {/* Current Level Badge */}
            <g>
              <rect
                x="5"
                y={15 + (180 * (100 - fillPercentage) / 100)}
                width="30"
                height="18"
                fill={getLiquidColor()}
                rx="3"
              />
              <text
                x="20"
                y={27 + (180 * (100 - fillPercentage) / 100)}
                fill="white"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                {fillPercentage.toFixed(0)}%
              </text>
            </g>

            {/* Support Legs */}
            <line x1="50" y1="200" x2="50" y2="220" stroke="#4b5563" strokeWidth="4" />
            <line x1="90" y1="200" x2="90" y2="220" stroke="#4b5563" strokeWidth="4" />
            <line x1="130" y1="200" x2="130" y2="220" stroke="#4b5563" strokeWidth="4" />
            
            {/* Base Platform */}
            <rect x="30" y="220" width="120" height="6" fill="#374151" rx="2" />
          </svg>
        </div>

        {/* Tank Stats */}
        <div className="grid grid-cols-2 gap-2 mt-4 text-[11px]">
          <div className="bg-gray-50 border border-gray-200 rounded px-2 py-1.5">
            <div className="text-gray-500 font-semibold uppercase text-[8px] tracking-wide">
              Current Level
            </div>
            <div className="font-bold text-gray-800 text-[13px]">
              {(tank.current_meter_level ?? 0).toFixed(2)} m
            </div>
          </div>

          <div className="bg-orange-50 border border-orange-200 rounded px-2 py-1.5">
            <div className="text-orange-600 font-semibold uppercase text-[8px] tracking-wide">
              Volume
            </div>
            <div className="font-bold text-orange-700 text-[13px]">
              {(tank.current_kl ?? 0).toFixed(2)} KL
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded px-2 py-1.5">
            <div className="text-gray-500 font-semibold uppercase text-[8px] tracking-wide">
              KL / Meter
            </div>
            <div className="font-bold text-gray-800 text-[13px]">
              {tank.kl_per_meter}
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded px-2 py-1.5">
            <div className="text-gray-500 font-semibold uppercase text-[8px] tracking-wide">
              Capacity
            </div>
            <div className="font-bold text-gray-800 text-[13px]">
              {tank.capacity_kl} KL
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ===============================
   MAIN VISUALIZATION
   =============================== */
export default function TankVisualization({ tankStatus, selectedOilType }) {
  if (!tankStatus) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Card */}
      <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded shadow-md">
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded">
              <Droplet size={20} className="text-white" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-orange-100 uppercase tracking-wide">
                Total {selectedOilType} Stock
              </div>
              <div className="text-2xl font-bold text-white">
                {tankStatus.total_kl.toFixed(2)} KL
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[9px] text-orange-100 font-medium">Last Updated</div>
            <div className="text-[10px] text-white font-semibold">
              {new Date(tankStatus.last_updated).toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <Link to="/fuel/unloading" className="block">
          <div className="bg-white border border-gray-200 rounded shadow-sm hover:shadow-md hover:border-orange-400 transition-all p-3 cursor-pointer group">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-50 rounded group-hover:bg-orange-100 transition-colors">
                <Truck size={20} className="text-orange-600" />
              </div>
              <div>
                <div className="text-[13px] font-bold text-gray-800 group-hover:text-orange-600 transition-colors">
                  Fuel Unloading
                </div>
                <div className="text-[9px] text-gray-500 font-medium">
                  Record new fuel receipts
                </div>
              </div>
            </div>
          </div>
        </Link>

        <Link to="/fuel/consumption" className="block">
          <div className="bg-white border border-gray-200 rounded shadow-sm hover:shadow-md hover:border-orange-400 transition-all p-3 cursor-pointer group">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-50 rounded group-hover:bg-gray-100 transition-colors">
                <TrendingDown size={20} className="text-gray-600" />
              </div>
              <div>
                <div className="text-[13px] font-bold text-gray-800 group-hover:text-orange-600 transition-colors">
                  Fuel Consumption
                </div>
                <div className="text-[9px] text-gray-500 font-medium">
                  Log consumption records
                </div>
              </div>
            </div>
          </div>
        </Link>
      </div>

      {/* Tank List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {tankStatus.tanks.map((tank) => (
          <TankDisplay key={tank.id} tank={tank} />
        ))}
      </div>
    </div>
  );
}