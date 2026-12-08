import type { CalcInput, CalculatorSpec } from './types.js';

/** Field key that selects the mode of a merged calculator. */
export const MODE_KEY = 'calc';

/**
 * Merge several calculators into one with a mode select: inputs are the union (by key, first wins),
 * each shown only in the modes that use it; compute/formula/assumptions follow the selected mode.
 */
export function withModes(base: Pick<CalculatorSpec, 'id' | 'group' | 'label' | 'icon' | 'description'>, modeLabel: string,
  modes: readonly { value: string; label: string; spec: CalculatorSpec }[]): CalculatorSpec {
  const inputs: CalcInput[] = [{ key: MODE_KEY, label: modeLabel, type: 'select', default: modes[0]!.value, options: modes.map(({ value, label }) => ({ value, label })) }];
  for (const m of modes) for (const i of m.spec.inputs) if (!inputs.some((x) => x.key === i.key)) {
    const using = modes.filter((o) => o.spec.inputs.some((x) => x.key === i.key)).map((o) => o.value);
    inputs.push(using.length === modes.length ? i : { ...i, showIf: { key: MODE_KEY, values: using } });
  }
  const pick = (v: Record<string, string>) => (modes.find((m) => m.value === v[MODE_KEY]) ?? modes[0]!).spec;
  const first = modes[0]!.spec;
  return {
    ...base, inputs,
    compute: (v, now) => pick(v).compute(v, now),
    formula: modes.map((m) => `${m.label}: ${m.spec.formula}`).join(' · '),
    assumptions: [...new Set(modes.flatMap((m) => m.spec.assumptions ?? []))],
    ...(first.disclaimer ? { disclaimer: first.disclaimer } : {}),
  };
}

/** Whether an input is shown for the current values (see `CalcInput.showIf`). */
export const isShown = (i: CalcInput, v: Record<string, string>) => !i.showIf || i.showIf.values.includes(v[i.showIf.key] ?? '');
