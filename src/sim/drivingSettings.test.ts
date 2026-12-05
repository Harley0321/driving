import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DRIVING_SETTINGS,
  GRAPHICS_QUALITY_ORDER,
  clampDrivingSettings,
  detectMobileDeviceTier,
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
    adaptiveGraphics: false,
    touchHandedness: 'center' as 'right',
    touchShifterMode: 'paddle' as 'gate',
    touchSteeringMode: 'tilt' as 'wheel',
  });
  assert.equal(invalidMobile.adaptiveGraphics, false);
  assert.equal(invalidMobile.touchHandedness, 'right');
  assert.equal(invalidMobile.touchShifterMode, 'gate');
  assert.equal(invalidMobile.touchSteeringMode, 'wheel');

  const defaults = clampDrivingSettings(undefined);
  assert.deepEqual(defaults, DEFAULT_DRIVING_SETTINGS);
  assert.equal(defaults.adaptiveGraphics, true);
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

test('detectMobileDeviceTier classifies low-end, mid-range, and high-end phones and tablets', () => {
  assert.equal(
    detectMobileDeviceTier({hardwareConcurrency: 4, deviceMemoryGb: 2, devicePixelRatio: 1.75}),
    'low'
  );
  assert.equal(
    detectMobileDeviceTier({hardwareConcurrency: 2, devicePixelRatio: 2}),
    'low'
  );
  assert.equal(
    detectMobileDeviceTier({hardwareConcurrency: 4, deviceMemoryGb: 4, devicePixelRatio: 2}),
    'mid'
  );
  assert.equal(
    detectMobileDeviceTier({hardwareConcurrency: 6, deviceMemoryGb: 4, devicePixelRatio: 2.5}),
    'mid'
  );
  assert.equal(
    detectMobileDeviceTier({hardwareConcurrency: 8, deviceMemoryGb: 8, devicePixelRatio: 3}),
    'high'
  );
  assert.equal(
    detectMobileDeviceTier({hardwareConcurrency: 6, deviceMemoryGb: 8, devicePixelRatio: 3}),
    'mid',
    'CPU threads and RAM alone must not overstate an unmeasured mobile GPU'
  );
  assert.equal(
    detectMobileDeviceTier({
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      devicePixelRatio: 2,
      gpuRenderer: 'Mali-G57 MC2',
    }),
    'mid',
    'itel RS4-class Mali-G57 MC2 phones must use the mid-range mobile budget'
  );
  assert.equal(
    detectMobileDeviceTier({hardwareConcurrency: 8, deviceMemoryGb: Number.NaN, devicePixelRatio: 3}),
    'mid',
    'Unknown device memory must not be guessed as flagship hardware'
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
  assert.equal(desktopAuto.sceneryShadowsEnabled, true);
  assert.equal(desktopAuto.propShadowDetail, true);
  assert.equal(desktopAuto.shadowMapSize, 2048);
  assert.equal(desktopAuto.grassCount, 1200);
  assert.equal(desktopAuto.dprCap, 1.75);
  assert.equal(desktopAuto.propLodDistanceM, 95);
  assert.equal(desktopAuto.trafficUseClearcoat, true);
  assert.equal(desktopAuto.cockpitLightBudget, 'full');
  assert.equal(desktopAuto.cockpitDetailShadows, false);
  assert.equal(desktopAuto.maxShadowCastingCars, 6);
  assert.equal(desktopAuto.tireVfxRatio, 1.0);

  const mobileHigh = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    devicePixelRatio: 3,
  });
  assert.equal(mobileHigh.tier, 'high');
  assert.equal(mobileHigh.dprCap, 1.35);
  assert.equal(mobileHigh.shadowsEnabled, true);
  assert.equal(mobileHigh.sceneryShadowsEnabled, true);
  assert.equal(mobileHigh.propShadowDetail, true);
  assert.equal(mobileHigh.shadowMapSize, 1024);
  assert.equal(mobileHigh.grassCount, 720);
  assert.equal(mobileHigh.trafficUseClearcoat, true);
  assert.equal(mobileHigh.enableBumpMaps, true);
  assert.equal(mobileHigh.cockpitLightBudget, 'full');
  assert.equal(mobileHigh.cockpitDetailShadows, false);
  assert.equal(mobileHigh.maxShadowCastingCars, 4);
  assert.equal(mobileHigh.tireVfxRatio, 0.85);

  const tabletAuto = resolveGraphicsConfig('auto', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    devicePixelRatio: 3,
  });
  assert.equal(tabletAuto.tier, 'medium');
  assert.equal(tabletAuto.dprCap, 1.35);
  assert.equal(tabletAuto.shadowsEnabled, true);
  assert.equal(tabletAuto.enableBumpMaps, true);
  assert.equal(tabletAuto.shadowMapSize, 1024);
  assert.equal(tabletAuto.grassCount, 500);
  assert.equal(tabletAuto.flowerCount, 110);
  assert.equal(tabletAuto.propLodDistanceM, 66);
  assert.equal(tabletAuto.skyCloudOctaves, 3);
  assert.equal(tabletAuto.trafficUseClearcoat, false);
  assert.equal(tabletAuto.cockpitLightBudget, 'balanced');
  assert.equal(tabletAuto.cockpitDetailShadows, false);
  assert.equal(tabletAuto.maxShadowCastingCars, 3);

  const quadCorePhoneAuto = resolveGraphicsConfig('auto', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 4,
    devicePixelRatio: 2.5,
  });
  assert.equal(quadCorePhoneAuto.tier, 'medium');
  assert.equal(quadCorePhoneAuto.shadowsEnabled, true);
  assert.equal(quadCorePhoneAuto.enableBumpMaps, true);
  assert.equal(quadCorePhoneAuto.dprCap, 1.35);

  const lowExplicit = resolveGraphicsConfig('low', {
    isSoftwareGl: false,
    isMobileOrTablet: false,
    devicePixelRatio: 2,
  });
  assert.equal(lowExplicit.tier, 'low');
  assert.equal(lowExplicit.shadowsEnabled, false);
  assert.equal(lowExplicit.grassCount, 240);
  assert.equal(lowExplicit.flowerCount, 60);
  assert.equal(lowExplicit.enableBumpMaps, false);
  assert.equal(lowExplicit.dprCap, 1.0);
  assert.equal(lowExplicit.skyCloudOctaves, 2);
  assert.equal(lowExplicit.cockpitDetailShadows, false);
  assert.equal(lowExplicit.maxShadowCastingCars, 0);
});

