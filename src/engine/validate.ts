import { normaliseClasses } from './boundaries';
import { FLOAT_TOLERANCE } from './format';
import type { Dataset, ValidationIssue, ValidationResult } from './types';

export function parseRawValuesText(text: string): { values: number[]; error: string | null } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { values: [], error: 'Enter at least one value.' };
  }
  const tokens = trimmed
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return { values: [], error: 'Enter at least one value.' };
  }

  const values: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const num = Number(token);
    if (!Number.isFinite(num)) {
      return { values: [], error: `'${token}' is not a number (item ${i + 1}).` };
    }
    values.push(num);
  }
  return { values, error: null };
}

export function validateDataset(dataset: Dataset): ValidationResult {
  const errors: ValidationIssue[] = [];

  if (dataset.kind === 'raw') {
    const vals = dataset.values ?? [];
    if (vals.length === 0) {
      errors.push({ message: 'Enter at least one value.' });
    } else {
      for (let i = 0; i < vals.length; i++) {
        if (!Number.isFinite(vals[i])) {
          errors.push({ message: `'${String(vals[i])}' is not a number (item ${i + 1}).` });
          break;
        }
      }
    }
  } else if (dataset.kind === 'discrete') {
    const rows = dataset.valueFrequencies ?? [];
    if (rows.length === 0) {
      errors.push({ message: 'Enter at least one value.' });
    } else {
      let total = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (!Number.isFinite(r.value)) {
          errors.push({ row: i + 1, message: `'${String(r.value)}' is not a number (item ${i + 1}).` });
          break;
        }
        if (r.frequency === null || r.frequency === undefined || !Number.isFinite(r.frequency)) {
          errors.push({ row: i + 1, message: `Row ${i + 1} has no frequency.` });
          break;
        }
        if (r.frequency < 0) {
          errors.push({ row: i + 1, message: 'Frequency cannot be negative.' });
          break;
        }
        total += r.frequency;
      }
      if (errors.length === 0 && total <= FLOAT_TOLERANCE) {
        errors.push({ message: 'The total frequency is zero, so there is nothing to graph.' });
      }
    }
  } else if (dataset.kind === 'grouped') {
    const norm = normaliseClasses(dataset.classes ?? []);
    errors.push(...norm.errors);
  } else if (dataset.kind === 'categorical') {
    const cats = dataset.categories ?? [];
    if (cats.length === 0) {
      errors.push({ message: 'Enter at least one value.' });
    } else {
      let total = 0;
      for (let i = 0; i < cats.length; i++) {
        const c = cats[i];
        if (c.frequency === null || c.frequency === undefined || !Number.isFinite(c.frequency)) {
          errors.push({ row: i + 1, message: `Row ${i + 1} has no frequency.` });
          break;
        }
        if (c.frequency < 0) {
          errors.push({ row: i + 1, message: 'Frequency cannot be negative.' });
          break;
        }
        total += c.frequency;
      }
      if (errors.length === 0 && total <= FLOAT_TOLERANCE) {
        errors.push({ message: 'The total frequency is zero, so there is nothing to graph.' });
      }
    }
  } else if (dataset.kind === 'paired') {
    const pairs = dataset.pairs ?? [];
    if (pairs.length === 0) {
      errors.push({ message: 'Enter at least one value.' });
    } else {
      for (let i = 0; i < pairs.length; i++) {
        if (!Number.isFinite(pairs[i].x) || !Number.isFinite(pairs[i].y)) {
          errors.push({ row: i + 1, message: `Row ${i + 1} contains an invalid coordinate.` });
          break;
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
