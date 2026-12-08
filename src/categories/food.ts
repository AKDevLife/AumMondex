import type { CategoryDefinition } from '../domain/types.js';

export const food: CategoryDefinition = {
  id: 'food', label: 'สุ่มเมนูอาหาร', icon: '🍜', order: 2, parent: 'random',
  description: 'คิดไม่ออกว่าจะกินอะไร กรองตามมื้อ ความเผ็ด และงบ แล้วให้ระบบช่วยเลือก',
  fields: [
    { key: 'name', label: 'เมนู', type: 'string', required: true, max: 120 },
    { key: 'cuisine', label: 'ประเภทอาหาร', type: 'enum', options: ['thai', 'japanese', 'korean', 'chinese', 'western', 'isan'],
      optionLabels: { thai: 'ไทย', japanese: 'ญี่ปุ่น', korean: 'เกาหลี', chinese: 'จีน', western: 'ตะวันตก', isan: 'อีสาน' } },
    { key: 'meal', label: 'มื้อ', type: 'tags', options: ['breakfast', 'lunch', 'dinner', 'late-night'],
      optionLabels: { breakfast: 'เช้า', lunch: 'กลางวัน', dinner: 'เย็น', 'late-night': 'มื้อดึก' } },
    { key: 'spice', label: 'ความเผ็ด', type: 'enum', options: ['none', 'mild', 'hot'],
      optionLabels: { none: 'ไม่เผ็ด', mild: 'เผ็ดน้อย', hot: 'เผ็ดมาก' } },
    { key: 'budget', label: 'งบ', type: 'enum', options: ['budget', 'mid', 'premium'],
      optionLabels: { budget: 'ประหยัด', mid: 'กลาง', premium: 'พรีเมียม' } },
    { key: 'diet', label: 'ข้อจำกัดอาหาร', type: 'tags', options: ['vegetarian', 'no-pork', 'seafood'],
      optionLabels: { vegetarian: 'มังสวิรัติ', 'no-pork': 'ไม่มีหมู', seafood: 'มีอาหารทะเล' } },
    { key: 'vegetarian', label: 'มังสวิรัติ', type: 'boolean' },
    { key: 'description', label: 'รายละเอียด', type: 'text', max: 500 },
  ],
  filters: [
    { id: 'q', label: 'ค้นหาเมนู', kind: 'search', fields: ['name'] },
    { id: 'cuisine', label: 'ประเภทอาหาร', kind: 'multiselect', fields: ['cuisine'] },
    { id: 'meal', label: 'มื้อ', kind: 'multiselect', fields: ['meal'] },
    { id: 'spice', label: 'ความเผ็ด', kind: 'multiselect', fields: ['spice'] },
    { id: 'budget', label: 'งบ', kind: 'select', fields: ['budget'] },
    { id: 'vegetarian', label: 'เฉพาะมังสวิรัติ', kind: 'boolean', fields: ['vegetarian'] },
  ],
  display: {
    titleField: 'name', subtitleField: 'cuisine',
    cardFields: ['meal', 'spice', 'budget', 'diet'],
    detailFields: ['cuisine', 'meal', 'spice', 'budget', 'diet', 'description'],
    compareFields: ['cuisine', 'meal', 'spice', 'budget', 'diet', 'vegetarian'],
    defaultSort: { field: 'name', direction: 'asc' },
  },
};
