import {cp, mkdir, readdir, rm, stat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {basename, join, relative, resolve} from 'node:path';

const root = process.cwd();
const modelRoot = resolve(root, 'public/assets/models');
const decoderRoot = resolve(root, 'node_modules/three/examples/jsm/libs');
const outputDraco = resolve(root, 'public/draco');
const outputBasis = resolve(root, 'public/basis');

async function findModels(dir) {
  let entries;
  try {
    entries = await readdir(dir, {withFileTypes: true});
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }

  const found = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await findModels(path)));
    } else if (
      entry.isFile() &&
      /\.(glb|gltf)$/i.test(entry.name) &&
      !/\.mobile\.glb$/i.test(entry.name)
    ) {
      found.push(path);
    }
  }
  return found;
}

function runGltfTransform(args) {
  execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['--yes', '@gltf-transform/cli@4.2.1', ...args],
    {cwd: root, stdio: 'inherit'}
  );
}


const brandSource = resolve(root, 'public/assets/aistudio/image_fd1cff11.png');
const brandOutput = resolve(root, 'public/assets/brand');
const socialImage = join(brandOutput, 'clutchcraft-social.jpg');
const appIcon = join(brandOutput, 'clutchcraft-icon.png');

function runImageMagick(args) {
  const command = process.platform === 'win32' ? 'magick' : 'convert';
  try {
    execFileSync(command, args, {cwd: root, stdio: 'inherit'});
  } catch (error) {
    throw new Error(
      'ImageMagick is required to optimize ClutchCraft XR brand artwork. ' +
      'Install ImageMagick and rerun the asset build.',
      {cause: error}
    );
  }
}

async function optimizePbrNormalMaps() {
  const visualRoot = resolve(root, 'public/assets/visuals');
  const entries = await readdir(visualRoot).catch(() => []);
  const normalMaps = entries.filter(name =>
    name.endsWith('-normal-2k.png') ||
    /^showroom-.+-(?:albedo|normal)-(?:1k|2k|4k)\\.png$/.test(name)
  );
  let savedBytes = 0;

  for (const name of normalMaps) {
    const source = join(visualRoot, name);
    const target = source.replace(/\.png$/i, '.jpg');
    const quality = name.startsWith('showroom-') && name.includes('-normal-') ? '96' : '94';
    runImageMagick([
      source, '-sampling-factor', '4:4:4', '-quality', quality,
      '-define', 'jpeg:optimize-coding=true', '-strip', target
    ]);
    const [sourceInfo, targetInfo] = await Promise.all([stat(source), stat(target)]);
    const showroomPathRequiresJpeg = name.startsWith('showroom-');
    if (targetInfo.size < sourceInfo.size || showroomPathRequiresJpeg) {
      savedBytes += Math.max(0, sourceInfo.size - targetInfo.size);
      await rm(source, {force: true});
    } else {
      await rm(target, {force: true});
    }
  }

  console.log('PBR surface maps: optimized ' + normalMaps.length +
    ' albedo/normal map(s) with 4:4:4 JPEG; saved ' + savedBytes + ' bytes.');
}

async function optimizeBrandArtwork() {
  const sourceInfo = await stat(brandSource).catch(() => null);
  if (!sourceInfo?.isFile()) {
    throw new Error('Required brand artwork is missing: ' + relative(root, brandSource));
  }

  await mkdir(brandOutput, {recursive: true});

  // Keep the full 1024 x 1536 art for social previews with high-quality 4:4:4 JPEG.
  runImageMagick([
    brandSource, '-auto-orient', '-filter', 'Lanczos',
    '-resize', '1024x1536>', '-sampling-factor', '4:4:4',
    '-quality', '92', '-define', 'jpeg:optimize-coding=true',
    '-strip', socialImage
  ]);

  // Preserve the entire artwork in a square app icon without cropping any branding.
  runImageMagick([
    brandSource, '-auto-orient', '-filter', 'Lanczos',
    '-resize', '480x480>', '-background', '#0C041C',
    '-gravity', 'center', '-extent', '512x512', '-strip',
    '-define', 'png:compression-level=9',
    '-define', 'png:compression-filter=5',
    appIcon
  ]);

  const [socialInfo, iconInfo] = await Promise.all([stat(socialImage), stat(appIcon)]);
  const derivativeBytes = socialInfo.size + iconInfo.size;
  const savedBytes = sourceInfo.size - derivativeBytes;
  const savedPercent = sourceInfo.size > 0
    ? ((savedBytes / sourceInfo.size) * 100).toFixed(1)
    : '0.0';

  console.log(
    'Brand artwork: source ' + sourceInfo.size + ' bytes -> social JPEG ' +
    socialInfo.size + ' bytes + square PNG icon ' + iconInfo.size +
    ' bytes; combined derivative change ' + savedPercent + '%.'
  );
}

const models = await findModels(modelRoot);

if (models.length === 0) {
  console.log(
    'Mobile model optimization: no authored GLB/GLTF files found. ' +
    'Vehicles and track scenery are procedural, so there are no model files to compress.'
  );
} else {
  await mkdir(modelRoot, {recursive: true});
  await mkdir(outputDraco, {recursive: true});
  await mkdir(outputBasis, {recursive: true});

  for (const source of models) {
    const output = source.replace(/\.(glb|gltf)$/i, '.mobile.glb');
    const temp = join(
      tmpdir(),
      'clutchcraft-' + basename(source).replace(/[^a-z0-9._-]/gi, '_') + '.draco.glb'
    );
    try {
      console.log('Optimizing ' + relative(root, source));
      runGltfTransform(['draco', source, temp, '--method', 'edgebreaker']);
      runGltfTransform(['etc1s', temp, output, '--quality', '220']);
      console.log('  -> ' + relative(root, output));
    } finally {
      await rm(temp, {force: true});
    }
  }

  // DRACOLoader.setDecoderPath('/draco/') expects decoder files directly inside public/draco/.
  const dracoRoot = join(decoderRoot, 'draco', 'gltf');
  for (const name of await readdir(dracoRoot)) {
    await cp(join(dracoRoot, name), join(outputDraco, name), {
      recursive: true,
      force: true,
    });
  }

  // Copy only the Basis transcoder entry points, matching KTX2Loader's configured path.
  const basisRoot = join(decoderRoot, 'basis');
  for (const name of await readdir(basisRoot)) {
    if (name.startsWith('basis_transcoder.')) {
      await cp(join(basisRoot, name), join(outputBasis, name), {force: true});
    }
  }
  console.log('Optimized ' + models.length + ' model(s) with Draco geometry and KTX2/Basis ETC1S textures.');
}

await optimizePbrNormalMaps();
await optimizeBrandArtwork();
