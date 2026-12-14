import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSolarPlan,
  parseLocationInput,
  formatCoordPair,
  haversineDistanceMeters,
  getAzimuthDeviationDeg,
  analyzeRoofPolygon,
  computeArrayFootprintPolygons,
  getHourlySolarSimulation,
  computeAlignmentDelta,
} from './solarCalculator';

test('Southern hemisphere faces North (0°) with latitude-based tilt', () => {
  const plan = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    season: 'annual',
  });

  assert.equal(plan.hemisphere, 'south');
  assert.equal(plan.targetDirection, 'Norte geográfico');
  assert.equal(plan.azimuthDeg, 0);
  assert.equal(plan.annualTiltDeg, 33);
  assert.equal(plan.winterTiltDeg, 48);
  assert.equal(plan.summerTiltDeg, 18);
  assert.equal(plan.recommendedTiltDeg, 33);
});

test('Northern hemisphere faces South (180°) and increases tilt in winter', () => {
  const plan = calculateSolarPlan({
    lat: 40.4168,
    lng: -3.7038,
    season: 'winter',
  });

  assert.equal(plan.hemisphere, 'north');
  assert.equal(plan.targetDirection, 'Sur geográfico');
  assert.equal(plan.azimuthDeg, 180);
  assert.equal(plan.annualTiltDeg, 40);
  assert.equal(plan.winterTiltDeg, 55);
  assert.equal(plan.summerTiltDeg, 25);
  assert.equal(plan.recommendedTiltDeg, 55);
});

test('Equatorial location enforces minimum 10 degree drainage tilt', () => {
  const plan = calculateSolarPlan({
    lat: -0.1807,
    lng: -78.4678,
    season: 'summer',
  });

  assert.equal(plan.hemisphere, 'equator');
  assert.equal(plan.annualTiltDeg, 10);
  assert.equal(plan.summerTiltDeg, 10);
});

test('Mounting geometry accounts for existing roof slope', () => {
  const flatRoof = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    season: 'annual',
    roofPitchDeg: 0,
    panelLengthCm: 200,
  });

  const pitchedRoof = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    season: 'annual',
    roofPitchDeg: 15,
    panelLengthCm: 200,
  });

  assert.equal(flatRoof.mounting.additionalTiltDeg, 33);
  assert.ok(flatRoof.mounting.rearLegHeightCm > pitchedRoof.mounting.rearLegHeightCm);
  assert.equal(pitchedRoof.mounting.additionalTiltDeg, 18);
});

test('Horizontal 0 deg loses efficiency compared to optimal tilt at mid-latitude', () => {
  const plan = calculateSolarPlan({
    lat: -34.6037,
    lng: -58.3816,
    season: 'annual',
  });

  const optimal = plan.comparisons.find((c) => c.label === 'Fijo en latitud');
  const horizontal = plan.comparisons.find((c) => c.label === 'Horizontal (0°)');
  const vertical = plan.comparisons.find((c) => c.label === 'Vertical (90°)');

  assert.ok(optimal && horizontal && vertical);
  assert.ok(optimal.annualEfficiencyPct > horizontal.annualEfficiencyPct);
  assert.ok(optimal.annualEfficiencyPct > vertical.annualEfficiencyPct);
  assert.ok(optimal.winterEfficiencyPct > horizontal.winterEfficiencyPct + 15);
});

test('Custom panel dimensions and landscape orientation shrink rear height and row gap', () => {
  const portrait = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    panelLengthCm: 210,
    panelWidthCm: 105,
    panelOrientation: 'portrait',
    arrangement: 'multi_row',
    rows: 2,
    panelsPerRow: 3,
  });

  const landscape = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    panelLengthCm: 210,
    panelWidthCm: 105,
    panelOrientation: 'landscape',
    arrangement: 'multi_row',
    rows: 2,
    panelsPerRow: 3,
  });

  assert.equal(portrait.mounting.slopedSideCm, 210);
  assert.equal(landscape.mounting.slopedSideCm, 105);
  assert.ok(landscape.mounting.rearLegHeightCm < portrait.mounting.rearLegHeightCm);
  assert.ok(landscape.mounting.clearRowGapCm < portrait.mounting.clearRowGapCm);
  assert.equal(landscape.arrayLayout.totalPanels, 6);
  assert.equal(landscape.arrayLayout.totalWidthCm, 634);
});

