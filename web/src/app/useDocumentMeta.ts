import { useEffect } from 'react';

const SITE = 'AumMondex';

/**
 * Per-route <title> and meta description (SEO + share previews).
 * `noindex`: the app's 404 page is served with HTTP 200 (SPA fallback), so tell search engines not to index it.
 */
export function useDocumentMeta(title: string | null, description?: string, noindex = false) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE}` : SITE;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta); }
    meta.content = description ?? 'รวมเครื่องมือเล็ก ๆ สำหรับชีวิตประจำวัน — ใช้ได้ทันที ไม่ต้องสมัคร';
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (noindex) {
      if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots); }
      robots.content = 'noindex';
    } else robots?.remove();
  }, [title, description, noindex]);
}
