import assert from 'node:assert/strict';
import test from 'node:test';
import {BACKGROUND_PRESETS} from './backgrounds';
import {
  BIOME_PROP_BOUNDS,
  buildCraggyCliffGeometry,
  buildCraggyCliffLodGeometry,
  buildDesertAgaveGeometry,
  buildIceCrystalClusterGeometry,
  buildNaturalBoulderGeometry,
  buildNaturalBoulderLodGeometry,
  buildSoftDuneMoundGeometry,
  computeBiomePropPlacements,
  evaluateBiomeBermHeight,
  resolveBiomeSceneryProfile,
  resolveSafeBiomePropLateralDist,
} from './biomeScenery';
import {resolveRaceBackgroundPreset} from './raceEnvironments';

test('Snow biome & Snow weather strictly remove all green grass, wildflowers, and leafy bushes', () => {
  const snowTheme = resolveBiomeSceneryProfile({
    background: BACKGROUND_PRESETS.snow_peaks,
    weatherId: 'clear',
    isUrbanBuildings: false,
    raceEnv: null,
  });
  assert.equal(snowTheme.biomeKey, 'snow');
  assert.equal(snowTheme.terrainKind, 'snow');
  assert.equal(snowTheme.isSnowy, true);
  assert.equal(snowTheme.showGrassClumps, false);
  assert.equal(snowTheme.grassDensityScale, 0);
  assert.equal(snowTheme.showWildflowers, false);
  assert.equal(snowTheme.showLeafyBushes, false);
  assert.equal(snowTheme.showSnowDrifts, true);
  assert.equal(snowTheme.showIceCrystals, true);
  assert.equal(snowTheme.showMountainCliffs, true);

  // Choosing Snow weather on Grass/Forest must also strip all grass and leafy bushes
  const snowWeatherOnGrass = resolveBiomeSceneryProfile({
    background: BACKGROUND_PRESETS.alpine_day,
    weatherId: 'snow',
    isUrbanBuildings: false,
    raceEnv: null,
  });
  assert.equal(snowWeatherOnGrass.biomeKey, 'snow');
  assert.equal(snowWeatherOnGrass.showGrassClumps, false);
  assert.equal(snowWeatherOnGrass.showWildflowers, false);
  assert.equal(snowWeatherOnGrass.showLeafyBushes, false);
  assert.equal(snowWeatherOnGrass.showIceCrystals, true);
});

test('Desert biome strictly removes all green grass, wildflowers, and leafy bushes and enables dunes/rocks/cacti', () => {
  const desert = resolveBiomeSceneryProfile({
    background: BACKGROUND_PRESETS.desert_canyon,
    weatherId: 'clear',
    isUrbanBuildings: false,
    raceEnv: null,
  });
  assert.equal(desert.biomeKey, 'desert');
  assert.equal(desert.terrainKind, 'desert');
  assert.equal(desert.isDesert, true);
  assert.equal(desert.showGrassClumps, false);
  assert.equal(desert.grassDensityScale, 0);
  assert.equal(desert.showWildflowers, false);
  assert.equal(desert.showLeafyBushes, false);
  assert.equal(desert.showSandDunes, true);
  assert.equal(desert.showDesertCacti, true);
  assert.equal(desert.showMountainCliffs, true);
  assert.equal(desert.showBoulders, true);
});

test('Grass/Forest, Mountain Pass, and Coastal biomes enable matched natural scenery', () => {
  const grass = resolveBiomeSceneryProfile({
    background: BACKGROUND_PRESETS.alpine_day,
    weatherId: 'clear',
    isUrbanBuildings: false,
    raceEnv: null,
  });
  assert.equal(grass.biomeKey, 'grass_forest');
  assert.equal(grass.showGrassClumps, true);
  assert.equal(grass.showWildflowers, true);
  assert.equal(grass.showLeafyBushes, true);
  assert.equal(grass.grassDensityScale, 1.0);

  const mountain = resolveBiomeSceneryProfile({
    background: BACKGROUND_PRESETS.mountain_pass,
    weatherId: 'clear',
    isUrbanBuildings: false,
    raceEnv: null,
  });
  assert.equal(mountain.biomeKey, 'mountain');
  assert.equal(mountain.terrainKind, 'mountain');
  assert.equal(mountain.showMountainCliffs, true);
  assert.equal(mountain.showBoulders, true);
  assert.ok(mountain.treeDensityScale < grass.treeDensityScale);

  const coastal = resolveBiomeSceneryProfile({
    background: BACKGROUND_PRESETS.coastal_pacific,
    weatherId: 'clear',
    isUrbanBuildings: false,
    raceEnv: null,
  });
  assert.equal(coastal.biomeKey, 'coastal');
  assert.equal(coastal.showOcean, true);
  assert.equal(coastal.showCoastalBeach, true);
  assert.equal(coastal.showBoulders, true);
});

