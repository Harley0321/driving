import {mkdir, stat, writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import {join, resolve} from 'node:path';

const OUTPUT = resolve(process.cwd(), 'public/assets/visuals');
const TWO_PI = Math.PI * 2;

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function periodicWave(x, y, size, fx, fy, phase = 0) {
  const u = (x / size) * TWO_PI;
  const v = (y / size) * TWO_PI;
  return Math.sin(u * fx + Math.sin(v * fy + phase) * 0.42 + phase);
}

function surfaceHeight(kind, x, y, size) {
  const fine = periodicWave(x, y, size, 71, 59, 0.8);
  const medium = periodicWave(x, y, size, 23, 17, 1.7);
  const diagonal = periodicWave(x + y * 0.74, x - y * 0.41, size, 31, 29, 0.3);
  if (kind === 'paint') return fine * 0.018 + medium * 0.012 + diagonal * 0.006;
  if (kind === 'carbon' || kind === 'forged-carbon') {
    const weave = Math.sin((x + y * 0.78) * TWO_PI * 0.018) * Math.cos((x - y * 0.72) * TWO_PI * 0.018);
    return weave * 0.12 + fine * 0.014 + medium * 0.012;
  }
  if (kind === 'tire') {
    const tread = Math.sin((x / size) * TWO_PI * 42 + Math.sin((y / size) * TWO_PI * 9) * 2.4);
    return tread * 0.14 + fine * 0.025 + medium * 0.012;
  }
  if (kind === 'rotor') {
    const dx = (x - size * 0.5) / size;
    const dy = (y - size * 0.5) / size;
    const radius = Math.sqrt(dx * dx + dy * dy);
    return Math.sin(radius * 940) * 0.055 + fine * 0.012 + medium * 0.01;
  }
  if (kind === 'leather') {
    const pores = Math.sin((x / size) * TWO_PI * 92) * Math.sin((y / size) * TWO_PI * 92);
    return pores * 0.035 + fine * 0.018 + medium * 0.012;
  }
  if (kind === 'brushed-aluminum') {
    return Math.sin((y / size) * TWO_PI * 430 + fine * 2) * 0.075 + medium * 0.018;
  }
  if (kind === 'floor') return fine * 0.022 + medium * 0.018 + diagonal * 0.012;
  if (kind === 'turntable') {
    const dx = (x - size * 0.5) / size;
    const dy = (y - size * 0.5) / size;
    return Math.sin(Math.sqrt(dx * dx + dy * dy) * 1300) * 0.045 + fine * 0.012;
  }
  return fine * 0.02 + medium * 0.01;
}

function albedoPixel(kind, x, y, size) {
  const h = surfaceHeight(kind, x, y, size);
  const fine = periodicWave(x, y, size, 113, 97, 0.4);
  const grain = periodicWave(x, y, size, 47, 61, 2.1);
  let value = 128;
  let accent = 0;
  switch (kind) {
    case 'carbon': {
      const weave = Math.sin((x + y * 0.78) * TWO_PI * 0.018) * Math.cos((x - y * 0.72) * TWO_PI * 0.018);
      value = 24 + weave * 12 + fine * 3 + h * 36;
      accent = 3;
      break;
    }
    case 'forged-carbon': {
      const cloudy = Math.sin(x / size * TWO_PI * 5 + Math.sin(y / size * TWO_PI * 3) * 2) *
        Math.cos(y / size * TWO_PI * 7 + Math.sin(x / size * TWO_PI * 4));
      const flake = Math.max(0, Math.sin(x * 0.71 + y * 1.17)) * 5;
      value = 27 + cloudy * 12 + flake + fine * 2;
      accent = 4;
      break;
    }
    case 'tire': {
      const rib = Math.sin((x / size) * TWO_PI * 42 + Math.sin((y / size) * TWO_PI * 9) * 2.4);
      const groove = Math.pow(Math.max(0, rib), 10);
      value = 27 + fine * 3 + grain * 2 - groove * 13 + h * 5;
      accent = 2;
      break;
    }
    case 'rotor': {
      const dx = (x - size * 0.5) / size;
      const dy = (y - size * 0.5) / size;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const rings = Math.sin(radius * 940);
      const holes = Math.pow(Math.max(0, Math.sin(x / size * TWO_PI * 13) * Math.sin(y / size * TWO_PI * 13)), 24);
      value = 139 + rings * 13 + fine * 6 - holes * 28 + grain * 3;
      accent = 4;
      break;
    }
    case 'leather': {
      const pores = Math.sin(x / size * TWO_PI * 92) * Math.sin(y / size * TWO_PI * 92);
      const perforation = Math.pow(Math.max(0, pores), 28);
      value = 78 + fine * 6 + grain * 3 - perforation * 18 + h * 8;
      accent = 1;
      break;
    }
    case 'brushed-aluminum':
      value = 170 + Math.sin(y / size * TWO_PI * 430 + fine * 2) * 24 + grain * 5;
      accent = 4;
      break;
    case 'floor':
      value = 33 + fine * 5 + grain * 4 + h * 12;
      accent = 2;
      break;
    case 'turntable': {
      const dx = (x - size * 0.5) / size;
      const dy = (y - size * 0.5) / size;
      const rings = Math.sin(Math.sqrt(dx * dx + dy * dy) * 1300);
      value = 67 + rings * 19 + fine * 4;
      accent = 5;
      break;
    }
    default:
      value = 120 + fine * 10;
  }
  const v = Math.round(clamp(value, 0, 255));
  return [v, Math.round(clamp(v + accent, 0, 255)), Math.round(clamp(v + accent * 1.45, 0, 255))];
}

function normalPixel(kind, x, y, size) {
  const left = surfaceHeight(kind, x - 1, y, size);
  const right = surfaceHeight(kind, x + 1, y, size);
  const up = surfaceHeight(kind, x, y - 1, size);
  const down = surfaceHeight(kind, x, y + 1, size);
  const strength = kind === 'paint' ? 520 : kind === 'tire' ? 380 : 310;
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

function roughnessPixel(kind, x, y, size) {
  const h = surfaceHeight(kind, x, y, size);
  const base = kind === 'rotor' || kind === 'brushed-aluminum' || kind === 'turntable'
    ? 0.32
    : kind === 'paint' || kind === 'carbon' || kind === 'forged-carbon'
      ? 0.48
      : kind === 'leather'
        ? 0.76
        : kind === 'tire'
          ? 0.88
          : 0.62;
  const value = Math.round(255 * clamp(base + h * 0.12));
  return [value, value, value];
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

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuffer, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(rgb, size) {
  const rowBytes = size * 3;
  const filtered = Buffer.alloc((rowBytes + 1) * size);
  for (let y = 0; y < size; y++) {
    const out = y * (rowBytes + 1);
    const src = y * rowBytes;
    filtered[out] = 1;
    for (let x = 0; x < rowBytes; x++) {
      const left = x >= 3 ? rgb[src + x - 3] : 0;
      filtered[out + 1 + x] = (rgb[src + x] - left) & 0xff;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(filtered, {level: 9})),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function writeTexture(name, size, producer) {
  const rgb = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 3;
      const pixel = producer(x, y, size);
      rgb[index] = pixel[0];
      rgb[index + 1] = pixel[1];
      rgb[index + 2] = pixel[2];
    }
  }
  const path = join(OUTPUT, name);
  await writeFile(path, encodePng(rgb, size));
  const info = await stat(path);
  console.log('Generated ' + name + ': ' + (info.size / (1024 * 1024)).toFixed(2) + ' MiB');
}

await mkdir(OUTPUT, {recursive: true});

const materialKinds = [
  'carbon',
  'forged-carbon',
  'tire',
  'rotor',
  'leather',
  'brushed-aluminum',
  'floor',
  'turntable',
];

for (const kind of materialKinds) {
  // Carbon is already authored at 2K for High. Other surfaces retain 1K High
  // maps and gain matching 2K Ultra maps for close-up showroom inspection.
  const sizes = kind === 'carbon' || kind === 'forged-carbon' ? [2048] : [1024, 2048];
  for (const size of sizes) {
    const suffix = size === 2048 ? '2k' : '1k';
    for (const channel of ['albedo', 'normal', 'roughness']) {
      const producer = channel === 'albedo'
        ? (x, y, size) => albedoPixel(kind, x, y, size)
        : channel === 'normal'
          ? (x, y, size) => normalPixel(kind, x, y, size)
          : (x, y, size) => roughnessPixel(kind, x, y, size);
      await writeTexture('showroom-' + kind + '-' + channel + '-' + suffix + '.png', size, producer);
    }
  }
}

await writeTexture('showroom-paint-normal-2k.png', 2048, (x, y, size) => normalPixel('paint', x, y, size));
await writeTexture('showroom-paint-normal-4k.png', 4096, (x, y, size) => normalPixel('paint', x, y, size));
await writeTexture('showroom-carbon-albedo-4k.png', 4096, (x, y, size) => albedoPixel('carbon', x, y, size));
await writeTexture('showroom-forged-carbon-albedo-4k.png', 4096, (x, y, size) => albedoPixel('forged-carbon', x, y, size));
await writeTexture('showroom-tire-albedo-4k.png', 4096, (x, y, size) => albedoPixel('tire', x, y, size));
// Ultra tire tread normal detail is only selected on the Ultra tier; High keeps its 1K map.
await writeTexture('showroom-tire-normal-4k.png', 4096, (x, y, size) => normalPixel('tire', x, y, size));

console.log('Showroom vehicle material pack generated: 8 PBR surface sets, 2K Ultra supporting maps, plus 4K Ultra paint, carbon, tire albedo, and tire-tread normal detail.');
