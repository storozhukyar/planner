import { useEffect, useRef, useState, Dispatch, SetStateAction } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Сховище даних. Кожен розділ (задачі, звички, фінанси…) лежить в окремому документі
 * users/<uid>/store/<ключ> у вигляді тексту JSON. Це обходить обмеження Firestore на вкладені масиви.
 */
export interface Backend {
  subscribe(key: string, cb: (json: string | null, pendingLocal: boolean, fromCache: boolean) => void): () => void;
  write(key: string, json: string): Promise<void>;
}

export function cloudBackend(uid: string): Backend {
  return {
    subscribe(key, cb) {
      return onSnapshot(
        doc(db!, 'users', uid, 'store', key),
        snap => cb(snap.exists() ? (snap.data().json as string) : null, snap.metadata.hasPendingWrites, snap.metadata.fromCache),
        err => console.error('Помилка читання', key, err)
      );
    },
    async write(key, json) {
      await setDoc(doc(db!, 'users', uid, 'store', key), { json, updatedAt: serverTimestamp() });
    },
  };
}

/** Локальний режим для розробки без Firebase. */
export function localBackend(): Backend {
  return {
    subscribe(key, cb) {
      cb(localStorage.getItem('nexos_local_' + key), false, false);
      return () => {};
    },
    async write(key, json) {
      localStorage.setItem('nexos_local_' + key, json);
    },
  };
}

const WRITE_DELAY_MS = 600;
const FIRST_LOAD_TIMEOUT_MS = 3000;

/**
 * Працює як useState, але значення читається з хмари й записується назад.
 * Повертає також ознаку loaded: чи отримано перше значення зі сховища.
 */
export function useSyncedState<T>(backend: Backend, key: string, initial: () => T): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const lastJson = useRef<string | null>(null); // останній текст, що збігається зі сховищем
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
      backend.write(key, json).catch(err => console.error('Помилка запису', key, err));
    }
  };

  // Читання
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) { done = true; setLoaded(true); }
    };
    const timeout = setTimeout(() => {
      // Мережі немає, а кешу ще немає: показуємо порожній стан і нічого не записуємо поверх.
      if (!done && lastJson.current === null) lastJson.current = JSON.stringify(initialRef.current());
      finish();
    }, FIRST_LOAD_TIMEOUT_MS);

    const unsub = backend.subscribe(key, (json, pendingLocal, fromCache) => {
      if (pendingLocal) return; // відлуння власного запису
      if (json !== null) {
        if (json !== lastJson.current) {
          lastJson.current = json;
          try { setValue(JSON.parse(json)); } catch { /* пошкоджений запис ігноруємо */ }
        }
        finish();
      } else if (!fromCache) {
        // Сервер підтвердив, що запису ще немає: починаємо з порожнього стану, не записуючи його.
        if (lastJson.current === null) lastJson.current = JSON.stringify(initialRef.current());
        finish();
      }
    });
    return () => { clearTimeout(timeout); unsub(); };
  }, [backend, key]);

  // Запис із затримкою
  useEffect(() => {
    if (!loaded) return;
    const json = JSON.stringify(value);
    if (json === lastJson.current) return;
    pending.current = json;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, WRITE_DELAY_MS);
  }, [value, loaded]);

  // Не втрачати останні зміни при згортанні чи закритті застосунку
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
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
