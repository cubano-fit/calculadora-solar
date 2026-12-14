import { useEffect, useState } from 'react';
import { Compass, Smartphone, SlidersHorizontal } from 'lucide-react';
import { clamp, computeAlignmentDelta } from '../utils/solarCalculator';

interface LiveAlignmentToolProps {
  targetAzimuthDeg: number;
  targetDirection: string;
  recommendedTiltDeg: number;
}

interface OrientationEventWithWebkit extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

export function LiveAlignmentTool({
  targetAzimuthDeg,
  targetDirection,
  recommendedTiltDeg,
}: LiveAlignmentToolProps) {
  const [sensorActive, setSensorActive] = useState(false);
  const [sensorStatus, setSensorStatus] = useState<string>(
    'Activa los sensores en tu celular al subir al techo o prueba manualmente con los controles.'
  );
  const [liveHeadingDeg, setLiveHeadingDeg] = useState<number>(
    (targetAzimuthDeg + 25) % 360
  );
  const [liveTiltDeg, setLiveTiltDeg] = useState<number>(
    clamp(recommendedTiltDeg - 8, 0, 90)
  );
  const [manualPreview, setManualPreview] = useState<boolean>(false);

  useEffect(() => {
    if (!sensorActive) return;

    let receivedEvent = false;
    const handleOrientation = (event: OrientationEventWithWebkit) => {
      let heading: number | null = null;
      if (typeof event.webkitCompassHeading === 'number') {
        heading = event.webkitCompassHeading;
      } else if (typeof event.alpha === 'number') {
        heading = (360 - event.alpha) % 360;
      }

      const tilt =
        typeof event.beta === 'number'
          ? Math.round(clamp(Math.abs(event.beta), 0, 90))
          : null;

      if (heading !== null) {
        receivedEvent = true;
        setLiveHeadingDeg(Math.round(((heading % 360) + 360) % 360));
      }
      if (tilt !== null) {
        receivedEvent = true;
        setLiveTiltDeg(tilt);
      }
      if (receivedEvent) {
        setSensorStatus('Sensores activos en vivo: apoya el teléfono sobre el riel o marco del panel.');
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener);
    window.addEventListener('deviceorientation', handleOrientation as EventListener);

    const fallbackTimer = window.setTimeout(() => {
      if (!receivedEvent) {
        setSensorStatus(
          'Este equipo no reporta giroscopio/brújula física; usa los controles de prueba manual debajo.'
        );
        setManualPreview(true);
      }
    }, 1500);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener);
      window.removeEventListener('deviceorientation', handleOrientation as EventListener);
    };
  }, [sensorActive]);

  const handleToggleSensors = async () => {
    if (sensorActive) {
      setSensorActive(false);
      setSensorStatus('Sensores pausados.');
      return;
    }

    const DeviceOrientationCtor = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (DeviceOrientationCtor && typeof DeviceOrientationCtor.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationCtor.requestPermission();
        if (res !== 'granted') {
          setSensorStatus('Permiso de sensores denegado. Puedes usar el ajuste manual.');
          setManualPreview(true);
          return;
        }
      } catch {
        setSensorStatus('No se pudo solicitar permiso de sensores en este navegador.');
        setManualPreview(true);
        return;
      }
    }

    setSensorActive(true);
  };

  const alignment = computeAlignmentDelta({
    currentHeadingDeg: liveHeadingDeg,
    targetHeadingDeg: targetAzimuthDeg,
    currentTiltDeg: liveTiltDeg,
    targetTiltDeg: recommendedTiltDeg,
  });

  const bothAligned = alignment.headingAligned && alignment.tiltAligned;

  return (
    <section
      id="brujula"
      aria-label="Brújula e inclinómetro en vivo"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Brújula e inclinómetro en vivo para el techo
          </h3>
          <p className="text-xs text-slate-500">
            Alinea físicamente el panel hacia {targetDirection.toLowerCase()} ({targetAzimuthDeg}°) e inclina a {recommendedTiltDeg}°.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setManualPreview((prev) => !prev)}
            aria-pressed={manualPreview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{manualPreview ? 'Ocultar prueba manual' : 'Prueba manual'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSensors}
            aria-pressed={sensorActive}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              sensorActive
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{sensorActive ? 'Sensores activos' : 'Activar sensores móvil'}</span>
          </button>
        </div>
      </div>

      {/* Live Instruments Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Live Compass Dial */}
        <div className="flex items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <svg
            viewBox="0 0 120 120"
            className="h-24 w-24 shrink-0"
            role="img"
            aria-label={`Brújula: lectura actual ${liveHeadingDeg} grados, objetivo ${targetAzimuthDeg} grados`}
          >
            <circle cx="60" cy="60" r="52" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            <text x="60" y="18" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">
              N
            </text>
            <text x="103" y="63" textAnchor="middle" fontSize="9" fontWeight="600" fill="#94A3B8">
              E
            </text>
            <text x="60" y="109" textAnchor="middle" fontSize="9" fontWeight="600" fill="#94A3B8">
              S
            </text>
            <text x="17" y="63" textAnchor="middle" fontSize="9" fontWeight="600" fill="#94A3B8">
              O
            </text>

            {/* Target azimuth marker */}
            <g transform={`rotate(${targetAzimuthDeg} 60 60)`}>
              <polygon points="60,12 55,23 65,23" fill="#F59E0B" />
            </g>

            {/* Current heading needle */}
            <g transform={`rotate(${liveHeadingDeg} 60 60)`}>
              <line
                x1="60"
                y1="60"
                x2="60"
                y2="24"
                stroke={alignment.headingAligned ? '#10B981' : '#0F172A'}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle
                cx="60"
                cy="60"
                r="5"
                fill={alignment.headingAligned ? '#10B981' : '#0F172A'}
              />
            </g>
          </svg>

          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">Rumbo actual vs objetivo</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${
                  alignment.headingAligned ? 'text-emerald-700' : 'text-slate-900'
                }`}
                data-testid="live-compass-heading"
              >
                {liveHeadingDeg}°
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                / {targetAzimuthDeg}°
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {alignment.headingAligned
                ? 'Orientación alineada (±5°)'
                : `Ajuste: ${alignment.headingDeltaDeg > 0 ? `+${alignment.headingDeltaDeg}` : alignment.headingDeltaDeg}°`}
            </p>
          </div>
        </div>

        {/* Live Tilt Inclinometer */}
        <div className="flex items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <svg
            viewBox="0 0 120 120"
            className="h-24 w-24 shrink-0"
            role="img"
            aria-label={`Inclinómetro: ángulo actual ${liveTiltDeg} grados, objetivo ${recommendedTiltDeg} grados`}
          >
            <rect width="120" height="120" rx="60" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            <line x1="20" y1="88" x2="100" y2="88" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 3" />

            {/* Target tilt dashed line */}
            <g transform={`rotate(${-recommendedTiltDeg} 26 88)`}>
              <line x1="26" y1="88" x2="94" y2="88" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 3" />
            </g>

            {/* Live tilt bar */}
            <g transform={`rotate(${-liveTiltDeg} 26 88)`}>
              <line
                x1="26"
                y1="88"
                x2="92"
                y2="88"
                stroke={alignment.tiltAligned ? '#10B981' : '#0F172A'}
                strokeWidth="5"
                strokeLinecap="round"
              />
            </g>
            <circle cx="26" cy="88" r="4" fill="#F59E0B" />
          </svg>

          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">Inclinación actual vs ideal</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${
                  alignment.tiltAligned ? 'text-emerald-700' : 'text-slate-900'
                }`}
                data-testid="live-inclinometer-tilt"
              >
                {liveTiltDeg}°
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                / {recommendedTiltDeg}°
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {alignment.tiltAligned
                ? 'Ángulo exacto (±2°)'
                : `Ajuste: ${alignment.tiltDeltaDeg > 0 ? `+${alignment.tiltDeltaDeg}` : alignment.tiltDeltaDeg}°`}
            </p>
          </div>
        </div>
      </div>

      {/* Live Guidance Bar */}
      <div
        className={`mt-3 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
          bothAligned
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50/70 text-slate-800'
        }`}
        data-testid="live-alignment-status"
      >
        <div className="flex items-center gap-2">
          <Compass
            className={`h-4 w-4 shrink-0 ${bothAligned ? 'text-emerald-600' : 'text-amber-600'}`}
            aria-hidden="true"
          />
          <span className="font-medium">{alignment.instruction}</span>
        </div>
        <span className="hidden text-[11px] text-slate-500 sm:inline">{sensorStatus}</span>
      </div>

      {/* Interactive Calibration / Desktop Test Sliders */}
      {manualPreview && (
        <div className="mt-3 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2">
          <div>
            <div className="flex justify-between text-[11px] font-medium text-slate-600">
              <label htmlFor="manual-heading-slider">Simular rumbo brújula</label>
              <span className="font-mono tabular-nums">{liveHeadingDeg}°</span>
            </div>
            <input
              id="manual-heading-slider"
              type="range"
              min={0}
              max={359}
              value={liveHeadingDeg}
              onChange={(e) => {
                setSensorActive(false);
                setLiveHeadingDeg(Number(e.target.value));
              }}
              className="mt-1.5 w-full accent-slate-900"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] font-medium text-slate-600">
              <label htmlFor="manual-tilt-slider">Simular inclinación panel</label>
              <span className="font-mono tabular-nums">{liveTiltDeg}°</span>
            </div>
            <input
              id="manual-tilt-slider"
              type="range"
              min={0}
              max={90}
              value={liveTiltDeg}
              onChange={(e) => {
                setSensorActive(false);
                setLiveTiltDeg(Number(e.target.value));
              }}
              className="mt-1.5 w-full accent-amber-500"
            />
          </div>
        </div>
      )}
    </section>
  );
}
