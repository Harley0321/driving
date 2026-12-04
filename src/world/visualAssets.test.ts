import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getBundledVisualTexturePath,
  shouldUseBundledVisualTextures,
  getUrbanFacadeTextureResolution,
  type HighDetailTerrainKind,
} from './visualAssets';

test('bundled visual texture paths resolve to generated public PNG assets', () => {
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
    assert.equal(
      getBundledVisualTexturePath(`terrain-${kind}`),
      `/assets/visuals/terrain-${kind}-1k.png`
    );
  }
  assert.equal(
    getBundledVisualTexturePath('surface-asphalt-height'),
    '/assets/visuals/surface-asphalt-height-1k.png'
  );
  assert.equal(
    getBundledVisualTexturePath('surface-rock-albedo'),
    '/assets/visuals/surface-rock-albedo-1k.png'
  );
  assert.equal(
    getBundledVisualTexturePath('surface-rock-height'),
    '/assets/visuals/surface-rock-height-1k.png'
  );
});

test('bundled 1K maps are enabled only on high and ultra hardware tiers', () => {
  assert.equal(shouldUseBundledVisualTextures('low', false), false);
  assert.equal(shouldUseBundledVisualTextures('medium', false), false);
  assert.equal(shouldUseBundledVisualTextures('high', false), true);
  assert.equal(shouldUseBundledVisualTextures('ultra', false), true);
  assert.equal(shouldUseBundledVisualTextures('high', true), false);
  assert.equal(shouldUseBundledVisualTextures('ultra', true), false);
});

test('city façade textures use 1K resolution only on High and Ultra hardware tiers', () => {
  assert.equal(getUrbanFacadeTextureResolution('low', false), 512);
  assert.equal(getUrbanFacadeTextureResolution('medium', false), 512);
  assert.equal(getUrbanFacadeTextureResolution('high', false), 1024);
  assert.equal(getUrbanFacadeTextureResolution('ultra', false), 1024);
  assert.equal(getUrbanFacadeTextureResolution('high', true), 512);
  assert.equal(getUrbanFacadeTextureResolution('ultra', true), 512);
});