test('explicit user biome selection overrides race track default biome', () => {
  const snowRace = resolveRaceBackgroundPreset(
    BACKGROUND_PRESETS,
    'snow_peaks',
    'suzuka'
  );
  assert.equal(snowRace.bg.id, 'snow_peaks');

  const desertRace = resolveRaceBackgroundPreset(
    BACKGROUND_PRESETS,
    'desert_canyon',
    'monza'
  );
  assert.equal(desertRace.bg.id, 'desert_canyon');
});

test('biome berm profiles stitch seamlessly at Z boundaries and match mountain/coastal slopes', () => {
  const modes = [
    'grass_hills',
    'mountain_cliff',
    'coastal_left_bluff',
    'coastal_right_beach',
    'snow_drifts',
    'desert_dunes',
  ] as const;
  for (const mode of modes) {
    const hStart = evaluateBiomeBermHeight(12.0, 4.2, mode, 0);
    const hEnd = evaluateBiomeBermHeight(12.0, 4.2, mode, 1);
    assert.ok(
      Math.abs(hStart - hEnd) < 1e-5,
      `${mode} must stitch periodically at zPhase 0 and 1`
    );
  }
  const beachOuter = evaluateBiomeBermHeight(18.0, 4.2, 'coastal_right_beach', 0.3);
  const mountainOuter = evaluateBiomeBermHeight(18.0, 4.2, 'mountain_cliff', 0.3);
  assert.ok(beachOuter < -0.4, 'coastal right beach slopes below sea level');
  assert.ok(mountainOuter > 2.5, 'mountain cliff berm rises steeply');
});

test('all 5 biome prop geometries have valid non-indexed buffers and placements avoid road asphalt', () => {
  const geos = [
    buildCraggyCliffGeometry(),
    buildNaturalBoulderGeometry(),
    buildSoftDuneMoundGeometry(),
    buildIceCrystalClusterGeometry(),
    buildDesertAgaveGeometry(),
  ];
  for (const g of geos) {
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const col = g.getAttribute('color');
    const uv = g.getAttribute('uv');
    assert.ok(pos && pos.count >= 120);
    assert.ok(norm && norm.count === pos.count);
    assert.ok(col && col.count === pos.count);
    assert.ok(uv && uv.count === pos.count);
    g.dispose();
  }

  const placements = computeBiomePropPlacements(101, 40, 160, 2.5, 14.0);
  assert.equal(placements.length, 40);
  for (const p of placements) {
    assert.ok(p.lateralDist >= 2.5 && p.lateralDist <= 14.0);
    assert.ok(p.relS >= 0 && p.relS <= 160);
  }
});

