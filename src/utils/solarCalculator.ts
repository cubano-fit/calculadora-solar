export type SeasonMode = 'annual' | 'winter' | 'summer' | 'equinox';
export type PanelOrientation = 'portrait' | 'landscape';
export type ArrayArrangement = 'single_row' | 'multi_row';
export type ShadowWindowMode = 'window_10_14' | 'solar_noon';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface MonthlySolarPoint {
  monthIndex: number;
  monthShort: string;
  monthFull: string;
  declinationDeg: number;
  noonAltitudeDeg: number;
  optimalTiltDeg: number;
}

export interface EfficiencyComparison {
  label: string;
  tiltDeg: number;
  annualEfficiencyPct: number;
  winterEfficiencyPct: number;
  summerEfficiencyPct: number;
}

export interface MountingGeometry {
  targetTiltDeg: number;
  roofPitchDeg: number;
  additionalTiltDeg: number;
  panelLengthCm: number;
  panelWidthCm: number;
  panelOrientation: PanelOrientation;
  slopedSideCm: number;
  horizontalSideCm: number;
  rearLegHeightCm: number;
  horizontalFootprintCm: number;
  minRowSpacingCm: number;
  clearRowGapCm: number;
  winterSunAngleDeg: number;
  shadowWindow: ShadowWindowMode;
  mountNote: string;
}

export interface ArrayLayoutSummary {
  arrangement: ArrayArrangement;
  rows: number;
  panelsPerRow: number;
  totalPanels: number;
  moduleGapCm: number;
  totalWidthCm: number;
  totalDepthCm: number;
  totalRoofAreaM2: number;
  rowPitchCm: number;
  clearRowGapCm: number;
  hasShadowRiskBetweenRows: boolean;
}

export interface ProEngineeringSummary {
  panelWatts: number;
  totalKwp: number;
  performanceRatioPct: number;
  peakSunHoursPerDay: number;
  estimatedDailyKwh: number;
  estimatedAnnualKwh: number;
  roofAzimuthDeg: number;
  azimuthDeviationDeg: number;
  azimuthEfficiencyPct: number;
  coplanarRoofEfficiencyPct: number;
  obstacleHeightCm: number;
  obstacleDistanceCm: number;
  minObstacleDistanceCm: number;
  obstacleHasWinterShadow: boolean;
  bom: {
    railCountPerRow: number;
    totalRailMeters: number;
    midClamps: number;
    endClamps: number;
    roofAnchors: number;
  };
}

export interface SolarInstallationPlan {
  lat: number;
  lng: number;
  absLat: number;
  hemisphere: 'north' | 'south' | 'equator';
  hemisphereLabel: string;
  targetDirection: string;
  azimuthDeg: number;
  selectedSeason: SeasonMode;
  recommendedTiltDeg: number;
  annualTiltDeg: number;
  nrelOptimizedAnnualDeg: number;
  winterTiltDeg: number;
  summerTiltDeg: number;
  equinoxTiltDeg: number;
  monthlyCurve: MonthlySolarPoint[];
  comparisons: EfficiencyComparison[];
  mounting: MountingGeometry;
  arrayLayout: ArrayLayoutSummary;
  pro: ProEngineeringSummary;
}

const MONTHS_ES = [
  { short: 'Ene', full: 'Enero', dayOfYear: 15 },
  { short: 'Feb', full: 'Febrero', dayOfYear: 46 },
  { short: 'Mar', full: 'Marzo', dayOfYear: 74 },
  { short: 'Abr', full: 'Abril', dayOfYear: 105 },
  { short: 'May', full: 'Mayo', dayOfYear: 135 },
  { short: 'Jun', full: 'Junio', dayOfYear: 166 },
  { short: 'Jul', full: 'Julio', dayOfYear: 196 },
  { short: 'Ago', full: 'Agosto', dayOfYear: 227 },
  { short: 'Sep', full: 'Septiembre', dayOfYear: 258 },
  { short: 'Oct', full: 'Octubre', dayOfYear: 288 },
  { short: 'Nov', full: 'Noviembre', dayOfYear: 319 },
  { short: 'Dic', full: 'Diciembre', dayOfYear: 349 },
];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Computes geodesic surface distance (meters) between two lat/lng coordinates.
 */
export function haversineDistanceMeters(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const dLat = degToRad(b.lat - a.lat);
  const dLng = degToRad(b.lng - a.lng);
  const lat1 = degToRad(a.lat);
  const lat2 = degToRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return Number((2 * R * Math.asin(Math.min(1, Math.sqrt(h)))).toFixed(2));
}

/**
 * Computes solar declination in degrees for a given day of year (1..365).
 */
export function getSolarDeclination(dayOfYear: number): number {
  const angle = degToRad((360 / 365) * (dayOfYear - 81));
  return 23.44 * Math.sin(angle);
}

/**
 * Computes the winter solstice solar profile angle (projected onto the N-S vertical plane)
 * either at solar noon (12:00) or at 10:00 / 14:00 solar time (hour angle 30°).
 */
