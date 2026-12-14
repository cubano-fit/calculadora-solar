import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  LocateFixed,
  Search,
  Sun,
  Upload,
} from 'lucide-react';
import {
  ArrayArrangement,
  calculateSolarPlan,
  clamp,
  Coordinates,
  isValidLatLng,
  PanelOrientation,
  parseLocationInput,
  SeasonMode,
  ShadowWindowMode,
} from './utils/solarCalculator';
import {
  GeocodeResult,
  PRESET_LOCATIONS,
  reverseGeocode,
  searchPlaceOrCoordinates,
} from './utils/locationService';
import { SatelliteMap } from './components/SatelliteMap';
import { PanelProfileDiagram } from './components/PanelProfileDiagram';
import { ArrayLayoutCard } from './components/ArrayLayoutCard';
import { HourlyShadowSimulator } from './components/HourlyShadowSimulator';
import { LiveAlignmentTool } from './components/LiveAlignmentTool';
import { MonthlyTiltChart } from './components/MonthlyTiltChart';
import { InstallationGuide } from './components/InstallationGuide';

const SEASON_OPTIONS: Array<{ id: SeasonMode; label: string; hint: string }> = [
  { id: 'annual', label: 'Fijo anual', hint: '≈ Latitud' },
  { id: 'winter', label: 'Invierno', hint: '+15° sol bajo' },
  { id: 'summer', label: 'Verano', hint: '−15° sol alto' },
  { id: 'equinox', label: 'Equinoccio', hint: 'Primavera / Otoño' },
];

const PANEL_PRESET_OPTIONS = [
  { id: '400w', label: 'Residencial 400W (175 × 113 cm)', lengthCm: 175, widthCm: 113 },
  { id: '330w', label: 'Compacto 330W (165 × 99 cm)', lengthCm: 165, widthCm: 99 },
  { id: '450w', label: 'Estándar 450W (200 × 100 cm)', lengthCm: 200, widthCm: 100 },
  { id: '550w', label: 'Comercial 550W (227 × 113 cm)', lengthCm: 227, widthCm: 113 },
  { id: 'custom', label: 'Medidas exactas (personalizado)', lengthCm: 175, widthCm: 113 },
];

