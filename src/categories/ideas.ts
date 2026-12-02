import type { CategoryDefinition } from '../domain/types.js';

/** Shared option sets for all idea/activity categories (spec 1.3). */
export const BUDGET = { options: ['free', 'lt100', '100-300', '300-500', 'gt500'], labels: { free: 'ฟรี', lt100: 'ต่ำกว่า 100 บาท', '100-300': '100–300 บาท', '300-500': '300–500 บาท', gt500: 'มากกว่า 500 บาท' } } as const;
export const DURATION = { options: ['lt15', '15-30', '30-60', '1-3h', 'gt3h'], labels: { lt15: 'ต่ำกว่า 15 นาที', '15-30': '15–30 นาที', '30-60': '30–60 นาที', '1-3h': '1–3 ชั่วโมง', gt3h: 'มากกว่า 3 ชั่วโมง' } } as const;
export const PEOPLE = { options: ['1', '2', '3-5', '6+'], labels: { '1': '1 คน', '2': '2 คน', '3-5': '3–5 คน', '6+': '6 คนขึ้นไป' } } as const;

export const ideasSection: CategoryDefinition = {
  id: 'ideas', label: 'ไอเดียและกิจกรรม', icon: '💡', order: 1, kind: 'section',
  description: 'สุ่มไอเดียและกิจกรรมทำได้ทุกวัน คนเดียว กับเพื่อน คู่รัก หรือครอบครัว',
  fields: [], filters: [], display: { titleField: '', cardFields: [], detailFields: [], compareFields: [] },
};

function ideaCategory(o: { id: string; label: string; icon: string; order: number; description: string; topics: Record<string, string> }): CategoryDefinition {
  return {
    id: o.id, label: o.label, icon: o.icon, order: o.order, parent: 'ideas', description: o.description,
    fields: [
      { key: 'name', label: 'กิจกรรม', type: 'string', required: true, max: 120 },
      { key: 'summary', label: 'รายละเอียด', type: 'text', required: true, max: 500 },
      { key: 'steps', label: 'วิธีเริ่มต้น', type: 'text', max: 800 },
      { key: 'equipment', label: 'สิ่งที่ต้องเตรียม', type: 'tags' },
      { key: 'topic', label: 'ประเภท', type: 'tags', required: true, options: Object.keys(o.topics), optionLabels: o.topics },
      { key: 'budget', label: 'งบประมาณ', type: 'enum', required: true, options: [...BUDGET.options], optionLabels: BUDGET.labels },
      { key: 'duration', label: 'เวลาที่ใช้', type: 'enum', required: true, options: [...DURATION.options], optionLabels: DURATION.labels },
      { key: 'people', label: 'จำนวนคน', type: 'tags', required: true, options: [...PEOPLE.options], optionLabels: PEOPLE.labels },
    ],
    filters: [
      { id: 'q', label: 'ค้นหา', kind: 'search', fields: ['name', 'summary'] },
      { id: 'topic', label: 'ประเภท', kind: 'multiselect', fields: ['topic'] },
      { id: 'budget', label: 'งบประมาณ', kind: 'multiselect', fields: ['budget'] },
      { id: 'duration', label: 'เวลาที่มี', kind: 'multiselect', fields: ['duration'] },
      { id: 'people', label: 'จำนวนคน', kind: 'multiselect', fields: ['people'] },
    ],
    display: {
      titleField: 'name',
      cardFields: ['summary', 'duration', 'budget', 'people'],
      detailFields: ['summary', 'steps', 'equipment', 'duration', 'budget', 'people', 'topic'],
      compareFields: [], // ideas are picked, not compared
      defaultSort: { field: 'name', direction: 'asc' },
    },
  };
}

export const ideasDaily = ideaCategory({
  id: 'ideas-daily', label: 'วันนี้ทำอะไรดี', icon: '☀️', order: 1,
  description: 'กิจกรรมประจำวัน ยามว่าง วันหยุด อยู่บ้าน หรือออกไปข้างนอก',
  topics: { today: 'วันนี้ทำอะไรดี', free: 'ยามว่าง', holiday: 'วันหยุด', home: 'อยู่บ้าน', outside: 'ออกไปข้างนอก' },
});
export const ideasSocial = ideaCategory({
  id: 'ideas-social', label: 'กิจกรรมกับคนอื่น', icon: '🫶', order: 2,
  description: 'กิจกรรมกับเพื่อน คู่รัก ครอบครัว กลุ่ม และเกมละลายพฤติกรรม',
  topics: { friends: 'กับเพื่อน', couple: 'คู่รัก', family: 'ครอบครัว', group: 'กลุ่ม', icebreaker: 'ละลายพฤติกรรม' },
});
export const ideasCreative = ideaCategory({
  id: 'ideas-creative', label: 'ไอเดียสร้างสรรค์', icon: '🎨', order: 3,
  description: 'ไอเดียสร้างสรรค์ งานอดิเรก คอนเทนต์ โปรเจกต์ส่วนตัว และพัฒนาตัวเอง',
  topics: { creative: 'สร้างสรรค์', hobby: 'งานอดิเรก', content: 'สร้างคอนเทนต์', project: 'โปรเจกต์ส่วนตัว', growth: 'พัฒนาตัวเอง' },
});
export const ideasChallenge = ideaCategory({
  id: 'ideas-challenge', label: 'ชาเลนจ์', icon: '🏁', order: 4,
  description: 'Daily Challenge, 7-Day Challenge และกิจกรรมท้าทายตัวเอง',
  topics: { daily: 'Daily Challenge', week: '7-Day Challenge', self: 'ท้าทายตัวเอง', think: 'ฝึกความคิดสร้างสรรค์' },
});

export const ideaCategories = [ideasSection, ideasDaily, ideasSocial, ideasCreative, ideasChallenge];
