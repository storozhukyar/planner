import { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { NexosLogo } from '../components/NexosLogo';

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#0f172a] via-[#1e3a5f] to-[#0f172a] p-5">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <NexosLogo size={72} />
          <h1 className="mt-4 text-3xl font-black tracking-widest text-white">NEXOS</h1>
          <p className="mt-1 text-sm text-blue-300">Особистий планер</p>
        </div>
        {children}
      </div>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[28px] border border-white/20 bg-white/95 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl dark:bg-gray-900/95">
      {children}
    </div>
  );
}

export function Splash() {
  return (
    <Shell>
      <div className="flex justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-white/20 border-t-white" />
      </div>
    </Shell>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { status, user, error, signIn, signOut } = useAuth();

  if (status === 'ready') return <>{children}</>;
  if (status === 'loading' || status === 'checking') return <Splash />;

  if (status === 'unconfigured') {
    return (
      <Shell>
        <Card>
          <h2 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">Firebase ще не налаштовано</h2>
          <p className="mb-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            Для входу через Google, верифікації пошти та синхронізації між пристроями додайте параметри вашого проєкту Firebase:
          </p>
          <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-400">
            <li>• або вставте значення <code className="rounded bg-gray-100 px-1 py-0.5 font-mono dark:bg-gray-800">firebaseConfig</code> у файл <code className="rounded bg-gray-100 px-1 py-0.5 font-mono dark:bg-gray-800">src/firebase-config.ts</code>;</li>
            <li>• або задайте змінні <code className="rounded bg-gray-100 px-1 py-0.5 font-mono dark:bg-gray-800">VITE_FIREBASE_*</code> у GitHub Secrets.</li>
          </ul>
        </Card>
      </Shell>
    );
  }

  if (status === 'denied') {
    return (
      <Shell>
        <Card>
          <h2 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">Немає доступу</h2>
          <p className="mb-5 text-sm text-gray-600 dark:text-gray-400">
            Обліковий запис <b>{user?.email}</b> не внесено до списку дозволених (<code className="rounded bg-gray-100 px-1 py-0.5 text-xs dark:bg-gray-800">allowed</code>) або пошта не підтверджена.
          </p>
          <button
            onClick={signOut}
            className="w-full rounded-xl bg-gray-100 py-3 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            Увійти з іншим обліковим записом
          </button>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <Card>
        <h2 className="mb-1 text-xl font-bold text-gray-900 dark:text-white">Вхід і верифікація</h2>
        <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">
          Увійдіть через обліковий запис Google. Ваші дані прив’язуються до підтвердженої пошти та синхронізуються між усіма пристроями.
        </p>
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:border-rose-900/30 dark:bg-rose-900/20 dark:text-rose-400">
            {error}
          </div>
        )}
        <button
          onClick={signIn}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-3.5 font-bold text-gray-800 shadow-sm transition-all hover:bg-gray-50 active:scale-[0.98] dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
        >
          <GoogleMark />
          Увійти через Google
        </button>
      </Card>
    </Shell>
  );
}
