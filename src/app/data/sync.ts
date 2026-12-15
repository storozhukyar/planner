import { useEffect, useRef, useState, Dispatch, SetStateAction } from 'react';
import {
  collection,
  doc,
  documentId,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '../firebase';
import { getStoredLanguage, getTranslation } from '../i18n/translations';

/**
 * Сховище даних. Кожен розділ (задачі, звички, профілі…) лежить в окремому документі
 * users/<uid>/store/<ключ> у вигляді тексту JSON, а транзакції — у помісячних документах transactions-YYYY-MM.
 */
export interface Backend {
  subscribe(key: string, cb: (json: string | null, pendingLocal: boolean, fromCache: boolean) => void): () => void;
  subscribePrefix(
    prefix: string,
    cb: (docs: Record<string, string>, pendingLocal: boolean, fromCache: boolean) => void
  ): () => void;
  write(key: string, json: string): Promise<void>;
}

// ─── Global Sync Status Tracker ───────────────────────────────────────────────

export interface SyncStatus {
  online: boolean;
  pendingCount: number;
  inflightCount: number;
  lastError: string | null;
  lastSyncedAt: number | null;
  deniedKeys: string[];
}

const syncListeners = new Set<() => void>();
const dirtyKeys = new Set<string>();
const inflightKeys = new Set<string>();
const deniedKeysSet = new Set<string>();
let syncLastError: string | null = null;
let syncLastSyncedAt: number | null = null;
let lastErrorToastAt = 0;
let lastSizeWarnToastAt = 0;
let syncOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

export const FIRESTORE_DOC_WARN_BYTES = 750_000;
export const FIRESTORE_DOC_MAX_BYTES = 950_000;

export function getUtf8ByteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return unescape(encodeURIComponent(str)).length;
}

export class PayloadTooLargeError extends Error {
  readonly key: string;
  readonly byteLength: number;

  constructor(key: string, byteLength: number) {
    const kb = Math.round(byteLength / 1024);
    const lang = getStoredLanguage();
    const msg =
      lang === 'uk'
        ? `Розділ «${key}» перевищив ліміт хмарного документа (${kb} КБ). Архівація старих записів чи нотаток відновить синхронізацію.`
        : `Section "${key}" exceeded the cloud document limit (${kb} KB). Archive old items or notes to resume sync.`;
    super(msg);
    this.name = 'PayloadTooLargeError';
    this.key = key;
    this.byteLength = byteLength;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    syncOnline = true;
    emitSyncChange();
  });
  window.addEventListener('offline', () => {
    syncOnline = false;
    emitSyncChange();
  });
}

function emitSyncChange() {
  syncListeners.forEach(fn => fn());
}

function markKeyDirty(key: string, dirty: boolean) {
  const prevSize = dirtyKeys.size;
  if (dirty) dirtyKeys.add(key);
  else dirtyKeys.delete(key);
  if (dirtyKeys.size !== prevSize) emitSyncChange();
}

function markKeyInflight(key: string, active: boolean) {
  const prevSize = inflightKeys.size;
  if (active) inflightKeys.add(key);
  else inflightKeys.delete(key);
  if (inflightKeys.size !== prevSize) emitSyncChange();
}

function markKeyDenied(key: string, denied: boolean) {
  const had = deniedKeysSet.has(key);
  if (denied && !had) {
    deniedKeysSet.add(key);
    emitSyncChange();
  } else if (!denied && had) {
    deniedKeysSet.delete(key);
    emitSyncChange();
  }
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  const msg = (err as { message?: unknown }).message;
  return (
    code === 'permission-denied' ||
    (typeof msg === 'string' && msg.toLowerCase().includes('missing or insufficient permissions'))
  );
}

function recordWriteSuccess(key: string) {
  markKeyInflight(key, false);
  markKeyDirty(key, false);
  markKeyDenied(key, false);
  syncLastError = null;
  syncLastSyncedAt = Date.now();
  emitSyncChange();
}

function recordWriteError(key: string, err: unknown) {
  markKeyInflight(key, false);
  if (isPermissionDeniedError(err)) {
    markKeyDenied(key, true);
  }
  const msg = err instanceof Error ? err.message : String(err);
  syncLastError = msg;
  emitSyncChange();
  console.error('Помилка запису', key, err);
  const now = Date.now();
  if (now - lastErrorToastAt > 8000 && !isPermissionDeniedError(err)) {
    lastErrorToastAt = now;
    if (err instanceof PayloadTooLargeError) {
      toast.warning(err.message);
    } else {
      const lang = getStoredLanguage();
      toast.error(getTranslation(lang, 'sync.writeError'));
    }
  }
}

