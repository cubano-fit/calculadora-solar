import { useState } from 'react';
import { EfficiencyComparison, MonthlySolarPoint } from '../utils/solarCalculator';

interface MonthlyTiltChartProps {
  monthlyCurve: MonthlySolarPoint[];
  recommendedTiltDeg: number;
  comparisons: EfficiencyComparison[];
}

export function MonthlyTiltChart({
  monthlyCurve,
  recommendedTiltDeg,
  comparisons,
}: MonthlyTiltChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxTilt = 75;
  const activePoint = hoveredIdx !== null ? monthlyCurve[hoveredIdx] : null;

  return (
    <div id="rendimiento" className="grid gap-6 lg:grid-cols-12">
      {/* 12-month optimal tilt curve */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Inclinación óptima mes a mes
            </h3>
            <p className="text-xs text-slate-500">
              {activePoint
                ? `${activePoint.monthFull}: inclinación ${activePoint.optimalTiltDeg}° · altura solar ${activePoint.noonAltitudeDeg}°`
                : `Línea punteada muestra tu ángulo seleccionado (${recommendedTiltDeg}°)`}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            0° – 75°
          </span>
        </div>

        <div className="pt-3">
          <div className="relative h-[160px] border-b border-slate-200">
            {/* Reference dashed line aligned to exact 0..75 deg bar scale */}
            <div
              className="pointer-events-none absolute left-0 right-0 z-10 border-t border-dashed border-amber-600 transition-all duration-200"
              style={{
                bottom: `${Math.min(100, Math.max(0, (recommendedTiltDeg / maxTilt) * 100))}%`,
              }}
            >
              <span className="absolute -top-4 right-0 rounded bg-amber-50 px-1 font-mono text-[10px] font-semibold text-amber-700 tabular-nums">
                {recommendedTiltDeg}°
              </span>
            </div>

            <div className="grid h-full grid-cols-12 items-end gap-1.5 sm:gap-2">
              {monthlyCurve.map((point, idx) => {
                const barHeightPct = Math.max(8, (point.optimalTiltDeg / maxTilt) * 100);
                const isHovered = hoveredIdx === idx;
                return (
                  <button
                    key={point.monthShort}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    aria-label={`${point.monthFull}: ángulo ideal ${point.optimalTiltDeg} grados`}
                    className="group relative flex h-full flex-col items-center justify-end focus:outline-none"
                  >
                    <div
                      className={`w-full rounded-t-sm transition-colors duration-150 ${
                        isHovered
                          ? 'bg-amber-500'
                          : 'bg-slate-800 group-hover:bg-amber-500'
                      }`}
                      style={{ height: `${barHeightPct}%` }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 grid grid-cols-12 gap-1.5 text-center sm:gap-2">
            {monthlyCurve.map((point) => (
              <div key={point.monthShort} className="flex flex-col items-center">
                <span className="font-mono text-[10px] font-medium text-slate-600 tabular-nums">
                  {point.optimalTiltDeg}°
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {point.monthShort}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Efficiency comparison table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
        <div className="mb-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Captación comparada según ángulo
          </h3>
          <p className="text-xs text-slate-500">
            Energía captada frente al seguimiento solar ideal (%)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="pb-2.5 pr-2">Configuración</th>
                <th className="pb-2.5 px-2 text-right">Ángulo</th>
                <th className="pb-2.5 px-2 text-right">Anual</th>
                <th className="pb-2.5 pl-2 text-right">Invierno</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comparisons.map((row, idx) => {
                const isBest = idx === 0;
                const isFlatOrVertical = row.tiltDeg === 0 || row.tiltDeg === 90;
                return (
                  <tr key={row.label} className="h-11">
                    <td
                      className={`pr-2 text-xs sm:text-sm ${
                        isBest ? 'font-semibold text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      {row.label}
                    </td>
                    <td className="px-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {row.tiltDeg}°
                    </td>
                    <td
                      className={`px-2 text-right font-mono text-xs font-semibold tabular-nums ${
                        isBest
                          ? 'text-emerald-700'
                          : isFlatOrVertical && row.annualEfficiencyPct < 80
                            ? 'text-rose-700'
                            : 'text-slate-800'
                      }`}
                    >
                      {row.annualEfficiencyPct}%
                    </td>
                    <td
                      className={`pl-2 text-right font-mono text-xs tabular-nums ${
                        isFlatOrVertical && row.winterEfficiencyPct < 70
                          ? 'font-semibold text-rose-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {row.winterEfficiencyPct}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
