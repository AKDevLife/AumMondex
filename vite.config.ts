import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { sitemapPlugin } from './scripts/sitemap-plugin';
import { ocrAssetsPlugin } from './scripts/ocr-assets-plugin';

const core = fileURLToPath(new URL('./src', import.meta.url));

export default defineConfig({
  root: 'web',
  envDir: '..',
  base: '/',
  plugins: [react(), sitemapPlugin(), ocrAssetsPlugin()],
  resolve: { alias: [{ find: /^@core$/, replacement: `${core}/browser.ts` }, { find: /^@core\/(.*)$/, replacement: `${core}/$1` }] },
  build: { outDir: '../dist/web', emptyOutDir: true },
  test: { root: '.', include: ['tests/**/*.test.ts', 'web/**/*.test.{ts,tsx}', 'admin/**/*.test.{ts,tsx}'] },
});