export function getSyncStatusSnapshot(): SyncStatus {
  return {
    online: syncOnline,
    pendingCount: dirtyKeys.size,
    inflightCount: inflightKeys.size,
    lastError: syncLastError,
    lastSyncedAt: syncLastSyncedAt,
    deniedKeys: Array.from(deniedKeysSet),
  };
}

export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>(getSyncStatusSnapshot);

  useEffect(() => {
    const update = () => setStatus(getSyncStatusSnapshot());
    syncListeners.add(update);
    update();
    return () => {
      syncListeners.delete(update);
    };
  }, []);

  return status;
}

// ─── Backends ─────────────────────────────────────────────────────────────────

export function cloudBackend(uid: string): Backend {
  const fallbackKey = (key: string) => `nexos_cloud_fallback_${uid}_${key}`;

  return {
    subscribe(key, cb) {
      return onSnapshot(
        doc(db!, 'users', uid, 'store', key),
        snap => {
          markKeyDenied(key, false);
          cb(snap.exists() ? (snap.data().json as string) : null, snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        },
        err => {
          console.error('Помилка читання', key, err);
          if (isPermissionDeniedError(err)) {
            markKeyDenied(key, true);
            try {
              const localFallback = localStorage.getItem(fallbackKey(key));
              cb(localFallback, false, false);
              return;
            } catch {
              // ignore storage errors
            }
          }
          cb(null, false, false);
        }
      );
    },
    subscribePrefix(prefix, cb) {
      const q = query(
        collection(db!, 'users', uid, 'store'),
        where(documentId(), '>=', prefix),
        where(documentId(), '<', `${prefix}\uf8ff`)
      );
      return onSnapshot(
        q,
        snap => {
          const docs: Record<string, string> = {};
          snap.forEach(d => {
            const json = d.data()?.json;
            if (typeof json === 'string') docs[d.id] = json;
          });
          cb(docs, snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        },
        err => console.error('Помилка читання групи', prefix, err)
      );
    },
    async write(key, json) {
      const byteLength = getUtf8ByteLength(json);
      if (byteLength > FIRESTORE_DOC_MAX_BYTES) {
        try {
          localStorage.setItem(fallbackKey(key), json);
        } catch {
          // ignore localStorage limits
        }
        throw new PayloadTooLargeError(key, byteLength);
      }
      if (byteLength > FIRESTORE_DOC_WARN_BYTES) {
        const now = Date.now();
        if (now - lastSizeWarnToastAt > 60_000) {
          lastSizeWarnToastAt = now;
          const kb = Math.round(byteLength / 1024);
          const lang = getStoredLanguage();
          toast.warning(
            lang === 'uk'
              ? `Розділ «${key}» наближається до ліміту хмарного сховища (${kb} КБ з ~1 МБ). Рекомендуємо архівувати застарілі записи.`
              : `Section "${key}" is approaching cloud storage limit (${kb} KB of ~1 MB). Consider archiving older entries.`
          );
        }
      }
      try {
        await setDoc(doc(db!, 'users', uid, 'store', key), { json, updatedAt: serverTimestamp() });
        try {
          localStorage.removeItem(fallbackKey(key));
        } catch {
          // ignore
        }
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          try {
            localStorage.setItem(fallbackKey(key), json);
          } catch {
            // ignore
          }
        }
        throw err;
      }
    },
  };
}

/** Локальний режим для розробки без Firebase. */
export function localBackend(): Backend {
  const storagePrefix = 'nexos_local_';
  return {
    subscribe(key, cb) {
      cb(localStorage.getItem(storagePrefix + key), false, false);
      return () => {};
    },
    subscribePrefix(prefix, cb) {
      const docs: Record<string, string> = {};
      const fullPrefix = storagePrefix + prefix;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(fullPrefix)) {
          const val = localStorage.getItem(k);
          if (val !== null) {
            docs[k.slice(storagePrefix.length)] = val;
          }
        }
      }
      cb(docs, false, false);
      return () => {};
    },
    async write(key, json) {
      localStorage.setItem(storagePrefix + key, json);
    },
  };
}

const WRITE_DELAY_MS = 600;
const FIRST_LOAD_TIMEOUT_MS = 3000;

