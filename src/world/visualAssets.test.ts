import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getBundledVisualTexturePath,
  getBundledShowroomTexturePath,
  shouldUseBundledVisualTextures,
  shouldUseBundledShowroomTextures,
  getUrbanFacadeTextureResolution,
  type HighDetailTerrainKind,
} from './visualAssets';

test('bundled visual texture paths resolve to generated public assets', () => {
  const kinds: HighDetailTerrainKind[] = [
    'grass',
    'mountain',
    'beach_sand',
    'snow',
    'desert',
    'coastal',
    'urban',
  ];

  for (const kind of kinds) {
    assert.equal(getBundledVisualTexturePath(`terrain-${kind}`), `/assets/visuals/terrain-${kind}-2k.png`);
    assert.equal(getBundledVisualTexturePath(`terrain-${kind}`, 'ultra'), `/assets/visuals/terrain-${kind}-4k.png`);
    assert.equal(getBundledVisualTexturePath(`terrain-${kind}-normal`), `/assets/visuals/terrain-${kind}-normal-2k.jpg`);
    assert.equal(getBundledVisualTexturePath(`terrain-${kind}-roughness`), `/assets/visuals/terrain-${kind}-roughness-2k.png`);
  }
  assert.equal(getBundledVisualTexturePath('surface-asphalt-albedo'), '/assets/visuals/surface-asphalt-albedo-2k.png');
  assert.equal(getBundledVisualTexturePath('surface-asphalt-albedo', 'ultra'), '/assets/visuals/surface-asphalt-albedo-4k.png');
  assert.equal(getBundledVisualTexturePath('surface-asphalt-normal', 'ultra'), '/assets/visuals/surface-asphalt-normal-2k.jpg');
  assert.equal(getBundledVisualTexturePath('surface-rock-albedo', 'ultra'), '/assets/visuals/surface-rock-albedo-2k.png');
  assert.equal(getBundledVisualTexturePath('surface-asphalt-normal'), '/assets/visuals/surface-asphalt-normal-2k.jpg');
  assert.equal(getBundledVisualTexturePath('surface-asphalt-roughness'), '/assets/visuals/surface-asphalt-roughness-2k.png');
  assert.equal(getBundledVisualTexturePath('surface-rock-normal'), '/assets/visuals/surface-rock-normal-2k.jpg');
  assert.equal(getBundledVisualTexturePath('surface-rock-roughness'), '/assets/visuals/surface-rock-roughness-2k.png');
  assert.equal(
    getBundledVisualTexturePath('surface-asphalt-height'),
    '/assets/visuals/surface-asphalt-height-2k.png'
  );
  assert.equal(
    getBundledVisualTexturePath('surface-rock-albedo'),
    '/assets/visuals/surface-rock-albedo-2k.png'
  );
  assert.equal(
    getBundledVisualTexturePath('surface-rock-height'),
    '/assets/visuals/surface-rock-height-2k.png'
  );
});

test('bundled 2K maps are enabled only on high and ultra hardware tiers', () => {
  assert.equal(shouldUseBundledVisualTextures('low', false), false);
  assert.equal(shouldUseBundledVisualTextures('medium', false), false);
  assert.equal(shouldUseBundledVisualTextures('high', false), true);
  assert.equal(shouldUseBundledVisualTextures('ultra', false), true);
  assert.equal(shouldUseBundledVisualTextures('high', true), false);
  assert.equal(shouldUseBundledVisualTextures('ultra', true), false);
});

test('city façade textures use 1K resolution on High and Ultra hardware tiers', () => {
  assert.equal(getUrbanFacadeTextureResolution('low', false), 512);
  assert.equal(getUrbanFacadeTextureResolution('medium', false), 512);
  assert.equal(getUrbanFacadeTextureResolution('high', false), 1024);
  assert.equal(getUrbanFacadeTextureResolution('ultra', false), 1024);
  assert.equal(getUrbanFacadeTextureResolution('high', true), 512);
  assert.equal(getUrbanFacadeTextureResolution('ultra', true), 512);
});


test('showroom PBR texture paths select high-detail assets by graphics tier', () => {
  assert.equal(getBundledShowroomTexturePath('showroom-paint-normal', 'high'), '/assets/visuals/showroom-paint-normal-2k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-paint-normal', 'ultra'), '/assets/visuals/showroom-paint-normal-4k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-carbon-albedo', 'high'), '/assets/visuals/showroom-carbon-albedo-2k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-carbon-albedo', 'ultra'), '/assets/visuals/showroom-carbon-albedo-4k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-forged-carbon-albedo', 'ultra'), '/assets/visuals/showroom-forged-carbon-albedo-4k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-tire-albedo', 'high'), '/assets/visuals/showroom-tire-albedo-1k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-tire-albedo', 'ultra'), '/assets/visuals/showroom-tire-albedo-4k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-tire-normal', 'high'), '/assets/visuals/showroom-tire-normal-1k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-tire-normal', 'ultra'), '/assets/visuals/showroom-tire-normal-4k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-leather-normal', 'high'), '/assets/visuals/showroom-leather-normal-1k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-leather-normal', 'ultra'), '/assets/visuals/showroom-leather-normal-2k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-floor-roughness', 'high'), '/assets/visuals/showroom-floor-roughness-1k.png');
  assert.equal(getBundledShowroomTexturePath('showroom-turntable-albedo', 'ultra'), '/assets/visuals/showroom-turntable-albedo-2k.jpg');
});


test('showroom PBR maps are available on medium mobile while 4K remains Ultra-only', () => {
  assert.equal(shouldUseBundledShowroomTextures('low', false), false);
  assert.equal(shouldUseBundledShowroomTextures('medium', false), true);
  assert.equal(shouldUseBundledShowroomTextures('high', false), true);
  assert.equal(shouldUseBundledShowroomTextures('ultra', false), true);
  assert.equal(shouldUseBundledShowroomTextures('medium', true), false);
  assert.equal(getBundledShowroomTexturePath('showroom-carbon-albedo', 'medium'), '/assets/visuals/showroom-carbon-albedo-2k.jpg');
  assert.equal(getBundledShowroomTexturePath('showroom-tire-albedo', 'medium'), '/assets/visuals/showroom-tire-albedo-1k.jpg');
});
