export const FLOAT_TOLERANCE = 1e-9;

export function approxEqual(a: number, b: number, tolerance = FLOAT_TOLERANCE): boolean {
  return Math.abs(a - b) <= tolerance;
}

export function formatNumber(value: number | null | undefined, decimalPlaces = 2, fixed = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'not defined';
  }
  const clean = Math.abs(value) < 1e-12 ? 0 : value;
  const str = clean.toFixed(decimalPlaces);
  if (fixed) {
    return str === '-0' || str === `-0.${'0'.repeat(decimalPlaces)}` ? (0).toFixed(decimalPlaces) : str;
  }
  const parsed = Number(str);
  return Object.is(parsed, -0) ? '0' : String(parsed);
}

export function formatRange(lower: number, upper: number): string {
  return `${lower}–${upper}`;
}
