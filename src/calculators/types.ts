/** Declarative calculator spec: inputs + pure compute + formula text. Rendered by one generic UI. */
export type CalcValue = string; // raw input text; compute() parses/validates

export interface CalcInput {
  key: string;
  label: string;
  type: 'number' | 'date' | 'time' | 'select' | 'list';
  unit?: string;
  placeholder?: string;
  /** Default raw value; use `@today` for dates. */
  default?: string;
  options?: readonly { value: string; label: string }[];
  optional?: boolean;
  /** Show only when another input has one of these values (merged calculators). */
  showIf?: { key: string; values: readonly string[] };
}

export interface CalcOutput { label: string; value: string; primary?: boolean }
export type CalcResult = { ok: true; outputs: CalcOutput[]; steps?: string[] } | { ok: false; errors: Record<string, string> };

export type CalcGroup = 'everyday' | 'finance' | 'datetime' | 'units' | 'health' | 'text';

export interface CalculatorSpec {
  id: string;
  group: CalcGroup;
  label: string;
  icon: string;
  description: string;
  inputs: readonly CalcInput[];
  compute(values: Record<string, CalcValue>, now?: Date): CalcResult;
  /** How it is calculated (shown in a collapsible section). */
  formula: string;
  assumptions?: readonly string[];
  /** Render with a dedicated UI (tool registry id) instead of the generic form; the spec stays its "simple" mode. */
  customTool?: string;
  /** One-line notice shown with results (finance/health). */
  disclaimer?: string;
  /** Merged calculators: the original specs by their old ids (see `withModes`). */
  variants?: Readonly<Record<string, CalculatorSpec>>;
}
