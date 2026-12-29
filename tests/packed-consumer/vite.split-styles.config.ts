import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  plugins: [solid()],
  build: {
    // Keep the package's CSS text as shipped, so computed values compare exactly.
    cssMinify: false,
    rollupOptions: {
      input: fileURLToPath(new URL('./split-styles.html', import.meta.url)),
    },
  },
});
