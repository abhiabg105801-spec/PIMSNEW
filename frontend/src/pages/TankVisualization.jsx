import React from "react";
import { Droplet, AlertTriangle } from "lucide-react";

/* ===============================
   SINGLE TANK DISPLAY
   =============================== */
const TankDisplay = ({ tank }) => {
  const fillPercentage = tank?.fill_percentage ?? 0;
  const isLow = fillPercentage < 20;

  return (
    <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">

      {/* ================= HEADER ================= */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Droplet className="text-orange-500" size={16} />
          <h3 className="text-sm font-bold text-gray-800">
            {tank.tank_name}
          </h3>
        </div>

        {isLow && (
          <div className="flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded text-[10px] font-bold">
            <AlertTriangle size={12} />
            LOW
          </div>
        )}
      </div>

      {/* ================= TANK VISUAL ================= */}
      <div className="relative mb-3">
        <div className="w-full h-40 bg-gray-100 border border-gray-300 rounded overflow-hidden relative">

          {/* Liquid */}
          <div
            className={`absolute bottom-0 w-full transition-all duration-700 ${
              isLow
                ? "bg-red-400"
                : "bg-orange-500"
            }`}
            style={{ height: `${fillPercentage}%` }}
          />

          {/* Level markers */}
          {[25, 50, 75].map((mark) => (
            <div
              key={mark}
              className="absolute w-full border-t border-dashed border-gray-400"
              style={{ bottom: `${mark}%` }}
            >
              <span className="absolute right-1 -top-2 text-[9px] text-gray-500 font-semibold">
                {mark}%
              </span>
            </div>
          ))}

          {/* Current level */}
          <div
            className="absolute w-full"
            style={{ bottom: `${fillPercentage}%` }}
          >
            <div className="flex items-center">
              <div className="flex-1 border-t border-orange-700" />
              <div className="px-1.5 py-0.5 bg-orange-700 text-white text-[10px] font-bold rounded">
                {fillPercentage.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= TANK STATS ================= */}
      <div className="grid grid-cols-2 gap-2 text-[11px]">

        <div className="bg-gray-50 border border-gray-200 rounded px-2 py-1.5">
          <div className="text-gray-500 font-semibold uppercase text-[9px]">
            Level
          </div>
          <div className="font-bold text-gray-800">
            {(tank.current_meter_level ?? 0).toFixed(2)} m
          </div>
        </div>

        <div className="bg-orange-50 border border-orange-200 rounded px-2 py-1.5">
          <div className="text-orange-600 font-semibold uppercase text-[9px]">
            Volume
          </div>
          <div className="font-bold text-orange-700">
            {(tank.current_kl ?? 0).toFixed(2)} KL
          </div>
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded px-2 py-1.5">
          <div className="text-gray-500 font-semibold uppercase text-[9px]">
            KL / Meter
          </div>
          <div className="font-bold text-gray-800">
            {tank.kl_per_meter}
          </div>
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded px-2 py-1.5">
          <div className="text-gray-500 font-semibold uppercase text-[9px]">
            Capacity
          </div>
          <div className="font-bold text-gray-800">
            {tank.capacity_kl} KL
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
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4">

      {/* ================= SUMMARY CARD ================= */}
      <div className="bg-orange-500 rounded-lg px-4 py-2 text-white shadow-sm">
        <div className="flex items-center justify-between gap-3 text-sm">

          <div className="font-semibold whitespace-nowrap">
            Total LDO Stock
          </div>

          <div className="text-lg font-bold whitespace-nowrap">
            {tankStatus.total_kl.toFixed(2)} KL
          </div>

          <div className="text-[10px] opacity-80 whitespace-nowrap">
            Updated: {new Date(tankStatus.last_updated).toLocaleString()}
          </div>

          <Droplet size={18} className="opacity-90" />
        </div>
      </div>

      {/* ================= TANK LIST ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {tankStatus.tanks.map((tank) => (
          <TankDisplay key={tank.id} tank={tank} />
        ))}
      </div>

    </div>
  );
}
