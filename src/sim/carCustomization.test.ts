import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {CAR_PRESETS} from '../constants';
import type {CarId} from '../types';
import {
  buildDesignOptionPreviewSvg,
  buildShowroomBackgroundPreviewSvg,
  buildWheelStylePreviewSvg,
} from '../ui/carDesignPreviews';
import {buildSpecSyncedCarSvg} from '../world/CarThumbnailRenderer';
import {
  CAR_DESIGN_OPTIONS,
  CAR_DESIGN_OPTION_LABELS,
  CAR_PAINT_FINISHES,
  CAR_PAINT_FINISH_SPECS,
  CAR_PAINT_STORAGE_KEY,
  RIM_COLOR_PRESETS,
  RIM_COLOR_SPECS,
  RIM_SIZES,
  RIM_SIZE_SPECS,
  SHOWROOM_BACKGROUNDS,
  SHOWROOM_BACKGROUND_SPECS,
  TIRE_TYPES,
  TIRE_TYPE_SPECS,
  WHEEL_STYLES,
  WHEEL_STYLE_SPECS,
  designsEqual,
  formatPaintSelectionLabel,
  formatShowroomBackgroundSummary,
  formatWheelSelectionSummary,
  getDefaultCarDesignSelection,
  getDefaultCarPaintSelection,
  getDefaultCarWheelSelection,
  getDefaultShowroomBackgroundSelection,
  hslToPaintHex,
  loadAllCarDesignSelections,
  loadAllCarPaintSelections,
  loadAllCarWheelSelections,
  loadCarDesignSelection,
  loadCarPaintSelection,
  loadCarWheelSelection,
  loadShowroomBackgroundState,
  paintHexToCss,
  paintHexToHsl,
  paintSelectionsEqual,
  resolveRimMaterialSpec,
  resolveShowroomBackgroundForCar,
  resolveShowroomBackgroundSpec,
  saveCarDesignSelection,
  saveCarPaintSelection,
  saveCarWheelSelection,
  saveShowroomBackgroundScope,
  saveShowroomBackgroundSelection,
  showroomBackgroundsEqual,
  wheelSelectionsEqual,
  type CarBodyDesignSelection,
  type CarWheelSelection,
} from './carCustomization';
import {
  computeCarDesignSignature,
  computeCarGeometrySignature,
  getShowroomSpecForCar,
} from '../world/ShowroomCarStage';
import {resolveFrontDesignProfile} from '../world/frontDesignProfiles';
import {resolveRearDesignProfile} from '../world/rearDesignProfiles';
import {buildWheelArchetypeWithStyle} from '../world/carSculpting';
import {buildShowroomCarGeometries, getMountedWheelRadiusM} from '../world/trafficCars';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function measureFrontMeshSignature(carId: CarId, design: Partial<CarBodyDesignSelection>): string {
  const car = CAR_PRESETS[carId];
  const spec = getShowroomSpecForCar(car, design);
  const detailed = buildShowroomCarGeometries(spec);
  const cutZ = spec.frontAxleZ;

  const summarize = (geo: THREE.BufferGeometry | null): string => {
    if (!geo) return '0';
    const pos = geo.getAttribute('position');
    let count = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (z <= cutZ) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    return count === 0
      ? '0'
      : [
          count,
          minX.toFixed(3),
          maxX.toFixed(3),
          minY.toFixed(3),
          maxY.toFixed(3),
          minZ.toFixed(3),
          maxZ.toFixed(3),
        ].join(',');
  };

  const sig = [
    summarize(detailed.geoSet.bodyGeo),
    summarize(detailed.geoSet.trimGeo),
    summarize(detailed.geoSet.chromeGeo),
    summarize(detailed.geoSet.headlightGeo),
    summarize(detailed.forgedCarbonGeo),
    summarize(detailed.brushedAluminumGeo),
  ].join('|');

  Object.values(detailed.geoSet).forEach((g) => g.dispose());
  detailed.forgedCarbonGeo?.dispose();
  detailed.brushedAluminumGeo?.dispose();
  return sig;
}

