import assert from 'node:assert/strict';
import test from 'node:test';
import type {ScenarioId} from '../types';
import {TRAFFIC_LOOP_LENGTH_M} from './trafficFlow';
import {
  TRACK_MAP_PROXIMITY_LEAD_PX,
  TRACK_MAP_PROXIMITY_ZOOM,
  TRACK_MAP_VIEWBOX_HEIGHT,
  TRACK_MAP_VIEWBOX_WIDTH,
  buildTrackOutlineSvgPath,
  computeTrackMapTransform,
  computeTrackMapViewBox,
  formatTrackMapViewBox,
  getTrackStartLineSegment,
  normalizeAngleDeg,
  sampleTrackCircuitPoint,
} from './trackMap';

const SCENARIOS: ScenarioId[] = ['tutorial', 'city', 'highway', 'hills'];

test('track loop closes seamlessly at s=0 and s=loopLengthM across all scenarios', () => {
  for (const scenario of SCENARIOS) {
    const pStart = sampleTrackCircuitPoint(0, 2.1, 0, scenario, TRAFFIC_LOOP_LENGTH_M);
    const pEnd = sampleTrackCircuitPoint(
      TRAFFIC_LOOP_LENGTH_M,
      2.1,
      0,
      scenario,
      TRAFFIC_LOOP_LENGTH_M
    );

    assert.ok(Math.abs(pStart.x - pEnd.x) < 1e-6);
    assert.ok(Math.abs(pStart.y - pEnd.y) < 1e-6);
    assert.ok(Math.abs(pStart.headingDeg - pEnd.headingDeg) < 1e-6);
  }
});

test('all sampled track coordinates stay comfortably inside SVG viewBox', () => {
  for (const scenario of SCENARIOS) {
    for (let s = 0; s < TRAFFIC_LOOP_LENGTH_M; s += 12) {
      for (const lateral of [-4.2, 0, 4.2]) {
        const pt = sampleTrackCircuitPoint(s, lateral, 0, scenario);
        assert.ok(
          pt.x > 4 && pt.x < TRACK_MAP_VIEWBOX_WIDTH - 4,
          `${scenario} x out of bounds: ${pt.x}`
        );
        assert.ok(
          pt.y > 4 && pt.y < TRACK_MAP_VIEWBOX_HEIGHT - 4,
          `${scenario} y out of bounds: ${pt.y}`
        );
      }
    }
  }
});

test('lateral lane offset separates left and right lanes perpendicularly', () => {
  const leftLane = sampleTrackCircuitPoint(0, -2.1, 0, 'city');
  const rightLane = sampleTrackCircuitPoint(0, 2.1, 0, 'city');
  const dist = Math.hypot(rightLane.x - leftLane.x, rightLane.y - leftLane.y);
  assert.ok(dist > 4.5, `Expected clear lane separation, got ${dist}`);
  // At t=0 vehicle drives right (+x), so right lane (+2.1) sits further down (+y)
  assert.ok(rightLane.y > leftLane.y);
});

test('steering right increases SVG clockwise heading angle', () => {
  const straight = sampleTrackCircuitPoint(60, 2.1, 0, 'highway');
  const steerRight = sampleTrackCircuitPoint(60, 2.1, -0.35, 'highway');
  assert.ok(steerRight.headingDeg > straight.headingDeg + 15);
});

test('vehicle progresses cleanly around distinct quadrants of the track', () => {
  const quarters = [0, 120, 240, 360].map((s) =>
    sampleTrackCircuitPoint(s, 0, 0, 'tutorial')
  );
  // Top, right, bottom, left quadrants should be well separated
  assert.ok(quarters[0].y < quarters[2].y - 50);
  assert.ok(quarters[1].x > quarters[3].x + 120);
});

test('buildTrackOutlineSvgPath and start line segment return valid SVG geometry', () => {
  for (const scenario of SCENARIOS) {
    const path = buildTrackOutlineSvgPath(scenario, 64);
    assert.ok(path.startsWith('M'));
    assert.ok(path.endsWith('Z'));
    assert.equal(path.split('L').length, 64);

    const startLine = getTrackStartLineSegment(scenario);
    const span = Math.hypot(startLine.x2 - startLine.x1, startLine.y2 - startLine.y1);
    assert.ok(span > 10 && span < 25);
  }
});

