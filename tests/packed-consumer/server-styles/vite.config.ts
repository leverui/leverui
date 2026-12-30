import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    solid({
      start: { nodeServer: true },
      ssr: true,
      // Let the dev server read the styles that the Lever UI server entry imports.
      css: { devInline: { include: /@leverui\/components/ } },
    }),
  ],
});