test('Single-row linear layout sets 1 row and zero inter-row gap, while 10-14h shadow window needs larger gap than noon', () => {
  const singleRow = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    panelLengthCm: 175,
    panelWidthCm: 113,
    arrangement: 'single_row',
    panelsPerRow: 5,
    moduleGapCm: 2,
  });

  assert.equal(singleRow.arrayLayout.rows, 1);
  assert.equal(singleRow.arrayLayout.totalPanels, 5);
  assert.equal(singleRow.arrayLayout.clearRowGapCm, 0);
  assert.equal(singleRow.arrayLayout.totalWidthCm, 5 * 113 + 4 * 2);

  const window1014 = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    arrangement: 'multi_row',
    shadowWindow: 'window_10_14',
  });
  const solarNoon = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    arrangement: 'multi_row',
    shadowWindow: 'solar_noon',
  });

  assert.ok(window1014.mounting.clearRowGapCm >= solarNoon.mounting.clearRowGapCm);
});

test('Coplanar roof mount reduces inter-row shadow gap to zero', () => {
  const coplanar = calculateSolarPlan({
    lat: -20,
    lng: -65,
    roofPitchDeg: 25,
    season: 'annual',
    arrangement: 'multi_row',
  });
  assert.equal(coplanar.mounting.clearRowGapCm, 0);
});

test('Pro mode computes kWp, annual kWh, roof azimuth penalty, obstacle clearance, and BOM', () => {
  const idealAzimuth = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    panelWatts: 550,
    arrangement: 'multi_row',
    rows: 2,
    panelsPerRow: 5,
    roofAzimuthDeg: 0,
    obstacleHeightCm: 150,
    obstacleDistanceCm: 180,
  });

  const eastAzimuth = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    panelWatts: 550,
    arrangement: 'multi_row',
    rows: 2,
    panelsPerRow: 5,
    roofAzimuthDeg: 90,
    obstacleHeightCm: 150,
    obstacleDistanceCm: 400,
  });

  assert.equal(idealAzimuth.pro.totalKwp, 5.5);
  assert.ok(idealAzimuth.pro.estimatedAnnualKwh > 5000);
  assert.equal(idealAzimuth.pro.azimuthDeviationDeg, 0);
  assert.equal(idealAzimuth.pro.azimuthEfficiencyPct, 100);
  assert.equal(eastAzimuth.pro.azimuthDeviationDeg, 90);
  assert.ok(eastAzimuth.pro.azimuthEfficiencyPct < 90);
  assert.ok(eastAzimuth.pro.estimatedAnnualKwh < idealAzimuth.pro.estimatedAnnualKwh);

  assert.ok(idealAzimuth.pro.minObstacleDistanceCm > 240);
  assert.equal(idealAzimuth.pro.obstacleHasWinterShadow, true);
  assert.equal(eastAzimuth.pro.obstacleHasWinterShadow, false);

  assert.equal(idealAzimuth.pro.bom.endClamps, 8);
  assert.equal(idealAzimuth.pro.bom.midClamps, 16);
  assert.ok(idealAzimuth.pro.bom.totalRailMeters > 20);
  assert.ok(idealAzimuth.pro.bom.roofAnchors >= 16);
});

test('Azimuth wrap-around and geodesic roof measurement distance work accurately', () => {
  assert.equal(getAzimuthDeviationDeg(0, 350), 10);
  assert.equal(getAzimuthDeviationDeg(180, 90), 90);

  const dist = haversineDistanceMeters(
    { lat: -33.4489, lng: -70.6693 },
    { lat: -33.449, lng: -70.6693 }
  );
  assert.ok(dist > 10.5 && dist < 11.5);
});