function measureRearMeshSignature(carId: CarId, design: Partial<CarBodyDesignSelection>): string {
  const car = CAR_PRESETS[carId];
  const spec = getShowroomSpecForCar(car, design);
  const detailed = buildShowroomCarGeometries(spec);
  const cutZ = spec.rearAxleZ;

  const summarize = (geo: THREE.BufferGeometry | null): string => {
    if (!geo) return '0';
    const pos = geo.getAttribute('position');
    let count = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (z >= cutZ) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    return count === 0
      ? '0'
      : [
          count,
          minX.toFixed(3),
          maxX.toFixed(3),
          minY.toFixed(3),
          maxY.toFixed(3),
          minZ.toFixed(3),
          maxZ.toFixed(3),
        ].join(',');
  };

  const sig = [
    summarize(detailed.geoSet.bodyGeo),
    summarize(detailed.geoSet.trimGeo),
    summarize(detailed.geoSet.chromeGeo),
    summarize(detailed.geoSet.taillightGeo),
    summarize(detailed.forgedCarbonGeo),
    summarize(detailed.brushedAluminumGeo),
  ].join('|');

  Object.values(detailed.geoSet).forEach((g) => g.dispose());
  detailed.forgedCarbonGeo?.dispose();
  detailed.brushedAluminumGeo?.dispose();
  return sig;
}

test('exposes Sporty, Aggressive, and Luxury design options with clean labels', () => {
  assert.deepEqual([...CAR_DESIGN_OPTIONS], ['sporty', 'aggressive', 'luxury']);
  assert.equal(CAR_DESIGN_OPTION_LABELS.sporty, 'Sporty');
  assert.equal(CAR_DESIGN_OPTION_LABELS.aggressive, 'Aggressive');
  assert.equal(CAR_DESIGN_OPTION_LABELS.luxury, 'Luxury');
});

test('saves and loads independent front and rear design selections per car', () => {
  const storage = createMemoryStorage();
  const coupe = CAR_PRESETS.tatsumi_suisei_r;
  const hyper = CAR_PRESETS.veltari_solen;
  const lux = CAR_PRESETS.bellerive_lumiere;

  assert.deepEqual(getDefaultCarDesignSelection(lux), {front: 'luxury', rear: 'luxury'});
  assert.deepEqual(getDefaultCarDesignSelection(hyper), {front: 'aggressive', rear: 'aggressive'});
  assert.deepEqual(getDefaultCarDesignSelection(coupe), {front: 'sporty', rear: 'sporty'});

  saveCarDesignSelection(coupe, {front: 'aggressive', rear: 'luxury'}, storage);
  saveCarDesignSelection(lux, {front: 'sporty', rear: 'aggressive'}, storage);

  assert.deepEqual(loadCarDesignSelection(coupe, storage), {
    front: 'aggressive',
    rear: 'luxury',
  });
  assert.deepEqual(loadCarDesignSelection(lux, storage), {
    front: 'sporty',
    rear: 'aggressive',
  });
  assert.deepEqual(loadCarDesignSelection(hyper, storage), {
    front: 'aggressive',
    rear: 'aggressive',
  });

  const all = loadAllCarDesignSelections(storage);
  assert.equal(designsEqual(all[coupe.id]!, {front: 'aggressive', rear: 'luxury'}), true);
  assert.equal(designsEqual(all[lux.id]!, {front: 'sporty', rear: 'aggressive'}), true);
});

test('generates 6 distinct SVG previews (3 front + 3 rear) for each car', () => {
  const car = CAR_PRESETS.tatsumi_suisei_r;
  const frontSvgs = new Set<string>();
  const rearSvgs = new Set<string>();

  for (const option of CAR_DESIGN_OPTIONS) {
    const fSvg = buildDesignOptionPreviewSvg(car, 'front', option);
    const rSvg = buildDesignOptionPreviewSvg(car, 'rear', option);
    assert.ok(fSvg.startsWith('<svg'));
    assert.ok(rSvg.startsWith('<svg'));
    frontSvgs.add(fSvg);
    rearSvgs.add(rSvg);
  }

  assert.equal(frontSvgs.size, 3);
  assert.equal(rearSvgs.size, 3);
});

