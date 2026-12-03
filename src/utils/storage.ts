import type { FollowUpReminder, SavedDocumentHistoryItem } from "../types";

const REMINDERS_STORAGE_KEY = "swasthyavaani_reminders_v1";
const HISTORY_STORAGE_KEY = "swasthyavaani_history_v1";
const IMAGE_DB_NAME = "swasthyavaani_device_store";
const IMAGE_STORE_NAME = "saved_documents";
const IMAGE_FALLBACK_PREFIX = "swasthyavaani_img_";

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadReminders(): FollowUpReminder[] {
  const items = safeReadJson<FollowUpReminder[]>(REMINDERS_STORAGE_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function saveReminders(items: FollowUpReminder[]): void {
  safeWriteJson(REMINDERS_STORAGE_KEY, items);
}

export function loadHistory(): SavedDocumentHistoryItem[] {
  const items = safeReadJson<SavedDocumentHistoryItem[]>(HISTORY_STORAGE_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function saveHistory(items: SavedDocumentHistoryItem[]): void {
  safeWriteJson(HISTORY_STORAGE_KEY, items);
}

function openImageDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IMAGE_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IMAGE_STORE_NAME)) {
          db.createObjectStore(IMAGE_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveDocumentImage(
  historyId: string,
  dataUrl: string
): Promise<boolean> {
  const db = await openImageDb();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IMAGE_STORE_NAME, "readwrite");
        const store = tx.objectStore(IMAGE_STORE_NAME);
        store.put(dataUrl, historyId);
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      } catch {
        db.close();
        resolve(false);
      }
    });
  }

  try {
    window.localStorage.setItem(`${IMAGE_FALLBACK_PREFIX}${historyId}`, dataUrl);
    return true;
  } catch {
    return false;
  }
}

export async function loadDocumentImage(
  historyId: string
): Promise<string | null> {
  const db = await openImageDb();
  if (db) {
    const fromDb = await new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(IMAGE_STORE_NAME, "readonly");
        const store = tx.objectStore(IMAGE_STORE_NAME);
        const req = store.get(historyId);
        req.onsuccess = () => {
          resolve(typeof req.result === "string" ? req.result : null);
        };
        req.onerror = () => resolve(null);
        tx.oncomplete = () => db.close();
      } catch {
        db.close();
        resolve(null);
      }
    });
    if (fromDb) return fromDb;
  }

  try {
    return window.localStorage.getItem(`${IMAGE_FALLBACK_PREFIX}${historyId}`);
  } catch {
    return null;
  }
}

export async function deleteDocumentImage(historyId: string): Promise<void> {
  try {
    window.localStorage.removeItem(`${IMAGE_FALLBACK_PREFIX}${historyId}`);
  } catch {
    // ignore
  }

  const db = await openImageDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IMAGE_STORE_NAME, "readwrite");
      tx.objectStore(IMAGE_STORE_NAME).delete(historyId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function deleteAllSavedData(): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(REMINDERS_STORAGE_KEY);
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(IMAGE_FALLBACK_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // ignore
    }
  }

  const db = await openImageDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IMAGE_STORE_NAME, "readwrite");
      tx.objectStore(IMAGE_STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
