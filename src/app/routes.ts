import { createHashRouter } from 'react-router';
import { Layout } from './components/Layout';
import { Onboarding } from './pages/Onboarding';
import { Dashboard } from './pages/Dashboard';
import { Planner } from './pages/Planner';
import { Strategy } from './pages/Strategy';
import { Finance } from './pages/Finance';
import { Analytics } from './pages/Analytics';
import { History } from './pages/History';
import { Notifications } from './pages/Notifications';
import { Settings } from './pages/Settings';
import { ExportData } from './pages/ExportData';
import { About } from './pages/About';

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
      { path: 'strategy', Component: Strategy },
      { path: 'finance', Component: Finance },
      { path: 'analytics', Component: Analytics },
      { path: 'about', Component: About },
    ],
  },
]);