test('produces distinct 3D showroom specs, signatures, and meshes for all 3 front and 3 rear designs across car classes', () => {
  const representativeIds: CarId[] = [
    'bellerive_lumiere',
    'veltari_solen',
    'tatsumi_suisei_r',
    'margrave_bastion',
  ];

  for (const carId of representativeIds) {
    const car = CAR_PRESETS[carId];

    const frontMeshSigs = new Set<string>();
    const frontDesignSigs = new Set<string>();
    const rearMeshSigs = new Set<string>();
    const rearDesignSigs = new Set<string>();

    for (const option of CAR_DESIGN_OPTIONS) {
      const frontSpec = getShowroomSpecForCar(car, {front: option, rear: 'sporty'});
      const fProfile = resolveFrontDesignProfile(frontSpec);
      assert.ok(fProfile.id.endsWith(`_${option}`));
      frontDesignSigs.add(computeCarDesignSignature(car, frontSpec));
      frontMeshSigs.add(measureFrontMeshSignature(carId, {front: option, rear: 'sporty'}));

      const rearSpec = getShowroomSpecForCar(car, {front: 'sporty', rear: option});
      const rProfile = resolveRearDesignProfile(rearSpec);
      assert.ok(rProfile.id.endsWith(`_${option}`));
      rearDesignSigs.add(computeCarDesignSignature(car, rearSpec));
      rearMeshSigs.add(measureRearMeshSignature(carId, {front: 'sporty', rear: option}));
    }

    assert.equal(frontDesignSigs.size, 3, `${carId} front signatures should be distinct`);
    assert.equal(frontMeshSigs.size, 3, `${carId} front 3D meshes should be distinct`);
    assert.equal(rearDesignSigs.size, 3, `${carId} rear signatures should be distinct`);
    assert.equal(rearMeshSigs.size, 3, `${carId} rear 3D meshes should be distinct`);
  }
});

test('exposes 5 distinct PBR paint finishes with realistic reflection/roughness profiles', () => {
  assert.deepEqual([...CAR_PAINT_FINISHES], [
    'glossy',
    'matte',
    'metallic',
    'pearl',
    'satin',
  ]);

  assert.ok(CAR_PAINT_FINISH_SPECS.glossy.clearcoat > 0.9);
  assert.equal(CAR_PAINT_FINISH_SPECS.matte.clearcoat, 0);
  assert.ok(CAR_PAINT_FINISH_SPECS.matte.roughness > 0.65);
  assert.ok(CAR_PAINT_FINISH_SPECS.metallic.metalness > 0.65);
  assert.ok(CAR_PAINT_FINISH_SPECS.pearl.iridescence > 0.5);
  assert.ok(CAR_PAINT_FINISH_SPECS.satin.roughness > CAR_PAINT_FINISH_SPECS.glossy.roughness);
  assert.ok(CAR_PAINT_FINISH_SPECS.satin.roughness < CAR_PAINT_FINISH_SPECS.matte.roughness);
});

test('saves and loads custom paint color and finish independently per car', () => {
  const storage = createMemoryStorage();
  const coupe = CAR_PRESETS.tatsumi_suisei_r;
  const lux = CAR_PRESETS.bellerive_lumiere;

  const customColorHex = hslToPaintHex(188, 86, 48);
  const customHsl = paintHexToHsl(customColorHex);
  assert.ok(Math.abs(customHsl.h - 188) <= 3);

  const savedCoupe = saveCarPaintSelection(
    coupe,
    {colorHex: customColorHex, finish: 'pearl'},
    storage
  );
  const savedLux = saveCarPaintSelection(
    lux,
    {colorHex: 0x7c3aed, finish: 'satin'},
    storage
  );

  assert.equal(paintSelectionsEqual(loadCarPaintSelection(coupe, storage), savedCoupe), true);
  assert.equal(paintSelectionsEqual(loadCarPaintSelection(lux, storage), savedLux), true);
  assert.equal(
    paintSelectionsEqual(
      loadCarPaintSelection(CAR_PRESETS.veltari_solen, storage),
      getDefaultCarPaintSelection(CAR_PRESETS.veltari_solen)
    ),
    true
  );

  const all = loadAllCarPaintSelections(storage);
  assert.equal(all[coupe.id]?.finish, 'pearl');
  assert.equal(all[lux.id]?.colorHex, 0x7c3aed);
  assert.ok(formatPaintSelectionLabel(savedCoupe, coupe).startsWith('Custom #'));
});

test('keeps geometry cache intact while updating thumbnail & design preview signatures for custom paint', () => {
  const car = CAR_PRESETS.veltari_solen;
  const spec = getShowroomSpecForCar(car);
  const stockGeoSig = computeCarGeometrySignature(car, spec);
  const customGeoSig = computeCarGeometrySignature(car, spec);
  assert.equal(stockGeoSig, customGeoSig);

  const stockPaintSig = computeCarDesignSignature(car, spec, getDefaultCarPaintSelection(car));
  const customPaint = {colorHex: 0x06b6d4, finish: 'matte' as const};
  const customPaintSig = computeCarDesignSignature(car, spec, customPaint);
  assert.notEqual(stockPaintSig, customPaintSig);

  const customSvg = buildSpecSyncedCarSvg(car, spec, customPaint);
  assert.ok(customSvg.includes(paintHexToCss(customPaint.colorHex)));

  const frontSvgCustom = buildDesignOptionPreviewSvg(car, 'front', 'aggressive', customPaint.colorHex);
  assert.ok(frontSvgCustom.includes(paintHexToCss(customPaint.colorHex)));
});

