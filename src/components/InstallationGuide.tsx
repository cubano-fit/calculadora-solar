import { SolarInstallationPlan } from '../utils/solarCalculator';

interface InstallationGuideProps {
  plan: SolarInstallationPlan;
  locationLabel: string;
}

export function InstallationGuide({ plan, locationLabel }: InstallationGuideProps) {
  const flatComparison = plan.comparisons.find((c) => c.tiltDeg === 0);
  const optimalComparison = plan.comparisons[0];
  const flatLossPct =
    flatComparison && optimalComparison
      ? Math.max(0, optimalComparison.annualEfficiencyPct - flatComparison.annualEfficiencyPct)
      : 0;

  return (
    <section id="guia" className="border-t border-slate-200 pt-10">
      <div className="mb-6 max-w-2xl">
        <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
          Guía rápida de instalación para {locationLabel}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Recomendaciones prácticas adaptadas a tu latitud ({plan.absLat}°) y hemisferio ({plan.hemisphereLabel}).
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-amber-700">01 · Regla de latitud y estación</div>
          <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
            ¿Por qué cambiar el ángulo según la época?
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            El ángulo ideal depende directamente de tu latitud y la altura del sol. En{' '}
            <span className="font-medium text-slate-800">{locationLabel}</span>, la referencia base es{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{plan.annualTiltDeg}°</span>.
            En invierno el sol viaja más bajo, así que conviene subir la inclinación a{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{plan.winterTiltDeg}°</span>; en verano el sol sube más, reduciendo el ángulo a{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{plan.summerTiltDeg}°</span>.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-amber-700">02 · Orientación cardinal exacta</div>
          <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
            Hacia dónde apuntar los paneles
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            En el <span className="font-medium text-slate-800">{plan.hemisphereLabel}</span> los paneles deben mirar hacia el{' '}
            <span className="font-semibold text-slate-900">{plan.targetDirection}</span> (azimut{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{plan.azimuthDeg}°</span>).
            Usa la flecha ámbar en el mapa satelital superior para alinear la estructura con los bordes de tu techo y evitar sombras entre 10:00 y 15:00 h.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-rose-700">03 · Consejo importante de rendimiento</div>
          <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
            Evita dejarlos completamente planos o verticales
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Dejar el panel totalmente horizontal (0°) en esta ubicación reduce la captación anual en{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              ~{flatLossPct}%
            </span>{' '}
            respecto al ángulo óptimo y favorece la acumulación de polvo y agua. Si instalas varias filas, deja al menos{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {plan.mounting.clearRowGapCm} cm
            </span>{' '}
            libres entre filas ({plan.mounting.minRowSpacingCm} cm de inicio a inicio) para que la fila delantera no proyecte sombra en invierno.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-emerald-700">04 · Hack útil para soporte fijo</div>
          <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
            Sin estructura ajustable: usa tu latitud fija
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Si tu soporte es fijo y no puedes cambiar el ángulo entre estaciones, instala el panel a{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {plan.annualTiltDeg}°
            </span>{' '}
            (cercano a tu latitud; óptimo anual NREL{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {plan.nrelOptimizedAnnualDeg}°
            </span>
            ). Para un lado inclinado de{' '}
            <span className="font-mono tabular-nums">{plan.mounting.slopedSideCm} cm</span> sobre tu techo de{' '}
            <span className="font-mono tabular-nums">{plan.mounting.roofPitchDeg}°</span>, eleva la parte trasera{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {plan.mounting.rearLegHeightCm} cm
            </span>.
          </p>
        </div>
      </div>
    </section>
  );
}
