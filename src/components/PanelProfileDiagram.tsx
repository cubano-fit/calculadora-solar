import { SeasonMode } from '../utils/solarCalculator';

interface PanelProfileDiagramProps {
  recommendedTiltDeg: number;
  roofPitchDeg: number;
  rearLegHeightCm: number;
  horizontalFootprintCm: number;
  panelLengthCm: number;
  selectedSeason: SeasonMode;
  targetDirection: string;
}

export function PanelProfileDiagram({
  recommendedTiltDeg,
  roofPitchDeg,
  rearLegHeightCm,
  horizontalFootprintCm,
  panelLengthCm,
  selectedSeason,
  targetDirection,
}: PanelProfileDiagramProps) {
  // SVG coordinate space: 520 x 270
  // Pivot point (front/bottom edge of panel) at (150, 210)
  const pivotX = 145;
  const pivotY = 208;
  const visualLength = 195;

  const panelRad = (recommendedTiltDeg * Math.PI) / 180;
  const roofRad = (roofPitchDeg * Math.PI) / 180;

  // Panel extends right & up (facing left toward sun)
  const topX = pivotX + visualLength * Math.cos(panelRad);
  const topY = pivotY - visualLength * Math.sin(panelRad);

  // Roof line extends from left to right through pivot
  const roofLeftX = 50;
  const roofLeftY = pivotY + (pivotX - roofLeftX) * Math.tan(roofRad);
  const roofRightX = 435;
  const roofRightY = pivotY - (roofRightX - pivotX) * Math.tan(roofRad);

  // Point on roof directly beneath panel topX
  const strutBaseY = pivotY - (topX - pivotX) * Math.tan(roofRad);

  // Sun position depends on season (perpendicular to ideal tilt)
  const sunRayAngle =
    selectedSeason === 'winter'
      ? Math.max(18, 90 - recommendedTiltDeg)
      : selectedSeason === 'summer'
        ? Math.min(82, 90 - recommendedTiltDeg)
        : 90 - recommendedTiltDeg;

  const sunRad = (sunRayAngle * Math.PI) / 180;
  const sunX = 130 - Math.cos(sunRad) * 65;
  const sunY = 110 - Math.sin(sunRad) * 65;

  // Midpoint of panel for sun ray target
  const midX = (pivotX + topX) / 2;
  const midY = (pivotY + topY) / 2;

  // Arc path for tilt angle
  const arcRadius = 64;
  const arcEndX = pivotX + arcRadius * Math.cos(panelRad);
  const arcEndY = pivotY - arcRadius * Math.sin(panelRad);

  const seasonLabel: Record<SeasonMode, string> = {
    annual: 'Sol promedio anual',
    winter: 'Sol bajo de invierno',
    summer: 'Sol alto de verano',
    equinox: 'Equinoccio (Primavera / Otoño)',
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Esquema lateral de montaje
          </h3>
          <p className="text-xs text-slate-500">
            {seasonLabel[selectedSeason]} · Panel orientado al {targetDirection.toLowerCase()}
          </p>
        </div>
        <div className="font-mono text-xs text-slate-600 tabular-nums">
          Lado inclinado: {panelLengthCm} cm
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
        <svg
          viewBox="0 0 520 265"
          className="h-auto w-full"
          role="img"
          aria-label={`Diagrama de perfil mostrando panel solar inclinado a ${recommendedTiltDeg} grados sobre techo de ${roofPitchDeg} grados`}
        >
          <defs>
            <linearGradient id="panelSurface" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="skyWash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0" />
            </linearGradient>
          </defs>

          <rect width="520" height="265" fill="url(#skyWash)" />

          {/* Reference horizontal line */}
          <line
            x1="45"
            y1={pivotY}
            x2="455"
            y2={pivotY}
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <text
            x="462"
            y={pivotY + 4}
            fontSize="10"
            fill="#64748B"
            fontFamily="JetBrains Mono, monospace"
          >
            0° horiz.
          </text>

          {/* Sun icon & incoming rays */}
          <g>
            <circle cx={sunX} cy={sunY} r="14" fill="#F59E0B" />
            <circle cx={sunX} cy={sunY} r="20" fill="#F59E0B" fillOpacity="0.18" />
            {[-26, 0, 26].map((offset) => {
              const targetX = midX + offset * Math.cos(panelRad);
              const targetY = midY - offset * Math.sin(panelRad);
              return (
                <line
                  key={offset}
                  x1={sunX + (targetX - sunX) * 0.25}
                  y1={sunY + (targetY - sunY) * 0.25}
                  x2={targetX - (targetX - sunX) * 0.08}
                  y2={targetY - (targetY - sunY) * 0.08}
                  stroke="#D97706"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
              );
            })}
          </g>

          {/* Roof / ground surface */}
          <polygon
            points={`${roofLeftX},${roofLeftY} ${roofRightX},${roofRightY} ${roofRightX},265 ${roofLeftX},265`}
            fill="#E2E8F0"
            fillOpacity="0.6"
          />
          <line
            x1={roofLeftX}
            y1={roofLeftY}
            x2={roofRightX}
            y2={roofRightY}
            stroke="#64748B"
            strokeWidth="2.5"
          />

          {/* Rear mounting strut (only if panel is steeper than roof) */}
          {recommendedTiltDeg > roofPitchDeg && (
            <g>
              <line
                x1={topX}
                y1={topY}
                x2={topX}
                y2={strutBaseY}
                stroke="#475569"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Dimension indicator to the right of rear strut */}
              <line
                x1={topX + 16}
                y1={topY}
                x2={topX + 16}
                y2={strutBaseY}
                stroke="#D97706"
                strokeWidth="1.25"
              />
              <line
                x1={topX + 12}
                y1={topY}
                x2={topX + 20}
                y2={topY}
                stroke="#D97706"
                strokeWidth="1.25"
              />
              <line
                x1={topX + 12}
                y1={strutBaseY}
                x2={topX + 20}
                y2={strutBaseY}
                stroke="#D97706"
                strokeWidth="1.25"
              />
              <text
                x={topX + 25}
                y={(topY + strutBaseY) / 2 + 4}
                fontSize="11"
                fontWeight="600"
                fill="#B45309"
                fontFamily="JetBrains Mono, monospace"
              >
                {rearLegHeightCm} cm
              </text>
            </g>
          )}

          {/* Solar panel body */}
          <line
            x1={pivotX}
            y1={pivotY}
            x2={topX}
            y2={topY}
            stroke="url(#panelSurface)"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <line
            x1={pivotX}
            y1={pivotY}
            x2={topX}
            y2={topY}
            stroke="#38BDF8"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeOpacity="0.65"
          />

          {/* Pivot hinge marker */}
          <circle cx={pivotX} cy={pivotY} r="4.5" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />

          {/* Tilt angle arc */}
          <path
            d={`M ${pivotX + arcRadius} ${pivotY} A ${arcRadius} ${arcRadius} 0 0 0 ${arcEndX} ${arcEndY}`}
            fill="none"
            stroke="#D97706"
            strokeWidth="2"
          />
          <text
            x={pivotX + arcRadius + 10}
            y={pivotY - Math.max(12, Math.sin(panelRad / 2) * arcRadius)}
            fontSize="14"
            fontWeight="700"
            fill="#0F172A"
            fontFamily="JetBrains Mono, monospace"
          >
            {recommendedTiltDeg}°
          </text>

          {/* Horizontal footprint label */}
          <text
            x={(pivotX + topX) / 2}
            y={246}
            textAnchor="middle"
            fontSize="11"
            fill="#475569"
            fontFamily="JetBrains Mono, monospace"
          >
            Base proyectada: {horizontalFootprintCm} cm · Techo: {roofPitchDeg}°
          </text>
        </svg>
      </div>
    </div>
  );
}