// ─── Conflict-Aware Array Merger ──────────────────────────────────────────────

type IdentifiedItem = { id: string | number };

function isIdentifiedArray(val: unknown): val is IdentifiedItem[] {
  if (!Array.isArray(val)) return false;
  if (val.length === 0) return true;
  return val.every(
    item =>
      item !== null &&
      typeof item === 'object' &&
      ('id' in item) &&
      (typeof (item as IdentifiedItem).id === 'string' || typeof (item as IdentifiedItem).id === 'number')
  );
}

/**
 * 3-стороннє злиття масивів за id:
 * зберігає локальні додавання/редагування/видалення відносно lastCommitted і додає нові елементи з іншого пристрою.
 */
function mergeArrayById<T extends IdentifiedItem>(
  baseArr: T[],
  localArr: T[],
  remoteArr: T[]
): T[] {
  const baseMap = new Map<string | number, string>();
  baseArr.forEach(item => baseMap.set(item.id, JSON.stringify(item)));

  const localMap = new Map<string | number, T>();
  localArr.forEach(item => localMap.set(item.id, item));

  const remoteMap = new Map<string | number, T>();
  remoteArr.forEach(item => remoteMap.set(item.id, item));

  const result: T[] = [];
  const seen = new Set<string | number>();

  // 1. Нові локальні елементи, яких ще немає в базі і на сервері
  for (const item of localArr) {
    if (!baseMap.has(item.id) && !remoteMap.has(item.id)) {
      result.push(item);
      seen.add(item.id);
    }
  }

  // 2. Елементи з віддаленого знімка (враховуючи локальні зміни та видалення)
  for (const rItem of remoteArr) {
    if (seen.has(rItem.id)) continue;
    const inBase = baseMap.has(rItem.id);
    const lItem = localMap.get(rItem.id);

    if (inBase && !lItem) {
      // Локально видалено — не повертаємо назад
      continue;
    }
    if (lItem) {
      const baseJson = baseMap.get(rItem.id);
      const localJson = JSON.stringify(lItem);
      const localModified = baseJson !== localJson;
      result.push(localModified ? lItem : rItem);
    } else {
      // Додано з іншого пристрою
      result.push(rItem);
    }
    seen.add(rItem.id);
  }

  return result;
}

// ─── useSyncedState ───────────────────────────────────────────────────────────

/**
 * Працює як useState, але значення читається з хмари й записується назад.
 * Повертає також ознаку loaded: чи отримано перше значення зі сховища.
 */
export function useSyncedState<T>(backend: Backend, key: string, initial: () => T): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const lastJson = useRef<string | null>(null); // останній текст, що збігається зі сховищем
  const lastRemoteParsed = useRef<T | null>(null);
  const pending = useRef<string | null>(null); // текст, який ще чекає на запис
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const initialRef = useRef(initial);
  initialRef.current = initial;

  const flush = () => {
    clearTimeout(timer.current);
    if (pending.current !== null) {
      const json = pending.current;
      pending.current = null;
      lastJson.current = json;
      try {
        lastRemoteParsed.current = JSON.parse(json) as T;
      } catch {
        // ignore parse error
      }
      markKeyInflight(key, true);
      backend
        .write(key, json)
        .then(() => recordWriteSuccess(key))
        .catch(err => {
          // Залишаємо локальний запис у черзі повторної спроби при наступній зміні
          pending.current = json;
          recordWriteError(key, err);
        });
    }
  };

  // Читання
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setLoaded(true);
      }
    };
    const timeout = setTimeout(() => {
      if (!done && lastJson.current === null) {
        const fallbackVal = initialRef.current();
        lastJson.current = JSON.stringify(fallbackVal);
        lastRemoteParsed.current = fallbackVal;
      }
      finish();
    }, FIRST_LOAD_TIMEOUT_MS);

    const unsub = backend.subscribe(key, (json, pendingLocal, fromCache) => {
      if (pendingLocal) return; // відлуння власного запису
      if (json !== null) {
        if (json !== lastJson.current) {
          try {
            const remoteParsed = JSON.parse(json) as T;
            if (
              pending.current !== null &&
              isIdentifiedArray(remoteParsed) &&
              isIdentifiedArray(lastRemoteParsed.current)
            ) {
              const localParsed = JSON.parse(pending.current) as IdentifiedItem[];
              const merged = mergeArrayById(lastRemoteParsed.current, localParsed, remoteParsed);
              lastJson.current = json;
              lastRemoteParsed.current = remoteParsed;
              setValue(merged as unknown as T);
            } else {
              lastJson.current = json;
              lastRemoteParsed.current = remoteParsed;
              setValue(remoteParsed);
            }
          } catch {
            /* пошкоджений запис ігноруємо */
          }
        }
        finish();
      } else if (!fromCache) {
        if (lastJson.current === null) {
          const fallbackVal = initialRef.current();
          lastJson.current = JSON.stringify(fallbackVal);
          lastRemoteParsed.current = fallbackVal;
        }
        finish();
      }
    });
    return () => {
      clearTimeout(timeout);
      unsub();
    };
  }, [backend, key]);

  // Запис із затримкою
  useEffect(() => {
    if (!loaded) return;
    const json = JSON.stringify(value);
    if (json === lastJson.current) {
      pending.current = null;
      markKeyDirty(key, false);
      return;
    }
    pending.current = json;
    markKeyDirty(key, true);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, WRITE_DELAY_MS);
  }, [value, loaded]);

  // Не втрачати останні зміни при згортанні чи закритті застосунку
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [backend, key]);

  return [value, setValue, loaded];
}

