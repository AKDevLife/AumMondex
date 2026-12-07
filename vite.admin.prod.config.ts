import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Production Admin (Supabase-backed). `npm run admin:prod` (dev, 127.0.0.1:5175) · `npm run build:admin` → dist/admin.
 * Built separately from the public site; NOT deployed anywhere by this repo (deployment needs separate approval).
 */
const core = fileURLToPath(new URL('./src', import.meta.url));

// frame-ancestors / HSTS / X-Content-Type-Options must be set as HTTP headers by the host (not possible via <meta>).
function csp(supabaseUrl: string): Plugin {
  const policy = [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    `connect-src 'self' ${supabaseUrl} ${supabaseUrl.replace('https://', 'wss://')}`,
    "base-uri 'none'", "form-action 'self'", "object-src 'none'",
  ].join('; ');
  return {
    name: 'aummondex-admin-csp', apply: 'build',
    transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    root: 'admin',
    envDir: '..',
    base: './',
    plugins: [react(), csp(env.VITE_SUPABASE_URL ?? '')],
    resolve: { alias: [{ find: /^@core$/, replacement: `${core}/browser.ts` }, { find: /^@core\/(.*)$/, replacement: `${core}/$1` }] },
    server: { host: '127.0.0.1', port: 5175, strictPort: true, open: '/prod.html' },
    build: { outDir: '../dist/admin', emptyOutDir: true, rolldownOptions: {
      input: fileURLToPath(new URL('./admin/prod.html', import.meta.url)),
      // Calculator modules are pure definitions; the `@core` barrel re-exports them, so tell the bundler
      // they have no side effects and can be dropped when Admin does not use them (~80 kB).
      treeshake: { moduleSideEffects: (id: string) => !/[\\/]src[\\/]calculators[\\/]/.test(id) },
      // Vendor chunks keep every file < 500 kB and cache across admin releases.
      output: { codeSplitting: { groups: [
        { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
        { name: 'supabase', test: /node_modules[\\/](@supabase|iceberg-js)[\\/]/ },
      ] } },
    } },
  };
});
