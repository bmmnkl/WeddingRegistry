import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export type CacheCollectionName =
  | 'weddingConfig'
  | 'visionBoard'
  | 'quotes'
  | 'vendors'
  | 'budgetItems'
  | 'guests'
  | 'collaborators'
  | 'emailDrafts';

export interface QueuedMutation {
  id: string;
  collection: string;
  docId: string;
  op: 'set' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  includeCreatedAt?: boolean;
  createdAtMs: number;
  label: string;
}

interface AtelierOfflineDB extends DBSchema {
  snapshots: {
    key: CacheCollectionName;
    value: {
      key: CacheCollectionName;
      data: unknown;
      updatedAtMs: number;
    };
  };
  outbox: {
    key: string;
    value: QueuedMutation;
    indexes: { 'by-time': number };
  };
}

const DB_NAME = 'atelier-vows-offline';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<AtelierOfflineDB>> | null = null;

function getOfflineDB() {
  if (!dbPromise) {
    dbPromise = openDB<AtelierOfflineDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('outbox')) {
          const store = db.createObjectStore('outbox', { keyPath: 'id' });
          store.createIndex('by-time', 'createdAtMs');
        }
      },
    });
  }
  return dbPromise;
}

export async function readCachedSnapshot<T>(key: CacheCollectionName): Promise<T | null> {
  try {
    const db = await getOfflineDB();
    const record = await db.get('snapshots', key);
    return record ? (record.data as T) : null;
  } catch {
    try {
      const raw = localStorage.getItem(`atelier_cache_${key}`);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}

export async function writeCachedSnapshot<T>(key: CacheCollectionName, data: T): Promise<void> {
  try {
    const db = await getOfflineDB();
    await db.put('snapshots', {
      key,
      data,
      updatedAtMs: Date.now(),
    });
  } catch {
    try {
      localStorage.setItem(`atelier_cache_${key}`, JSON.stringify(data));
    } catch {
      // Ignore storage quota fallback errors
    }
  }
}

export async function enqueueOfflineMutation(mutation: Omit<QueuedMutation, 'id' | 'createdAtMs'>): Promise<QueuedMutation> {
  const item: QueuedMutation = {
    ...mutation,
    id: `mut_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAtMs: Date.now(),
  };
  const db = await getOfflineDB();
  await db.put('outbox', item);
  return item;
}

export async function listQueuedMutations(): Promise<QueuedMutation[]> {
  try {
    const db = await getOfflineDB();
    return await db.getAllFromIndex('outbox', 'by-time');
  } catch {
    return [];
  }
}

export async function removeQueuedMutation(id: string): Promise<void> {
  const db = await getOfflineDB();
  await db.delete('outbox', id);
}

export async function countQueuedMutations(): Promise<number> {
  try {
    const db = await getOfflineDB();
    return await db.count('outbox');
  } catch {
    return 0;
  }
}
