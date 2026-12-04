import {cp, mkdir, readdir, rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {basename, dirname, extname, join, relative, resolve} from 'node:path';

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

const models = await findModels(modelRoot);
if (models.length === 0) {
  console.log(
    'Mobile asset optimization: no authored GLB/GLTF files found. ' +
      'Current vehicles and track scenery are procedural, so there is nothing to Draco/KTX2-convert.'
  );
  process.exit(0);
}

await mkdir(modelRoot, {recursive: true});
await mkdir(outputDraco, {recursive: true});
await mkdir(outputBasis, {recursive: true});

for (const source of models) {
  const output = source.replace(/\.(glb|gltf)$/i, '.mobile.glb');
  const temp = join(
    tmpdir(),
    `clutchcraft-${basename(source).replace(/[^a-z0-9._-]/gi, '_')}.draco.glb`
  );
  try {
    console.log(`Optimizing ${relative(root, source)}`);
    runGltfTransform(['draco', source, temp, '--method', 'edgebreaker']);
    runGltfTransform(['etc1s', temp, output, '--quality', '220']);
    console.log(`  -> ${relative(root, output)}`);
  } finally {
    await rm(temp, {force: true});
  }
}

// DRACOLoader.setDecoderPath('/draco/') expects the decoder files directly
// inside public/draco/, not nested under the source package's "gltf" folder.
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
console.log(`Optimized ${models.length} model(s) with Draco geometry and KTX2/Basis ETC1S textures.`);
