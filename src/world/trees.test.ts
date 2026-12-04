import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAllTreeArchetypes,
  buildBushArchetypes,
  computeTreeWindSway,
  computeTreeWindSwayInto,
  getFoliageSeasonTint,
  getTreeSpeciesForBiome,
} from './trees';

test('all 7 botanical tree species generate valid multi-part bark & foliage BufferGeometries with UVs and vertex colors', () => {
  const archetypes = buildAllTreeArchetypes();
  const speciesList = [
    'pine',
    'broadleaf',
    'palm',
    'desert',
    'snow_pine',
    'winter_bare',
    'saguaro',
  ] as const;

  for (const species of speciesList) {
    assert.equal(archetypes[species].length, 2, `${species} should have 2 variants`);
    for (const arch of archetypes[species]) {
      const barkPos = arch.barkGeo.getAttribute('position');
      const barkUv = arch.barkGeo.getAttribute('uv');
      const barkCol = arch.barkGeo.getAttribute('color');
      const folPos = arch.foliageGeo.getAttribute('position');
      const folUv = arch.foliageGeo.getAttribute('uv');
      const folCol = arch.foliageGeo.getAttribute('color');

      assert.ok(barkPos && barkPos.count > 100, `${species} v${arch.variant} bark should have rich geometry`);
      assert.ok(barkUv && barkUv.count === barkPos.count);
      assert.ok(barkCol && barkCol.count === barkPos.count);
      assert.ok(folPos && folPos.count > 60, `${species} v${arch.variant} foliage should have layered geometry`);
      assert.ok(folUv && folUv.count === folPos.count);
      assert.ok(folCol && folCol.count === folPos.count);

      // Verify tree base extends slightly below y=0 for grounded hillside placement
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < barkPos.count; i++) {
        const y = barkPos.getY(i);
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      assert.ok(minY <= -0.1, `${species} trunk base should ground into sloped terrain`);
      assert.ok(maxY >= 2.0, `${species} should reach realistic tree height`);
    }
  }
});

test('biome species selection matches coastal palms, alpine pines, mountain pines, snow winter trees, and desert cacti/scrub', () => {
  const coastalSpecies = new Set(
    Array.from({length: 20}, (_, i) => getTreeSpeciesForBiome('coastal_pacific', i, -1))
  );
  assert.ok(coastalSpecies.has('palm'));

  const alpineSpecies = new Set(
    Array.from({length: 20}, (_, i) => getTreeSpeciesForBiome('alpine_day', i, 1))
  );
  assert.ok(alpineSpecies.has('pine'));

  const mountainSpecies = new Set(
    Array.from({length: 20}, (_, i) => getTreeSpeciesForBiome('mountain_pass', i, 1))
  );
  assert.ok(mountainSpecies.has('pine'));

  const snowThemeSpecies = new Set(
    Array.from({length: 24}, (_, i) => getTreeSpeciesForBiome('snow_peaks', i, 1))
  );
  for (const sp of snowThemeSpecies) {
    assert.ok(
      sp === 'snow_pine' || sp === 'winter_bare',
      `snow_peaks must never spawn green ${sp}`
    );
  }
  assert.ok(snowThemeSpecies.has('snow_pine') && snowThemeSpecies.has('winter_bare'));

  const snowWeatherSpecies = new Set(
    Array.from({length: 24}, (_, i) => getTreeSpeciesForBiome('alpine_day', i, -1, 'snow'))
  );
  for (const sp of snowWeatherSpecies) {
    assert.ok(
      sp === 'snow_pine' || sp === 'winter_bare',
      `snow weather must replace green trees with winter species, got ${sp}`
    );
  }

  const desertSpecies = new Set(
    Array.from({length: 24}, (_, i) => getTreeSpeciesForBiome('desert_canyon', i, 1))
  );
  for (const sp of desertSpecies) {
    assert.ok(
      sp === 'saguaro' || sp === 'desert',
      `desert_canyon must never spawn forest tree ${sp}`
    );
  }
  assert.ok(desertSpecies.has('saguaro') && desertSpecies.has('desert'));

  const citySpecies = new Set(
    Array.from({length: 20}, (_, i) => getTreeSpeciesForBiome('night_city', i, 1))
  );
  assert.ok(citySpecies.has('broadleaf'));
});

test('foliage season tint and wind sway respond to weather and time', () => {
  assert.notEqual(
    getFoliageSeasonTint('golden_sunset', 'clear'),
    getFoliageSeasonTint('alpine_day', 'clear')
  );
  assert.notEqual(
    getFoliageSeasonTint('alpine_day', 'snow'),
    getFoliageSeasonTint('alpine_day', 'clear')
  );

  const calm = computeTreeWindSway(1.2, 0.5, 'clear');
  const storm = computeTreeWindSway(1.2, 0.5, 'rain');
  assert.ok(Math.abs(storm.rotZ) > Math.abs(calm.rotZ) * 0.5);
});

test('roadside bush archetypes build volumetric multi-lobe shrub geometries', () => {
  const bushes = buildBushArchetypes();
  assert.equal(bushes.length, 2);
  for (const bush of bushes) {
    const pos = bush.foliageGeo.getAttribute('position');
    const uv = bush.foliageGeo.getAttribute('uv');
    const col = bush.foliageGeo.getAttribute('color');
    assert.ok(pos && pos.count > 120);
    assert.ok(uv && uv.count === pos.count);
    assert.ok(col && col.count === pos.count);
  }
});

test('computeTreeWindSwayInto reuses its supplied result object', () => {
  const expected = computeTreeWindSway(1.2, 0.5, 'rain');
  const out = {rotX: 0, rotZ: 0};
  const actual = computeTreeWindSwayInto(out, 1.2, 0.5, 'rain');
  assert.equal(actual, out);
  assert.deepEqual(actual, expected);
});