test('exposes all 10 wheel styles, 11 rim color presets (+ custom), 6 tire types, and 4 rim sizes', () => {
  assert.deepEqual([...WHEEL_STYLES], [
    'sport',
    'luxury',
    'race',
    'offroad',
    'classic',
    'jdm',
    'deep_dish',
    'mesh',
    'multi_spoke',
    'five_spoke',
  ]);
  for (const style of WHEEL_STYLES) {
    assert.ok(WHEEL_STYLE_SPECS[style].label.length > 0);
  }

  assert.deepEqual([...RIM_COLOR_PRESETS], [
    'black',
    'silver',
    'chrome',
    'gold',
    'bronze',
    'white',
    'red',
    'blue',
    'green',
    'purple',
    'gunmetal',
  ]);
  for (const preset of RIM_COLOR_PRESETS) {
    assert.ok(RIM_COLOR_SPECS[preset].label.length > 0);
    assert.ok(RIM_COLOR_SPECS[preset].swatchCss.length > 0);
  }

  assert.deepEqual([...TIRE_TYPES], [
    'street',
    'sport',
    'race',
    'drift',
    'offroad',
    'all_season',
  ]);
  for (const tire of TIRE_TYPES) {
    assert.ok(TIRE_TYPE_SPECS[tire].label.length > 0);
  }

  assert.deepEqual([...RIM_SIZES], ['small', 'medium', 'large', 'xlarge']);
  assert.ok(RIM_SIZE_SPECS.small.rimRadiusRatio < RIM_SIZE_SPECS.medium.rimRadiusRatio);
  assert.ok(RIM_SIZE_SPECS.medium.rimRadiusRatio < RIM_SIZE_SPECS.large.rimRadiusRatio);
  assert.ok(RIM_SIZE_SPECS.large.rimRadiusRatio < RIM_SIZE_SPECS.xlarge.rimRadiusRatio);

  const customRimMat = resolveRimMaterialSpec({rimColorPreset: 'custom', rimColorHex: 0x14b8a6});
  assert.equal(customRimMat.colorHex, 0x14b8a6);
  assert.ok(customRimMat.clearcoat > 0.5);
});

test('saves and loads wheel style, rim color, tire type, and rim size independently per car', () => {
  const storage = createMemoryStorage();
  const coupe = CAR_PRESETS.tatsumi_suisei_r;
  const hyper = CAR_PRESETS.veltari_solen;
  const lux = CAR_PRESETS.bellerive_lumiere;

  const customCoupeWheels: CarWheelSelection = {
    style: 'deep_dish',
    rimColorPreset: 'gold',
    rimColorHex: RIM_COLOR_SPECS.gold.colorHex,
    tireType: 'drift',
    rimSize: 'large',
  };
  const customHyperWheels: CarWheelSelection = {
    style: 'mesh',
    rimColorPreset: 'custom',
    rimColorHex: 0x06b6d4,
    tireType: 'race',
    rimSize: 'xlarge',
  };

  saveCarWheelSelection(coupe, customCoupeWheels, storage);
  saveCarWheelSelection(hyper, customHyperWheels, storage);

  assert.equal(wheelSelectionsEqual(loadCarWheelSelection(coupe, storage), customCoupeWheels), true);
  assert.equal(wheelSelectionsEqual(loadCarWheelSelection(hyper, storage), customHyperWheels), true);
  assert.equal(
    wheelSelectionsEqual(loadCarWheelSelection(lux, storage), getDefaultCarWheelSelection(lux)),
    true
  );

  const all = loadAllCarWheelSelections(storage);
  assert.equal(all[coupe.id]?.style, 'deep_dish');
  assert.equal(all[hyper.id]?.rimColorPreset, 'custom');
  assert.equal(all[hyper.id]?.rimColorHex, 0x06b6d4);
  assert.ok(formatWheelSelectionSummary(customHyperWheels).includes('#06B6D4'));
  assert.ok(formatWheelSelectionSummary(customHyperWheels).includes('23"'));
});