export function getWinterSolsticeProfileAngle(
  lat: number,
  shadowWindow: ShadowWindowMode
): number {
  const winterDeclination = lat >= 0 ? -23.44 : 23.44;
  const latRad = degToRad(lat);
  const declRad = degToRad(winterDeclination);
  const hourAngleRad = degToRad(shadowWindow === 'window_10_14' ? 30 : 0);

  const sinAlt =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);

  const sunNorth =
    Math.cos(latRad) * Math.sin(declRad) -
    Math.sin(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);

  const sunEquatorward = lat >= 0 ? -sunNorth : sunNorth;

  if (sinAlt <= 0.05) {
    return 10;
  }

  if (sunEquatorward <= 0.05) {
    return clamp(radToDeg(Math.asin(clamp(sinAlt, -1, 1))), 10, 85);
  }

  const profileAngle = radToDeg(Math.atan2(sinAlt, sunEquatorward));
  return Number(clamp(profileAngle, 8, 85).toFixed(1));
}

/**
 * Computes the monthly curve of solar noon altitude and optimal tilt angle.
 */
export function computeMonthlyCurve(lat: number): MonthlySolarPoint[] {
  return MONTHS_ES.map((m, idx) => {
    const decl = getSolarDeclination(m.dayOfYear);
    const noonAlt = clamp(90 - Math.abs(lat - decl), 5, 90);
    const rawTilt = Math.abs(lat - decl);
    const optimalTiltDeg = Math.round(clamp(rawTilt, 10, 75));
    return {
      monthIndex: idx,
      monthShort: m.short,
      monthFull: m.full,
      declinationDeg: Number(decl.toFixed(1)),
      noonAltitudeDeg: Number(noonAlt.toFixed(1)),
      optimalTiltDeg,
    };
  });
}

/**
 * Estimates relative solar capture efficiency (%) for a fixed panel tilt
 * compared against ideal monthly tilt tracking.
 */
export function estimateTiltEfficiency(
  lat: number,
  panelTiltDeg: number,
  monthlyCurve: MonthlySolarPoint[],
  monthSubset?: number[]
): number {
  const indices = monthSubset ?? monthlyCurve.map((_, i) => i);
  let totalCos = 0;
  let totalWeight = 0;

  for (const idx of indices) {
    const point = monthlyCurve[idx];
    const idealSigned =
      lat >= 0 ? lat - point.declinationDeg : -(lat - point.declinationDeg);
    const diffDeg = Math.abs(panelTiltDeg - idealSigned);
    const cosFactor = Math.max(0.05, Math.cos(degToRad(clamp(diffDeg, 0, 87))));
    const irradianceWeight = Math.max(0.25, Math.sin(degToRad(point.noonAltitudeDeg)));
    totalCos += cosFactor * irradianceWeight;
    totalWeight += irradianceWeight;
  }

  return Math.round(clamp((totalCos / totalWeight) * 100, 12, 100));
}

/**
 * Computes angular shortest difference between two compass bearings (0..180 deg).
 */
export function getAzimuthDeviationDeg(targetDeg: number, actualDeg: number): number {
  const diff = Math.abs(((actualDeg - targetDeg + 540) % 360) - 180);
  return Math.round(diff);
}

/**
 * Estimates annual solar yield retention (%) when panel azimuth deviates from
 * the ideal equator-facing orientation for a given panel tilt.
 */
export function estimateAzimuthEfficiencyPct(
  deviationDeg: number,
  tiltDeg: number
): number {
  const clampedDev = clamp(deviationDeg, 0, 180);
  const clampedTilt = clamp(tiltDeg, 0, 75);
  // Horizontal panels are azimuth-agnostic; steeper tilts suffer more from off-azimuth facing
  const tiltSensitivity = Math.sin(degToRad(clampedTilt));
  const rawCos = Math.cos(degToRad(clampedDev));
  // Diffuse sky irradiance keeps ~28% floor even facing away at moderate tilts
  const retention = 1 - tiltSensitivity * 0.42 * (1 - rawCos);
  return Math.round(clamp(retention * 100, 35, 100));
}

