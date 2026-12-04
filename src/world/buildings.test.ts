import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILDING_ARCHETYPE_ORDER,
  buildBuildingArchetype,
  buildSkylineTowerGeometry,
  computeSkylineLighting,
  createDistantSkylineLayout,
  getSkylineLayerLimit,
  getBuildingArchetypeForPlot,
} from './buildings';

test('all 5 architectural building archetypes generate multi-part geometry with separate roof & facade channels', () => {
  for (const id of BUILDING_ARCHETYPE_ORDER) {
    for (const variant of [0, 1]) {
      const b = buildBuildingArchetype(id, variant);
      assert.ok(b.partCount >= 6, `${id} v${variant} must have >= 6 architectural parts`);
      assert.ok(b.heightY >= 7.0, `${id} must reach realistic multi-story height`);

      for (const geo of [b.facadeGeo, b.storefrontGeo, b.trimGeo, b.roofGeo]) {
        const pos = geo.getAttribute('position');
        const uv = geo.getAttribute('uv');
        const norm = geo.getAttribute('normal');
        assert.ok(pos && pos.count > 0);
        assert.ok(uv && uv.count === pos.count);
        assert.ok(norm && norm.count === pos.count);
      }

      // Grounded base check
      const facPos = b.facadeGeo.getAttribute('position');
      const storePos = b.storefrontGeo.getAttribute('position');
      let minY = Infinity;
      for (let i = 0; i < storePos.count; i++) {
        minY = Math.min(minY, storePos.getY(i));
      }
      assert.ok(minY <= 0.05 && minY >= -0.25, `${id} storefront should sit cleanly on ground`);

      // Verify roof lies above upper facade
      let roofMaxY = -Infinity;
      const roofPos = b.roofGeo.getAttribute('position');
      for (let i = 0; i < roofPos.count; i++) {
        roofMaxY = Math.max(roofMaxY, roofPos.getY(i));
      }
      let facMaxY = -Infinity;
      for (let i = 0; i < facPos.count; i++) {
        facMaxY = Math.max(facMaxY, facPos.getY(i));
      }
      assert.ok(roofMaxY >= facMaxY, `${id} roof ballast/penthouse must sit atop facade`);

      b.facadeGeo.dispose();
      b.storefrontGeo.dispose();
      b.trimGeo.dispose();
      b.roofGeo.dispose();
    }
  }
});

test('plot archetype selection mixes architectural styles across roadside plots', () => {
  const chosen = new Set(
    Array.from({length: 10}, (_, i) => getBuildingArchetypeForPlot(i, i % 2 === 0 ? -1 : 1))
  );
  assert.ok(chosen.size >= 4, 'city blocks should show diverse building archetypes');
});

test('distant skyline disables fake emissive yellow glow in bright daylight and illuminates at night', () => {
  const day = computeSkylineLighting(0.0, 'alpine_day');
  assert.equal(day.litNight, false);
  assert.equal(day.emissiveIntensity, 0);

  const sunset = computeSkylineLighting(0.18, 'golden_sunset');
  assert.equal(sunset.litNight, true);
  assert.ok(sunset.emissiveIntensity > 0 && sunset.emissiveIntensity < 0.5);

  const night = computeSkylineLighting(1.0, 'night_city');
  assert.equal(night.litNight, true);
  assert.ok(night.emissiveIntensity > 0.7);

  for (let v = 0; v < 4; v++) {
    const geo = buildSkylineTowerGeometry(v);
    assert.ok(geo.getAttribute('position').count >= 36);
    geo.dispose();
  }
});

test('distant skyline adds deterministic depth bands while preserving the road-facing corridor', () => {
  const layout = createDistantSkylineLayout();
  const repeated = createDistantSkylineLayout();
  assert.deepEqual(layout, repeated, 'skyline placements must remain deterministic');

  const byLayer = [0, 1, 2, 3].map((layer) =>
    layout.filter((placement) => placement.layerIndex === layer)
  );
  assert.ok(byLayer.every((placements) => placements.length >= 30));
  assert.ok(layout.length >= 180, 'the complete skyline should have multiple visible depth bands');

  for (const placement of layout) {
    assert.ok(Math.abs(Math.cos(placement.angleRad)) <= 0.96);
    assert.ok(placement.distanceM >= 148 && placement.distanceM <= 482);
    assert.ok(placement.heightM >= 15 && placement.heightM <= 78);
    assert.ok(placement.widthM > 0 && placement.depthM > 0);
    assert.ok(placement.geometryVariant >= 0 && placement.geometryVariant <= 3);
  }

  assert.equal(getSkylineLayerLimit('low'), 1);
  assert.equal(getSkylineLayerLimit('medium'), 2);
  assert.equal(getSkylineLayerLimit('high'), 3);
  assert.equal(getSkylineLayerLimit('ultra'), 4);
});
