import React from "react";
import { Droplet, AlertTriangle } from "lucide-react";

/* ===============================
   SINGLE TANK DISPLAY
   =============================== */
const TankDisplay = ({ tank }) => {
  const fillPercentage = tank?.fill_percentage ?? 0;
  const isLow = fillPercentage < 20;

  return (
    <div className="bg-white border-2 border-zinc-200 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-shadow">
      {/* ================= HEADER ================= */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Droplet className="text-orange-600" size={20} />
          <h3 className="text-lg font-bold text-zinc-800">
            {tank.tank_name}
          </h3>
        </div>

        {isLow && (
          <div className="flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">
            <AlertTriangle size={12} />
            LOW
          </div>
        )}
      </div>

      {/* ================= TANK VISUAL ================= */}
      <div className="relative mb-4">
        {/* Tank Container */}
        <div className="w-full h-64 bg-zinc-100 rounded-lg border-4 border-zinc-300 overflow-hidden relative">
          {/* Liquid */}
          <div
            className={`absolute bottom-0 w-full transition-all duration-1000 ease-out ${
              isLow
                ? "bg-gradient-to-t from-red-400 to-red-300"
                : "bg-gradient-to-t from-orange-500 to-orange-400"
            }`}
            style={{ height: `${fillPercentage}%` }}
          >
            {/* Liquid Surface Animation */}
            <div className="absolute top-0 w-full h-2 bg-white opacity-30 animate-pulse" />
          </div>

          {/* Level Marks */}
          {[25, 50, 75].map((mark) => (
            <div
              key={mark}
              className="absolute w-full border-t border-dashed border-zinc-400 opacity-50"
              style={{ bottom: `${mark}%` }}
            >
              <span className="absolute right-2 -top-2 text-[10px] font-bold text-zinc-500">
                {mark}%
              </span>
            </div>
          ))}

          {/* Current Level Indicator */}
          <div
            className="absolute w-full transition-all duration-1000"
            style={{ bottom: `${fillPercentage}%` }}
          >
            <div className="flex items-center">
              <div className="flex-1 border-t-2 border-orange-700" />
              <div className="px-2 py-0.5 bg-orange-700 text-white text-xs font-bold rounded">
                {fillPercentage.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= TANK STATS ================= */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-zinc-50 rounded-lg p-3 border border-zinc-200">
          <div className="text-[10px] font-bold uppercase text-zinc-500 mb-1">
            Current Level
          </div>
          <div className="text-xl font-bold text-zinc-800">
            {(tank.current_meter_level ?? 0).toFixed(2)}
          </div>
          <div className="text-xs text-zinc-600">meters</div>
        </div>

        <div className="bg-orange-50 rounded-lg p-3 border border-orange-200">
          <div className="text-[10px] font-bold uppercase text-orange-700 mb-1">
            Volume
          </div>
          <div className="text-xl font-bold text-orange-700">
            {(tank.current_kl ?? 0).toFixed(2)}
          </div>
          <div className="text-xs text-orange-600">KL</div>
        </div>

        <div className="bg-zinc-50 rounded-lg p-3 border border-zinc-200">
          <div className="text-[10px] font-bold uppercase text-zinc-500 mb-1">
            KL per Meter
          </div>
          <div className="text-lg font-bold text-zinc-800">
            {tank.kl_per_meter}
          </div>
        </div>

        <div className="bg-zinc-50 rounded-lg p-3 border border-zinc-200">
          <div className="text-[10px] font-bold uppercase text-zinc-500 mb-1">
            Capacity
          </div>
          <div className="text-lg font-bold text-zinc-800">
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
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ================= SUMMARY CARD ================= */}
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-medium opacity-90 mb-1">
              Total {selectedOilType} Stock
            </div>
            <div className="text-4xl font-bold">
              {tankStatus.total_kl.toFixed(2)} KL
            </div>
            <div className="text-xs opacity-75 mt-1">
              Last Updated:{" "}
              {new Date(tankStatus.last_updated).toLocaleString()}
            </div>
          </div>

          <div className="p-4 bg-white bg-opacity-20 rounded-xl">
            <Droplet size={40} />
          </div>
        </div>
      </div>

      {/* ================= TANK LIST ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {tankStatus.tanks.map((tank) => (
          <TankDisplay key={tank.id} tank={tank} />
        ))}
      </div>
    </div>
  );
}
