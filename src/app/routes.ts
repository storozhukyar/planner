import { Suspense, createElement, lazy, type ComponentType } from 'react';
import { createHashRouter, redirect } from 'react-router';
import { Layout } from './components/Layout';
import { RouteErrorFallback, isDynamicImportError } from './components/RouteErrorFallback';
import { Dashboard } from './pages/Dashboard';
import { Planner } from './pages/Planner';
import { Notes } from './pages/Notes';
import { Strategy } from './pages/Strategy';
import { Finance } from './pages/Finance';
import { Settings } from './pages/Settings';

const CHUNK_RELOAD_STORAGE_KEY = 'nexos_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

async function loadWithRetry(
  loader: () => Promise<Record<string, unknown>>,
  retriesLeft = 2
): Promise<Record<string, unknown>> {
  try {
    return await loader();
  } catch (err) {
    if (retriesLeft > 0) {
      await new Promise(resolve => setTimeout(resolve, retriesLeft === 2 ? 250 : 600));
      return loadWithRetry(loader, retriesLeft - 1);
    }
    if (typeof window !== 'undefined' && isDynamicImportError(err)) {
      try {
        const lastReloadRaw = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
        const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
        if (!lastReloadAt || Date.now() - lastReloadAt > CHUNK_RELOAD_COOLDOWN_MS) {
          window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(Date.now()));
          window.location.reload();
          return new Promise(() => {
            // Keep Suspense pending while the browser reloads fresh assets
          });
        }
      } catch {
        // Ignore sessionStorage restrictions and fall through to RouteErrorFallback
      }
    }
    throw err;
  }
}

function lazyRoute<T extends ComponentType<Record<string, never>>>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string
) {
  const LazyComp = lazy(async () => {
    const mod = await loadWithRetry(loader);
    return { default: mod[exportName] as T };
  });
  return function RouteWrapper() {
    const fallback = createElement(
      'div',
      { className: 'flex min-h-[45vh] items-center justify-center' },
      createElement('div', {
        className: 'h-7 w-7 animate-spin rounded-full border-3 border-primary/20 border-t-primary',
      })
    );
    return createElement(Suspense, { fallback }, createElement(LazyComp));
  };
}

const Onboarding = lazyRoute(() => import('./pages/Onboarding'), 'Onboarding');
const Analytics = lazyRoute(() => import('./pages/Analytics'), 'Analytics');
const Evolution = lazyRoute(() => import('./pages/Evolution'), 'Evolution');
const History = lazyRoute(() => import('./pages/History'), 'History');
const Notifications = lazyRoute(() => import('./pages/Notifications'), 'Notifications');
const ExportData = lazyRoute(() => import('./pages/ExportData'), 'ExportData');

export const router = createHashRouter([
  { path: '/onboarding', Component: Onboarding, errorElement: createElement(RouteErrorFallback) },
  { path: '/notifications', Component: Notifications, errorElement: createElement(RouteErrorFallback) },
  { path: '/history', Component: History, errorElement: createElement(RouteErrorFallback) },
  { path: '/settings', Component: Settings, errorElement: createElement(RouteErrorFallback) },
  { path: '/export', Component: ExportData, errorElement: createElement(RouteErrorFallback) },
  {
    path: '/',
    Component: Layout,
    errorElement: createElement(RouteErrorFallback),
    children: [
      { index: true, Component: Dashboard, errorElement: createElement(RouteErrorFallback) },
      { path: 'planner', Component: Planner, errorElement: createElement(RouteErrorFallback) },
      { path: 'notes', Component: Notes, errorElement: createElement(RouteErrorFallback) },
      { path: 'strategy', Component: Strategy, errorElement: createElement(RouteErrorFallback) },
      { path: 'finance', Component: Finance, errorElement: createElement(RouteErrorFallback) },
      { path: 'analytics', Component: Analytics, errorElement: createElement(RouteErrorFallback) },
      { path: 'evolution', Component: Evolution, errorElement: createElement(RouteErrorFallback) },
      { path: 'about', loader: () => redirect('/evolution') },
    ],
  },
]);
