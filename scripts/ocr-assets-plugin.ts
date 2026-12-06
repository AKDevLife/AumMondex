// Self-hosts tesseract.js worker/core/language data under /ocr/ (strict CSP: no CDN).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const nm = (p: string) => fileURLToPath(new URL(`../node_modules/${p}`, import.meta.url));
const files: Record<string, string> = {
  'worker.min.js': nm('tesseract.js/dist/worker.min.js'),
  'tha.traineddata.gz': nm('@tesseract.js-data/tha/4.0.0_best_int/tha.traineddata.gz'),
  'eng.traineddata.gz': nm('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'),
  ...Object.fromEntries(['', '-simd', '-relaxedsimd'].map((v) => [`tesseract-core${v}-lstm.wasm.js`, nm(`tesseract.js-core/tesseract-core${v}-lstm.wasm.js`)])),
};

export function ocrAssetsPlugin(): Plugin {
  return {
    name: 'ocr-assets',
    configureServer(server) {
      server.middlewares.use('/ocr/', (req, res, next) => {
        const f = files[(req.url ?? '').replace(/^\//, '').split('?')[0] ?? ''];
        if (!f) return next();
        res.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        res.end(readFileSync(f));
      });
    },
    generateBundle() {
      for (const [name, f] of Object.entries(files)) this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: readFileSync(f) });
    },
  };
}
