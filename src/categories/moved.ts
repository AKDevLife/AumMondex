/**
 * Tools merged into another menu: old id → new path (+ mode/tab query). Old links keep working:
 * the app rewrites them on load, and deploy/web/vercel.json has the same 301s (checked by a test).
 */
export const MOVED_TOOLS: Readonly<Record<string, string>> = {
  'calc-discount': '/calc-percent?calc=discount',
  'calc-vat': '/calc-percent?calc=vat',
  'calc-ratio': '/calc-average?calc=ratio',
  'calc-withholding': '/calc-income-tax?calc=wht',
  'calc-work-hours': '/calc-time-between?calc=pay',
  'health-steps': '/health-calorie-burn?calc=steps',
  'text-year': '/text-baht?calc=year',
  'text-thai-digits': '/text-baht?calc=digits',
  'time-countdown': '/time-stopwatch?tab=countdown',
  'time-focus': '/time-stopwatch?tab=focus',
  'random-dice': '/random-number?tab=dice',
  'random-coin': '/random-number?tab=coin',
  'random-wheel': '/random-number?tab=wheel',
  'random-list': '/random-number?tab=list',
  'calc-countdown': '/calc-days-between?calc=countdown',
  'calc-due-date': '/calc-days-between?calc=due',
  'calc-simple-interest': '/calc-compound-interest?calc=simple',
  'calc-monthly-savings': '/calc-savings-goal?calc=monthly',
  'health-bmr': '/health-tdee',
  'health-ideal-weight': '/health-bmi',
  'calc-change': '/calc-basic',
  'calc-unit-length': '/calc-unit-converter?calc=length',
  'calc-unit-weight': '/calc-unit-converter?calc=weight',
  'calc-unit-temperature': '/calc-unit-converter?calc=temperature',
  'calc-unit-volume': '/calc-unit-converter?calc=volume',
  'calc-unit-speed': '/calc-unit-converter?calc=speed',
  'calc-unit-area': '/calc-unit-converter?calc=area',
  'calc-unit-time': '/calc-unit-converter?calc=time',
};
