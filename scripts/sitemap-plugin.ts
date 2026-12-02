import type { Plugin } from 'vite';
import { appCategories } from '../src/categories/index';

/** Emits sitemap.xml + robots.txt at build time from the Category Registry (every page is a route). */
export function sitemapPlugin(site = process.env.SITE_URL ?? 'https://aum-mon-dex.vercel.app'): Plugin {
  return {
    name: 'aummondex-sitemap',
    apply: 'build',
    generateBundle() {
      const urls = ['', ...appCategories.map((c) => c.id)].map((p) => `  <url><loc>${site}/${p}</loc></url>`).join('\n');
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n` });
    },
  };
}
