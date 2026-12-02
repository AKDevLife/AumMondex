import type { CategoryDefinition } from '../domain/types.js';

export const badminton: CategoryDefinition = {
  id: 'badminton', label: 'ไม้แบดมินตัน', icon: '🏸', order: 1,
  description: 'เทียบสเปกไม้แบดตามน้ำหนัก บาลานซ์ ความแข็ง และสไตล์การเล่น',
  fields: [
    { key: 'name', label: 'รุ่น', type: 'string', required: true, max: 120 },
    { key: 'brand', label: 'แบรนด์', type: 'string', max: 60 },
    { key: 'weight', label: 'น้ำหนัก', type: 'enum', options: ['2U', '3U', '4U', '5U'],
      optionLabels: { '2U': '2U (90–94 g)', '3U': '3U (85–89 g)', '4U': '4U (80–84 g)', '5U': '5U (75–79 g)' } },
    { key: 'balance', label: 'บาลานซ์', type: 'enum', options: ['head-heavy', 'even', 'head-light'],
      optionLabels: { 'head-heavy': 'หัวหนัก', even: 'สมดุล', 'head-light': 'หัวเบา' } },
    { key: 'flex', label: 'ความแข็งก้าน', type: 'enum', options: ['stiff', 'medium', 'flexible'],
      optionLabels: { stiff: 'แข็ง', medium: 'กลาง', flexible: 'อ่อน' } },
    { key: 'level', label: 'ระดับผู้เล่น', type: 'enum', options: ['beginner', 'intermediate', 'advanced'],
      optionLabels: { beginner: 'มือใหม่', intermediate: 'ระดับกลาง', advanced: 'ระดับสูง' } },
    { key: 'playStyle', label: 'สไตล์การเล่น', type: 'tags', options: ['attack', 'defense', 'control', 'all-round'],
      optionLabels: { attack: 'บุก', defense: 'รับ', control: 'คุมเกม', 'all-round': 'รอบด้าน' } },
    { key: 'maxTension', label: 'แรงตึงเอ็นสูงสุด', type: 'number', min: 10, max: 40, unit: 'lbs' },
    { key: 'price', label: 'ราคาโดยประมาณ', type: 'number', min: 0, unit: 'บาท', compareBetter: { better: 'lower', label: 'ถูกที่สุด' } },
    { key: 'description', label: 'รายละเอียด', type: 'text', max: 1000 },
  ],
  filters: [
    { id: 'q', label: 'ค้นหา', kind: 'search', fields: ['name', 'brand'] },
    { id: 'level', label: 'ระดับผู้เล่น', kind: 'multiselect', fields: ['level'] },
    { id: 'weight', label: 'น้ำหนัก', kind: 'multiselect', fields: ['weight'] },
    { id: 'balance', label: 'บาลานซ์', kind: 'multiselect', fields: ['balance'] },
    { id: 'flex', label: 'ความแข็งก้าน', kind: 'multiselect', fields: ['flex'] },
    { id: 'playStyle', label: 'สไตล์การเล่น', kind: 'multiselect', fields: ['playStyle'] },
    { id: 'price', label: 'ราคา (บาท)', kind: 'range', fields: ['price'] },
  ],
  display: {
    titleField: 'name', subtitleField: 'brand',
    cardFields: ['weight', 'balance', 'flex', 'level', 'playStyle', 'price'],
    detailFields: ['weight', 'balance', 'flex', 'level', 'playStyle', 'maxTension', 'price', 'description'],
    compareFields: ['brand', 'weight', 'balance', 'flex', 'level', 'playStyle', 'maxTension', 'price'],
    defaultSort: { field: 'name', direction: 'asc' },
  },
};
