# Mobile-ready 3D model assets

Place source `.glb` or `.gltf` files in this folder. The production build runs
`npm run optimize:assets`, which writes a sibling `.mobile.glb` file for each
source using Draco mesh compression and KTX2/Basis ETC1S textures.

The optimized model loader is exported from
`src/world/compressedModelLoader.ts`. Pass the active Three.js WebGL renderer
to `createCompressedModelLoader(renderer)`, then load the generated
`.mobile.glb` file with the returned `loader`. Dispose the shared loader when
the owning scene is torn down.

The project currently builds its vehicle and track geometry procedurally; it
does not ship authored GLB/GLTF models yet. The build therefore skips conversion
until imported model files are added. Keep original source models in this folder
and do not overwrite them with generated mobile variants.