// ─── Monthly Sharded Transactions Sync ────────────────────────────────────────

function monthShardKeyForItem(date?: string): string {
  if (date && /^\d{4}-\d{2}/.test(date)) {
    return `transactions-${date.slice(0, 7)}`;
  }
  return 'transactions-unknown';
}

function groupByMonthShard<T extends { date?: string }>(items: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = monthShardKeyForItem(item.date);
    const arr = map.get(k);
    if (arr) arr.push(item);
    else map.set(k, [item]);
  }
  return map;
}

/**
 * Помісячне збереження транзакцій (transactions-YYYY-MM) із прозорою міграцією застарілого ключа `transactions`
 * та збереженням злиття елементів за id між пристроями.
 */
export function useMonthlyTransactions<T extends { id: number; date?: string }>(
  backend: Backend
): [T[], Dispatch<SetStateAction<T[]>>, boolean] {
  const [value, setValue] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);

  const shardsJsonRef = useRef<Map<string, string>>(new Map());
  const legacyItemsRef = useRef<T[] | null>(null);
  const legacyStatusRef = useRef({ done: false, hasData: false });
  const shardsStatusRef = useRef({ done: false });
  const pendingWritesRef = useRef<Map<string, string>>(new Map());
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const migratedLegacyRef = useRef(false);

  const writeShard = (shardKey: string, json: string) => {
    markKeyInflight(shardKey, true);
    backend
      .write(shardKey, json)
      .then(() => recordWriteSuccess(shardKey))
      .catch(err => {
        pendingWritesRef.current.set(shardKey, json);
        markKeyDirty(shardKey, true);
        recordWriteError(shardKey, err);
      });
  };

  const flush = () => {
    clearTimeout(timerRef.current);
    if (pendingWritesRef.current.size === 0) return;
    const entries = Array.from(pendingWritesRef.current.entries());
    pendingWritesRef.current.clear();
    for (const [k, json] of entries) {
      shardsJsonRef.current.set(k, json);
      writeShard(k, json);
    }
  };

  useEffect(() => {
    let finished = false;
    const tryFinish = () => {
      if (finished) return;
      if (!legacyStatusRef.current.done || !shardsStatusRef.current.done) return;
      finished = true;
      setLoaded(true);

      // Якщо є застарілі дані у 'transactions' і ще не мігрувалися — переносимо в помісячні документи
      if (!migratedLegacyRef.current && legacyItemsRef.current && legacyItemsRef.current.length > 0) {
        migratedLegacyRef.current = true;
        const grouped = groupByMonthShard(legacyItemsRef.current);
        grouped.forEach((items, shardKey) => {
          const existingRaw = shardsJsonRef.current.get(shardKey);
          let mergedItems = items;
          if (existingRaw) {
            try {
              const existingParsed = JSON.parse(existingRaw) as T[];
              const seen = new Set(existingParsed.map(x => x.id));
              mergedItems = [...existingParsed, ...items.filter(x => !seen.has(x.id))];
            } catch {
              // ignore
            }
          }
          const json = JSON.stringify(mergedItems);
          shardsJsonRef.current.set(shardKey, json);
          writeShard(shardKey, json);
        });
        legacyItemsRef.current = [];
        writeShard('transactions', '[]');
      }
    };

    const rebuildState = () => {
      const seenIds = new Set<number>();
      const combined: T[] = [];
      const sortedShardKeys = Array.from(shardsJsonRef.current.keys()).sort().reverse();
      for (const k of sortedShardKeys) {
        const raw = shardsJsonRef.current.get(k);
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw) as T[];
          if (Array.isArray(parsed)) {
            for (const item of parsed) {
              if (!seenIds.has(item.id)) {
                seenIds.add(item.id);
                combined.push(item);
              }
            }
          }
        } catch {
          // ignore malformed shard
        }
      }
      if (legacyItemsRef.current && legacyItemsRef.current.length > 0) {
        for (const item of legacyItemsRef.current) {
          if (!seenIds.has(item.id)) {
            seenIds.add(item.id);
            combined.push(item);
          }
        }
      }
      combined.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id);
      setValue(combined);
    };

    const timeout = setTimeout(() => {
      if (!finished) {
        legacyStatusRef.current.done = true;
        shardsStatusRef.current.done = true;
        tryFinish();
      }
    }, FIRST_LOAD_TIMEOUT_MS);

    const unsubLegacy = backend.subscribe('transactions', (json, pendingLocal, fromCache) => {
      if (pendingLocal) return;
      if (json !== null) {
        try {
          const parsed = JSON.parse(json) as T[];
          legacyItemsRef.current = Array.isArray(parsed) ? parsed : [];
          legacyStatusRef.current.hasData = legacyItemsRef.current.length > 0;
        } catch {
          legacyItemsRef.current = [];
        }
        legacyStatusRef.current.done = true;
        rebuildState();
        tryFinish();
      } else if (!fromCache) {
        legacyItemsRef.current = [];
        legacyStatusRef.current.done = true;
        tryFinish();
      }
    });

    const unsubShards = backend.subscribePrefix('transactions-', (docs, pendingLocal, fromCache) => {
      if (pendingLocal) return;
      const incomingKeys = Object.keys(docs);
      let changed = false;
      if (incomingKeys.length > 0 || !fromCache) {
        // Збираємо актуальну мапу
        const nextMap = new Map<string, string>();
        for (const [k, v] of Object.entries(docs)) {
          nextMap.set(k, v);
          if (shardsJsonRef.current.get(k) !== v) changed = true;
        }
        if (shardsJsonRef.current.size !== nextMap.size) changed = true;

        if (changed) {
          // Якщо є локальні незбережені зміни по окремих місяцях, зливаємо за id
          for (const [pendingKey, pendingJson] of pendingWritesRef.current.entries()) {
            const remoteJson = nextMap.get(pendingKey);
            if (remoteJson && remoteJson !== pendingJson) {
              try {
                const baseRaw = shardsJsonRef.current.get(pendingKey) || '[]';
                const baseArr = JSON.parse(baseRaw) as T[];
                const localArr = JSON.parse(pendingJson) as T[];
                const remoteArr = JSON.parse(remoteJson) as T[];
                const merged = mergeArrayById(baseArr, localArr, remoteArr);
                nextMap.set(pendingKey, JSON.stringify(merged));
              } catch {
                // ignore
              }
            }
          }
          shardsJsonRef.current = nextMap;
          rebuildState();
        }
        shardsStatusRef.current.done = true;
        tryFinish();
      }
    });

    return () => {
      clearTimeout(timeout);
      unsubLegacy();
      unsubShards();
    };
  }, [backend]);

  useEffect(() => {
    if (!loaded) return;
    const grouped = groupByMonthShard(value);
    const allKeys = new Set<string>([
      ...shardsJsonRef.current.keys(),
      ...grouped.keys(),
    ]);

    let hasChanges = false;
    allKeys.forEach(shardKey => {
      const items = grouped.get(shardKey) || [];
      const nextJson = JSON.stringify(items);
      const prevJson = shardsJsonRef.current.get(shardKey);
      if (prevJson === undefined && items.length === 0) return;
      if (nextJson !== prevJson) {
        pendingWritesRef.current.set(shardKey, nextJson);
        markKeyDirty(shardKey, true);
        hasChanges = true;
      } else {
        pendingWritesRef.current.delete(shardKey);
        markKeyDirty(shardKey, false);
      }
    });

    if (hasChanges) {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, WRITE_DELAY_MS);
    }
  }, [value, loaded]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [backend]);

  return [value, setValue, loaded];
}
