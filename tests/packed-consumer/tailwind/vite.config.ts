import solid from '@solidjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const vendorChunkMode = 'vendor-chunk';

/** Build the page as one chunk, or with every package in a separate vendor chunk. */
export default defineConfig(({ mode }) => ({
  plugins: [solid(), tailwindcss()],
  build: {
    // The preview server runs in the folder above and serves its `dist`.
    outDir: '../dist',
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting:
          mode === vendorChunkMode ? { groups: [{ name: 'vendor', test: /node_modules/ }] } : true,
      },
    },
  },
}));
