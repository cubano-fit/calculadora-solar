import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, Sun } from 'lucide-react';
import {
  getHourlySolarSimulation,
  SeasonMode,
  SolarInstallationPlan,
} from '../utils/solarCalculator';

interface HourlyShadowSimulatorProps {
  plan: SolarInstallationPlan;
  arrayAzimuthDeg: number;
}

const SIM_SEASONS: Array<{ id: SeasonMode; label: string }> = [
  { id: 'winter', label: 'Invierno' },
  { id: 'equinox', label: 'Equinoccio' },
  { id: 'summer', label: 'Verano' },
];

export function HourlyShadowSimulator({
  plan,
  arrayAzimuthDeg,
}: HourlyShadowSimulatorProps) {
  const [hourDecimal, setHourDecimal] = useState<number>(10.5);
  const [simSeason, setSimSeason] = useState<SeasonMode>(
    plan.selectedSeason === 'annual' ? 'winter' : plan.selectedSeason
  );
  const [playing, setPlaying] = useState<boolean>(false);

  useEffect(() => {
    if (plan.selectedSeason !== 'annual') {
      setSimSeason(plan.selectedSeason);
    }
  }, [plan.selectedSeason]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setHourDecimal((prev) => {
        const next = prev + 0.25;
        return next > 18.5 ? 6.5 : next;
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [playing]);

  const sim = useMemo(
    () =>
      getHourlySolarSimulation({
        lat: plan.lat,
        season: simSeason,
        hourDecimal,
        panelTiltDeg: plan.recommendedTiltDeg,
        panelAzimuthDeg: arrayAzimuthDeg,
        slopedSideCm: plan.mounting.slopedSideCm,
        roofPitchDeg: plan.mounting.roofPitchDeg,
        clearRowGapCm: plan.arrayLayout.clearRowGapCm,
        arrangement: plan.arrayLayout.arrangement,
      }),
    [plan, simSeason, hourDecimal, arrayAzimuthDeg]
  );

  // SVG layout coordinates (560 x 215)
  const baseY = 172;
  const panelLenPx = 88;
  const tiltRad = (plan.recommendedTiltDeg * Math.PI) / 180;
  const panelBasePx = panelLenPx * Math.cos(tiltRad);
  const panelHeightPx = Math.max(6, panelLenPx * Math.sin(tiltRad));

  const isSingleRow = plan.arrayLayout.arrangement === 'single_row';
  const footprintCm = Math.max(30, plan.mounting.horizontalFootprintCm);
  const pxPerCm = panelBasePx / footprintCm;

  const gapPx = isSingleRow
    ? 0
    : Math.min(180, Math.max(24, plan.arrayLayout.clearRowGapCm * pxPerCm));

  const row1X = 115;
  const row1TopX = row1X + panelBasePx;
  const row1TopY = baseY - panelHeightPx;

  const row2X = row1TopX + gapPx;
  const row2TopX = row2X + panelBasePx;
  const row2TopY = baseY - panelHeightPx;

  const rawShadowPx = sim.isDaylight ? sim.shadowLengthCm * pxPerCm : 0;
  const shadowEndX = Math.min(535, row1TopX + rawShadowPx);

  // Sun position on profile sky arc
  const sunProfileRad = (Math.max(6, sim.profileElevationDeg) * Math.PI) / 180;
  const sunRayDist = 118;
  const sunX = Math.max(32, row1TopX - Math.cos(sunProfileRad) * sunRayDist);
  const sunY = Math.max(24, row1TopY - Math.sin(sunProfileRad) * sunRayDist);

  const isGoldenHour = sim.isDaylight && sim.sunAltitudeDeg < 20;

  return (
    <section
      id="simulador"
      aria-label="Simulador solar hora por hora"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Simulador de sol y sombra hora por hora
          </h3>
          <p className="text-xs text-slate-500">
            Mueve el horario para probar la sombra proyectada sobre la fila trasera según la estación.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Estación del simulador"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          >
            {SIM_SEASONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSimSeason(s.id)}
                aria-pressed={simSeason === s.id}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  simSeason === s.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPlaying((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              playing
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            }`}
          >
            {playing ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simular día</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Hour Slider */}
      <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="sim-hour-slider"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700"
          >
            <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            <span>Hora solar del día</span>
          </label>
          <span
            className="font-mono text-sm font-bold text-slate-900 tabular-nums"
            data-testid="sim-hour-label"
          >
            {sim.hourLabel} h
          </span>
        </div>
        <input
          id="sim-hour-slider"
          type="range"
          min={6}
          max={19}
          step={0.25}
          value={hourDecimal}
          onChange={(e) => {
            setPlaying(false);
            setHourDecimal(Number(e.target.value));
          }}
          className="mt-2 w-full accent-amber-500"
        />
        <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
          <span>06:00</span>
          <span>09:00</span>
          <span>12:00 (mediodía)</span>
          <span>15:00</span>
          <span>19:00</span>
        </div>
      </div>

      {/* Live Shadow Cross-Section SVG */}
      <div className="overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
        <svg
          viewBox="0 0 560 226"
          className="h-auto w-full"
          role="img"
          aria-label={`Simulación solar a las ${sim.hourLabel}: altura solar ${sim.sunAltitudeDeg} grados, largo de sombra ${sim.shadowLengthCm} centímetros`}
        >
          <defs>
            <linearGradient id="simSkyDay" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={!sim.isDaylight ? '#0F172A' : isGoldenHour ? '#FDE68A' : '#E0F2FE'}
                stopOpacity={!sim.isDaylight ? 0.92 : 0.65}
              />
              <stop offset="100%" stopColor="#F8FAFC" stopOpacity={sim.isDaylight ? 0.1 : 0.7} />
            </linearGradient>
          </defs>

          <rect width="560" height="226" fill="url(#simSkyDay)" />

          {/* Ground / roof plane */}
          <rect x="20" y={baseY} width="520" height="54" fill="#E2E8F0" fillOpacity="0.7" />
          <line x1="20" y1={baseY} x2="540" y2={baseY} stroke="#64748B" strokeWidth="2.2" />

          {/* Sun & incoming ray when daylight */}
          {sim.isDaylight && (
            <g>
              <circle cx={sunX} cy={sunY} r="13" fill={isGoldenHour ? '#EA580C' : '#F59E0B'} />
              <circle
                cx={sunX}
                cy={sunY}
                r="20"
                fill={isGoldenHour ? '#EA580C' : '#F59E0B'}
                fillOpacity="0.2"
              />
              <line
                x1={sunX}
                y1={sunY}
                x2={shadowEndX}
                y2={baseY}
                stroke="#D97706"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
            </g>
          )}

          {/* Cast shadow behind Row 1 */}
          {sim.isDaylight && rawShadowPx > 0 && (
            <line
              x1={row1TopX}
              y1={baseY}
              x2={shadowEndX}
              y2={baseY}
              stroke={sim.shadedRowPct > 0 ? '#E11D48' : '#64748B'}
              strokeWidth="6"
              strokeOpacity="0.65"
            />
          )}

          {/* Row 1 (Front) */}
          <line x1={row1TopX} y1={row1TopY} x2={row1TopX} y2={baseY} stroke="#475569" strokeWidth="3" />
          <line
            x1={row1X}
            y1={baseY}
            x2={row1TopX}
            y2={row1TopY}
            stroke="#0F172A"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <line
            x1={row1X}
            y1={baseY}
            x2={row1TopX}
            y2={row1TopY}
            stroke="#38BDF8"
            strokeWidth="2"
            strokeOpacity="0.75"
          />
          <text
            x={(row1X + row1TopX) / 2}
            y={baseY + 15}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="600"
            fill="#1E293B"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Fila 1
          </text>

          {/* Row 2 (Back, if multi-row) */}
          {!isSingleRow && (
            <g>
              <line x1={row2TopX} y1={row2TopY} x2={row2TopX} y2={baseY} stroke="#475569" strokeWidth="3" />
              <line
                x1={row2X}
                y1={baseY}
                x2={row2TopX}
                y2={row2TopY}
                stroke={sim.shadedRowPct > 0 ? '#9F1239' : '#0F172A'}
                strokeWidth="8"
                strokeLinecap="round"
              />
              <line
                x1={row2X}
                y1={baseY}
                x2={row2TopX}
                y2={row2TopY}
                stroke={sim.shadedRowPct > 0 ? '#FDA4AF' : '#38BDF8'}
                strokeWidth="2"
                strokeOpacity="0.8"
              />
              <text
                x={(row2X + row2TopX) / 2}
                y={baseY + 15}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#1E293B"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Fila 2
              </text>
            </g>
          )}

          {/* Shadow length annotation */}
          {sim.isDaylight && (
            <text
              x="280"
              y={baseY + 37}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill={sim.shadedRowPct > 0 ? '#BE123C' : '#334155'}
              fontFamily="JetBrains Mono, monospace"
            >
              Sombra proyectada a las {sim.hourLabel}: {sim.shadowLengthCm} cm
              {!isSingleRow ? ` (pasillo disponible: ${plan.arrayLayout.clearRowGapCm} cm)` : ''}
            </text>
          )}
        </svg>
      </div>

      {/* 4-Column Real-Time Telemetry Strip */}
      <div className="mt-4 grid grid-cols-2 divide-y divide-slate-100 rounded-lg border border-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-3">
          <div className="text-[11px] font-medium text-slate-500">Altura solar</div>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums" data-testid="sim-sun-alt">
            {sim.sunAltitudeDeg}°
          </div>
          <div className="text-[11px] text-slate-500">Sobre el horizonte</div>
        </div>

        <div className="p-3">
          <div className="text-[11px] font-medium text-slate-500">Posición cardinal sol</div>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
            {sim.sunAzimuthDeg}°
          </div>
          <div className="text-[11px] text-slate-500">Azimut solar actual</div>
        </div>

        <div className="p-3">
          <div className="text-[11px] font-medium text-slate-500">Captación directa</div>
          <div className="mt-0.5 font-mono text-base font-bold text-amber-600 tabular-nums" data-testid="sim-capture-pct">
            {sim.instantCapturePct}%
          </div>
          <div className="text-[11px] text-slate-500">Rendimiento a esta hora</div>
        </div>

        <div className="p-3">
          <div className="text-[11px] font-medium text-slate-500">Estado de sombra</div>
          <div
            className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
              !sim.isDaylight
                ? 'text-slate-500'
                : sim.shadedRowPct > 0
                  ? 'text-rose-600'
                  : 'text-emerald-700'
            }`}
            data-testid="sim-shadow-status"
          >
            {sim.isDaylight ? (sim.shadedRowPct > 0 ? `${sim.shadedRowPct}% sombra` : 'Sin sombra') : 'Noche'}
          </div>
          <div className="text-[11px] text-slate-500 truncate">{sim.statusLabel}</div>
        </div>
      </div>
    </section>
  );
}
