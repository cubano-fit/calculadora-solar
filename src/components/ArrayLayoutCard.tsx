import { SolarInstallationPlan } from '../utils/solarCalculator';

interface ArrayLayoutCardProps {
  plan: SolarInstallationPlan;
}

export function ArrayLayoutCard({ plan }: ArrayLayoutCardProps) {
  const { mounting, arrayLayout, recommendedTiltDeg, targetDirection } = plan;
  const isSingleRow = arrayLayout.arrangement === 'single_row';

  const formatMeters = (cm: number) => `${(cm / 100).toFixed(2)} m`;

  // SVG rendering for multi-row winter shadow clearance
  const renderMultiRowShadowSvg = () => {
    const baseY = 185;
    const panelLenPx = 95;
    const tiltRad = (recommendedTiltDeg * Math.PI) / 180;
    const panelBasePx = panelLenPx * Math.cos(tiltRad);
    const panelHeightPx = panelLenPx * Math.sin(tiltRad);

    // Scale gap proportionally (clamped for visual legibility)
    const ratio =
      mounting.horizontalFootprintCm > 0
        ? arrayLayout.clearRowGapCm / mounting.horizontalFootprintCm
        : 0.5;
    const gapPx = Math.min(180, Math.max(18, panelBasePx * ratio));

    const row1X = 72;
    const row1TopX = row1X + panelBasePx;
    const row1TopY = baseY - panelHeightPx;

    const row2X = row1TopX + gapPx;
    const row2TopX = row2X + panelBasePx;
    const row2TopY = baseY - panelHeightPx;

    return (
      <svg
        viewBox="0 0 540 230"
        className="h-auto w-full"
        role="img"
        aria-label={`Diagrama de sombra invernal entre ${arrayLayout.rows} filas de paneles separados por ${arrayLayout.clearRowGapCm} centímetros`}
      >
        <defs>
          <linearGradient id="multiSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="540" height="230" fill="url(#multiSky)" />

        {/* Winter sun low on left */}
        <circle cx="44" cy="46" r="13" fill="#F59E0B" />
        <circle cx="44" cy="46" r="19" fill="#F59E0B" fillOpacity="0.18" />

        {/* Critical winter solstice ray grazing top of Row 1 to bottom of Row 2 */}
        <line
          x1="44"
          y1="46"
          x2={row2X}
          y2={baseY}
          stroke="#D97706"
          strokeWidth="1.6"
          strokeDasharray="6 4"
        />

        {/* Ground / Roof reference */}
        <rect x="24" y={baseY} width="492" height="45" fill="#E2E8F0" fillOpacity="0.55" />
        <line x1="24" y1={baseY} x2="516" y2={baseY} stroke="#64748B" strokeWidth="2.2" />

        {/* Shadow cast behind Row 1 */}
        {arrayLayout.clearRowGapCm > 0 && (
          <line
            x1={row1TopX}
            y1={baseY}
            x2={row2X}
            y2={baseY}
            stroke="#94A3B8"
            strokeWidth="5"
            strokeOpacity="0.55"
          />
        )}

        {/* Row 1 (Front) */}
        <line
          x1={row1TopX}
          y1={row1TopY}
          x2={row1TopX}
          y2={baseY}
          stroke="#475569"
          strokeWidth="3"
        />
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
          strokeOpacity="0.7"
        />

        {/* Row 2 (Back) */}
        <line
          x1={row2TopX}
          y1={row2TopY}
          x2={row2TopX}
          y2={baseY}
          stroke="#475569"
          strokeWidth="3"
        />
        <line
          x1={row2X}
          y1={baseY}
          x2={row2TopX}
          y2={row2TopY}
          stroke="#0F172A"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <line
          x1={row2X}
          y1={baseY}
          x2={row2TopX}
          y2={row2TopY}
          stroke="#38BDF8"
          strokeWidth="2"
          strokeOpacity="0.7"
        />

        {/* Labels for rows */}
        <text
          x={(row1X + row1TopX) / 2}
          y={row1TopY - 12}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="600"
          fill="#0F172A"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          Fila 1 (delante)
        </text>
        <text
          x={(row2X + row2TopX) / 2}
          y={row2TopY - 12}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="600"
          fill="#0F172A"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          Fila 2 (atrás)
        </text>

        {/* Clear gap dimension line */}
        <line x1={row1TopX} y1={baseY + 14} x2={row2X} y2={baseY + 14} stroke="#D97706" strokeWidth="1.5" />
        <line x1={row1TopX} y1={baseY + 9} x2={row1TopX} y2={baseY + 19} stroke="#D97706" strokeWidth="1.5" />
        <line x1={row2X} y1={baseY + 9} x2={row2X} y2={baseY + 19} stroke="#D97706" strokeWidth="1.5" />
        <text
          x={(row1TopX + row2X) / 2}
          y={baseY + 29}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          fill="#B45309"
          fontFamily="JetBrains Mono, monospace"
        >
          Libre: {arrayLayout.clearRowGapCm} cm
        </text>

        {/* Center-to-center pitch indicator at top */}
        <line x1={row1X} y1="26" x2={row2X} y2="26" stroke="#334155" strokeWidth="1.25" />
        <line x1={row1X} y1="21" x2={row1X} y2="31" stroke="#334155" strokeWidth="1.25" />
        <line x1={row2X} y1="21" x2={row2X} y2="31" stroke="#334155" strokeWidth="1.25" />
        <text
          x={(row1X + row2X) / 2}
          y="20"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="600"
          fill="#0F172A"
          fontFamily="JetBrains Mono, monospace"
        >
          Inicio a inicio: {arrayLayout.rowPitchCm} cm
        </text>

        {/* Winter sun angle note */}
        <text
          x="498"
          y="20"
          textAnchor="end"
          fontSize="10"
          fill="#64748B"
          fontFamily="JetBrains Mono, monospace"
        >
          Sol invierno: {mounting.winterSunAngleDeg}°
        </text>
      </svg>
    );
  };

  // SVG rendering for single-row linear array
  const renderSingleRowSvg = () => {
    const visiblePanels = Math.min(arrayLayout.panelsPerRow, 8);
    const totalInnerWidth = 420;
    const gapPx = visiblePanels > 1 ? 6 : 0;
    const panelW = (totalInnerWidth - gapPx * (visiblePanels - 1)) / visiblePanels;
    const startX = 60;
    const topY = 48;
    const panelH = mounting.panelOrientation === 'portrait' ? 96 : 62;

    return (
      <svg
        viewBox="0 0 540 200"
        className="h-auto w-full"
        role="img"
        aria-label={`Distribución en línea de ${arrayLayout.totalPanels} paneles ocupando ${arrayLayout.totalWidthCm} centímetros de ancho`}
      >
        <rect width="540" height="200" fill="#F8FAFC" />

        {Array.from({ length: visiblePanels }).map((_, i) => {
          const x = startX + i * (panelW + gapPx);
          return (
            <g key={i}>
              <rect
                x={x}
                y={topY}
                width={panelW}
                height={panelH}
                rx="3"
                fill="#0F172A"
                stroke="#38BDF8"
                strokeWidth="1.2"
              />
              <line
                x1={x + panelW / 2}
                y1={topY + 3}
                x2={x + panelW / 2}
                y2={topY + panelH - 3}
                stroke="#334155"
                strokeWidth="0.8"
              />
              <line
                x1={x + 3}
                y1={topY + panelH / 2}
                x2={x + panelW - 3}
                y2={topY + panelH / 2}
                stroke="#334155"
                strokeWidth="0.8"
              />
            </g>
          );
        })}

        {arrayLayout.panelsPerRow > 8 && (
          <text
            x="270"
            y={topY + panelH + 16}
            textAnchor="middle"
            fontSize="10"
            fill="#64748B"
            fontFamily="DM Sans, sans-serif"
          >
            Mostrando 8 de {arrayLayout.panelsPerRow} paneles en la fila
          </text>
        )}

        {/* Total width dimension */}
        <line
          x1={startX}
          y1={topY + panelH + 28}
          x2={startX + totalInnerWidth}
          y2={topY + panelH + 28}
          stroke="#D97706"
          strokeWidth="1.5"
        />
        <line
          x1={startX}
          y1={topY + panelH + 23}
          x2={startX}
          y2={topY + panelH + 33}
          stroke="#D97706"
          strokeWidth="1.5"
        />
        <line
          x1={startX + totalInnerWidth}
          y1={topY + panelH + 23}
          x2={startX + totalInnerWidth}
          y2={topY + panelH + 33}
          stroke="#D97706"
          strokeWidth="1.5"
        />
        <text
          x="270"
          y={topY + panelH + 44}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#B45309"
          fontFamily="JetBrains Mono, monospace"
        >
          Ancho total en línea: {arrayLayout.totalWidthCm} cm ({formatMeters(arrayLayout.totalWidthCm)})
        </text>
      </svg>
    );
  };

  return (
    <section
      id="distribucion"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Distribución del arreglo y distancia sin sombra
          </h3>
          <p className="text-xs text-slate-500">
            {isSingleRow
              ? `1 fila en línea de ${arrayLayout.panelsPerRow} ${arrayLayout.panelsPerRow === 1 ? 'panel' : 'paneles'} (${mounting.horizontalSideCm} × ${mounting.slopedSideCm} cm en ${mounting.panelOrientation === 'portrait' ? 'vertical' : 'horizontal'})`
              : `${arrayLayout.rows} filas × ${arrayLayout.panelsPerRow} paneles (${arrayLayout.totalPanels} total) orientados al ${targetDirection.toLowerCase()}`}
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          Módulo {mounting.panelLengthCm} × {mounting.panelWidthCm} cm
        </span>
      </div>

      {/* Visual Diagram */}
      <div className="overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
        {isSingleRow ? renderSingleRowSvg() : renderMultiRowShadowSvg()}
      </div>

      {/* 4-Column Dimension Breakdown */}
      <div className="mt-4 grid grid-cols-2 divide-y divide-slate-100 rounded-lg border border-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-3">
          <div className="text-[11px] font-medium text-slate-500">Cantidad total</div>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums" data-testid="array-total-panels">
            {arrayLayout.totalPanels} {arrayLayout.totalPanels === 1 ? 'panel' : 'paneles'}
          </div>
          <div className="text-[11px] text-slate-500">
            {isSingleRow ? 'En línea (1 fila)' : `${arrayLayout.rows} filas × ${arrayLayout.panelsPerRow}/fila`}
          </div>
        </div>

        <div className="p-3">
          <div className="text-[11px] font-medium text-slate-500">Espacio libre entre filas</div>
          <div className="mt-0.5 font-mono text-base font-bold text-amber-600 tabular-nums" data-testid="array-clear-gap">
            {isSingleRow ? '0 cm' : `${arrayLayout.clearRowGapCm} cm`}
          </div>
          <div className="text-[11px] text-slate-500">
            {isSingleRow ? 'Sin sombra trasera' : 'Pasillo libre de sombra'}
          </div>
        </div>

        <div className="p-3">
          <div className="text-[11px] font-medium text-slate-500">
            {isSingleRow ? 'Ancho total ocupado' : 'Distancia inicio a inicio'}
          </div>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums" data-testid="array-row-pitch">
            {isSingleRow ? `${arrayLayout.totalWidthCm} cm` : `${arrayLayout.rowPitchCm} cm`}
          </div>
          <div className="text-[11px] text-slate-500">
            {isSingleRow ? formatMeters(arrayLayout.totalWidthCm) : 'Paso entre filas'}
          </div>
        </div>

        <div className="p-3">
          <div className="text-[11px] font-medium text-slate-500">Área mínima requerida</div>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums" data-testid="array-total-area">
            {arrayLayout.totalRoofAreaM2} m²
          </div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
            {formatMeters(arrayLayout.totalWidthCm)} × {formatMeters(arrayLayout.totalDepthCm)}
          </div>
        </div>
      </div>

      {!isSingleRow && (
        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          {arrayLayout.clearRowGapCm === 0
            ? 'Al quedar coplanar al techo, la fila delantera no proyecta sombra sobre la fila trasera; basta dejar 2 cm entre módulos para las grapas.'
            : `Para que la fila delantera no dé sombra a la trasera en el solsticio de invierno (sol a ${mounting.winterSunAngleDeg}°), deja al menos ${arrayLayout.clearRowGapCm} cm libres entre el borde trasero de una fila y el delantero de la siguiente (${arrayLayout.rowPitchCm} cm de inicio a inicio).`}
        </p>
      )}
    </section>
  );
}
