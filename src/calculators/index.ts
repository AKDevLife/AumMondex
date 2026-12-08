import { datetimeCalculators } from './datetime.js';
import { everydayCalculators } from './everyday.js';
import { financeCalculators } from './finance.js';
import { fitnessTools, healthCalculators } from './health.js';
import type { CalcGroup, CalculatorSpec } from './types.js';
import { unitCalculators } from './units.js';

export * from './types.js';
export { isShown, MODE_KEY, withModes } from './modes.js';
export { shareUrl, valuesFromUrl } from './share.js';
export { roundToTotal, splitItemized, type BillInput, type BillItem, type BillResult, type PersonShare } from './billSplit.js';
import { taxTools, unitPrice } from './thaiTax.js';
import { thaiTextCalculators } from './thaiText.js';
import { fuelCost, installmentVsCash, workPay } from './daily.js';
import { timeBetween } from './datetime.js';
import { withModes } from './modes.js';
export { bahtText, readThaiInteger, toArabicDigits, toThaiDigits, thaiTextCalculators } from './thaiText.js';
export { PIT_BRACKETS, progressiveTax } from './thaiTax.js';
export { evaluateExpression } from './expression.js';
export { changeBreakdown } from './everyday.js';
export { fvAnnuity, loanPayment } from './finance.js';
export { parseDate, ymd } from './datetime.js';
export { convertLinear, convertTemperature } from './units.js';
export { num, fmt, round } from './util.js';
export { bmiClass, bmrMifflin, buildRoutine, healthCalculators, fitnessTools, HEALTH_DISCLAIMER } from './health.js';

const timeTools = withModes({ id: 'calc-time-between', group: 'datetime', label: 'ระยะเวลาและค่า OT', icon: '🕒',
  description: 'ชั่วโมงและนาทีระหว่างสองเวลา หรือคิดชั่วโมงทำงาน OT และค่าแรงจากเวลาเข้า-ออก' }, 'ต้องการคำนวณ', [
  { value: 'duration', label: 'ระยะเวลาระหว่างเวลา', spec: timeBetween },
  { value: 'pay', label: 'ชั่วโมงทำงานและค่า OT', spec: workPay },
]);

/** Every spec-driven calculator (the basic keypad calculator is a separate tool). */
export const calculators: readonly CalculatorSpec[] = [...everydayCalculators, unitPrice, fuelCost, ...financeCalculators, taxTools, installmentVsCash, ...datetimeCalculators.map((c) => (c === timeBetween ? timeTools : c)), ...unitCalculators, ...healthCalculators, ...fitnessTools, ...thaiTextCalculators];
/** Also resolves the old id of a calculator merged into another (returns the original spec). */
export const findCalculator = (id: string): CalculatorSpec | undefined => calculators.find((c) => c.id === id) ?? calculators.find((c) => c.variants?.[id])?.variants?.[id];

export const CALC_GROUPS: Record<Exclude<CalcGroup, 'health' | 'text'>, { label: string; icon: string; description: string }> = {
  everyday: { label: 'คำนวณทั่วไป', icon: '🧮', description: 'เครื่องคิดเลข เปอร์เซ็นต์ ส่วนลด VAT หารบิล เงินทอน ราคาต่อหน่วย ค่าน้ำมัน' },
  finance: { label: 'การเงิน', icon: '💰', description: 'ดอกเบี้ย เงินออม ค่างวดผ่อน ผ่อน 0% หรือจ่ายสด ภาษี ค่า OT ผลตอบแทนการลงทุน' },
  datetime: { label: 'วันและเวลา', icon: '📅', description: 'อายุ จำนวนวัน นับถอยหลัง ระยะเวลา วันครบกำหนด' },
  units: { label: 'แปลงหน่วย', icon: '📐', description: 'ความยาว น้ำหนัก อุณหภูมิ ปริมาตร ความเร็ว พื้นที่ เวลา' },
};
