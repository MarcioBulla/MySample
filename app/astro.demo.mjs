import { defineConfig } from 'astro/config';

export default defineConfig({
  srcDir: './demo',
  outDir: './dist-demo',
  build: { assetsPrefix: '/MySample', inlineStylesheets: 'never' },
});
