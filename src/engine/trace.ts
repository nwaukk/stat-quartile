import type { CalcStep, Traced } from './types';

export function traced<T>(
  value: T,
  steps: CalcStep[],
  exactness: 'exact' | 'estimated' = 'exact',
): Traced<T> {
  return { value, steps, exactness };
}
