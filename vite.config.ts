import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const edition = process.env.VITE_ATLAS_EDITION === 'local' ? 'local' : 'public';
const publicSnapshot = path.resolve(__dirname, 'data/public/atlas.public.json');
const localSnapshot = path.resolve(__dirname, 'data/private/atlas.local.json');

const resolvedSnapshot =
  edition === 'local' && fs.existsSync(localSnapshot)
    ? localSnapshot
    : publicSnapshot;

export default defineConfig({
  base: edition === 'local' ? './' : '/Yantra-Care-Atlas/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@atlas-snapshot': resolvedSnapshot,
      'web-worker': path.resolve(__dirname, 'src/lib/webWorkerShim.ts'),
    },
  },
  define: {
    __ATLAS_EDITION__: JSON.stringify(edition),
  },
  build: {
    outDir: edition === 'local' ? 'dist-local' : 'dist',
    sourcemap: edition === 'local',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          reactflow: ['@xyflow/react', 'elkjs'],
          mermaid: ['mermaid'],
          motion: ['framer-motion'],
        },
      },
    },
  },
});
