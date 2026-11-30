import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    conditions: ['module', 'browser', 'production'],
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
