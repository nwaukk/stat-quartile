import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Dataset } from '../engine/types';

export interface StoredAnnotationLayer {
  layerKey: string;
  objects: AnnotationObject[];
  visible: boolean;
  updatedAt: string;
}

export interface AnnotationObject {
  id: string;
  tool: 'pencil' | 'highlighter' | 'line' | 'arrow' | 'rect' | 'circle' | 'ellipse' | 'text';
  colour: string;
  thickness: number;
  opacity: number;
  points?: { x: number; y: number }[];
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  text?: string;
  fontSize?: number;
  arrowStyle?: 'single' | 'double';
}

export interface StoredWhiteboardPage {
  id: string;
  title: string;
  order: number;
  updatedAt: string;
}

export interface StoredPdfDoc {
  id: string;
  name: string;
  size: number;
  addedAt: string;
  bytes: ArrayBuffer;
}

export interface StoredDemonstration {
  id: string;
  name: string;
  datasetId: string;
  graphType: string;
  overlays: Record<string, boolean>;
  stepIndex: number;
  createdAt: string;
}

interface SvlDatabase extends DBSchema {
  datasets: {
    key: string;
    value: Dataset;
  };
  annotations: {
    key: string;
    value: StoredAnnotationLayer;
  };
  whiteboardPages: {
    key: string;
    value: StoredWhiteboardPage;
  };
  pdfs: {
    key: string;
    value: StoredPdfDoc;
  };
  demonstrations: {
    key: string;
    value: StoredDemonstration;
  };
}

const DB_NAME = 'statistics-visual-lab-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<SvlDatabase>> | null = null;

export async function getDb(): Promise<IDBPDatabase<SvlDatabase> | null> {
  try {
    if (!dbPromise) {
      dbPromise = openDB<SvlDatabase>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('datasets')) {
            db.createObjectStore('datasets', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('annotations')) {
            db.createObjectStore('annotations', { keyPath: 'layerKey' });
          }
          if (!db.objectStoreNames.contains('whiteboardPages')) {
            db.createObjectStore('whiteboardPages', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('pdfs')) {
            db.createObjectStore('pdfs', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('demonstrations')) {
            db.createObjectStore('demonstrations', { keyPath: 'id' });
          }
        },
      });
    }
    return await dbPromise;
  } catch {
    return null;
  }
}

export async function testIndexedDbHealth(): Promise<{ ok: boolean; message: string }> {
  try {
    const db = await getDb();
    if (!db) {
      return { ok: false, message: 'IndexedDB unavailable. Running in memory.' };
    }
    const testId = '__health_check__';
    await db.put('whiteboardPages', {
      id: testId,
      title: 'health',
      order: -1,
      updatedAt: new Date().toISOString(),
    });
    const read = await db.get('whiteboardPages', testId);
    await db.delete('whiteboardPages', testId);
    if (read && read.id === testId) {
      return { ok: true, message: 'IndexedDB read/write passed.' };
    }
    return { ok: false, message: 'IndexedDB readback mismatch.' };
  } catch (err) {
    return {
      ok: false,
      message: `IndexedDB error (${err instanceof Error ? err.message : 'blocked'}).`,
    };
  }
}

export async function dbGetAllDatasets(): Promise<Dataset[]> {
  try {
    const db = await getDb();
    if (!db) return [];
    return await db.getAll('datasets');
  } catch {
    return [];
  }
}

export async function dbSaveDataset(dataset: Dataset): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put('datasets', dataset);
  } catch {
    // Graceful fallback
  }
}

export async function dbDeleteDataset(id: string): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.delete('datasets', id);
  } catch {
    // Graceful fallback
  }
}

export async function dbGetAllAnnotations(): Promise<StoredAnnotationLayer[]> {
  try {
    const db = await getDb();
    if (!db) return [];
    return await db.getAll('annotations');
  } catch {
    return [];
  }
}

export async function dbSaveAnnotationLayer(layer: StoredAnnotationLayer): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put('annotations', layer);
  } catch {
    // Graceful fallback
  }
}

export async function dbGetAllPdfs(): Promise<StoredPdfDoc[]> {
  try {
    const db = await getDb();
    if (!db) return [];
    return await db.getAll('pdfs');
  } catch {
    return [];
  }
}

export async function dbSavePdf(doc: StoredPdfDoc): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put('pdfs', doc);
  } catch {
    // Graceful fallback
  }
}

export async function dbDeletePdf(id: string): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.delete('pdfs', id);
  } catch {
    // Graceful fallback
  }
}

export async function dbGetAllDemonstrations(): Promise<StoredDemonstration[]> {
  try {
    const db = await getDb();
    if (!db) return [];
    return await db.getAll('demonstrations');
  } catch {
    return [];
  }
}

export async function dbSaveDemonstration(demo: StoredDemonstration): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put('demonstrations', demo);
  } catch {
    // Graceful fallback
  }
}

export async function dbDeleteDemonstration(id: string): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.delete('demonstrations', id);
  } catch {
    // Graceful fallback
  }
}

export async function dbClearAll(): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.clear('datasets');
    await db.clear('annotations');
    await db.clear('whiteboardPages');
    await db.clear('demonstrations');
  } catch {
    // Graceful fallback
  }
}
