import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { firebaseConfig } from '../firebase-config';

/** Чи вставлені справжні налаштування Firebase. */
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('ВСТАВТЕ'));

/**
 * Локальний режим: коли налаштування Firebase не задано,
 * дані зберігаються локально в браузері (localStorage), а вхід вимкнено.
 */
export const isLocalMode = !isFirebaseConfigured;

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;

export const auth = app ? getAuth(app) : null;

// Кеш у браузері: застосунок відкривається й працює без мережі, зміни синхронізуються пізніше.
export const db = app
  ? initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  : null;
