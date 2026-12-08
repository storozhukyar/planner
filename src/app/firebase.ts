import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { firebaseConfig } from '../firebase-config';

/** Чи вставлені справжні налаштування Firebase. */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  !firebaseConfig.apiKey.startsWith('ВСТАВТЕ')
);

/**
 * Локальний режим працює лише під час локальної розробки (DEV), коли не задано Firebase.
 * У зібраному сайті (PROD) без налаштувань Firebase показується екран підключення, а не вхід без верифікації.
 */
export const isLocalMode = import.meta.env.DEV && !isFirebaseConfigured;

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;

export const auth = app ? getAuth(app) : null;

// Кеш у браузері: застосунок відкривається й працює без мережі, зміни синхронізуються пізніше.
export const db = app
  ? initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  : null;
