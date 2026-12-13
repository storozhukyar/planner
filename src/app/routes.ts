import { Suspense, createElement, lazy, type ComponentType } from 'react';
import { createHashRouter, redirect } from 'react-router';

function lazyRoute<T extends ComponentType<Record<string, never>>>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string
) {
  const LazyComp = lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as T };
  });
  return function RouteWrapper() {
    const fallback = createElement(
      'div',
      { className: 'flex min-h-[45vh] items-center justify-center' },
      createElement('div', {
        className: 'h-7 w-7 animate-spin rounded-full border-3 border-blue-500/20 border-t-blue-600',
      })
    );
    return createElement(Suspense, { fallback }, createElement(LazyComp));
  };
}

const Layout = lazyRoute(() => import('./components/Layout'), 'Layout');
const Onboarding = lazyRoute(() => import('./pages/Onboarding'), 'Onboarding');
const Dashboard = lazyRoute(() => import('./pages/Dashboard'), 'Dashboard');
const Planner = lazyRoute(() => import('./pages/Planner'), 'Planner');
const Notes = lazyRoute(() => import('./pages/Notes'), 'Notes');
const Strategy = lazyRoute(() => import('./pages/Strategy'), 'Strategy');
const Finance = lazyRoute(() => import('./pages/Finance'), 'Finance');
const Analytics = lazyRoute(() => import('./pages/Analytics'), 'Analytics');
const Evolution = lazyRoute(() => import('./pages/Evolution'), 'Evolution');
const History = lazyRoute(() => import('./pages/History'), 'History');
const Notifications = lazyRoute(() => import('./pages/Notifications'), 'Notifications');
const Settings = lazyRoute(() => import('./pages/Settings'), 'Settings');
const ExportData = lazyRoute(() => import('./pages/ExportData'), 'ExportData');

export const router = createHashRouter([
  { path: '/onboarding', Component: Onboarding },
  { path: '/notifications', Component: Notifications },
  { path: '/history', Component: History },
  { path: '/settings', Component: Settings },
  { path: '/export', Component: ExportData },
  {
    path: '/',
    Component: Layout,
    children: [
      { index: true, Component: Dashboard },
      { path: 'planner', Component: Planner },
      { path: 'notes', Component: Notes },
      { path: 'strategy', Component: Strategy },
      { path: 'finance', Component: Finance },
      { path: 'analytics', Component: Analytics },
      { path: 'evolution', Component: Evolution },
      { path: 'about', loader: () => redirect('/evolution') },
    ],
  },
]);
