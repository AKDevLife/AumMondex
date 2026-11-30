import type { CategoryDefinition } from '../domain/types.js';

export const movie: CategoryDefinition = {
  id: 'movie', label: 'ดูหนังอะไรดี', icon: '🎬', order: 3,
  description: 'เลือกหนังตามแนว อารมณ์ และความยาว ข้อมูลปัจจุบันเป็นตัวอย่างสมมติ',
  fields: [
    { key: 'name', label: 'ชื่อเรื่อง', type: 'string', required: true, max: 160 },
    { key: 'genre', label: 'แนว', type: 'tags', options: ['action', 'comedy', 'drama', 'horror', 'sci-fi', 'animation', 'romance', 'documentary'],
      optionLabels: { action: 'แอ็กชัน', comedy: 'ตลก', drama: 'ดราม่า', horror: 'สยองขวัญ', 'sci-fi': 'ไซไฟ', animation: 'แอนิเมชัน', romance: 'โรแมนติก', documentary: 'สารคดี' } },
    { key: 'mood', label: 'อารมณ์', type: 'tags', options: ['feel-good', 'thrilling', 'thoughtful', 'family'],
      optionLabels: { 'feel-good': 'ฟีลกู้ด', thrilling: 'ลุ้นระทึก', thoughtful: 'ชวนคิด', family: 'ดูกับครอบครัว' } },
    { key: 'language', label: 'ภาษา', type: 'enum', options: ['th', 'en', 'ko', 'ja', 'other'],
      optionLabels: { th: 'ไทย', en: 'อังกฤษ', ko: 'เกาหลี', ja: 'ญี่ปุ่น', other: 'อื่นๆ' } },
    { key: 'rating', label: 'เรตอายุ', type: 'enum', options: ['G', '13+', '15+', '18+'],
      optionLabels: { G: 'ทั่วไป', '13+': '13+', '15+': '15+', '18+': '18+' } },
    { key: 'year', label: 'ปีที่ฉาย', type: 'number', min: 1900, max: 2100, numberFormat: 'plain' },
    { key: 'duration', label: 'ความยาว', type: 'number', min: 1, max: 600, unit: 'นาที' },
    { key: 'description', label: 'เรื่องย่อ', type: 'text', max: 1000 },
  ],
  filters: [
    { id: 'q', label: 'ค้นหาชื่อเรื่อง', kind: 'search', fields: ['name'] },
    { id: 'genre', label: 'แนว', kind: 'multiselect', fields: ['genre'] },
    { id: 'mood', label: 'อารมณ์', kind: 'multiselect', fields: ['mood'] },
    { id: 'language', label: 'ภาษา', kind: 'multiselect', fields: ['language'] },
    { id: 'rating', label: 'เรตอายุ', kind: 'multiselect', fields: ['rating'] },
    { id: 'duration', label: 'ความยาว (นาที)', kind: 'range', fields: ['duration'] },
  ],
  display: {
    titleField: 'name', subtitleField: 'year',
    cardFields: ['genre', 'mood', 'duration', 'rating'],
    detailFields: ['genre', 'mood', 'language', 'rating', 'year', 'duration', 'description'],
    compareFields: ['genre', 'mood', 'language', 'rating', 'year', 'duration'],
    defaultSort: { field: 'name', direction: 'asc' },
  },
};