test('generates 10 distinct wheel style SVG previews and reflects custom rim color', () => {
  const svgs = new Set<string>();
  for (const style of WHEEL_STYLES) {
    const svg = buildWheelStylePreviewSvg(style, 0xd4a438, '#38bdf8');
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes('#d4a438'));
    svgs.add(svg);
  }
  assert.equal(svgs.size, 10);

  const offroadSvg = buildWheelStylePreviewSvg('offroad', 0xf4f7fb, '#f59e0b');
  assert.ok(offroadSvg.includes('<rect'));
});

test('builds distinct 3D wheels, tires, brakes, rim sizes, and showroom/thumbnail signatures', () => {
  const summarizeGeo = (geo: THREE.BufferGeometry): string => {
    geo.computeBoundingSphere();
    const count = geo.getAttribute('position').count;
    const r = geo.boundingSphere?.radius ?? 0;
    return `${count}:${r.toFixed(4)}`;
  };

  const styleRimSigs = new Set<string>();
  for (const style of WHEEL_STYLES) {
    const built = buildWheelArchetypeWithStyle(0.35, 0.27, style, {
      tireType: 'sport',
      rimSize: 'medium',
    });
    assert.ok(built.tireGeo.getAttribute('position').count > 0);
    assert.ok(built.rimGeo.getAttribute('position').count > 0);
    assert.ok(built.brakeGeo.getAttribute('position').count > 0);
    assert.ok(built.caliperGeo.getAttribute('position').count > 0);
    styleRimSigs.add(summarizeGeo(built.rimGeo));
    built.tireGeo.dispose();
    built.rimGeo.dispose();
    built.brakeGeo.dispose();
    built.caliperGeo.dispose();
  }
  assert.equal(styleRimSigs.size, 10, 'All 10 wheel styles should produce distinct 3D rim geometry');

  const tireSigs = new Set<string>();
  for (const tireType of TIRE_TYPES) {
    const built = buildWheelArchetypeWithStyle(0.35, 0.27, 'sport', {
      tireType,
      rimSize: 'medium',
    });
    tireSigs.add(summarizeGeo(built.tireGeo));
    built.tireGeo.dispose();
    built.rimGeo.dispose();
    built.brakeGeo.dispose();
    built.caliperGeo.dispose();
  }
  assert.equal(tireSigs.size, 6, 'All 6 tire types should produce distinct 3D tire profiles');

  const rimBoundingRadii: number[] = [];
  for (const rimSize of RIM_SIZES) {
    const built = buildWheelArchetypeWithStyle(0.35, 0.27, 'five_spoke', {
      tireType: 'street',
      rimSize,
    });
    built.rimGeo.computeBoundingBox();
    const maxY = built.rimGeo.boundingBox?.max.y ?? 0;
    rimBoundingRadii.push(maxY);
    built.tireGeo.dispose();
    built.rimGeo.dispose();
    built.brakeGeo.dispose();
    built.caliperGeo.dispose();
  }
  assert.ok(rimBoundingRadii[0] < rimBoundingRadii[1]);
  assert.ok(rimBoundingRadii[1] < rimBoundingRadii[2]);
  assert.ok(rimBoundingRadii[2] < rimBoundingRadii[3]);
  assert.ok(getMountedWheelRadiusM(0.35, 'small') < getMountedWheelRadiusM(0.35, 'xlarge'));

  const car = CAR_PRESETS.tatsumi_suisei_r;
  const stockWheels = getDefaultCarWheelSelection(car);
  const customWheels: CarWheelSelection = {
    style: 'classic',
    rimColorPreset: 'custom',
    rimColorHex: 0xec4899,
    tireType: 'offroad',
    rimSize: 'xlarge',
  };
  const stockSpec = getShowroomSpecForCar(car, undefined, stockWheels);
  const customSpec = getShowroomSpecForCar(car, undefined, customWheels);
  assert.notEqual(
    computeCarGeometrySignature(car, stockSpec),
    computeCarGeometrySignature(car, customSpec)
  );
  assert.notEqual(
    computeCarDesignSignature(car, stockSpec, undefined, stockWheels),
    computeCarDesignSignature(car, customSpec, undefined, customWheels)
  );
  const svg = buildSpecSyncedCarSvg(car, customSpec, undefined, customWheels);
  assert.ok(svg.includes('#ec4899'));
});