test('analyzeRoofPolygon computes area and panel capacity, and footprint generates exact rectangles', () => {
  const plan = calculateSolarPlan({
    lat: -33.4489,
    lng: -70.6693,
    panelLengthCm: 175,
    panelWidthCm: 113,
    arrangement: 'multi_row',
    rows: 2,
    panelsPerRow: 4,
  });

  // Construct an ~8m x 8m square roof around Santiago (~0.000072 deg lat, ~0.000086 deg lng)
  const roofSquare = [
    { lat: -33.448864, lng: -70.669343 },
    { lat: -33.448864, lng: -70.669257 },
    { lat: -33.448936, lng: -70.669257 },
    { lat: -33.448936, lng: -70.669343 },
  ];

  const analysis = analyzeRoofPolygon(roofSquare, plan, 0);
  assert.ok(analysis);
  assert.ok(analysis.areaM2 > 55 && analysis.areaM2 < 72);
  assert.ok(analysis.maxPanelsPerRow >= 5);
  assert.ok(analysis.maxRows >= 2);
  assert.ok(analysis.maxTotalPanels >= 10);

  const footprints = computeArrayFootprintPolygons({
    center: { lat: -33.4489, lng: -70.6693 },
    arrayAzimuthDeg: 0,
    rows: 2,
    panelsPerRow: 4,
    panelWidthCm: 113,
    panelFootprintCm: 146.8,
    moduleGapCm: 2,
    rowPitchCm: 312,
  });

  assert.equal(footprints.length, 8);
  assert.equal(footprints[0].corners.length, 4);
});

test('getHourlySolarSimulation and computeAlignmentDelta track time-of-day shadows and compass alignment', () => {
  const winterNoon = getHourlySolarSimulation({
    lat: -33.4489,
    season: 'winter',
    hourDecimal: 12,
    panelTiltDeg: 33,
    panelAzimuthDeg: 0,
    slopedSideCm: 175,
    roofPitchDeg: 0,
    clearRowGapCm: 166,
    arrangement: 'multi_row',
  });

  const winterEarlyMorning = getHourlySolarSimulation({
    lat: -33.4489,
    season: 'winter',
    hourDecimal: 8.5,
    panelTiltDeg: 33,
    panelAzimuthDeg: 0,
    slopedSideCm: 175,
    roofPitchDeg: 0,
    clearRowGapCm: 166,
    arrangement: 'multi_row',
  });

  assert.equal(winterNoon.isDaylight, true);
  assert.ok(winterNoon.sunAltitudeDeg > winterEarlyMorning.sunAltitudeDeg);
  assert.ok(winterEarlyMorning.shadowLengthCm > winterNoon.shadowLengthCm);
  assert.ok(winterNoon.instantCapturePct > winterEarlyMorning.instantCapturePct);

  const night = getHourlySolarSimulation({
    lat: -33.4489,
    season: 'winter',
    hourDecimal: 5.5,
    panelTiltDeg: 33,
    panelAzimuthDeg: 0,
    slopedSideCm: 175,
    roofPitchDeg: 0,
    clearRowGapCm: 166,
    arrangement: 'multi_row',
  });
  assert.equal(night.isDaylight, false);

  const aligned = computeAlignmentDelta({
    currentHeadingDeg: 2,
    targetHeadingDeg: 0,
    currentTiltDeg: 34,
    targetTiltDeg: 33,
  });
  assert.equal(aligned.headingAligned, true);
  assert.equal(aligned.tiltAligned, true);

  const offAlign = computeAlignmentDelta({
    currentHeadingDeg: 340,
    targetHeadingDeg: 0,
    currentTiltDeg: 20,
    targetTiltDeg: 33,
  });
  assert.equal(offAlign.headingDeltaDeg, 20);
  assert.equal(offAlign.tiltDeltaDeg, 13);
  assert.equal(offAlign.headingAligned, false);
  assert.equal(offAlign.tiltAligned, false);
});

test('parseLocationInput handles plain coordinates, Google Maps URLs, DMS, and KML', () => {
  assert.deepEqual(parseLocationInput('-33.4489, -70.6693'), {
    lat: -33.4489,
    lng: -70.6693,
  });

  assert.deepEqual(
    parseLocationInput('https://www.google.com/maps/@40.4168,-3.7038,17z'),
    { lat: 40.4168, lng: -3.7038 }
  );

  assert.deepEqual(
    parseLocationInput('https://maps.google.com/?q=-34.6037,-58.3816'),
    { lat: -34.6037, lng: -58.3816 }
  );

  const dms = parseLocationInput(`33°26'56"S 70°40'09"W`);
  assert.ok(dms && Math.abs(dms.lat + 33.4489) < 0.001 && Math.abs(dms.lng + 70.6692) < 0.001);

  assert.deepEqual(
    parseLocationInput('<Point><coordinates>-58.3816,-34.6037,0</coordinates></Point>'),
    { lat: -34.6037, lng: -58.3816 }
  );

  assert.equal(parseLocationInput('invalid coordinates'), null);
  assert.equal(formatCoordPair(-33.4489, -70.6693), '33.4489° S, 70.6693° O');
});
