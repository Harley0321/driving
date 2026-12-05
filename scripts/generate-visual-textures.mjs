import {mkdir, stat, writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import {join, resolve} from 'node:path';

const SIZE = 2048;
const OUTPUT = resolve(process.cwd(), 'public/assets/visuals');
const CHANNELS = 3;
const TWO_PI = Math.PI * 2;

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoiseLayers(seed) {
  return [4, 8, 16, 32, 64, 128, 256].map((gridSize, octave) => {
    const rand = makeRandom(seed + octave * 7919);
    const values = new Float32Array(gridSize * gridSize);
    for (let i = 0; i < values.length; i++) values[i] = rand();
    return {gridSize, values};
  });
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function sampleNoise(layer, x, y) {
  const {gridSize, values} = layer;
  const px = (x / SIZE) * gridSize;
  const py = (y / SIZE) * gridSize;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const fx = smooth(px - x0);
  const fy = smooth(py - y0);
  const ix0 = ((x0 % gridSize) + gridSize) % gridSize;
  const iy0 = ((y0 % gridSize) + gridSize) % gridSize;
  const ix1 = (ix0 + 1) % gridSize;
  const iy1 = (iy0 + 1) % gridSize;
  const a = values[iy0 * gridSize + ix0];
  const b = values[iy0 * gridSize + ix1];
  const c = values[iy1 * gridSize + ix0];
  const d = values[iy1 * gridSize + ix1];
  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

function fbm(layers, x, y) {
  const weights = [0.34, 0.24, 0.17, 0.12, 0.08, 0.035, 0.015];
  let sum = 0;
  for (let i = 0; i < layers.length; i++) sum += sampleNoise(layers[i], x, y) * weights[i];
  return sum;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function palette(a, b, c, n, detail, ridge = 0) {
  const t = clamp01(n * 0.78 + detail * 0.22 + ridge);
  return [
    Math.round(mix(a[0], b[0], t) * (1 - 0.08 * detail) + c[0] * 0.08 * detail),
    Math.round(mix(a[1], b[1], t) * (1 - 0.08 * detail) + c[1] * 0.08 * detail),
    Math.round(mix(a[2], b[2], t) * (1 - 0.08 * detail) + c[2] * 0.08 * detail),
  ];
}

function terrainPixel(kind, x, y, layers) {
  const macro = fbm(layers, x, y);
  const fine = sampleNoise(layers[5], x, y);
  const grain = sampleNoise(layers[6], x, y);
  const wave = Math.sin((y / SIZE) * TWO_PI * 26 + Math.sin((x / SIZE) * TWO_PI * 5) * 1.7);
  const crossWave = Math.sin((x / SIZE) * TWO_PI * 14 + Math.cos((y / SIZE) * TWO_PI * 4) * 1.1);

  if (kind === 'grass') {
    const blade = sampleNoise(layers[4], x + wave * 10, y);
    return palette([26, 48, 22], [104, 132, 58], [170, 156, 92], macro, blade, 0);
  }
  if (kind === 'mountain') {
    const strata = Math.sin((y / SIZE) * TWO_PI * 34 + macro * 7) * 0.11;
    return palette([45, 48, 54], [132, 130, 122], [194, 187, 170], macro, grain, strata);
  }
  if (kind === 'beach_sand') {
    const ripple = Math.max(0, wave * 0.5 + 0.5) * 0.2;
    return palette([139, 111, 76], [222, 202, 158], [246, 232, 197], macro, fine, ripple);
  }
  if (kind === 'snow') {
    const drift = Math.max(0, wave * 0.5 + 0.5) * 0.17;
    return palette([138, 163, 188], [220, 233, 244], [255, 255, 255], macro, grain, drift);
  }
  if (kind === 'desert') {
    const dune = Math.max(0, wave * 0.5 + 0.5) * 0.18;
    return palette([120, 70, 38], [198, 139, 79], [237, 191, 126], macro, fine, dune);
  }
  if (kind === 'coastal') {
    const vegetation = sampleNoise(layers[3], x, y);
    return palette([47, 70, 37], [126, 134, 80], [194, 176, 125], macro, vegetation, crossWave * 0.035);
  }
  const concrete = Math.max(0, 1 - Math.abs(wave) * 0.34);
  return palette([39, 47, 57], [117, 125, 132], [185, 187, 180], macro, grain, concrete * 0.025);
}

function surfaceHeightPixel(kind, x, y, layers) {
  const macro = fbm(layers, x, y);
  const detail = sampleNoise(layers[5], x, y);
  const grain = sampleNoise(layers[6], x, y);
  const wave = Math.sin((y / SIZE) * TWO_PI * (kind === 'rock' ? 18 : 42) + macro * 5);
  const rough = kind === 'rock' ? 0.56 : 0.5;
  return Math.round(255 * clamp01(rough + (macro - 0.5) * 0.36 + (detail - 0.5) * 0.17 + (grain - 0.5) * 0.12 + wave * 0.035));
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuffer, data]);
  const crc = crc32(crcInput);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc, 0);
  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buffer.length; i++) c = CRC_TABLE[(c ^ buffer[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function encodePng(rgb) {
  const rowBytes = SIZE * CHANNELS;
  const filtered = Buffer.alloc((rowBytes + 1) * SIZE);
  for (let y = 0; y < SIZE; y++) {
    const outputRow = y * (rowBytes + 1);
    const sourceRow = y * rowBytes;
    filtered[outputRow] = 1; // PNG Sub filter improves compression while preserving exact pixels.
    for (let x = 0; x < rowBytes; x++) {
      const left = x >= CHANNELS ? rgb[sourceRow + x - CHANNELS] : 0;
      filtered[outputRow + 1 + x] = (rgb[sourceRow + x] - left) & 0xFF;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8; // 8 bits/channel
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(filtered, {level: 9})),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function normalPixel(layers, x, y, strength = 7) {
  const left = sampleNoise(layers[6], x - 2, y);
  const right = sampleNoise(layers[6], x + 2, y);
  const up = sampleNoise(layers[6], x, y - 2);
  const down = sampleNoise(layers[6], x, y + 2);
  const nx = (left - right) * strength;
  const ny = (up - down) * strength;
  const nz = 1;
  const inv = 1 / Math.hypot(nx, ny, nz);
  return [
    Math.round(128 + nx * inv * 127),
    Math.round(128 + ny * inv * 127),
    Math.round(128 + nz * inv * 127),
  ];
}

function roughnessPixel(kind, x, y, layers) {
  const macro = fbm(layers, x, y);
  const grain = sampleNoise(layers[6], x, y);
  const base = kind === 'asphalt' ? 0.82 : kind === 'rock' ? 0.91 :
    kind === 'snow' ? 0.38 : kind === 'beach_sand' ? 0.94 :
    kind === 'urban' ? 0.76 : 0.88;
  const value = Math.round(255 * clamp01(base + (macro - 0.5) * 0.12 + (grain - 0.5) * 0.08));
  return [value, value, value];
}

function asphaltAlbedoPixel(x, y, layers) {
  const macro = fbm(layers, x, y);
  const grain = sampleNoise(layers[6], x, y);
  const crack = Math.pow(Math.max(0, sampleNoise(layers[4], x * 0.7, y * 0.7) - 0.68), 2.2);
  const v = Math.round(54 + macro * 25 + grain * 12 - crack * 45);
  return [v, v + 2, v + 4];
}

async function writeTexture(name, producer, seed) {
  const layers = makeNoiseLayers(seed);
  const rgb = Buffer.alloc(SIZE * SIZE * CHANNELS);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * CHANNELS;
      const value = producer(x, y, layers);
      rgb[i] = value[0];
      rgb[i + 1] = value[1];
      rgb[i + 2] = value[2];
    }
  }
  const path = join(OUTPUT, name);
  await writeFile(path, encodePng(rgb));
  const info = await stat(path);
  console.log(`Generated ${name}: ${(info.size / (1024 * 1024)).toFixed(2)} MiB`);
}

await mkdir(OUTPUT, {recursive: true});
const biomes = ['grass', 'mountain', 'beach_sand', 'snow', 'desert', 'coastal', 'urban'];
let seed = 12001;
for (const biome of biomes) {
  await writeTexture(
    `terrain-${biome}-2k.png`,
    (x, y, layers) => terrainPixel(biome, x, y, layers),
    seed
  );
  seed += 137;
}
await writeTexture(
  'surface-asphalt-height-2k.png',
  (x, y, layers) => {
    const v = surfaceHeightPixel('asphalt', x, y, layers);
    return [v, v, v];
  },
  19001
);
await writeTexture(
  'surface-rock-albedo-2k.png',
  (x, y, layers) => {
    const v = fbm(layers, x, y);
    const grit = sampleNoise(layers[6], x, y);
    return palette([50, 54, 60], [142, 140, 132], [198, 190, 174], v, grit, 0);
  },
  19117
);
await writeTexture(
  'surface-rock-height-2k.png',
  (x, y, layers) => {
    const v = surfaceHeightPixel('rock', x, y, layers);
    return [v, v, v];
  },
  19223
);

for (const biome of biomes) {
  await writeTexture(
    `terrain-${biome}-normal-2k.png`,
    (x, y, layers) => normalPixel(layers, x, y, biome === 'mountain' ? 10 : 6),
    seed + 41
  );
  await writeTexture(
    `terrain-${biome}-roughness-2k.png`,
    (x, y, layers) => roughnessPixel(biome, x, y, layers),
    seed + 83
  );
  seed += 173;
}
await writeTexture('surface-asphalt-albedo-2k.png', asphaltAlbedoPixel, 19331);
await writeTexture('surface-asphalt-normal-2k.png', (x, y, layers) => normalPixel(layers, x, y, 9), 19337);
await writeTexture('surface-asphalt-roughness-2k.png', (x, y, layers) => roughnessPixel('asphalt', x, y, layers), 19339);
await writeTexture('surface-rock-normal-2k.png', (x, y, layers) => normalPixel(layers, x, y, 12), 19343);
await writeTexture('surface-rock-roughness-2k.png', (x, y, layers) => roughnessPixel('rock', x, y, layers), 19349);

console.log('Bundled PBR texture pack generated: 7 biome albedos, normals and roughness maps, plus asphalt and rock PBR surfaces.');

