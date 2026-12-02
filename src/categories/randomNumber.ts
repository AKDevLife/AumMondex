import type { CategoryDefinition } from '../domain/types.js';

export const randomNumber: CategoryDefinition = {
  id: 'random-number', label: 'สุ่มตัวเลข', icon: '🎲', order: 9, kind: 'tool', toolId: 'number-randomizer',
  description: 'สุ่มตัวเลขแบบปลอดภัยด้วย Web Crypto กำหนดช่วง จำนวน และห้ามซ้ำได้',
  fields: [], filters: [],
  display: { titleField: '', cardFields: [], detailFields: [], compareFields: [] },
};
