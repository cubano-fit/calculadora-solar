import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Check,
  Compass,
  Grid2x2,
  Layers,
  LocateFixed,
  Minus,
  Pentagon,
  Plus,
  RotateCcw,
  Ruler,
  Trash2,
} from 'lucide-react';
import {
  analyzeRoofPolygon,
  computeArrayFootprintPolygons,
  Coordinates,
  formatCoordPair,
  haversineDistanceMeters,
  SolarInstallationPlan,
} from '../utils/solarCalculator';

type MapToolMode = 'locate' | 'measure' | 'polygon';
type BaseLayerMode = 'esri' | 'esri_alt' | 'sentinel' | 'street';

interface SatelliteMapProps {
  lat: number;
  lng: number;
  plan: SolarInstallationPlan;
  locationLabel: string;
  arrayAzimuthDeg: number;
  onChangeArrayAzimuth: (deg: number) => void;
  onSelectLocation: (lat: number, lng: number) => void;
  onApplyRoofFit: (fit: { rows: number; panelsPerRow: number; centroid: Coordinates }) => void;
  onRequestGeolocation: () => void;
  geolocating: boolean;
}

export function SatelliteMap({
  lat,
  lng,
  plan,
  locationLabel,
  arrayAzimuthDeg,
  onChangeArrayAzimuth,
  onSelectLocation,
  onApplyRoofFit,
  onRequestGeolocation,
  geolocating,
}: SatelliteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.TileLayer | null>(null);
  const measureLayerRef = useRef<L.LayerGroup | null>(null);
  const polygonLayerRef = useRef<L.LayerGroup | null>(null);
  const arrayLayerRef = useRef<L.LayerGroup | null>(null);

  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const [showLabels, setShowLabels] = useState(true);
  const [showPanelsOverlay, setShowPanelsOverlay] = useState(true);
  const [baseLayerMode, setBaseLayerMode] = useState<BaseLayerMode>('esri');
  const [tileWarning, setTileWarning] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(18);
  const [toolMode, setToolMode] = useState<MapToolMode>('locate');
  const [measurePoints, setMeasurePoints] = useState<Coordinates[]>([]);
  const [polygonPoints, setPolygonPoints] = useState<Coordinates[]>([]);
  const [polygonApplied, setPolygonApplied] = useState(false);

  const toolModeRef = useRef<MapToolMode>(toolMode);
  toolModeRef.current = toolMode;

  const createPinIcon = (bearingDeg: number, panelsVisible: boolean) => {
    const size = panelsVisible ? 44 : 56;
    const anchor = size / 2;
    return L.divIcon({
      className: 'solar-pin-wrapper',
      iconSize: [size, size],
      iconAnchor: [anchor, anchor],
      html: `
        <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;cursor:grab;">
          <div style="position:absolute;inset:0;transform:rotate(${bearingDeg}deg);display:flex;justify-content:center;align-items:flex-start;pointer-events:none;">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" style="margin-top:-6px;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.65));">
              <path d="M10 1L16 11H12V19H8V11H4L10 1Z" fill="#F59E0B" stroke="#0F172A" stroke-width="1.2"/>
            </svg>
          </div>
          <div style="width:18px;height:18px;border-radius:9999px;background:#0F172A;border:2.5px solid #F59E0B;box-shadow:0 2px 10px rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;">
            <div style="width:5px;height:5px;border-radius:9999px;background:#F8FAFC;"></div>
          </div>
        </div>
      `,
    });
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [lat, lng],
      zoom: 18,
      maxZoom: 20,
      minZoom: 3,
      zoomControl: false,
      attributionControl: true,
      // Disable fadeAnimation so iOS WKWebView / Edge iPhone never leaves tiles at opacity 0
      fadeAnimation: false,
    });

    const labelsLayer = L.tileLayer(
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 20,
        maxNativeZoom: 18,
        opacity: 0.85,
      }
    );
    labelsLayer.addTo(map);
    labelsLayerRef.current = labelsLayer;

    const arrayLayer = L.layerGroup().addTo(map);
    arrayLayerRef.current = arrayLayer;

    const polygonLayer = L.layerGroup().addTo(map);
    polygonLayerRef.current = polygonLayer;

    const measureLayer = L.layerGroup().addTo(map);
    measureLayerRef.current = measureLayer;

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: createPinIcon(arrayAzimuthDeg, true),
      title: 'Arrastra o haz clic en el mapa para mover el arreglo de paneles',
      zIndexOffset: 500,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onSelectRef.current(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const clicked: Coordinates = {
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      };
      if (toolModeRef.current === 'measure') {
        setMeasurePoints((prev) => (prev.length >= 2 ? [clicked] : [...prev, clicked]));
      } else if (toolModeRef.current === 'polygon') {
        setPolygonApplied(false);
        setPolygonPoints((prev) => [...prev, clicked]);
      } else {
        onSelectRef.current(Number(clicked.lat.toFixed(5)), Number(clicked.lng.toFixed(5)));
      }
    });

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure mobile browsers (iOS Safari / Edge iPhone) paint tiles cleanly after layout settles
    const settleTimer = window.setTimeout(() => {
      map.invalidateSize(false);
    }, 250);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize(false);
      });
      resizeObserver.observe(el);
    }

    return () => {
      window.clearTimeout(settleTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      baseLayerRef.current = null;
      labelsLayerRef.current = null;
      measureLayerRef.current = null;
      polygonLayerRef.current = null;
      arrayLayerRef.current = null;
    };
  }, []);

  // Switch or fallback base tile layer cleanly (Esri -> Esri alt -> Sentinel-2 -> Carto Street)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current && map.hasLayer(baseLayerRef.current)) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }

    const layerConfigs: Record<
      BaseLayerMode,
      { url: string; options: L.TileLayerOptions; nextFallback: BaseLayerMode | null }
    > = {
      esri: {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        options: {
          maxZoom: 20,
          maxNativeZoom: 18,
          attribution: 'Imágenes satelitales © Esri, Maxar, Earthstar Geographics',
        },
        nextFallback: 'esri_alt',
      },
      esri_alt: {
        url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        options: {
          maxZoom: 20,
          maxNativeZoom: 18,
          attribution: 'Imágenes satelitales © Esri, Maxar, Earthstar Geographics',
        },
        nextFallback: 'sentinel',
      },
      sentinel: {
        url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg',
        options: {
          maxZoom: 20,
          maxNativeZoom: 14,
          attribution: 'Satélite Sentinel-2 © EOX',
        },
        nextFallback: 'street',
      },
      street: {
        url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        options: {
          subdomains: 'abcd',
          maxZoom: 20,
          maxNativeZoom: 19,
          attribution: 'Mapa © OpenStreetMap contributors © CARTO',
        },
        nextFallback: null,
      },
    };

    const cfg = layerConfigs[baseLayerMode];
    const layer = L.tileLayer(cfg.url, cfg.options);

    let tileErrors = 0;
    let tileLoads = 0;
    let switched = false;

    layer.on('tileload', () => {
      tileLoads += 1;
      setTileWarning(false);
    });

    layer.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 4 && tileLoads === 0 && !switched) {
        switched = true;
        if (cfg.nextFallback) {
          setBaseLayerMode(cfg.nextFallback);
        } else {
          setTileWarning(true);
        }
      }
    });

    layer.addTo(map);
    layer.bringToBack();
    baseLayerRef.current = layer;
  }, [baseLayerMode]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    marker.setLatLng([lat, lng]);
    marker.setIcon(createPinIcon(arrayAzimuthDeg, showPanelsOverlay));

    const currentCenter = map.getCenter();
    const dist = Math.hypot(currentCenter.lat - lat, currentCenter.lng - lng);
    if (dist > 0.00025) {
      map.setView([lat, lng], Math.max(map.getZoom(), 18), { animate: true });
    }
  }, [lat, lng, arrayAzimuthDeg, showPanelsOverlay]);

  useEffect(() => {
    const map = mapRef.current;
    const labels = labelsLayerRef.current;
    if (!map || !labels) return;
    const shouldShowLabels = showLabels && baseLayerMode !== 'street';
    if (shouldShowLabels && !map.hasLayer(labels)) {
      labels.addTo(map);
    } else if (!shouldShowLabels && map.hasLayer(labels)) {
      map.removeLayer(labels);
    }
  }, [showLabels, baseLayerMode]);

  // Draw real-scale solar array polygons directly over the satellite map
  useEffect(() => {
    const group = arrayLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (!showPanelsOverlay) return;

    const footprints = computeArrayFootprintPolygons({
      center: { lat, lng },
      arrayAzimuthDeg,
      rows: plan.arrayLayout.rows,
      panelsPerRow: plan.arrayLayout.panelsPerRow,
      panelWidthCm: plan.mounting.horizontalSideCm,
      panelFootprintCm: plan.mounting.horizontalFootprintCm,
      moduleGapCm: plan.arrayLayout.moduleGapCm,
      rowPitchCm: plan.arrayLayout.rowPitchCm,
    });

    for (const panel of footprints) {
      L.polygon(
        panel.corners.map((c) => [c.lat, c.lng] as [number, number]),
        {
          color: '#38BDF8',
          weight: 1.5,
          fillColor: '#0F172A',
          fillOpacity: 0.78,
          interactive: false,
        }
      ).addTo(group);
    }
  }, [
    showPanelsOverlay,
    lat,
    lng,
    arrayAzimuthDeg,
    plan.arrayLayout.rows,
    plan.arrayLayout.panelsPerRow,
    plan.arrayLayout.moduleGapCm,
    plan.arrayLayout.rowPitchCm,
    plan.mounting.horizontalSideCm,
    plan.mounting.horizontalFootprintCm,
  ]);

  // Draw roof measurement polyline
  useEffect(() => {
    const group = measureLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (measurePoints.length === 0) return;

    for (const pt of measurePoints) {
      L.circleMarker([pt.lat, pt.lng], {
        radius: 6,
        color: '#0F172A',
        weight: 2,
        fillColor: '#F59E0B',
        fillOpacity: 1,
      }).addTo(group);
    }

    if (measurePoints.length === 2) {
      L.polyline(
        [
          [measurePoints[0].lat, measurePoints[0].lng],
          [measurePoints[1].lat, measurePoints[1].lng],
        ],
        {
          color: '#F59E0B',
          weight: 3,
          dashArray: '6 4',
        }
      ).addTo(group);
    }
  }, [measurePoints]);

  // Draw user-sketched roof polygon
  useEffect(() => {
    const group = polygonLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (polygonPoints.length === 0) return;

    for (const pt of polygonPoints) {
      L.circleMarker([pt.lat, pt.lng], {
        radius: 5.5,
        color: '#0F172A',
        weight: 2,
        fillColor: '#10B981',
        fillOpacity: 1,
      }).addTo(group);
    }

    if (polygonPoints.length === 2) {
      L.polyline(
        polygonPoints.map((p) => [p.lat, p.lng] as [number, number]),
        {
          color: '#10B981',
          weight: 2.5,
          dashArray: '5 4',
        }
      ).addTo(group);
    } else if (polygonPoints.length >= 3) {
      L.polygon(
        polygonPoints.map((p) => [p.lat, p.lng] as [number, number]),
        {
          color: '#10B981',
          weight: 2.5,
          fillColor: '#10B981',
          fillOpacity: 0.18,
          interactive: false,
        }
      ).addTo(group);
    }
  }, [polygonPoints]);

  const measuredMeters =
    measurePoints.length === 2
      ? haversineDistanceMeters(measurePoints[0], measurePoints[1])
      : null;
  const measuredCm = measuredMeters !== null ? Math.round(measuredMeters * 100) : null;

  const polygonAnalysis = useMemo(
    () => analyzeRoofPolygon(polygonPoints, plan, arrayAzimuthDeg),
    [polygonPoints, plan, arrayAzimuthDeg]
  );

  const toggleMode = (mode: MapToolMode) => {
    setToolMode((prev) => (prev === mode ? 'locate' : mode));
  };

  const handleClearActiveOverlay = () => {
    if (toolMode === 'measure' || (measurePoints.length > 0 && polygonPoints.length === 0)) {
      setMeasurePoints([]);
    } else {
      setPolygonPoints([]);
      setPolygonApplied(false);
    }
  };

  const handleApplyRoofCapacity = () => {
    if (!polygonAnalysis || polygonAnalysis.maxTotalPanels < 1) return;
    onApplyRoofFit({
      rows: Math.max(1, polygonAnalysis.maxRows),
      panelsPerRow: Math.max(1, polygonAnalysis.maxPanelsPerRow),
      centroid: polygonAnalysis.centroid,
    });
    setShowPanelsOverlay(true);
    setPolygonApplied(true);
    setToolMode('locate');
  };

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
      {/* Top Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-3 text-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Vista satelital</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{locationLabel}</span>
          </div>
          <p className="font-mono text-xs text-amber-400 tabular-nums">
            {formatCoordPair(lat, lng)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleMode('measure')}
            aria-pressed={toolMode === 'measure'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              toolMode === 'measure'
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{toolMode === 'measure' ? 'Midiendo techo' : 'Medir techo'}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleMode('polygon')}
            aria-pressed={toolMode === 'polygon'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              toolMode === 'polygon'
                ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Pentagon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{toolMode === 'polygon' ? 'Dibujando techo' : 'Dibujar techo'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPanelsOverlay((prev) => !prev)}
            aria-pressed={showPanelsOverlay}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showPanelsOverlay
                ? 'border-sky-400/60 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Paneles en mapa</span>
          </button>

          {(measurePoints.length > 0 || polygonPoints.length > 0) && (
            <button
              type="button"
              onClick={handleClearActiveOverlay}
              aria-label="Borrar trazos del techo"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Borrar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setBaseLayerMode((prev) => (prev === 'street' ? 'esri' : 'street'))
            }
            aria-pressed={baseLayerMode === 'street'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              baseLayerMode === 'street'
                ? 'border-sky-400/60 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{baseLayerMode === 'street' ? 'Ver satélite' : 'Mapa calles'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLabels((prev) => !prev)}
            aria-pressed={showLabels}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showLabels
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Etiquetas</span>
          </button>

          <button
            type="button"
            onClick={onRequestGeolocation}
            disabled={geolocating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <LocateFixed className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>{geolocating ? 'Ubicando...' : 'Mi GPS'}</span>
          </button>
        </div>
      </div>

      {/* Satellite Map Canvas */}
      <div
        className={`relative h-[350px] w-full sm:h-[420px] ${
          toolMode !== 'locate' ? '[&_.leaflet-container]:!cursor-crosshair' : ''
        }`}
        data-testid="satellite-map-canvas"
      >
        <div ref={containerRef} className="h-full w-full" />

        {tileWarning && (
          <div className="pointer-events-auto absolute right-3 top-14 z-[450] max-w-xs rounded-lg border border-amber-500/40 bg-slate-950/90 px-3 py-2 text-[11px] text-slate-200 shadow-lg backdrop-blur-sm">
            <p className="font-medium text-amber-300">Mapa satelital bloqueado o sin red</p>
            <p className="mt-0.5 text-slate-300">
              Si usas Edge en iPhone, prueba tocar{' '}
              <button
                type="button"
                onClick={() => {
                  setTileWarning(false);
                  setBaseLayerMode('street');
                }}
                className="underline font-semibold text-amber-300"
              >
                Mapa calles
              </button>{' '}
              o desactivar la prevención de seguimiento estricta.
            </p>
          </div>
        )}

        {/* Solar Compass Overlay */}
        <div className="pointer-events-none absolute left-3 top-3 z-[450] rounded-lg border border-slate-700/80 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium text-slate-100">
                Apuntar hacia: <span className="text-amber-400">{plan.targetDirection}</span>
              </p>
              <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                Óptimo {plan.azimuthDeg}° · Arreglo {arrayAzimuthDeg}° · Zoom {zoomLevel}x
              </p>
            </div>
          </div>
        </div>

        {/* Map Zoom & Recenter Controls */}
        <div className="absolute right-3 top-3 z-[450] flex flex-col gap-1">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Acercar mapa satelital"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Alejar mapa satelital"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.setView([lat, lng], 19, { animate: true })}
            aria-label="Centrar en el marcador del panel"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/90 text-amber-400 transition-colors hover:bg-slate-800"
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Bottom Interactive Status Readout */}
        <div
          className="pointer-events-none absolute bottom-3 left-3 right-16 z-[450] flex flex-wrap items-center gap-2"
          data-testid="map-measure-status"
        >
          {polygonAnalysis && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-md border border-emerald-500/50 bg-slate-950/92 px-3 py-1.5 text-xs text-slate-100 backdrop-blur-sm">
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                Techo: {polygonAnalysis.areaM2} m²
              </span>
              <span className="text-slate-300">
                · Caben hasta{' '}
                <strong className="font-mono text-white tabular-nums">
                  {polygonAnalysis.maxTotalPanels}
                </strong>{' '}
                paneles ({polygonAnalysis.maxRows}×{polygonAnalysis.maxPanelsPerRow})
              </span>
              {polygonAnalysis.maxTotalPanels > 0 && (
                <button
                  type="button"
                  onClick={handleApplyRoofCapacity}
                  className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2 py-0.5 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                >
                  {polygonApplied ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Aplicado</span>
                    </>
                  ) : (
                    <span>Ajustar paneles al techo</span>
                  )}
                </button>
              )}
            </div>
          )}

          {measuredMeters !== null && measuredCm !== null && (
            <div className="rounded-md border border-amber-500/50 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-100 backdrop-blur-sm">
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                Medición: {measuredMeters.toFixed(2)} m ({measuredCm} cm)
              </span>
              <span className="ml-2 text-slate-300">
                {measuredCm >= plan.arrayLayout.totalWidthCm
                  ? `· Cabe el ancho requerido (${(plan.arrayLayout.totalWidthCm / 100).toFixed(2)} m)`
                  : `· Faltan ${((plan.arrayLayout.totalWidthCm - measuredCm) / 100).toFixed(2)} m para el ancho (${(plan.arrayLayout.totalWidthCm / 100).toFixed(2)} m)`}
              </span>
            </div>
          )}

          {!polygonAnalysis && measuredMeters === null && (
            <div className="rounded-md bg-slate-950/80 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur-sm">
              {toolMode === 'measure'
                ? measurePoints.length === 0
                  ? 'Modo regla: haz clic en el primer borde de tu techo'
                  : 'Haz clic en el segundo borde para medir la distancia real'
                : toolMode === 'polygon'
                  ? polygonPoints.length < 3
                    ? `Modo área: marca las esquinas del techo (${polygonPoints.length}/3 mínimo)`
                    : 'Sigue marcando esquinas o aplica la capacidad calculada'
                  : 'Arrastra el marcador central para mover tus paneles sobre cualquier techo'}
            </div>
          )}
        </div>
      </div>

      {/* Array Rotation & Alignment Strip Below Map */}
      {showPanelsOverlay && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950 px-4 py-2.5 text-xs text-slate-200">
          <div className="flex min-w-[220px] flex-1 items-center gap-3">
            <label
              htmlFor="map-array-rotation"
              className="font-medium text-slate-300 whitespace-nowrap"
            >
              Rotar paneles en techo:
            </label>
            <input
              id="map-array-rotation"
              type="range"
              min={0}
              max={359}
              step={1}
              value={arrayAzimuthDeg}
              onChange={(e) => onChangeArrayAzimuth(Number(e.target.value))}
              className="w-full max-w-xs accent-sky-400"
            />
            <span
              className="font-mono text-xs font-semibold text-sky-300 tabular-nums w-10"
              data-testid="map-array-azimuth"
            >
              {arrayAzimuthDeg}°
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {polygonAnalysis && (
              <button
                type="button"
                onClick={() => onChangeArrayAzimuth(polygonAnalysis.longestEdgeAzimuthDeg)}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 whitespace-nowrap"
              >
                <span>Alinear al borde ({polygonAnalysis.longestEdgeAzimuthDeg}°)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeArrayAzimuth(plan.azimuthDeg)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Óptimo ({plan.azimuthDeg}°)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
