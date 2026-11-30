import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { CategoryFileRepository } from './src/index.js';
import { createAppRegistry } from './src/categories/index.js';
import { createAdminApi } from './admin/server/api.js';
import { adminApiPlugin } from './admin/server/plugin.js';

/**
 * LOCAL ADMIN ONLY — `npm run admin`. Binds to 127.0.0.1; no build/preview target exists for admin.
 * Writes directly to data/<categoryId>.json through the shared repository + validation.
 */
const PORT = 5174;
const core = fileURLToPath(new URL('./src', import.meta.url));
// AUMMONDEX_DATA_DIR lets tests run against a copy of the data.
const dataDir = process.env.AUMMONDEX_DATA_DIR ?? fileURLToPath(new URL('./data', import.meta.url));
const registry = createAppRegistry();
const api = createAdminApi(registry, new CategoryFileRepository(registry, dataDir));

export default defineConfig({
  root: 'admin',
  plugins: [react(), adminApiPlugin(api, PORT)],
  resolve: { alias: [{ find: /^@core$/, replacement: `${core}/browser.ts` }, { find: /^@core\/(.*)$/, replacement: `${core}/$1` }] },
  server: { host: '127.0.0.1', port: PORT, strictPort: true, cors: false, watch: { ignored: [`${dataDir}/**`] } },
  preview: { host: '127.0.0.1', port: PORT },
});
