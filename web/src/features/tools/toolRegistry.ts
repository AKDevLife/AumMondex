import { createElement, type ComponentType } from 'react';
import { findCalculator } from '@core';
import { BasicCalculator } from '../calculators/BasicCalculator';
import { CalculatorView } from '../calculators/CalculatorView';
import { NumberRandomizer } from './NumberRandomizer';
import { CoinFlip, Dice, ListPicker, Wheel } from './RandomTools';
import { PasswordGenerator, QrGenerator, TextCounter } from './TextTools';
import { Countdown, FocusTimer, Stopwatch, TimeZoneConverter } from './TimeTools';

/** Extension point: tool categories (kind: 'tool') resolve their UI by `toolId`. */
const tools: Readonly<Record<string, ComponentType>> = {
  'number-randomizer': NumberRandomizer,
  'basic-calculator': BasicCalculator,
  countdown: Countdown,
  stopwatch: Stopwatch,
  'focus-timer': FocusTimer,
  'timezone-converter': TimeZoneConverter,
  dice: Dice,
  coin: CoinFlip,
  'list-picker': ListPicker,
  wheel: Wheel,
  'password-generator': PasswordGenerator,
  'qr-generator': QrGenerator,
  'text-counter': TextCounter,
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
