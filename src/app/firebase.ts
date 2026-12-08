import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { firebaseConfig } from '../firebase-config';

/** Чи вставлені справжні налаштування Firebase. */
export const isFirebaseConfigured = !firebaseConfig.apiKey.startsWith('ВСТАВТЕ');

/**
 * Локальний режим: лише під час розробки (npm run dev) без налаштувань Firebase.
 * Дані тоді лежать у браузері, а вхід вимкнено. У зібраній версії цей режим недоступний.
 */
export const isLocalMode = !isFirebaseConfigured && import.meta.env.DEV;

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;

export const auth = app ? getAuth(app) : null;

// Кеш у браузері: застосунок відкривається й працює без мережі, зміни синхронізуються пізніше.
export const db = app
  ? initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  : null;
