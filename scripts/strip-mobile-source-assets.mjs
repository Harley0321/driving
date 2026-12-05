import {rm, stat} from 'node:fs/promises';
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

for (const asset of generatedAssets) {
  const path = join(distRoot, asset);
  const info = await stat(path).catch(() => null);
  if (!info?.isFile() || info.size <= 0) {
    throw new Error('Required optimized mobile asset was not generated: ' + asset);
  }
}

let removedBytes = 0;
for (const asset of sourceOnlyAssets) {
  const path = join(distRoot, asset);
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) continue;
  await rm(path);
  removedBytes += info.size;
  console.log('Excluded source-only artwork from APK: ' + asset + ' (' + info.size + ' bytes)');
}

console.log('Removed ' + removedBytes + ' bytes of duplicate build-source artwork from the production bundle.');
