import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CABIN_SHELL,
  auditCabinEnclosure,
  buildCabinEnclosureProxy,
} from './cabinEnclosure';

test('CABIN_SHELL floor, firewall, toe-board, and rear bulkhead overlap continuously without gaps', () => {
  const s = CABIN_SHELL;
  const floorFrontZ = s.floor.z - s.floor.depth * 0.5;
  const floorRearZ = s.floor.z + s.floor.depth * 0.5;
  const bulkheadZ = s.rearBulkhead.z - s.rearBulkhead.depth * 0.5;
  const roofFrontZ = s.roofCanopy.z - s.roofCanopy.depth * 0.5;
  const roofRearZ = s.roofCanopy.z + s.roofCanopy.depth * 0.5;

  assert.ok(
    floorFrontZ <= s.frontFirewallZ + 0.01,
    `Floor front (${floorFrontZ}) must meet firewall (${s.frontFirewallZ})`
  );
  assert.ok(
    floorRearZ >= bulkheadZ,
    `Floor rear (${floorRearZ}) must overlap rear bulkhead (${bulkheadZ})`
  );
  assert.ok(
    roofFrontZ <= -0.45 && roofRearZ >= bulkheadZ,
    `Roof canopy [${roofFrontZ}, ${roofRearZ}] must span windshield header to rear bulkhead`
  );
  assert.ok(
    s.windshield.x - s.windshield.bottomHalfW <= s.leftWallInnerX,
    'Windshield bottom left must tuck behind left A-pillar/kick panel'
  );
  assert.ok(
    s.windshield.x + s.windshield.bottomHalfW >= s.rightWallInnerX,
    'Windshield bottom right must tuck behind right A-pillar/kick panel'
  );
});

test('auditCabinEnclosure detects zero escaped sightline rays from default driver eye', () => {
  const res = auditCabinEnclosure(CABIN_SHELL.driverEye, {
    yawStepDeg: 4,
    pitchStepDeg: 4,
    opaqueBelowBeltlineY: 0.875,
  });
  assert.equal(
    res.escapedRays.length,
    0,
    `Expected 0 escaped rays, found ${res.escapedRays.length}: ${JSON.stringify(
      res.escapedRays.slice(0, 10)
    )}`
  );
  assert.ok(res.opaqueHits > 0 && res.glassHits > 0);
});

test('auditCabinEnclosure remains watertight across head lean and seating offsets', () => {
  const offsets = [
    {x: -0.10, y: 1.21, z: 0.30},
    {x: 0.12, y: 1.21, z: 0.30},
    {x: 0.0, y: 1.15, z: 0.18},
    {x: 0.0, y: 1.27, z: 0.38},
  ];
  for (const eye of offsets) {
    const res = auditCabinEnclosure(eye, {
      yawStepDeg: 6,
      pitchStepDeg: 6,
      opaqueBelowBeltlineY: 0.875,
    });
    assert.equal(
      res.escapedRays.length,
      0,
      `Head offset ${JSON.stringify(eye)} leaked rays: ${JSON.stringify(
        res.escapedRays.slice(0, 8)
      )}`
    );
  }
});

test('buildCabinEnclosureProxy builds and disposes cleanly', () => {
  const proxy = buildCabinEnclosureProxy();
  assert.ok(proxy.opaqueMeshes.length >= 20);
  assert.ok(proxy.glassMeshes.length >= 4);
  proxy.dispose();
});