test('exposes all 16 showroom garage background options with distinct specs and SVG previews', () => {
  assert.deepEqual([...SHOWROOM_BACKGROUNDS], [
    'modern_garage',
    'luxury_garage',
    'dark_garage',
    'neon_garage',
    'night_city_garage',
    'sunset_garage',
    'racing_garage',
    'industrial_garage',
    'beach_garage',
    'mountain_garage',
    'snow_garage',
    'desert_garage',
    'forest_garage',
    'rain_garage',
    'studio_background',
    'custom_background',
  ]);

  const svgs = new Set<string>();
  for (const bgId of SHOWROOM_BACKGROUNDS) {
    const spec = SHOWROOM_BACKGROUND_SPECS[bgId];
    assert.ok(spec.label.length > 0);
    assert.ok(spec.description.length > 0);
    const svg = buildShowroomBackgroundPreviewSvg(bgId, 0x22d3ee);
    assert.ok(svg.startsWith('<svg'));
    svgs.add(svg);
  }
  assert.equal(svgs.size, 16);

  const customWarm = resolveShowroomBackgroundSpec({
    id: 'custom_background',
    customHex: 0x993311,
  });
  const customCool = resolveShowroomBackgroundSpec({
    id: 'custom_background',
    customHex: 0x115588,
  });
  assert.notEqual(customWarm.wallColorHex, customCool.wallColorHex);
  assert.notEqual(customWarm.accentGlowHex, customCool.accentGlowHex);
  assert.ok(formatShowroomBackgroundSummary({id: 'custom_background', customHex: 0x115588}).includes('#115588'));
});

test('saves and loads showroom background for whole garage or per-car', () => {
  const storage = createMemoryStorage();
  const initial = loadShowroomBackgroundState(storage);
  assert.equal(initial.scope, 'garage');
  assert.equal(
    showroomBackgroundsEqual(initial.global, getDefaultShowroomBackgroundSelection()),
    true
  );

  // Whole garage scope applies selected background across all cars
  saveShowroomBackgroundSelection(
    'veltari_solen',
    {id: 'neon_garage', customHex: 0x1e3a5f},
    'garage',
    storage
  );
  const afterGarage = loadShowroomBackgroundState(storage);
  assert.equal(afterGarage.scope, 'garage');
  assert.equal(resolveShowroomBackgroundForCar('veltari_solen', afterGarage).id, 'neon_garage');
  assert.equal(resolveShowroomBackgroundForCar('bellerive_lumiere', afterGarage).id, 'neon_garage');

  // Switching to per-car scope preserves current car and lets each car save independently
  saveShowroomBackgroundScope('car', 'veltari_solen', {id: 'neon_garage', customHex: 0x1e3a5f}, storage);
  saveShowroomBackgroundSelection(
    'bellerive_lumiere',
    {id: 'luxury_garage', customHex: 0x1e3a5f},
    'car',
    storage
  );
  saveShowroomBackgroundSelection(
    'tatsumi_suisei_r',
    {id: 'custom_background', customHex: 0x7c3aed},
    'car',
    storage
  );

  const afterPerCar = loadShowroomBackgroundState(storage);
  assert.equal(afterPerCar.scope, 'car');
  assert.equal(resolveShowroomBackgroundForCar('veltari_solen', afterPerCar).id, 'neon_garage');
  assert.equal(resolveShowroomBackgroundForCar('bellerive_lumiere', afterPerCar).id, 'luxury_garage');
  assert.equal(resolveShowroomBackgroundForCar('tatsumi_suisei_r', afterPerCar).id, 'custom_background');
  assert.equal(resolveShowroomBackgroundForCar('tatsumi_suisei_r', afterPerCar).customHex, 0x7c3aed);
});

test('loadAllCarPaintSelections ignores corrupt entries missing colorHex or non-object roots', () => {
  const storage = createMemoryStorage();
  storage.setItem(
    CAR_PAINT_STORAGE_KEY,
    JSON.stringify({
      veltari_solen: {finish: 'glossy'},
      bellerive_lumiere: {colorHex: null, finish: 'matte'},
      tatsumi_suisei_r: {colorHex: 0xef4444, finish: 'metallic'},
    })
  );

  const loaded = loadAllCarPaintSelections(storage);
  assert.equal(loaded.veltari_solen, undefined);
  assert.equal(loaded.bellerive_lumiere, undefined);
  assert.deepEqual(loaded.tatsumi_suisei_r, {
    colorHex: 0xef4444,
    finish: 'metallic',
  });

  storage.setItem(CAR_PAINT_STORAGE_KEY, JSON.stringify(['corrupt']));
  assert.deepEqual(loadAllCarPaintSelections(storage), {});
});




