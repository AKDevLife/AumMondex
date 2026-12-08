import type { CalcInput, CalculatorSpec } from './types.js';

/** Field key that selects the mode of a merged calculator. */
export const MODE_KEY = 'calc';

const sameShape = (a: CalcInput, b: CalcInput) => a.type === b.type && a.label === b.label && a.unit === b.unit && JSON.stringify(a.options ?? null) === JSON.stringify(b.options ?? null);

/**
 * Merge several calculators into one with a mode select: inputs are the union (shared by key when the
 * shape matches, otherwise renamed `<mode>_<key>`), each shown only in the modes that use it;
 * compute/formula/assumptions follow the selected mode. `variants` keeps each original spec by its old id.
 */
export function withModes(base: Pick<CalculatorSpec, 'id' | 'group' | 'label' | 'icon' | 'description'>, modeLabel: string,
  modes: readonly { value: string; label: string; spec: CalculatorSpec }[]): CalculatorSpec {
  const inputs: (CalcInput & { users: string[] })[] = [];
  const keyMap = new Map<string, Record<string, string>>(); // mode → original key → merged key
  for (const m of modes) {
    const map: Record<string, string> = {};
    for (const i of m.spec.inputs) {
      const found = inputs.find((x) => x.key === i.key);
      if (found && sameShape(found, i)) { found.users.push(m.value); map[i.key] = i.key; continue; }
      const key = found || i.key === MODE_KEY ? `${m.value}_${i.key}` : i.key;
      inputs.push({ ...i, key, users: [m.value] });
      map[i.key] = key;
    }
    keyMap.set(m.value, map);
  }
  const pick = (v: Record<string, string>) => modes.find((m) => m.value === v[MODE_KEY]) ?? modes[0]!;
  const errorsBack = (errs: Record<string, string>, map: Record<string, string>) => Object.fromEntries(Object.entries(errs).map(([k, e]) => [map[k] ?? k, e]));
  const first = modes[0]!.spec;
  return {
    ...base,
    inputs: [
      { key: MODE_KEY, label: modeLabel, type: 'select', default: modes[0]!.value, options: modes.map(({ value, label }) => ({ value, label })) },
      ...inputs.map(({ users, ...i }) => (users.length === modes.length ? i : { ...i, showIf: { key: MODE_KEY, values: users } })),
    ],
    compute(v, now) {
      const m = pick(v), map = keyMap.get(m.value)!;
      const r = m.spec.compute(Object.fromEntries(Object.entries(map).map(([orig, merged]) => [orig, v[merged] ?? ''])), now);
      return r.ok ? r : { ok: false, errors: errorsBack(r.errors, map) };
    },
    formula: modes.map((m) => `${m.label}: ${m.spec.formula}`).join(' · '),
    assumptions: [...new Set(modes.flatMap((m) => m.spec.assumptions ?? []))],
    ...(first.disclaimer ? { disclaimer: first.disclaimer } : {}),
    variants: Object.fromEntries(modes.map((m) => [m.spec.id, m.spec])),
  };
}

/** Whether an input is shown for the current values (see `CalcInput.showIf`). */
export const isShown = (i: CalcInput, v: Record<string, string>) => !i.showIf || i.showIf.values.includes(v[i.showIf.key] ?? '');
