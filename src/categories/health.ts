import { fitnessTools, healthCalculators } from '../calculators/index.js';
import type { CategoryDefinition } from '../domain/types.js';
import { section, tool } from './calculators.js';

export const LEVEL = { options: ['beginner', 'intermediate', 'advanced'], labels: { beginner: 'เริ่มต้น', intermediate: 'ปานกลาง', advanced: 'สูง' } } as const;
export const GEAR = { options: ['none', 'equipment'], labels: { none: 'ไม่ใช้อุปกรณ์', equipment: 'ใช้อุปกรณ์' } } as const;
export const PLACE = { options: ['home', 'outside'], labels: { home: 'ในบ้าน', outside: 'นอกบ้าน' } } as const;
export const MINUTES = { options: ['5', '10', '15', '30', '45'], labels: { '5': '5 นาที', '10': '10 นาที', '15': '15 นาที', '30': '30 นาที', '45': '45 นาที' } } as const;

function fitnessCategory(o: { id: string; label: string; icon: string; order: number; description: string; topics: Record<string, string> }): CategoryDefinition {
  return {
    id: o.id, label: o.label, icon: o.icon, order: o.order, parent: 'health', description: o.description,
    fields: [
      { key: 'name', label: 'กิจกรรม', type: 'string', required: true, max: 120 },
      { key: 'summary', label: 'คำอธิบาย', type: 'text', required: true, max: 500 },
      { key: 'steps', label: 'วิธีปฏิบัติ', type: 'text', required: true, max: 1000 },
      { key: 'caution', label: 'ข้อควรระวัง', type: 'text', required: true, max: 500 },
      { key: 'equipment', label: 'อุปกรณ์ที่ต้องใช้', type: 'tags' },
      { key: 'topic', label: 'ประเภท', type: 'tags', required: true, options: Object.keys(o.topics), optionLabels: o.topics },
      { key: 'level', label: 'ระดับ', type: 'enum', required: true, options: [...LEVEL.options], optionLabels: LEVEL.labels },
      { key: 'gear', label: 'อุปกรณ์', type: 'enum', required: true, options: [...GEAR.options], optionLabels: GEAR.labels },
      { key: 'place', label: 'สถานที่', type: 'tags', required: true, options: [...PLACE.options], optionLabels: PLACE.labels },
      { key: 'duration', label: 'ระยะเวลา', type: 'enum', required: true, options: [...MINUTES.options], optionLabels: MINUTES.labels },
    ],
    filters: [
      { id: 'q', label: 'ค้นหา', kind: 'search', fields: ['name', 'summary'] },
      { id: 'topic', label: 'ประเภท', kind: 'multiselect', fields: ['topic'] },
      { id: 'level', label: 'ระดับ', kind: 'multiselect', fields: ['level'] },
      { id: 'gear', label: 'อุปกรณ์', kind: 'multiselect', fields: ['gear'] },
      { id: 'place', label: 'สถานที่', kind: 'multiselect', fields: ['place'] },
      { id: 'duration', label: 'ระยะเวลา', kind: 'multiselect', fields: ['duration'] },
    ],
    display: {
      titleField: 'name',
      cardFields: ['summary', 'duration', 'level', 'place'],
      detailFields: ['summary', 'steps', 'duration', 'level', 'equipment', 'place', 'caution', 'topic'],
      compareFields: [],
      defaultSort: { field: 'name', direction: 'asc' },
    },
  };
}

export const fitnessActivities = fitnessCategory({
  id: 'fitness-activities', label: 'สุ่มกิจกรรมออกกำลังกาย', icon: '🤸', order: 2,
  description: 'กิจกรรมออกกำลังกาย Walking Challenge, Daily Exercise Challenge และ Stretching Routine',
  topics: { exercise: 'กิจกรรมออกกำลังกาย', walking: 'Walking Challenge', challenge: 'Daily Exercise Challenge', stretch: 'ยืดเหยียด' },
});
export const fitnessMoves = fitnessCategory({
  id: 'fitness-moves', label: 'สุ่มท่าออกกำลังกาย', icon: '💪', order: 3,
  description: 'ท่าออกกำลังกายพร้อมวิธีทำและข้อควรระวัง แยกตามระดับและอุปกรณ์',
  topics: { lower: 'ขา/ก้น', upper: 'แขน/อก/หลัง', core: 'แกนกลาง', cardio: 'คาร์ดิโอ', mobility: 'ยืดเหยียด/การเคลื่อนไหว' },
});

/** Health section → calculators group (generated from specs) + fitness catalogs + routine tool. */
export const healthCategories: CategoryDefinition[] = [
  section('health', 'สุขภาพและกิจกรรม', '🩺', 'เครื่องมือประเมินสุขภาพเบื้องต้นและไอเดียออกกำลังกาย — ข้อมูลเพื่อการศึกษา ไม่ใช่คำแนะนำทางการแพทย์', 4),
  section('health-calc', 'คำนวณสุขภาพ', '📊', 'BMI, BMR, TDEE, น้ำต่อวัน, น้ำหนักที่เหมาะสม, โซนหัวใจ, แคลอรี และก้าวเดิน', 1, 'health'),
  ...healthCalculators.map((c, i) => tool(c.id, c.label, c.icon, c.description, i + 1, 'health-calc', `calc:${c.id}`)),
  fitnessActivities,
  fitnessMoves,
  ...fitnessTools.map((c, i) => tool(c.id, c.label, c.icon, c.description, 4 + i, 'health', `calc:${c.id}`)),
];
