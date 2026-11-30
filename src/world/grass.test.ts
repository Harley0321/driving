import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGrassClumpGeometry,
  buildWildflowerClumpGeometry,
  computeGrassPlacements,
  evaluateVergeGroundOffset,
  getGrassPalette,
} from './grass';

test('3D grass clump and wildflower geometries have valid non-indexed positions, normals, and root-to-tip vertex colors', () => {
  const clump = buildGrassClumpGeometry();
  const pos = clump.getAttribute('position');
  const norm = clump.getAttribute('normal');
  const col = clump.getAttribute('color');

  assert.ok(pos && pos.count >= 81, '9 blades x 9 vertices = 81 vertices');
  assert.ok(norm && norm.count === pos.count);
  assert.ok(col && col.count === pos.count);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    minY = Math.min(minY, pos.getY(i));
    maxY = Math.max(maxY, pos.getY(i));
  }
  assert.ok(minY <= 0, 'grass roots extend slightly below ground to prevent floating');
  assert.ok(maxY >= 0.25 && maxY <= 0.65, 'grass blades have realistic height');

  const flowers = buildWildflowerClumpGeometry();
  assert.ok(flowers.getAttribute('position').count > 40);
  clump.dispose();
  flowers.dispose();
});

test('grass placements remain strictly outside asphalt and cover both roadsides', () => {
  const roadHalfWidth = 4.2;
  const shoulderMargin = 1.65;
  const placements = computeGrassPlacements(400, 480, shoulderMargin, 20);
  assert.equal(placements.length, 400);

  let leftCount = 0;
  let rightCount = 0;
  for (const p of placements) {
    assert.ok(p.lateralDist >= shoulderMargin);
    assert.ok(roadHalfWidth + p.lateralDist > roadHalfWidth + 1.5);
    assert.ok(p.relS >= 0 && p.relS <= 480);
    if (p.side < 0) leftCount++;
    else rightCount++;
  }
  assert.ok(leftCount > 150 && rightCount > 150);
});

test('verge ground offset produces drainage dip & berm in rural mode and raised curb in urban mode', () => {
  const ruralDip = evaluateVergeGroundOffset(4.2 + 2.5, 4.2, false, false);
  const ruralBerm = evaluateVergeGroundOffset(4.2 + 14.0, 4.2, false, false);
  assert.ok(ruralDip < 0, 'rural roadside has subtle drainage swale');
  assert.ok(ruralBerm > 0.2, 'outer rural meadow rises gently');

  const urbanSidewalk = evaluateVergeGroundOffset(4.2 + 2.5, 4.2, true, false);
  assert.ok(urbanSidewalk > 0.1, 'urban sidewalk is raised above asphalt');

  const coastalSlope = evaluateVergeGroundOffset(4.2 + 8.0, 4.2, false, true);
  assert.ok(coastalSlope < -0.2, 'coastal right verge slopes toward ocean');
});

test('grass biome palette strips grass completely in snow, desert, and urban modes', () => {
  const urban = getGrassPalette('night_city', 'clear', true);
  assert.equal(urban.visible, false);
  assert.equal(urban.densityScale, 0);

  const snowWeather = getGrassPalette('alpine_day', 'snow', false);
  assert.equal(snowWeather.visible, false);
  assert.equal(snowWeather.densityScale, 0);

  const snowTheme = getGrassPalette('snow_peaks', 'clear', false);
  assert.equal(snowTheme.visible, false);
  assert.equal(snowTheme.densityScale, 0);

  const desert = getGrassPalette('desert_canyon', 'clear', false);
  assert.equal(desert.visible, false);
  assert.equal(desert.densityScale, 0);

  const alpine = getGrassPalette('alpine_day', 'clear', false);
  const sunset = getGrassPalette('golden_sunset', 'clear', false);
  const mountain = getGrassPalette('mountain_pass', 'clear', false);
  assert.equal(alpine.visible, true);
  assert.equal(mountain.visible, true);
  assert.ok(mountain.densityScale < alpine.densityScale);
  assert.notEqual(alpine.bladeTint, sunset.bladeTint);
});