test('rolling hill mounds and cliffs never invade standard roads, race tracks, kerbs, or grandstands', () => {
  const moundGeo = buildSoftDuneMoundGeometry();
  const cliffGeo = buildCraggyCliffGeometry();
  const boulderGeo = buildNaturalBoulderGeometry();

  const cases = [
    {
      name: 'mound',
      geo: moundGeo,
      bounds: BIOME_PROP_BOUNDS.mound,
      seed: 303,
      minLat: 9.5,
      maxLat: 23.5,
      minScale: 0.9,
      maxScale: 1.55,
      minStdClear: 3.4,
      minRaceClear: 12.6,
    },
    {
      name: 'cliff',
      geo: cliffGeo,
      bounds: BIOME_PROP_BOUNDS.cliff,
      seed: 101,
      minLat: 13.0,
      maxLat: 25.5,
      minScale: 0.88,
      maxScale: 1.48,
      minStdClear: 5.2,
      minRaceClear: 12.8,
    },
    {
      name: 'boulder',
      geo: boulderGeo,
      bounds: BIOME_PROP_BOUNDS.boulder,
      seed: 202,
      minLat: 2.1,
      maxLat: 14.5,
      minScale: 0.72,
      maxScale: 1.62,
      minStdClear: 2.1,
      minRaceClear: 3.4,
    },
  ];

  for (const c of cases) {
    const pos = c.geo.getAttribute('position');
    let maxVertX = 0;
    let maxVertZ = 0;
    for (let i = 0; i < pos.count; i++) {
      maxVertX = Math.max(maxVertX, Math.abs(pos.getX(i)));
      maxVertZ = Math.max(maxVertZ, Math.abs(pos.getZ(i)));
    }
    assert.ok(
      maxVertX <= c.bounds.radiusXM + 1e-6 && maxVertZ <= c.bounds.radiusZM + 1e-6,
      `${c.name} BIOME_PROP_BOUNDS must cover all geometry vertices`
    );

    const clearance = {
      bounds: c.bounds,
      minInnerEdgeFromRoadM: c.minStdClear,
      minRaceInnerEdgeFromRoadM: c.minRaceClear,
    };

    for (const count of [26, 44]) {
      const placements = computeBiomePropPlacements(
        c.seed,
        count,
        160,
        c.minLat,
        c.maxLat,
        c.minScale,
        c.maxScale,
        'both',
        clearance
      );
      for (const p of placements) {
        const stdLat = resolveSafeBiomePropLateralDist(p, false, clearance);
        const raceLat = resolveSafeBiomePropLateralDist(p, true, clearance);
        const cosY = Math.cos(p.yaw);
        const sinY = Math.sin(p.yaw);

        // Verify actual vertex worst-case intrusion along X after scale + yaw
        for (let i = 0; i < pos.count; i++) {
          const lx = pos.getX(i) * p.scaleX;
          const lz = pos.getZ(i) * p.scaleZ;
          const rotatedX = Math.abs(lx * cosY + lz * sinY);
          assert.ok(
            stdLat - rotatedX >= c.minStdClear - 0.1,
            `${c.name} vertex intruded too close on standard road (${stdLat - rotatedX})`
          );
          assert.ok(
            raceLat - rotatedX >= c.minRaceClear - 0.1,
            `${c.name} vertex intruded too close on race circuit (${raceLat - rotatedX})`
          );
        }
      }
    }
    c.geo.dispose();
  }
});

test('cliff and boulder LOD1 geometries stay inside BIOME_PROP_BOUNDS with fewer vertices than near meshes', () => {
  const nearCliff = buildCraggyCliffGeometry();
  const lodCliff = buildCraggyCliffLodGeometry();
  const nearBoulder = buildNaturalBoulderGeometry();
  const lodBoulder = buildNaturalBoulderLodGeometry();

  assert.ok(
    lodCliff.getAttribute('position').count < nearCliff.getAttribute('position').count,
    'cliff LOD1 must have fewer vertices than near geometry'
  );
  assert.ok(
    lodBoulder.getAttribute('position').count < nearBoulder.getAttribute('position').count,
    'boulder LOD1 must have fewer vertices than near geometry'
  );

  const pairs = [
    {geo: lodCliff, bounds: BIOME_PROP_BOUNDS.cliff, name: 'cliffLOD'},
    {geo: lodBoulder, bounds: BIOME_PROP_BOUNDS.boulder, name: 'boulderLOD'},
  ];
  for (const {geo, bounds, name} of pairs) {
    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const col = geo.getAttribute('color');
    const uv = geo.getAttribute('uv');
    assert.ok(pos && norm && col && uv, `${name} must have full vertex attributes`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Math.abs(pos.getX(i)) <= bounds.radiusXM + 1e-6 &&
          Math.abs(pos.getZ(i)) <= bounds.radiusZM + 1e-6,
        `${name} vertex exceeds BIOME_PROP_BOUNDS`
      );
    }
  }

  nearCliff.dispose();
  lodCliff.dispose();
  nearBoulder.dispose();
  lodBoulder.dispose();
});

