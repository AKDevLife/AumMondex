import { parseReceipt, type ParsedItem } from '@core';

/** OCR a receipt image on-device (tesseract.js, self-hosted under /ocr/). Loaded only when used. */
export async function readReceipt(file: Blob, onProgress?: (pct: number) => void): Promise<ParsedItem[]> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(['tha', 'eng'], 1, {
    workerPath: '/ocr/worker.min.js', corePath: '/ocr/', langPath: '/ocr/', workerBlobURL: false,
    logger: (m) => { if (m.status === 'recognizing text') onProgress?.(Math.round(m.progress * 100)); },
  });
  try {
    const { data } = await worker.recognize(file);
    return parseReceipt(data.text);
  } finally {
    await worker.terminate();
  }
}
