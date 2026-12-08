import { createElement, lazy, type ComponentType } from 'react';
import { findCalculator } from '@core';

/** Each tool module is its own chunk, downloaded only when that tool is opened (rendered inside <Suspense>). */
const from = <M,>(load: () => Promise<M>, name: keyof M) => lazy(async () => ({ default: (await load())[name] as ComponentType }));
const time = () => import('./TimeTools'), rand = () => import('./RandomTools'), text = () => import('./TextTools');
const Tabbed = lazy(async () => ({ default: (await import('./Tabbed')).Tabbed }));
const tabbed = (label: string, tabs: { id: string; label: string; C: ComponentType }[]): ComponentType => () => createElement(Tabbed, { label, tabs });
const CalculatorView = lazy(async () => ({ default: (await import('../calculators/CalculatorView')).CalculatorView }));

/** Extension point: tool categories (kind: 'tool') resolve their UI by `toolId`. */
const tools: Readonly<Record<string, ComponentType>> = {
  randomizer: tabbed('ประเภทการสุ่ม', [
    { id: 'number', label: '#️⃣ ตัวเลข', C: from(() => import('./NumberRandomizer'), 'NumberRandomizer') },
    { id: 'list', label: '👥 รายชื่อ / ทีม', C: from(rand, 'ListPicker') },
    { id: 'wheel', label: '🎡 วงล้อ', C: from(rand, 'Wheel') },
    { id: 'dice', label: '🎲 ลูกเต๋า', C: from(rand, 'Dice') },
    { id: 'coin', label: '💰 เหรียญ', C: from(rand, 'CoinFlip') },
  ]),
  'basic-calculator': from(() => import('../calculators/BasicCalculator'), 'BasicCalculator'),
  'timers': tabbed('ประเภทตัวจับเวลา', [
    { id: 'stopwatch', label: '⏱️ จับเวลา', C: from(time, 'Stopwatch') },
    { id: 'countdown', label: '⏳ นับถอยหลัง', C: from(time, 'Countdown') },
    { id: 'focus', label: '🍅 Pomodoro', C: from(time, 'FocusTimer') },
  ]),
  'timezone-converter': from(time, 'TimeZoneConverter'),
  'score-counter': from(() => import('./ScoreCounter'), 'ScoreCounter'),
  'password-generator': from(text, 'PasswordGenerator'),
  'qr-generator': from(text, 'QrGenerator'),
  'text-counter': from(text, 'TextCounter'),
  'bill-split': from(() => import('../calculators/BillSplit'), 'BillSplit'),
};

// Stable component per calculator id (a new component each render would reset the user's inputs).
const calcCache = new Map<string, ComponentType>();

/** `calc:<specId>` → generic CalculatorView for that spec; otherwise a named tool component. */
export function resolveTool(toolId: string | undefined): ComponentType | undefined {
  if (!toolId) return undefined;
  if (toolId.startsWith('calc:')) {
    const id = toolId.slice(5);
    const spec = findCalculator(id);
    if (!spec) return undefined;
    if (!calcCache.has(id)) calcCache.set(id, () => createElement(CalculatorView, { spec }));
    return calcCache.get(id);
  }
  return tools[toolId];
}