test('High graphics on low-end, mid-range, and high-end phones & tablets preserves cars and nearby track detail', () => {
  const lowEndPhoneHigh = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 4,
    deviceMemoryGb: 3,
    devicePixelRatio: 2.0,
  });
  const midRangeTabletHigh = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 6,
    deviceMemoryGb: 4,
    devicePixelRatio: 2.0,
  });
  const highEndTabletHigh = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    devicePixelRatio: 2.5,
  });

  for (const cfg of [lowEndPhoneHigh, midRangeTabletHigh, highEndTabletHigh]) {
    assert.equal(cfg.tier, 'high');
    assert.equal(cfg.trafficUseClearcoat, true);
    assert.equal(cfg.enableBumpMaps, true);
    assert.equal(cfg.cockpitLightBudget, 'full');
    assert.equal(cfg.shadowsEnabled, true);
    assert.equal(cfg.shadowMapSize, 1024);
    assert.ok(cfg.maxAnisotropyCap >= 4);
    assert.ok(cfg.trafficLodDistanceM >= 66);
    assert.ok(cfg.maxShadowCastingCars >= 3);
  }

  // Only least-visible background budgets scale down on lower mobile tiers
  assert.equal(lowEndPhoneHigh.sceneryShadowsEnabled, false);
  assert.equal(lowEndPhoneHigh.propShadowDetail, false);
  assert.equal(midRangeTabletHigh.sceneryShadowsEnabled, true);
  assert.equal(midRangeTabletHigh.propShadowDetail, false);
  assert.equal(highEndTabletHigh.sceneryShadowsEnabled, true);
  assert.equal(highEndTabletHigh.propShadowDetail, true);

  assert.ok(lowEndPhoneHigh.grassCount < midRangeTabletHigh.grassCount);
  assert.ok(midRangeTabletHigh.grassCount < highEndTabletHigh.grassCount);
  assert.ok(lowEndPhoneHigh.farCullDistanceM < midRangeTabletHigh.farCullDistanceM);
  assert.ok(midRangeTabletHigh.farCullDistanceM < highEndTabletHigh.farCullDistanceM);
  assert.ok(lowEndPhoneHigh.dprCap <= midRangeTabletHigh.dprCap);
  assert.ok(midRangeTabletHigh.dprCap <= highEndTabletHigh.dprCap);
});

