import { createElement, lazy, type ComponentType } from 'react';
import { findCalculator } from '@core';

/** Each tool module is its own chunk, downloaded only when that tool is opened (rendered inside <Suspense>). */
const from = <M,>(load: () => Promise<M>, name: keyof M) => lazy(async () => ({ default: (await load())[name] as ComponentType }));
const time = () => import('./TimeTools'), rand = () => import('./RandomTools'), text = () => import('./TextTools');
const CalculatorView = lazy(async () => ({ default: (await import('../calculators/CalculatorView')).CalculatorView }));

/** Extension point: tool categories (kind: 'tool') resolve their UI by `toolId`. */
const tools: Readonly<Record<string, ComponentType>> = {
  'number-randomizer': from(() => import('./NumberRandomizer'), 'NumberRandomizer'),
  'basic-calculator': from(() => import('../calculators/BasicCalculator'), 'BasicCalculator'),
  countdown: from(time, 'Countdown'),
  stopwatch: from(time, 'Stopwatch'),
  'focus-timer': from(time, 'FocusTimer'),
  'timezone-converter': from(time, 'TimeZoneConverter'),
  dice: from(rand, 'Dice'),
  coin: from(rand, 'CoinFlip'),
  'list-picker': from(rand, 'ListPicker'),
  wheel: from(rand, 'Wheel'),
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
