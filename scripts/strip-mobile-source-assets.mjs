import {readFile, readdir, rm, stat} from 'node:fs/promises';
import {join, resolve} from 'node:path';

const distRoot = resolve(process.argv[2] || 'dist');
const generatedAssets = [
  'assets/brand/clutchcraft-social.jpg',
  'assets/brand/clutchcraft-icon.png',
];
const sourceOnlyAssets = [
  // Original master artwork is used only to generate the smaller production variants.
  'assets/aistudio/image_fd1cff11.png',
];

async function findSourceReferences(directory, sourceName) {
  const entries = await readdir(directory, {withFileTypes: true});
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await findSourceReferences(path, sourceName);
      if (nested) return nested;
    } else if (/\.(html|js|mjs|css|json|webmanifest)$/i.test(entry.name)) {
      const content = await readFile(path, 'utf8');
      if (content.includes(sourceName)) return path;
    }
  }
  return null;
}

for (const asset of generatedAssets) {
  const path = join(distRoot, asset);
  const info = await stat(path).catch(() => null);
  if (!info?.isFile() || info.size <= 0) {
    throw new Error('Required optimized mobile asset was not generated: ' + asset);
  }
}

let removedBytes = 0;
for (const asset of sourceOnlyAssets) {
  const filename = asset.split('/').pop();
  const reference = await findSourceReferences(distRoot, filename);
  if (reference) {
    throw new Error('Refusing to strip source artwork still referenced by production bundle: ' + reference);
  }

  const path = join(distRoot, asset);
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) continue;
  await rm(path);
  removedBytes += info.size;
  console.log('Excluded source-only artwork from APK: ' + asset + ' (' + info.size + ' bytes)');
}

console.log('Removed ' + removedBytes + ' bytes of duplicate build-source artwork from the production bundle.');
