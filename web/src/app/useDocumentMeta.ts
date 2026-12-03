import { useEffect } from 'react';

const SITE = 'AumMondex';

/** Per-route <title> and meta description (SEO + share previews). */
export function useDocumentMeta(title: string | null, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE}` : SITE;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta); }
    meta.content = description ?? 'รวมเครื่องมือเล็ก ๆ สำหรับชีวิตประจำวัน — ใช้ได้ทันที ไม่ต้องสมัคร';
  }, [title, description]);
}