export function calculateSolarPlan(params: {
  lat: number;
  lng: number;
  season?: SeasonMode;
  roofPitchDeg?: number;
  panelLengthCm?: number;
  panelWidthCm?: number;
  panelOrientation?: PanelOrientation;
  arrangement?: ArrayArrangement;
  rows?: number;
  panelsPerRow?: number;
  moduleGapCm?: number;
  shadowWindow?: ShadowWindowMode;
  panelWatts?: number;
  performanceRatioPct?: number;
  roofAzimuthDeg?: number;
  obstacleHeightCm?: number;
  obstacleDistanceCm?: number;
}): SolarInstallationPlan {
  const lat = clamp(Number(params.lat) || 0, -85, 85);
  const lng = clamp(Number(params.lng) || 0, -180, 180);
  const selectedSeason: SeasonMode = params.season ?? 'annual';
  const roofPitchDeg = clamp(Number(params.roofPitchDeg ?? 0), 0, 45);
  const panelLengthCm = clamp(Number(params.panelLengthCm ?? 175), 50, 300);
  const panelWidthCm = clamp(Number(params.panelWidthCm ?? 113), 40, 220);
  const panelOrientation: PanelOrientation = params.panelOrientation ?? 'portrait';
  const arrangement: ArrayArrangement = params.arrangement ?? 'multi_row';
  const rows = arrangement === 'single_row' ? 1 : Math.round(clamp(Number(params.rows ?? 2), 2, 20));
  const panelsPerRow = Math.round(clamp(Number(params.panelsPerRow ?? 4), 1, 40));
  const moduleGapCm = clamp(Number(params.moduleGapCm ?? 2), 0, 30);
  const shadowWindow: ShadowWindowMode = params.shadowWindow ?? 'window_10_14';

  const absLat = Math.abs(lat);

  let hemisphere: 'north' | 'south' | 'equator' = 'equator';
  let hemisphereLabel = 'Zona Ecuatorial';
  let targetDirection = 'Norte o Sur (según sombra)';
  let azimuthDeg = 0;

  if (lat > 1) {
    hemisphere = 'north';
    hemisphereLabel = 'Hemisferio Norte';
    targetDirection = 'Sur geográfico';
    azimuthDeg = 180;
  } else if (lat < -1) {
    hemisphere = 'south';
    hemisphereLabel = 'Hemisferio Sur';
    targetDirection = 'Norte geográfico';
    azimuthDeg = 0;
  }

  const annualTiltDeg = Math.round(clamp(absLat, 10, 70));
  const nrelOptimizedAnnualDeg = Math.round(
    clamp(absLat <= 25 ? absLat * 0.87 : absLat * 0.76 + 3.1, 10, 68)
  );
  const winterTiltDeg = Math.round(clamp(absLat + 15, 15, 75));
  const summerTiltDeg = Math.round(clamp(absLat - 15, 10, 60));
  const equinoxTiltDeg = annualTiltDeg;

  const tiltBySeason: Record<SeasonMode, number> = {
    annual: annualTiltDeg,
    winter: winterTiltDeg,
    summer: summerTiltDeg,
    equinox: equinoxTiltDeg,
  };

  const recommendedTiltDeg = tiltBySeason[selectedSeason];
  const monthlyCurve = computeMonthlyCurve(lat);

  const winterMonths = lat >= 0 ? [10, 11, 0, 1] : [4, 5, 6, 7];
  const summerMonths = lat >= 0 ? [4, 5, 6, 7] : [10, 11, 0, 1];

  const comparisons: EfficiencyComparison[] = [
    {
      label: 'Ángulo óptimo elegido',
      tiltDeg: recommendedTiltDeg,
      annualEfficiencyPct: estimateTiltEfficiency(lat, recommendedTiltDeg, monthlyCurve),
      winterEfficiencyPct: estimateTiltEfficiency(lat, recommendedTiltDeg, monthlyCurve, winterMonths),
      summerEfficiencyPct: estimateTiltEfficiency(lat, recommendedTiltDeg, monthlyCurve, summerMonths),
    },
    {
      label: 'Fijo en latitud',
      tiltDeg: annualTiltDeg,
      annualEfficiencyPct: estimateTiltEfficiency(lat, annualTiltDeg, monthlyCurve),
      winterEfficiencyPct: estimateTiltEfficiency(lat, annualTiltDeg, monthlyCurve, winterMonths),
      summerEfficiencyPct: estimateTiltEfficiency(lat, annualTiltDeg, monthlyCurve, summerMonths),
    },
    {
      label: 'Horizontal (0°)',
      tiltDeg: 0,
      annualEfficiencyPct: estimateTiltEfficiency(lat, 0, monthlyCurve),
      winterEfficiencyPct: estimateTiltEfficiency(lat, 0, monthlyCurve, winterMonths),
      summerEfficiencyPct: estimateTiltEfficiency(lat, 0, monthlyCurve, summerMonths),
    },
    {
      label: 'Vertical (90°)',
      tiltDeg: 90,
      annualEfficiencyPct: estimateTiltEfficiency(lat, 90, monthlyCurve),
      winterEfficiencyPct: estimateTiltEfficiency(lat, 90, monthlyCurve, winterMonths),
      summerEfficiencyPct: estimateTiltEfficiency(lat, 90, monthlyCurve, summerMonths),
    },
  ];

  const slopedSideCm = panelOrientation === 'portrait' ? panelLengthCm : panelWidthCm;
  const horizontalSideCm = panelOrientation === 'portrait' ? panelWidthCm : panelLengthCm;

  const additionalTiltDeg = Math.max(0, recommendedTiltDeg - roofPitchDeg);
  const rearLegHeightCm = Number(
    (slopedSideCm * Math.sin(degToRad(additionalTiltDeg))).toFixed(1)
  );
  const horizontalFootprintCm = Number(
    (slopedSideCm * Math.cos(degToRad(additionalTiltDeg))).toFixed(1)
  );

  const winterSunAngleDeg = getWinterSolsticeProfileAngle(lat, shadowWindow);
  const effectivePanelTiltDeg = Math.max(recommendedTiltDeg, roofPitchDeg);
  const panelHeightGlobal = slopedSideCm * Math.sin(degToRad(effectivePanelTiltDeg));
  const panelBaseGlobal = slopedSideCm * Math.cos(degToRad(effectivePanelTiltDeg));
  const tanSun = Math.tan(degToRad(winterSunAngleDeg));
  const tanRoof = Math.tan(degToRad(roofPitchDeg));

  const horizontalPitchCm =
    (panelHeightGlobal + panelBaseGlobal * tanSun) / Math.max(0.08, tanRoof + tanSun);

  const roofPitchDistanceCm = horizontalPitchCm / Math.cos(degToRad(roofPitchDeg));
  const footprintAlongRoofCm = panelBaseGlobal / Math.cos(degToRad(roofPitchDeg));

  const isCoplanar = additionalTiltDeg === 0;
  const minRowSpacingCm = isCoplanar
    ? Math.round(footprintAlongRoofCm)
    : Math.max(Math.round(footprintAlongRoofCm), Math.ceil(roofPitchDistanceCm));
  const clearRowGapCm = isCoplanar
    ? 0
    : Math.max(0, Math.ceil(roofPitchDistanceCm - footprintAlongRoofCm));

  let mountNote = `Eleva la parte trasera ${rearLegHeightCm} cm respecto al techo para lograr ${recommendedTiltDeg}°.`;
  if (roofPitchDeg >= recommendedTiltDeg) {
    mountNote = `Tu techo ya tiene ${roofPitchDeg}° (≥ ${recommendedTiltDeg}° ideal). Puedes montar coplanar al techo sin estructura inclinada adicional.`;
  } else if (roofPitchDeg > 0) {
    mountNote = `Con techo a ${roofPitchDeg}°, solo necesitas sumar ${additionalTiltDeg}° mediante patas traseras de ${rearLegHeightCm} cm.`;
  }

  const totalPanels = rows * panelsPerRow;
  const totalWidthCm = Math.round(
    panelsPerRow * horizontalSideCm + Math.max(0, panelsPerRow - 1) * moduleGapCm
  );

  const activeClearGapCm = arrangement === 'single_row' ? 0 : clearRowGapCm;
  const activeRowPitchCm =
    arrangement === 'single_row' ? Math.round(footprintAlongRoofCm) : minRowSpacingCm;
  const totalDepthCm =
    arrangement === 'single_row'
      ? Math.round(footprintAlongRoofCm)
      : Math.round((rows - 1) * activeRowPitchCm + footprintAlongRoofCm);

  const totalRoofAreaM2 = Number(((totalWidthCm / 100) * (totalDepthCm / 100)).toFixed(2));

  // Pro engineering metrics
  const panelWatts = clamp(Number(params.panelWatts ?? 400), 50, 850);
  const performanceRatioPct = clamp(Number(params.performanceRatioPct ?? 80), 65, 90);
  const roofAzimuthDeg = ((Number(params.roofAzimuthDeg ?? azimuthDeg) % 360) + 360) % 360;
  const azimuthDeviationDeg = getAzimuthDeviationDeg(azimuthDeg, roofAzimuthDeg);
  const azimuthEfficiencyPct = estimateAzimuthEfficiencyPct(
    azimuthDeviationDeg,
    recommendedTiltDeg
  );
  const coplanarRoofTiltEff = estimateTiltEfficiency(lat, roofPitchDeg, monthlyCurve);
  const coplanarAzimuthEff = estimateAzimuthEfficiencyPct(azimuthDeviationDeg, roofPitchDeg);
  const coplanarRoofEfficiencyPct = Math.round(
    (coplanarRoofTiltEff * coplanarAzimuthEff) / 100
  );

  // Latitude-derived baseline Peak Sun Hours (HSP) for optimal tilt (~5.4 near tropics, ~3.3 at 55°)
  const baseHsp = clamp(5.5 - Math.pow(absLat / 62, 1.35) * 2.2, 2.6, 5.7);
  const tiltFactor = comparisons[0].annualEfficiencyPct / 100;
  const peakSunHoursPerDay = Number((baseHsp * tiltFactor * (azimuthEfficiencyPct / 100)).toFixed(2));
  const totalKwp = Number(((totalPanels * panelWatts) / 1000).toFixed(2));
  const estimatedDailyKwh = Number(
    (totalKwp * peakSunHoursPerDay * (performanceRatioPct / 100)).toFixed(1)
  );
  const estimatedAnnualKwh = Math.round(estimatedDailyKwh * 365);

  const obstacleHeightCm = clamp(Number(params.obstacleHeightCm ?? 0), 0, 1500);
  const obstacleDistanceCm = clamp(Number(params.obstacleDistanceCm ?? 250), 0, 3000);
  const minObstacleDistanceCm =
    obstacleHeightCm <= 0
      ? 0
      : Math.ceil(obstacleHeightCm / Math.max(0.1, Math.tan(degToRad(winterSunAngleDeg))));
  const obstacleHasWinterShadow =
    obstacleHeightCm > 0 && obstacleDistanceCm < minObstacleDistanceCm;

  // Bill of materials (2 rails per row, ~120cm max anchor span, 2 end clamps/rail, 2 mid clamps per gap)
  const railLengthPerRowM = (totalWidthCm + 12) / 100; // +6cm overhang each side
  const totalRailMeters = Number((rows * 2 * railLengthPerRowM).toFixed(1));
  const midClamps = rows * Math.max(0, panelsPerRow - 1) * 2;
  const endClamps = rows * 4;
  const anchorsPerRail = Math.max(2, Math.ceil((totalWidthCm / 100) / 1.2) + 1);
  const roofAnchors = rows * 2 * anchorsPerRail;

  return {
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    absLat: Number(absLat.toFixed(2)),
    hemisphere,
    hemisphereLabel,
    targetDirection,
    azimuthDeg,
    selectedSeason,
    recommendedTiltDeg,
    annualTiltDeg,
    nrelOptimizedAnnualDeg,
    winterTiltDeg,
    summerTiltDeg,
    equinoxTiltDeg,
    monthlyCurve,
    comparisons,
    mounting: {
      targetTiltDeg: recommendedTiltDeg,
      roofPitchDeg,
      additionalTiltDeg,
      panelLengthCm,
      panelWidthCm,
      panelOrientation,
      slopedSideCm,
      horizontalSideCm,
      rearLegHeightCm,
      horizontalFootprintCm,
      minRowSpacingCm,
      clearRowGapCm,
      winterSunAngleDeg,
      shadowWindow,
      mountNote,
    },
    arrayLayout: {
      arrangement,
      rows,
      panelsPerRow,
      totalPanels,
      moduleGapCm,
      totalWidthCm,
      totalDepthCm,
      totalRoofAreaM2,
      rowPitchCm: activeRowPitchCm,
      clearRowGapCm: activeClearGapCm,
      hasShadowRiskBetweenRows: arrangement === 'multi_row' && activeClearGapCm > 0,
    },
    pro: {
      panelWatts,
      totalKwp,
      performanceRatioPct,
      peakSunHoursPerDay,
      estimatedDailyKwh,
      estimatedAnnualKwh,
      roofAzimuthDeg: Math.round(roofAzimuthDeg),
      azimuthDeviationDeg,
      azimuthEfficiencyPct,
      coplanarRoofEfficiencyPct,
      obstacleHeightCm,
      obstacleDistanceCm,
      minObstacleDistanceCm,
      obstacleHasWinterShadow,
      bom: {
        railCountPerRow: 2,
        totalRailMeters,
        midClamps,
        endClamps,
        roofAnchors,
      },
    },
  };
}