export default function App() {
  const [lat, setLat] = useState<number>(-33.4489);
  const [lng, setLng] = useState<number>(-70.6693);
  const [locationLabel, setLocationLabel] = useState<string>('Santiago, Chile');

  const [latInput, setLatInput] = useState<string>('-33.4489');
  const [lngInput, setLngInput] = useState<string>('-70.6693');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [geolocating, setGeolocating] = useState<boolean>(false);

  const [season, setSeason] = useState<SeasonMode>('annual');
  const [roofPitchDeg, setRoofPitchDeg] = useState<number>(0);
  const [panelPresetId, setPanelPresetId] = useState<string>('400w');
  const [panelLengthCm, setPanelLengthCm] = useState<number>(175);
  const [panelWidthCm, setPanelWidthCm] = useState<number>(113);
  const [panelOrientation, setPanelOrientation] = useState<PanelOrientation>('portrait');
  const [arrangement, setArrangement] = useState<ArrayArrangement>('multi_row');
  const [rows, setRows] = useState<number>(2);
  const [panelsPerRow, setPanelsPerRow] = useState<number>(4);
  const [moduleGapCm, setModuleGapCm] = useState<number>(2);
  const [shadowWindow, setShadowWindow] = useState<ShadowWindowMode>('window_10_14');
  const [arrayAzimuthDeg, setArrayAzimuthDeg] = useState<number>(0);
  const [arrayAzimuthCustom, setArrayAzimuthCustom] = useState<boolean>(false);

  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const plan = useMemo(
    () =>
      calculateSolarPlan({
        lat,
        lng,
        season,
        roofPitchDeg,
        panelLengthCm,
        panelWidthCm,
        panelOrientation,
        arrangement,
        rows,
        panelsPerRow,
        moduleGapCm,
        shadowWindow,
      }),
    [
      lat,
      lng,
      season,
      roofPitchDeg,
      panelLengthCm,
      panelWidthCm,
      panelOrientation,
      arrangement,
      rows,
      panelsPerRow,
      moduleGapCm,
      shadowWindow,
    ]
  );

  const handlePanelPresetChange = (id: string) => {
    setPanelPresetId(id);
    const found = PANEL_PRESET_OPTIONS.find((p) => p.id === id);
    if (found && id !== 'custom') {
      setPanelLengthCm(found.lengthCm);
      setPanelWidthCm(found.widthCm);
    }
  };

  const applyCoordinates = (newLat: number, newLng: number, label?: string) => {
    const roundedLat = Number(newLat.toFixed(5));
    const roundedLng = Number(newLng.toFixed(5));
    setLat(roundedLat);
    setLng(roundedLng);
    setLatInput(String(roundedLat));
    setLngInput(String(roundedLng));
    if (!arrayAzimuthCustom) {
      setArrayAzimuthDeg(roundedLat > 1 ? 180 : 0);
    }
    setLocationError(null);
    setSearchResults([]);
    if (label) {
      setLocationLabel(label);
    } else {
      setLocationLabel(`${roundedLat.toFixed(4)}, ${roundedLng.toFixed(4)}`);
      void reverseGeocode(roundedLat, roundedLng).then((resolved) => {
        if (resolved) setLocationLabel(resolved);
      });
    }
  };

  const handleApplyRoofFit = (fit: {
    rows: number;
    panelsPerRow: number;
    centroid: Coordinates;
  }) => {
    if (fit.rows <= 1) {
      setArrangement('single_row');
      setPanelsPerRow(clamp(fit.panelsPerRow, 1, 40));
    } else {
      setArrangement('multi_row');
      setRows(clamp(fit.rows, 2, 20));
      setPanelsPerRow(clamp(fit.panelsPerRow, 1, 40));
    }
    applyCoordinates(fit.centroid.lat, fit.centroid.lng, locationLabel);
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setLocationError('Ingresa una dirección, ciudad, coordenadas o enlace de mapa.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSearching(true);
    setLocationError(null);

    try {
      const { results, parsedDirect } = await searchPlaceOrCoordinates(trimmed, controller.signal);
      if (parsedDirect) {
        applyCoordinates(parsedDirect.lat, parsedDirect.lng);
        setSearching(false);
        return;
      }

      if (results.length === 0) {
        setSearchResults([]);
        setLocationError('No encontramos ese lugar. Prueba agregando país o pegando latitud, longitud.');
      } else if (results.length === 1) {
        applyCoordinates(results[0].lat, results[0].lng, results[0].shortName);
      } else {
        setSearchResults(results);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setLocationError(
          'No se pudo buscar la dirección en línea. Puedes ingresar latitud y longitud directamente o elegir una ubicación en el mapa.'
        );
      }
    } finally {
      setSearching(false);
    }
  };

  const handleManualCoordApply = (e: FormEvent) => {
    e.preventDefault();
    const parsedLat = Number(latInput.replace(',', '.'));
    const parsedLng = Number(lngInput.replace(',', '.'));
    if (!isValidLatLng(parsedLat, parsedLng)) {
      setLocationError('Coordenadas inválidas. Latitud debe estar entre -85 y 85; longitud entre -180 y 180.');
      return;
    }
    applyCoordinates(parsedLat, parsedLng);
  };

  const handleGeolocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Tu navegador no admite geolocalización automática.');
      return;
    }
    setGeolocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeolocating(false);
        applyCoordinates(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setGeolocating(false);
        setLocationError('No se pudo obtener el GPS. Verifica permisos o ingresa tus coordenadas manualmente.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocationError(null);
    try {
      const text = await file.text();
      // Support JSON/GeoJSON as well as KML, GPX, or plain text
      let parsed = parseLocationInput(text);
      if (!parsed && file.name.toLowerCase().endsWith('.json')) {
        const json = JSON.parse(text) as {
          lat?: number;
          lng?: number;
          lon?: number;
          coordinates?: [number, number];
        };
        if (typeof json.lat === 'number' && typeof (json.lng ?? json.lon) === 'number') {
          const candidateLng = Number(json.lng ?? json.lon);
          if (isValidLatLng(json.lat, candidateLng)) {
            parsed = { lat: json.lat, lng: candidateLng };
          }
        } else if (Array.isArray(json.coordinates) && json.coordinates.length >= 2) {
          // GeoJSON order [lng, lat]
          const [cLng, cLat] = json.coordinates;
          if (isValidLatLng(cLat, cLng)) {
            parsed = { lat: cLat, lng: cLng };
          }
        }
      }

      if (!parsed) {
        setLocationError('El archivo no contiene coordenadas válidas (.kml, .gpx, .geojson o .txt).');
        return;
      }
      applyCoordinates(parsed.lat, parsed.lng);
    } catch {
      setLocationError('No se pudo leer el archivo de ubicación.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCopySummary = async () => {
    const layoutLine =
      plan.arrayLayout.arrangement === 'single_row'
        ? `Disposición: 1 fila en línea de ${plan.arrayLayout.totalPanels} paneles (ancho total ${plan.arrayLayout.totalWidthCm} cm)`
        : `Disposición: ${plan.arrayLayout.rows} filas × ${plan.arrayLayout.panelsPerRow} paneles (${plan.arrayLayout.totalPanels} total) · espacio libre entre filas: ${plan.arrayLayout.clearRowGapCm} cm (${plan.arrayLayout.rowPitchCm} cm inicio a inicio)`;

    const text = [
      `Ficha técnica de instalación solar — ${locationLabel}`,
      `Coordenadas: ${plan.lat}, ${plan.lng} (${plan.hemisphereLabel})`,
      `Ángulo recomendado (${SEASON_OPTIONS.find((s) => s.id === season)?.label}): ${plan.recommendedTiltDeg}°`,
      `Orientación ideal: ${plan.targetDirection} (Azimut ${plan.azimuthDeg}°)`,
      `Referencia estacional: Anual ${plan.annualTiltDeg}° · Invierno ${plan.winterTiltDeg}° · Verano ${plan.summerTiltDeg}°`,
      `Panel: ${plan.mounting.panelLengthCm} × ${plan.mounting.panelWidthCm} cm (${plan.mounting.panelOrientation === 'portrait' ? 'Vertical' : 'Horizontal'}), techo ${plan.mounting.roofPitchDeg}° -> elevación trasera ${plan.mounting.rearLegHeightCm} cm`,
      layoutLine,
      `Área mínima estimada: ${plan.arrayLayout.totalRoofAreaM2} m²`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      setLocationError('No se pudo copiar al portapapeles en este navegador.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-[500] border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <a
            href="#calculadora"
            className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <Sun className="h-5 w-5 text-amber-500" aria-hidden="true" />
            <span>HelioÁngulo</span>
          </a>

          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#calculadora"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Calculadora
            </a>
            <a
              href="#satelite"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Vista satelital
            </a>
            <a
              href="#simulador"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Simulador
            </a>
            <a
              href="#guia"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Guía práctica
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {copiedSummary ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Ficha copiada</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copiar ficha</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        {/* Intro Header */}
        <section id="calculadora" className="mb-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{plan.hemisphereLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Orientación {plan.targetDirection}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Latitud {plan.lat.toFixed(4)}° / Longitud {plan.lng.toFixed(4)}°
            </span>
          </div>
          <h1 className="mt-2 max-w-3xl font-display text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance] sm:text-4xl">
            Calculadora de ángulo e instalación de panel solar
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
            Sube tu ubicación exacta, ubica y mide tu techo en la imagen satelital y obtén el ángulo ideal por estación, la dirección cardinal y las medidas exactas de montaje.
          </p>
        </section>

        {/* Full-Width 4-Column Installation Metrics Strip */}
        <section
          aria-label="Resumen de instalación"
          className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Ángulo ideal</div>
            <div className="mt-1 font-mono text-3xl font-bold text-amber-600 tabular-nums" data-testid="recommended-tilt">
              {plan.recommendedTiltDeg}°
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {SEASON_OPTIONS.find((s) => s.id === season)?.label}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Orientación cardinal</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900" data-testid="target-direction">
              {plan.hemisphere === 'south'
                ? 'Hacia el Norte'
                : plan.hemisphere === 'north'
                  ? 'Hacia el Sur'
                  : 'Norte / Sur'}
            </div>
            <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              Azimut {plan.azimuthDeg}° · {plan.hemisphereLabel}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Soporte trasero</div>
            <div className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {plan.mounting.rearLegHeightCm}
              <span className="ml-1 text-sm font-normal text-slate-500">cm</span>
            </div>
            <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              +{plan.mounting.additionalTiltDeg}° sobre techo
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">
              {plan.arrayLayout.arrangement === 'single_row' ? 'Ancho en línea' : 'Espacio entre filas'}
            </div>
            <div className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {plan.arrayLayout.arrangement === 'single_row'
                ? plan.arrayLayout.totalWidthCm
                : plan.arrayLayout.clearRowGapCm}
              <span className="ml-1 text-sm font-normal text-slate-500">cm</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {plan.arrayLayout.arrangement === 'single_row'
                ? `${plan.arrayLayout.totalPanels} paneles en 1 fila`
                : `Inicio a inicio: ${plan.arrayLayout.rowPitchCm} cm`}
            </div>
          </div>
        </section>

        {/* Main Asymmetric Split Workspace */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Control Column */}
          <aside className="space-y-5 lg:col-span-4">
            {/* Location Upload & Search */}
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-semibold text-slate-900">
                1. Sube o busca tu ubicación exacta
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Escribe una dirección, pega un enlace de Google Maps o coordenadas (-33.45, -70.67).
              </p>

              <form onSubmit={handleSearchSubmit} className="mt-3 flex gap-2">
                <label htmlFor="location-search" className="sr-only">
                  Buscar dirección, coordenadas o enlace
                </label>
                <input
                  id="location-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ciudad o -33.45, -70.66"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
                <button
                  type="submit"
                  disabled={searching}
                  aria-label="Buscar ubicación"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{searching ? 'Buscando' : 'Buscar'}</span>
                </button>
              </form>

              {/* Search Disambiguation Results */}
              {searchResults.length > 0 && (
                <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50">
                  {searchResults.map((item) => (
                    <li key={`${item.lat}-${item.lng}-${item.displayName}`}>
                      <button
                        type="button"
                        onClick={() => applyCoordinates(item.lat, item.lng, item.shortName)}
                        className="w-full px-3 py-2 text-left text-xs transition-colors hover:bg-amber-50"
                      >
                        <div className="font-medium text-slate-900">{item.shortName}</div>
                        <div className="truncate text-[11px] text-slate-500">{item.displayName}</div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* GPS & File Upload Actions */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleGeolocation}
                  disabled={geolocating}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap"
                >
                  <LocateFixed className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  <span>{geolocating ? 'Obteniendo...' : 'Usar mi GPS'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                  <span>Subir archivo</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".kml,.gpx,.geojson,.json,.txt"
                  onChange={handleFileUpload}
                  aria-label="Subir archivo de coordenadas KML, GPX, GeoJSON o TXT"
                  className="hidden"
                />
              </div>

              {locationError && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  {locationError}
                </p>
              )}

              {/* Direct Lat / Lng Inputs */}
              <form
                onSubmit={handleManualCoordApply}
                className="mt-4 border-t border-slate-100 pt-4"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="coord-lat"
                      className="block text-[11px] font-medium text-slate-500"
                    >
                      Latitud (°)
                    </label>
                    <input
                      id="coord-lat"
                      type="text"
                      inputMode="decimal"
                      value={latInput}
                      onChange={(e) => setLatInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="coord-lng"
                      className="block text-[11px] font-medium text-slate-500"
                    >
                      Longitud (°)
                    </label>
                    <input
                      id="coord-lng"
                      type="text"
                      inputMode="decimal"
                      value={lngInput}
                      onChange={(e) => setLngInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Aplicar coordenadas manuales
                </button>
              </form>

              {/* Quick City Presets */}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-medium text-slate-500">
                  Ciudades de ejemplo
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRESET_LOCATIONS.map((city) => {
                    const isActive =
                      Math.abs(city.lat - lat) < 0.01 && Math.abs(city.lng - lng) < 0.01;
                    return (
                      <button
                        key={city.name}
                        type="button"
                        onClick={() => applyCoordinates(city.lat, city.lng, city.name)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                          isActive
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {city.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Season & Roof Parameters */}
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-semibold text-slate-900">
                2. Temporada y datos del techo
              </h2>

              <div className="mt-3">
                <span className="block text-xs font-medium text-slate-600">
                  Objetivo de optimización
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                  {SEASON_OPTIONS.map((opt) => {
                    const active = season === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSeason(opt.id)}
                        aria-pressed={active}
                        className={`rounded-md px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[11px] text-slate-500">{opt.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="roof-pitch"
                    className="text-xs font-medium text-slate-600"
                  >
                    Inclinación actual del techo
                  </label>
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {roofPitchDeg}°
                  </span>
                </div>
                <input
                  id="roof-pitch"
                  type="range"
                  min={0}
                  max={45}
                  step={1}
                  value={roofPitchDeg}
                  onChange={(e) => setRoofPitchDeg(Number(e.target.value))}
                  className="mt-2 w-full accent-amber-500"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                  <span>0° (losa plana)</span>
                  <span>22°</span>
                  <span>45° (techo inclinado)</span>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-xs leading-relaxed text-slate-600">
                  {plan.mounting.mountNote}
                </p>
              </div>
            </section>

            {/* Exact Panel Dimensions & Multi-Row Layout */}
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-semibold text-slate-900">
                3. Medidas exactas y filas
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Ajusta el tamaño real de tus módulos y cómo los vas a distribuir para evitar sombras.
              </p>

              <div className="mt-3">
                <label
                  htmlFor="panel-preset"
                  className="block text-xs font-medium text-slate-600"
                >
                  Tamaño del panel solar
                </label>
                <select
                  id="panel-preset"
                  value={panelPresetId}
                  onChange={(e) => handlePanelPresetChange(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
                >
                  {PANEL_PRESET_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="panel-length-exact"
                    className="block text-[11px] font-medium text-slate-500"
                  >
                    Largo exacto (cm)
                  </label>
                  <input
                    id="panel-length-exact"
                    type="number"
                    min={50}
                    max={300}
                    value={panelLengthCm}
                    onChange={(e) => {
                      setPanelPresetId('custom');
                      setPanelLengthCm(clamp(Number(e.target.value) || 50, 50, 300));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="panel-width-exact"
                    className="block text-[11px] font-medium text-slate-500"
                  >
                    Ancho exacto (cm)
                  </label>
                  <input
                    id="panel-width-exact"
                    type="number"
                    min={40}
                    max={220}
                    value={panelWidthCm}
                    onChange={(e) => {
                      setPanelPresetId('custom');
                      setPanelWidthCm(clamp(Number(e.target.value) || 40, 40, 220));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Panel Mounting Orientation */}
              <div className="mt-3">
                <span className="block text-xs font-medium text-slate-600">
                  Posición de cada panel
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPanelOrientation('portrait')}
                    aria-pressed={panelOrientation === 'portrait'}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      panelOrientation === 'portrait'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Vertical (alto {panelLengthCm} cm)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelOrientation('landscape')}
                    aria-pressed={panelOrientation === 'landscape'}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      panelOrientation === 'landscape'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Horizontal (alto {panelWidthCm} cm)
                  </button>
                </div>
              </div>

              {/* Array Arrangement: Single Row vs Multi-Row */}
              <div className="mt-4 border-t border-slate-100 pt-4">
                <span className="block text-xs font-medium text-slate-600">
                  Disposición de los paneles
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setArrangement('single_row')}
                    aria-pressed={arrangement === 'single_row'}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      arrangement === 'single_row'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    En línea (1 fila)
                  </button>
                  <button
                    type="button"
                    onClick={() => setArrangement('multi_row')}
                    aria-pressed={arrangement === 'multi_row'}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      arrangement === 'multi_row'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Varias filas
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="panels-per-row"
                      className="block text-[11px] font-medium text-slate-500"
                    >
                      Paneles por fila
                    </label>
                    <input
                      id="panels-per-row"
                      type="number"
                      min={1}
                      max={40}
                      value={panelsPerRow}
                      onChange={(e) =>
                        setPanelsPerRow(Math.round(clamp(Number(e.target.value) || 1, 1, 40)))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  {arrangement === 'multi_row' ? (
                    <div>
                      <label
                        htmlFor="row-count"
                        className="block text-[11px] font-medium text-slate-500"
                      >
                        Cantidad de filas
                      </label>
                      <input
                        id="row-count"
                        type="number"
                        min={2}
                        max={20}
                        value={rows}
                        onChange={(e) =>
                          setRows(Math.round(clamp(Number(e.target.value) || 2, 2, 20)))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="module-gap"
                        className="block text-[11px] font-medium text-slate-500"
                      >
                        Separación grapas (cm)
                      </label>
                      <input
                        id="module-gap"
                        type="number"
                        min={0}
                        max={30}
                        value={moduleGapCm}
                        onChange={(e) =>
                          setModuleGapCm(clamp(Number(e.target.value) || 0, 0, 30))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {arrangement === 'multi_row' && (
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="module-gap-multi"
                        className="block text-[11px] font-medium text-slate-500"
                      >
                        Separación lateral (cm)
                      </label>
                      <input
                        id="module-gap-multi"
                        type="number"
                        min={0}
                        max={30}
                        value={moduleGapCm}
                        onChange={(e) =>
                          setModuleGapCm(clamp(Number(e.target.value) || 0, 0, 30))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="shadow-window"
                        className="block text-[11px] font-medium text-slate-500"
                      >
                        Criterio sin sombra
                      </label>
                      <select
                        id="shadow-window"
                        value={shadowWindow}
                        onChange={(e) => setShadowWindow(e.target.value as ShadowWindowMode)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
                      >
                        <option value="window_10_14">10:00–14:00 h (recomendado)</option>
                        <option value="solar_noon">Mediodía solar (12:00 h)</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </section>

          </aside>

          {/* Right Main Stage: Seasonal Quick Bar + Satellite Map + Side Profile */}
          <div className="space-y-6 lg:col-span-8">
            {/* Quick Seasonal Angles Strip */}
            <section className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white text-center">
              <button
                type="button"
                onClick={() => setSeason('winter')}
                className={`p-3 transition-colors hover:bg-slate-50 ${
                  season === 'winter' ? 'bg-amber-50/70' : ''
                }`}
              >
                <div className="text-xs font-medium text-slate-500">Invierno (+15°)</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {plan.winterTiltDeg}°
                </div>
              </button>
              <button
                type="button"
                onClick={() => setSeason('annual')}
                className={`p-3 transition-colors hover:bg-slate-50 ${
                  season === 'annual' ? 'bg-amber-50/70' : ''
                }`}
              >
                <div className="text-xs font-medium text-slate-500">Fijo Anual (Latitud)</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {plan.annualTiltDeg}°
                </div>
              </button>
              <button
                type="button"
                onClick={() => setSeason('summer')}
                className={`p-3 transition-colors hover:bg-slate-50 ${
                  season === 'summer' ? 'bg-amber-50/70' : ''
                }`}
              >
                <div className="text-xs font-medium text-slate-500">Verano (−15°)</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {plan.summerTiltDeg}°
                </div>
              </button>
            </section>

            {/* Satellite Map */}
            <section id="satelite">
              <SatelliteMap
                lat={lat}
                lng={lng}
                plan={plan}
                locationLabel={locationLabel}
                arrayAzimuthDeg={arrayAzimuthDeg}
                onChangeArrayAzimuth={(deg) => {
                  setArrayAzimuthCustom(deg !== plan.azimuthDeg);
                  setArrayAzimuthDeg(deg);
                }}
                onSelectLocation={(newLat, newLng) => applyCoordinates(newLat, newLng, locationLabel)}
                onApplyRoofFit={handleApplyRoofFit}
                onRequestGeolocation={handleGeolocation}
                geolocating={geolocating}
              />
            </section>

            {/* Side-Profile Diagram */}
            <PanelProfileDiagram
              recommendedTiltDeg={plan.recommendedTiltDeg}
              roofPitchDeg={plan.mounting.roofPitchDeg}
              rearLegHeightCm={plan.mounting.rearLegHeightCm}
              horizontalFootprintCm={plan.mounting.horizontalFootprintCm}
              panelLengthCm={plan.mounting.slopedSideCm}
              selectedSeason={season}
              targetDirection={plan.targetDirection}
            />

            {/* Multi-Row Shadow Spacing & Array Layout */}
            <ArrayLayoutCard plan={plan} />

            {/* Live Hourly Sun & Shadow Simulator */}
            <HourlyShadowSimulator plan={plan} arrayAzimuthDeg={arrayAzimuthDeg} />

            {/* Live Mobile Compass & Inclinometer */}
            <LiveAlignmentTool
              targetAzimuthDeg={arrayAzimuthDeg}
              targetDirection={plan.targetDirection}
              recommendedTiltDeg={plan.recommendedTiltDeg}
            />
          </div>
        </div>

        {/* Monthly Curve & Efficiency Comparison */}
        <section className="mt-8">
          <MonthlyTiltChart
            monthlyCurve={plan.monthlyCurve}
            recommendedTiltDeg={plan.recommendedTiltDeg}
            comparisons={plan.comparisons}
          />
        </section>

        {/* Practical Field Guide */}
        <div className="mt-10">
          <InstallationGuide plan={plan} locationLabel={locationLabel} />
        </div>
      </main>

      <footer className="mt-14 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:px-6">
          <p>
            HelioÁngulo · Cálculos solares astronómicos basados en declinación y latitud geográfica.
          </p>
          <button
            type="button"
            onClick={() => window.print()}
            className="font-medium text-slate-700 underline-offset-4 hover:text-slate-900 hover:underline"
          >
            Imprimir ficha de instalación
          </button>
        </div>
      </footer>
    </div>
  );
}