test('computeTrackMapViewBox supports Full Track and Vehicle Proximity modes with matching aspect ratio', () => {
  const full = computeTrackMapViewBox('full');
  assert.deepEqual(full, {
    minX: 0,
    minY: 0,
    width: TRACK_MAP_VIEWBOX_WIDTH,
    height: TRACK_MAP_VIEWBOX_HEIGHT,
  });
  assert.equal(formatTrackMapViewBox(full), '0.0 0.0 260.0 124.0');

  const ptA = sampleTrackCircuitPoint(40, 2.1, 0, 'city');
  const ptB = sampleTrackCircuitPoint(220, -2.1, 0, 'city');
  const proxA = computeTrackMapViewBox('proximity', ptA);
  const proxB = computeTrackMapViewBox('proximity', ptB);

  const fullAspect = TRACK_MAP_VIEWBOX_WIDTH / TRACK_MAP_VIEWBOX_HEIGHT;
  assert.ok(Math.abs(proxA.width / proxA.height - fullAspect) < 1e-6);
  assert.ok(Math.abs(proxA.width - TRACK_MAP_VIEWBOX_WIDTH / TRACK_MAP_PROXIMITY_ZOOM) < 1e-6);

  // Player position stays well inside the zoomed proximity viewport
  assert.ok(ptA.x > proxA.minX && ptA.x < proxA.minX + proxA.width);
  assert.ok(ptA.y > proxA.minY && ptA.y < proxA.minY + proxA.height);

  // Moving along track shifts the proximity viewBox accordingly
  assert.notEqual(formatTrackMapViewBox(proxA), formatTrackMapViewBox(proxB));
});

test('computeTrackMapTransform keeps North-up static mode unrotated and rotates driver-view straight up', () => {
  const ptEast = sampleTrackCircuitPoint(0, 2.1, 0, 'tutorial');
  const staticFull = computeTrackMapTransform('full', 'static', ptEast);
  assert.equal(staticFull.rotationDeg, 0);
  assert.equal(staticFull.compassRotationDeg, 0);
  assert.equal(staticFull.worldTransform, '');
  assert.deepEqual(staticFull.viewBox, computeTrackMapViewBox('full', ptEast));

  const staticProx = computeTrackMapTransform('proximity', 'static', ptEast);
  assert.equal(staticProx.rotationDeg, 0);
  assert.equal(staticProx.worldTransform, '');
  assert.deepEqual(staticProx.viewBox, computeTrackMapViewBox('proximity', ptEast));

  // In rotating mode, worldRotationDeg + player.headingDeg must align straight up (-90 deg)
  for (let s = 0; s < TRAFFIC_LOOP_LENGTH_M; s += 35) {
    const pt = sampleTrackCircuitPoint(s, 2.1, -0.22, 'city');
    const rotProx = computeTrackMapTransform('proximity', 'rotating', pt);
    const effectiveScreenHeading = normalizeAngleDeg(pt.headingDeg + rotProx.rotationDeg);
    assert.ok(
      Math.abs(effectiveScreenHeading - -90) < 1e-6,
      `Expected screen-up heading -90, got ${effectiveScreenHeading}`
    );
    assert.equal(rotProx.pivotX, pt.x);
    assert.equal(rotProx.pivotY, pt.y);
    assert.ok(rotProx.worldTransform.startsWith('rotate('));
    // Proximity rotating viewBox keeps player horizontally centered with forward look-ahead above
    const vbCenterX = rotProx.viewBox.minX + rotProx.viewBox.width * 0.5;
    const vbCenterY = rotProx.viewBox.minY + rotProx.viewBox.height * 0.5;
    assert.ok(Math.abs(vbCenterX - pt.x) < 1e-6);
    assert.ok(Math.abs(vbCenterY - (pt.y - TRACK_MAP_PROXIMITY_LEAD_PX)) < 1e-6);

    // Full rotating viewBox preserves aspect ratio and fits rotated track bounds without clipping
    const rotFull = computeTrackMapTransform('full', 'rotating', pt);
    const fullAspect = TRACK_MAP_VIEWBOX_WIDTH / TRACK_MAP_VIEWBOX_HEIGHT;
    assert.ok(Math.abs(rotFull.viewBox.width / rotFull.viewBox.height - fullAspect) < 1e-6);
    const rad = (rotFull.rotationDeg * Math.PI) / 180;
    const dx = pt.x - rotFull.pivotX;
    const dy = pt.y - rotFull.pivotY;
    const rx = rotFull.pivotX + dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = rotFull.pivotY + dx * Math.sin(rad) + dy * Math.cos(rad);
    assert.ok(rx > rotFull.viewBox.minX && rx < rotFull.viewBox.minX + rotFull.viewBox.width);
    assert.ok(ry > rotFull.viewBox.minY && ry < rotFull.viewBox.minY + rotFull.viewBox.height);
  }
});

test('all 10 race circuits produce valid SVG outlines and start lines via trackMap', async () => {
  const {RACE_TRACK_ORDER, RACE_TRACK_PRESETS} = await import('./raceTracks');
  for (const trackId of RACE_TRACK_ORDER) {
    const path = buildTrackOutlineSvgPath('race', 96, trackId);
    assert.ok(path.startsWith('M') && path.endsWith('Z'));
    const startLine = getTrackStartLineSegment('race', trackId);
    const span = Math.hypot(startLine.x2 - startLine.x1, startLine.y2 - startLine.y1);
    assert.ok(span > 10 && span < 25);
    const pt = sampleTrackCircuitPoint(
      120,
      3.6,
      0,
      'race',
      RACE_TRACK_PRESETS[trackId].simLengthM,
      trackId
    );
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
  }
});
