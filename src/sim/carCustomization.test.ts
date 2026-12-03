import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {CAR_PRESETS} from '../constants';
import type {CarId} from '../types';
import {buildDesignOptionPreviewSvg} from '../ui/carDesignPreviews';
import {buildSpecSyncedCarSvg} from '../world/CarThumbnailRenderer';
import {
  CAR_DESIGN_OPTIONS,
  CAR_DESIGN_OPTION_LABELS,
  CAR_PAINT_FINISHES,
  CAR_PAINT_FINISH_SPECS,
  designsEqual,
  formatPaintSelectionLabel,
  getDefaultCarDesignSelection,
  getDefaultCarPaintSelection,
  hslToPaintHex,
  loadAllCarDesignSelections,
  loadAllCarPaintSelections,
  loadCarDesignSelection,
  loadCarPaintSelection,
  paintHexToCss,
  paintHexToHsl,
  paintSelectionsEqual,
  saveCarDesignSelection,
  saveCarPaintSelection,
  type CarBodyDesignSelection,
} from './carCustomization';
import {
  computeCarDesignSignature,
  computeCarGeometrySignature,
  getShowroomSpecForCar,
} from '../world/ShowroomCarStage';
import {resolveFrontDesignProfile} from '../world/frontDesignProfiles';
import {resolveRearDesignProfile} from '../world/rearDesignProfiles';
import {buildShowroomCarGeometries} from '../world/trafficCars';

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


