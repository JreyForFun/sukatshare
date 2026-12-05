export const CM_PER_INCH = 2.54;
export type LengthUnit = 'cm' | 'in';

export const cmToIn = (cm: number): number => cm / CM_PER_INCH;
export const inToCm = (inches: number): number => inches * CM_PER_INCH;

export function roundTo(value: number, step: number): number {
  if (!(step > 0)) throw new RangeError('step must be positive');
  return Math.round(value / step) * step;
}

/** Display a cm value in the chosen unit, rounded to 0.5. */
export function formatLength(cm: number, unit: LengthUnit): string {
  const v = unit === 'cm' ? cm : cmToIn(cm);
  return `${roundTo(v, 0.5)} ${unit}`;
}
