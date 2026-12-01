import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DRIVING_SETTINGS,
  clampDrivingSettings,
  detectMobileOrTabletDevice,
  resolveGraphicsConfig,
} from './drivingSettings';

test('clampDrivingSettings clamps all numeric ranges and validates graphics quality', () => {
  const clamped = clampDrivingSettings({
    steeringSensitivity: 5.0,
    tireGripMultiplier: 0.1,
    driftStrength: 9.0,
    graphicsQuality: 'invalid' as 'auto',
    clutchAssist: true,
    touchHandedness: 'left',
    touchShifterMode: 'swipe',
    touchSteeringMode: 'buttons',
  });
  assert.equal(clamped.steeringSensitivity, 2.0);
  assert.equal(clamped.tireGripMultiplier, 0.65);
  assert.equal(clamped.driftStrength, 1.6);
  assert.equal(clamped.graphicsQuality, 'auto');
  assert.equal(clamped.clutchAssist, true);
  assert.equal(clamped.touchHandedness, 'left');
  assert.equal(clamped.touchShifterMode, 'swipe');
  assert.equal(clamped.touchSteeringMode, 'buttons');

  const invalidMobile = clampDrivingSettings({
    touchHandedness: 'center' as 'right',
    touchShifterMode: 'paddle' as 'gate',
    touchSteeringMode: 'tilt' as 'wheel',
  });
  assert.equal(invalidMobile.touchHandedness, 'right');
  assert.equal(invalidMobile.touchShifterMode, 'gate');
  assert.equal(invalidMobile.touchSteeringMode, 'wheel');

  const defaults = clampDrivingSettings(undefined);
  assert.deepEqual(defaults, DEFAULT_DRIVING_SETTINGS);
  assert.equal(defaults.clutchAssist, false);
  assert.equal(defaults.touchHandedness, 'right');
  assert.equal(defaults.touchShifterMode, 'gate');
  assert.equal(defaults.touchSteeringMode, 'wheel');
});

test('detectMobileOrTabletDevice identifies touch phones and tablets cleanly', () => {
  assert.equal(
    detectMobileOrTabletDevice({
      maxTouchPoints: 5,
      viewportWidth: 390,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
    }),
    true
  );
  assert.equal(
    detectMobileOrTabletDevice({
      maxTouchPoints: 5,
      viewportWidth: 1024,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14)',
    }),
    true
  );
  assert.equal(
    detectMobileOrTabletDevice({
      maxTouchPoints: 0,
      viewportWidth: 1440,
      coarsePointer: false,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64)',
    }),
    false
  );
});

test('resolveGraphicsConfig scales DPR, shadows, grass, and redraw interval per device tier', () => {
  const desktopAuto = resolveGraphicsConfig('auto', {
    isSoftwareGl: false,
    isMobileOrTablet: false,
    hardwareConcurrency: 8,
    devicePixelRatio: 2,
  });
  assert.equal(desktopAuto.tier, 'high');
  assert.equal(desktopAuto.shadowsEnabled, true);
  assert.equal(desktopAuto.shadowMapSize, 2048);
  assert.equal(desktopAuto.grassCount, 1200);
  assert.equal(desktopAuto.dprCap, 1.75);
  assert.equal(desktopAuto.propLodDistanceM, 95);
  assert.equal(desktopAuto.trafficUseClearcoat, true);
  assert.equal(desktopAuto.cockpitLightBudget, 'full');
  assert.equal(desktopAuto.cockpitDetailShadows, true);

  const tabletAuto = resolveGraphicsConfig('auto', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    devicePixelRatio: 3,
  });
  assert.equal(tabletAuto.tier, 'medium');
  assert.equal(tabletAuto.dprCap, 1.5);
  assert.equal(tabletAuto.shadowsEnabled, true);
  assert.equal(tabletAuto.enableBumpMaps, true);
  assert.equal(tabletAuto.shadowMapSize, 1024);
  assert.equal(tabletAuto.grassCount, 440);
  assert.equal(tabletAuto.flowerCount, 100);
  assert.equal(tabletAuto.propLodDistanceM, 62);
  assert.equal(tabletAuto.skyCloudOctaves, 3);
  assert.equal(tabletAuto.trafficUseClearcoat, false);
  assert.equal(tabletAuto.cockpitLightBudget, 'balanced');
  assert.equal(tabletAuto.cockpitDetailShadows, false);

  const quadCorePhoneAuto = resolveGraphicsConfig('auto', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 4,
    devicePixelRatio: 2.5,
  });
  assert.equal(quadCorePhoneAuto.tier, 'medium');
  assert.equal(quadCorePhoneAuto.shadowsEnabled, true);
  assert.equal(quadCorePhoneAuto.enableBumpMaps, true);
  assert.equal(quadCorePhoneAuto.dprCap, 1.5);

  const lowExplicit = resolveGraphicsConfig('low', {
    isSoftwareGl: false,
    isMobileOrTablet: false,
    devicePixelRatio: 2,
  });
  assert.equal(lowExplicit.tier, 'low');
  assert.equal(lowExplicit.shadowsEnabled, false);
  assert.equal(lowExplicit.grassCount, 0);
  assert.equal(lowExplicit.enableBumpMaps, false);
  assert.equal(lowExplicit.dprCap, 1.0);
  assert.equal(lowExplicit.skyCloudOctaves, 2);
  assert.equal(lowExplicit.cockpitDetailShadows, false);
});
