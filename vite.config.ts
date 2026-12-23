import { defineConfig } from 'vite';
import { modelsManifestPlugin } from './vite-plugins/modelsManifest.mjs';

export default defineConfig({
  base: './',
  plugins: [modelsManifestPlugin()],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 1800,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
