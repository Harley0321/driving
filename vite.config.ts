import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    conditions: ['module', 'browser', 'production'],
  },
  optimizeDeps: {
    exclude: ['xrblocks'],
    include: [
      'three',
      'three/addons/environments/RoomEnvironment.js',
      'three/addons/utils/BufferGeometryUtils.js',
      'three/addons/loaders/SVGLoader.js',
      'three/addons/postprocessing/Pass.js',
      'three/addons/postprocessing/EffectComposer.js',
      'three/addons/postprocessing/RenderPass.js',
      'three/addons/postprocessing/UnrealBloomPass.js',
      'three/addons/postprocessing/OutputPass.js',
      'three/addons/webxr/XREstimatedLight.js',
      'd3',
      '@pmndrs/uikit',
      '@preact/signals-core',
      'lit',
    ],
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