test('Low, Medium, High, Ultra presets and low-end Auto tier scale monotonically across desktop and mobile devices', () => {
  assert.deepEqual(GRAPHICS_QUALITY_ORDER, ['auto', 'low', 'medium', 'high', 'ultra']);
  assert.equal(clampDrivingSettings({graphicsQuality: 'ultra'}).graphicsQuality, 'ultra');

  // Low-end phones & tablets under Auto start directly at Low (60 FPS safe defaults)
  const lowEndAuto = resolveGraphicsConfig('auto', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 4,
    deviceMemoryGb: 2,
    devicePixelRatio: 1.75,
  });
  assert.equal(lowEndAuto.tier, 'low');
  assert.equal(lowEndAuto.shadowsEnabled, false);
  assert.ok(lowEndAuto.dprCap <= 1.0);

  // Explicit Ultra scales monotonically above High across mobile device tiers and desktop
  const highEndPhoneHigh = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    devicePixelRatio: 3.0,
  });
  const highEndPhoneUltra = resolveGraphicsConfig('ultra', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    devicePixelRatio: 3.0,
  });
  assert.equal(highEndPhoneUltra.tier, 'ultra');
  assert.equal(highEndPhoneUltra.dprCap, 1.4, 'Mobile Ultra caps device pixel ratio to protect sustained GPU headroom');
  assert.ok(highEndPhoneUltra.dprCap > highEndPhoneHigh.dprCap);
  assert.equal(highEndPhoneUltra.shadowsEnabled, true, 'Keep player/nearby vehicle shadows');
  assert.equal(highEndPhoneUltra.sceneryShadowsEnabled, false, 'Trim expensive distant scenery shadows');
  assert.equal(highEndPhoneUltra.propShadowDetail, false, 'Avoid secondary prop shadow passes');
  assert.equal(highEndPhoneUltra.trafficUseClearcoat, true, 'Keep detailed vehicle materials');
  assert.equal(highEndPhoneUltra.enableBumpMaps, true, 'Keep nearby road and car surface detail');
  assert.equal(highEndPhoneUltra.cockpitLightBudget, 'full', 'Keep full cockpit lighting');
  assert.ok(highEndPhoneUltra.shadowMapSize <= 1024);
  assert.ok(highEndPhoneUltra.shadowMapSize >= highEndPhoneHigh.shadowMapSize);
  assert.ok(highEndPhoneUltra.shadowDistanceM <= 40);
  assert.ok(highEndPhoneUltra.grassCount > highEndPhoneHigh.grassCount);
  assert.ok(highEndPhoneUltra.farCullDistanceM > highEndPhoneHigh.farCullDistanceM);
  assert.equal(highEndPhoneUltra.cockpitDetailShadows, false);

  const lowEndPhoneUltra = resolveGraphicsConfig('ultra', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 4,
    deviceMemoryGb: 2,
    devicePixelRatio: 1.75,
  });
  const midRangePhoneUltra = resolveGraphicsConfig('ultra', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 6,
    deviceMemoryGb: 4,
    devicePixelRatio: 2.5,
  });
  const itelRs4Ultra = resolveGraphicsConfig('ultra', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    devicePixelRatio: 2.0,
    gpuRenderer: 'Mali-G57 MC2',
  });

  assert.equal(lowEndPhoneUltra.tier, 'ultra');
  assert.equal(lowEndPhoneUltra.dprCap, 1.0);
  assert.equal(lowEndPhoneUltra.shadowsEnabled, true);
  assert.equal(lowEndPhoneUltra.sceneryShadowsEnabled, false);
  assert.equal(lowEndPhoneUltra.cockpitLightBudget, 'full');
  assert.equal(itelRs4Ultra.tier, 'ultra');
  assert.equal(itelRs4Ultra.dprCap, 1.2);
  assert.equal(itelRs4Ultra.shadowsEnabled, true);
  assert.equal(itelRs4Ultra.sceneryShadowsEnabled, false);
  assert.equal(itelRs4Ultra.propShadowDetail, false);
  assert.equal(itelRs4Ultra.trafficUseClearcoat, true);
  assert.equal(itelRs4Ultra.cockpitLightBudget, 'full');

  assert.equal(midRangePhoneUltra.tier, 'ultra');
  assert.equal(midRangePhoneUltra.dprCap, 1.2);
  assert.equal(midRangePhoneUltra.shadowsEnabled, true);
  assert.equal(midRangePhoneUltra.sceneryShadowsEnabled, false);
  assert.equal(midRangePhoneUltra.trafficUseClearcoat, true);

  const desktopHigh = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: false,
    hardwareConcurrency: 8,
    devicePixelRatio: 2.0,
  });
  const desktopUltra = resolveGraphicsConfig('ultra', {
    isSoftwareGl: false,
    isMobileOrTablet: false,
    hardwareConcurrency: 8,
    devicePixelRatio: 2.0,
  });
  assert.equal(desktopUltra.tier, 'ultra');
  assert.equal(desktopUltra.dprCap, 2.0);
  assert.ok(desktopUltra.grassCount > desktopHigh.grassCount);
  assert.ok(desktopUltra.farCullDistanceM > desktopHigh.farCullDistanceM);
  assert.equal(desktopUltra.maxShadowCastingCars, 8);
});


test('clampDrivingSettings rejects string and malformed persisted boolean values', () => {
  const corrupted = clampDrivingSettings({
    adaptiveGraphics: 'false' as unknown as boolean,
    clutchAssist: 'false' as unknown as boolean,
  });
  assert.equal(corrupted.adaptiveGraphics, DEFAULT_DRIVING_SETTINGS.adaptiveGraphics);
  assert.equal(corrupted.clutchAssist, DEFAULT_DRIVING_SETTINGS.clutchAssist);

  const explicitFalse = clampDrivingSettings({
    adaptiveGraphics: false,
    clutchAssist: false,
  });
  assert.equal(explicitFalse.adaptiveGraphics, false);
  assert.equal(explicitFalse.clutchAssist, false);

  const explicitTrue = clampDrivingSettings({
    adaptiveGraphics: true,
    clutchAssist: true,
  });
  assert.equal(explicitTrue.adaptiveGraphics, true);
  assert.equal(explicitTrue.clutchAssist, true);
});