/**
 * Parses raw user coordinate strings, Google Maps/OSM URLs, or DMS coordinates.
 */
export function parseLocationInput(raw: string): Coordinates | null {
  const input = raw.trim();
  if (!input) return null;

  const osmMatch = input.match(/#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/i);
  if (osmMatch) {
    const lat = Number(osmMatch[1]);
    const lng = Number(osmMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  const gmapsAtMatch = input.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (gmapsAtMatch) {
    const lat = Number(gmapsAtMatch[1]);
    const lng = Number(gmapsAtMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  const queryPairMatch = input.match(/(?:q|ll|query|center)=(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/i);
  if (queryPairMatch) {
    const lat = Number(queryPairMatch[1]);
    const lng = Number(queryPairMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  const dmsRegex = /(\d{1,2})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]?\s*([NS])[\s,;]+(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]?\s*([EW])/i;
  const dmsMatch = input.match(dmsRegex);
  if (dmsMatch) {
    const lat =
      (Number(dmsMatch[1]) + Number(dmsMatch[2]) / 60 + Number(dmsMatch[3]) / 3600) *
      (dmsMatch[4].toUpperCase() === 'S' ? -1 : 1);
    const lng =
      (Number(dmsMatch[5]) + Number(dmsMatch[6]) / 60 + Number(dmsMatch[7]) / 3600) *
      (dmsMatch[8].toUpperCase() === 'W' ? -1 : 1);
    if (isValidLatLng(lat, lng)) {
      return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    }
  }

  const plainMatch = input.match(/^(-?\d{1,2}(?:\.\d+)?)[,\s;/]+(-?\d{1,3}(?:\.\d+)?)$/);
  if (plainMatch) {
    const lat = Number(plainMatch[1]);
    const lng = Number(plainMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  const kmlCoord = input.match(/<coordinates>\s*(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);
  if (kmlCoord) {
    const lng = Number(kmlCoord[1]);
    const lat = Number(kmlCoord[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  const gpxCoord = input.match(/lat=["'](-?\d+(?:\.\d+)?)["']\s+lon=["'](-?\d+(?:\.\d+)?)["']/i);
  if (gpxCoord) {
    const lat = Number(gpxCoord[1]);
    const lng = Number(gpxCoord[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -85 &&
    lat <= 85 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatCoordPair(lat: number, lng: number): string {
  const latHem = lat >= 0 ? 'N' : 'S';
  const lngHem = lng >= 0 ? 'E' : 'O';
  return `${Math.abs(lat).toFixed(4)}° ${latHem}, ${Math.abs(lng).toFixed(4)}° ${lngHem}`;
}

export interface RoofPolygonAnalysis {
  areaM2: number;
  perimeterM: number;
  centroid: Coordinates;
  usableWidthCm: number;
  usableDepthCm: number;
  longestEdgeAzimuthDeg: number;
  maxPanelsPerRow: number;
  maxRows: number;
  maxTotalPanels: number;
}

interface LocalPoint2D {
  x: number; // East (m)
  y: number; // North (m)
}

const METERS_PER_DEG_LAT = 111320;

function toLocalMeters(origin: Coordinates, pt: Coordinates): LocalPoint2D {
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.max(0.15, Math.cos(degToRad(origin.lat)));
  return {
    x: (pt.lng - origin.lng) * metersPerDegLng,
    y: (pt.lat - origin.lat) * METERS_PER_DEG_LAT,
  };
}

function toCoordinates(origin: Coordinates, pt: LocalPoint2D): Coordinates {
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.max(0.15, Math.cos(degToRad(origin.lat)));
  return {
    lat: Number((origin.lat + pt.y / METERS_PER_DEG_LAT).toFixed(6)),
    lng: Number((origin.lng + pt.x / metersPerDegLng).toFixed(6)),
  };
}

function isPointInPolygon2D(pt: LocalPoint2D, poly: LocalPoint2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Analyzes a user-drawn roof polygon on the satellite map and estimates
 * exact area, dimensions, dominant roof edge orientation, and how many
 * solar panels fit using current panel dimensions and row spacing.
 */
export function analyzeRoofPolygon(
  vertices: Coordinates[],
  plan: SolarInstallationPlan,
  arrayAzimuthDeg?: number
): RoofPolygonAnalysis | null {
  if (vertices.length < 3) return null;

  const centroid: Coordinates = {
    lat: vertices.reduce((sum, v) => sum + v.lat, 0) / vertices.length,
    lng: vertices.reduce((sum, v) => sum + v.lng, 0) / vertices.length,
  };

  const localPoly = vertices.map((v) => toLocalMeters(centroid, v));

  // Shoelace area & perimeter
  let doubleArea = 0;
  let perimeterM = 0;
  let longestEdgeLen = 0;
  let longestEdgeAzimuthDeg = plan.azimuthDeg;

  for (let i = 0; i < localPoly.length; i++) {
    const a = localPoly[i];
    const b = localPoly[(i + 1) % localPoly.length];
    doubleArea += a.x * b.y - b.x * a.y;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    perimeterM += len;
    if (len > longestEdgeLen) {
      longestEdgeLen = len;
      // Compass bearing of edge normal facing roughly toward equator or edge itself
      longestEdgeAzimuthDeg = Math.round(((radToDeg(Math.atan2(dx, dy)) % 360) + 360) % 360);
    }
  }

  const areaM2 = Number((Math.abs(doubleArea) / 2).toFixed(2));
  if (areaM2 < 0.5) return null;

  // Rotate polygon into array frame where +u is along-row (right) and +v is front-facing (toward sun)
  const bearingDeg = arrayAzimuthDeg ?? plan.azimuthDeg;
  const bearingRad = degToRad(bearingDeg);
  const frontX = Math.sin(bearingRad);
  const frontY = Math.cos(bearingRad);
  const rightX = Math.cos(bearingRad);
  const rightY = -Math.sin(bearingRad);

  const rotated = localPoly.map((p) => ({
    x: p.x * rightX + p.y * rightY,
    y: p.x * frontX + p.y * frontY,
  }));

  const minU = Math.min(...rotated.map((p) => p.x));
  const maxU = Math.max(...rotated.map((p) => p.x));
  const minV = Math.min(...rotated.map((p) => p.y));
  const maxV = Math.max(...rotated.map((p) => p.y));

  const usableWidthCm = Math.max(0, Math.round((maxU - minU) * 100));
  const usableDepthCm = Math.max(0, Math.round((maxV - minV) * 100));

  const panelW = plan.mounting.horizontalSideCm / 100;
  const panelD = Math.max(0.25, plan.mounting.horizontalFootprintCm / 100);
  const gapM = plan.arrayLayout.moduleGapCm / 100;
  const pitchM = Math.max(panelD, plan.mounting.minRowSpacingCm / 100);

  // Test panel placement inside polygon using a tight 0.15m grid scan
  const stepU = panelW + gapM;
  const stepV = pitchM;
  const offsetSteps = 4;

  let bestCols = 0;
  let bestRows = 0;
  let bestTotal = 0;

  for (let ou = 0; ou < offsetSteps; ou++) {
    for (let ov = 0; ov < offsetSteps; ov++) {
      const startU = minU + (ou / offsetSteps) * Math.min(0.4, stepU * 0.5);
      const startV = minV + (ov / offsetSteps) * Math.min(0.4, stepV * 0.5);

      const colsCount = Math.floor((maxU - startU + gapM + 0.02) / stepU);
      const rowsCount = Math.floor((maxV - startV + 0.02) / stepV) + 1;

      let fittedTotal = 0;
      let maxColsInAnyRow = 0;
      let rowsUsed = 0;

      for (let r = 0; r < rowsCount; r++) {
        const v0 = startV + r * stepV;
        const v1 = v0 + panelD;
        if (v1 > maxV + 0.02) continue;

        let colsInRow = 0;
        for (let c = 0; c < colsCount; c++) {
          const u0 = startU + c * stepU;
          const u1 = u0 + panelW;
          if (u1 > maxU + 0.02) continue;

          // Shrink check slightly (2cm) so edge touches count cleanly
          const pad = 0.02;
          const corners: LocalPoint2D[] = [
            { x: u0 + pad, y: v0 + pad },
            { x: u1 - pad, y: v0 + pad },
            { x: u1 - pad, y: v1 - pad },
            { x: u0 + pad, y: v1 - pad },
          ];
          if (corners.every((pt) => isPointInPolygon2D(pt, rotated))) {
            colsInRow += 1;
          }
        }
        if (colsInRow > 0) {
          rowsUsed += 1;
          fittedTotal += colsInRow;
          if (colsInRow > maxColsInAnyRow) maxColsInAnyRow = colsInRow;
        }
      }

      if (fittedTotal > bestTotal) {
        bestTotal = fittedTotal;
        bestCols = maxColsInAnyRow;
        bestRows = rowsUsed;
      }
    }
  }

  return {
    areaM2,
    perimeterM: Number(perimeterM.toFixed(1)),
    centroid,
    usableWidthCm,
    usableDepthCm,
    longestEdgeAzimuthDeg,
    maxPanelsPerRow: bestCols,
    maxRows: bestRows,
    maxTotalPanels: bestTotal,
  };
}

export interface GeographicPanelFootprint {
  id: string;
  corners: Coordinates[];
}

/**
 * Computes real-scale geographic polygons for every solar panel in the array
 * centered at `center` and facing `arrayAzimuthDeg` (0=N, 90=E, 180=S, 270=W).
 */
export function computeArrayFootprintPolygons(params: {
  center: Coordinates;
  arrayAzimuthDeg: number;
  rows: number;
  panelsPerRow: number;
  panelWidthCm: number;
  panelFootprintCm: number;
  moduleGapCm: number;
  rowPitchCm: number;
}): GeographicPanelFootprint[] {
  const {
    center,
    arrayAzimuthDeg,
    rows,
    panelsPerRow,
    panelWidthCm,
    panelFootprintCm,
    moduleGapCm,
    rowPitchCm,
  } = params;

  const panelW = panelWidthCm / 100;
  const panelD = Math.max(0.2, panelFootprintCm / 100);
  const gapM = moduleGapCm / 100;
  const pitchM = Math.max(panelD, rowPitchCm / 100);

  const totalW = panelsPerRow * panelW + Math.max(0, panelsPerRow - 1) * gapM;
  const totalD = (rows - 1) * pitchM + panelD;

  const bearingRad = degToRad(arrayAzimuthDeg);
  const frontX = Math.sin(bearingRad);
  const frontY = Math.cos(bearingRad);
  const rightX = Math.cos(bearingRad);
  const rightY = -Math.sin(bearingRad);

  const footprints: GeographicPanelFootprint[] = [];

  for (let r = 0; r < rows; r++) {
    // Row 0 is the front-most row (toward frontDir); subsequent rows go backward (-frontDir)
    const vFront = totalD / 2 - r * pitchM;
    const vBack = vFront - panelD;

    for (let c = 0; c < panelsPerRow; c++) {
      const uLeft = -totalW / 2 + c * (panelW + gapM);
      const uRight = uLeft + panelW;

      const localCorners = [
        { u: uLeft, v: vFront },
        { u: uRight, v: vFront },
        { u: uRight, v: vBack },
        { u: uLeft, v: vBack },
      ];

      const corners = localCorners.map(({ u, v }) =>
        toCoordinates(center, {
          x: u * rightX + v * frontX,
          y: u * rightY + v * frontY,
        })
      );

      footprints.push({ id: `r${r}-c${c}`, corners });
    }
  }

  return footprints;
}

export interface HourlySolarSimulation {
  hourDecimal: number;
  hourLabel: string;
  sunAltitudeDeg: number;
  sunAzimuthDeg: number;
  profileElevationDeg: number;
  isDaylight: boolean;
  shadowLengthCm: number;
  shadedRowPct: number;
  instantCapturePct: number;
  statusLabel: string;
}

/**
 * Simulates real solar position, projected row shadow length, and direct panel
 * irradiance factor at a given solar hour (e.g. 6.0 .. 19.0) and season.
 */
export function getHourlySolarSimulation(params: {
  lat: number;
  season: SeasonMode;
  hourDecimal: number;
  panelTiltDeg: number;
  panelAzimuthDeg: number;
  slopedSideCm: number;
  roofPitchDeg: number;
  clearRowGapCm: number;
  arrangement: ArrayArrangement;
}): HourlySolarSimulation {
  const {
    lat,
    season,
    hourDecimal,
    panelTiltDeg,
    panelAzimuthDeg,
    slopedSideCm,
    roofPitchDeg,
    clearRowGapCm,
    arrangement,
  } = params;

  const clampedHour = clamp(hourDecimal, 5, 20);
  const hrs = Math.floor(clampedHour);
  const mins = Math.round((clampedHour - hrs) * 60);
  const hourLabel = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  // Representative declination for season & hemisphere
  let declDeg = 0;
  if (season === 'winter') {
    declDeg = lat >= 0 ? -23.44 : 23.44;
  } else if (season === 'summer') {
    declDeg = lat >= 0 ? 23.44 : -23.44;
  }

  const latRad = degToRad(lat);
  const declRad = degToRad(declDeg);
  const hourAngleRad = degToRad((clampedHour - 12) * 15);

  const sinAlt =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
  const sunAltitudeDeg = Number(radToDeg(Math.asin(clamp(sinAlt, -1, 1))).toFixed(1));

  // Sun compass azimuth (0=N, 90=E, 180=S, 270=W)
  const cosAlt = Math.max(1e-6, Math.cos(degToRad(sunAltitudeDeg)));
  const sinAz = (-Math.cos(declRad) * Math.sin(hourAngleRad)) / cosAlt;
  const cosAz =
    (Math.sin(declRad) - Math.sin(latRad) * sinAlt) /
    (Math.max(1e-6, Math.cos(latRad)) * cosAlt);
  const sunAzimuthDeg = Math.round(((radToDeg(Math.atan2(sinAz, cosAz)) % 360) + 360) % 360);

  if (sunAltitudeDeg <= 1) {
    return {
      hourDecimal: clampedHour,
      hourLabel,
      sunAltitudeDeg: Math.max(0, sunAltitudeDeg),
      sunAzimuthDeg,
      profileElevationDeg: 0,
      isDaylight: false,
      shadowLengthCm: 0,
      shadedRowPct: 0,
      instantCapturePct: 0,
      statusLabel: 'Sin sol directo (noche / horizonte)',
    };
  }

  // Cosine of angle of incidence on tilted panel
  const altRad = degToRad(sunAltitudeDeg);
  const tiltRad = degToRad(panelTiltDeg);
  const azDiffRad = degToRad(sunAzimuthDeg - panelAzimuthDeg);
  const cosAOI =
    Math.sin(altRad) * Math.cos(tiltRad) +
    Math.cos(altRad) * Math.sin(tiltRad) * Math.cos(azDiffRad);
  const instantCapturePct = Math.round(clamp(cosAOI, 0, 1) * 100);

  // Projected elevation along panel's facing axis
  const forwardComp = Math.max(0.05, Math.cos(altRad) * Math.cos(azDiffRad));
  const profileElevationDeg = Number(
    clamp(radToDeg(Math.atan2(Math.sin(altRad), forwardComp)), 4, 88).toFixed(1)
  );

  // Shadow length behind top edge of Row 1 projected along the roof plane
  const additionalTiltDeg = Math.max(0, panelTiltDeg - roofPitchDeg);
  const rearHeightCm = slopedSideCm * Math.sin(degToRad(additionalTiltDeg));
  const effectivePanelTiltDeg = Math.max(panelTiltDeg, roofPitchDeg);
  const panelHeightGlobal = slopedSideCm * Math.sin(degToRad(effectivePanelTiltDeg));
  const panelBaseGlobal = slopedSideCm * Math.cos(degToRad(effectivePanelTiltDeg));

  let shadowLengthCm = 0;
  let shadedRowPct = 0;

  if (additionalTiltDeg > 0 && rearHeightCm > 0) {
    const tanProfile = Math.tan(degToRad(profileElevationDeg));
    const tanRoof = Math.tan(degToRad(roofPitchDeg));
    const horizPitch =
      (panelHeightGlobal + panelBaseGlobal * tanProfile) / Math.max(0.08, tanRoof + tanProfile);
    const roofPitchNeeded = horizPitch / Math.cos(degToRad(roofPitchDeg));
    const footprintAlongRoof = panelBaseGlobal / Math.cos(degToRad(roofPitchDeg));
    shadowLengthCm = Math.max(0, Math.round(roofPitchNeeded - footprintAlongRoof));

    if (arrangement === 'multi_row' && shadowLengthCm > clearRowGapCm) {
      const overlapCm = shadowLengthCm - clearRowGapCm;
      shadedRowPct = Math.min(100, Math.round((overlapCm / Math.max(20, footprintAlongRoof)) * 100));
    }
  }

  let statusLabel = 'Fila trasera libre de sombra';
  if (arrangement === 'single_row') {
    statusLabel = '1 fila sin obstáculos traseros';
  } else if (shadedRowPct > 0) {
    statusLabel = `Sombra parcial en fila trasera (~${shadedRowPct}%)`;
  }

  return {
    hourDecimal: clampedHour,
    hourLabel,
    sunAltitudeDeg,
    sunAzimuthDeg,
    profileElevationDeg,
    isDaylight: true,
    shadowLengthCm,
    shadedRowPct,
    instantCapturePct,
    statusLabel,
  };
}

/**
 * Computes signed angular delta (-180..+180) and status for live compass/inclinometer alignment.
 */
export function computeAlignmentDelta(params: {
  currentHeadingDeg: number;
  targetHeadingDeg: number;
  currentTiltDeg: number;
  targetTiltDeg: number;
}): {
  headingDeltaDeg: number;
  tiltDeltaDeg: number;
  headingAligned: boolean;
  tiltAligned: boolean;
  instruction: string;
} {
  const { currentHeadingDeg, targetHeadingDeg, currentTiltDeg, targetTiltDeg } = params;
  const headingDeltaDeg = Math.round(((targetHeadingDeg - currentHeadingDeg + 540) % 360) - 180);
  const tiltDeltaDeg = Math.round(targetTiltDeg - currentTiltDeg);

  const headingAligned = Math.abs(headingDeltaDeg) <= 5;
  const tiltAligned = Math.abs(tiltDeltaDeg) <= 2;

  let instruction = 'Alineación perfecta: orientación y ángulo listos para fijar.';
  if (!headingAligned && !tiltAligned) {
    instruction = `Gira ${Math.abs(headingDeltaDeg)}° ${headingDeltaDeg >= 0 ? 'a la derecha' : 'a la izquierda'} y ${tiltDeltaDeg >= 0 ? 'sube' : 'baja'} la inclinación ${Math.abs(tiltDeltaDeg)}°.`;
  } else if (!headingAligned) {
    instruction = `Gira ${Math.abs(headingDeltaDeg)}° hacia la ${headingDeltaDeg >= 0 ? 'derecha' : 'izquierda'} para alinear el rumbo.`;
  } else if (!tiltAligned) {
    instruction = `${tiltDeltaDeg >= 0 ? 'Sube' : 'Baja'} el panel ${Math.abs(tiltDeltaDeg)}° para igualar el ángulo objetivo.`;
  }

  return {
    headingDeltaDeg,
    tiltDeltaDeg,
    headingAligned,
    tiltAligned,
    instruction,
  };
}

