import type { Dataset } from '../engine/types';
import type { StoredAnnotationLayer, StoredDemonstration } from './indexedDb';
import { STORAGE_SCHEMA_VERSION } from './localStorage';

export interface WorkspaceBackup {
  app: 'statistics-visual-lab';
  schemaVersion: number;
  exportedAt: string;
  datasets: Dataset[];
  settings: unknown;
  progress: unknown;
  annotations: StoredAnnotationLayer[];
  demonstrations: StoredDemonstration[];
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  backup?: WorkspaceBackup;
  error?: string;
} {
  if (typeof raw !== 'object' || raw === null) {
    return { valid: false, error: 'Backup file is not a valid JSON object.' };
  }
  const obj = raw as Partial<WorkspaceBackup>;
  if (obj.app !== 'statistics-visual-lab') {
    return { valid: false, error: 'This JSON file is not a Statistics Visual Lab workspace backup.' };
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion > STORAGE_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Unsupported backup schema version (${String(obj.schemaVersion)}).`,
    };
  }
  if (!Array.isArray(obj.datasets)) {
    return { valid: false, error: 'Backup file is missing datasets array.' };
  }
  return { valid: true, backup: obj as WorkspaceBackup };
}
