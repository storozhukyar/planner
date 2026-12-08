import { Outlet, NavLink, useNavigate, Navigate } from 'react-router';
import { LayoutDashboard, CalendarDays, Crosshair, Wallet, LineChart, Bell, Info } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';

export function Layout() {
  const { unreadCount, userProfile } = useAppContext();
  const { t } = useLanguage();
  const navigate = useNavigate();

  if (!userProfile.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <div className="flex flex-col h-screen bg-[#f8fafc] dark:bg-[#121212] overflow-hidden text-gray-900 dark:text-gray-100">
      <main className="flex-1 overflow-y-auto pb-[80px]">
        <div className="max-w-md mx-auto min-h-full bg-[#f8fafc] dark:bg-[#121212]">
          <Outlet />
        </div>
      </main>

      {/* Tab Bar */}
      <nav className="fixed bottom-0 w-full z-50">
        <div className="absolute inset-x-0 bottom-0 h-[80px] bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-xl border-t border-gray-200/50 dark:border-gray-800 shadow-[0_-8px_30px_rgba(0,0,0,0.04)]" />
        <div className="max-w-md mx-auto relative h-[80px] flex justify-around items-center px-2 pb-safe">
          <NavItem to="/" icon={<LayoutDashboard size={20} strokeWidth={2.5} />} label={t('nav.dashboard')} />
          <NavItem to="/planner" icon={<CalendarDays size={20} strokeWidth={2.5} />} label={t('nav.planner')} />
          <NavItem to="/strategy" icon={<Crosshair size={20} strokeWidth={2.5} />} label={t('nav.strategy')} />
          <NavItem to="/finance" icon={<Wallet size={20} strokeWidth={2.5} />} label={t('nav.finance')} />
          <NavItem to="/analytics" icon={<LineChart size={20} strokeWidth={2.5} />} label={t('nav.analytics')} />
          <NavItem to="/about" icon={<Info size={20} strokeWidth={2.5} />} label="Про NEXOS" />

          {unreadCount > 0 && (
            <button
              onClick={() => navigate('/notifications')}
              className="absolute -top-5 right-3 w-10 h-10 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-rose-500/40 animate-bounce"
            >
              <Bell size={18} />
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-white text-rose-600 rounded-full text-[9px] font-black flex items-center justify-center border-2 border-rose-500">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}

function NavItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center w-16 h-full gap-1.5 transition-all duration-300 relative ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-blue-600 dark:bg-blue-400 rounded-b-full shadow-[0_2px_8px_rgba(37,99,235,0.4)]" />
          )}
          <div className={`mt-1 transition-transform duration-300 ${isActive ? '-translate-y-0.5' : ''}`}>
            {icon}
          </div>
          <span className={`text-[10px] font-semibold tracking-wide truncate max-w-[56px] text-center ${isActive ? 'opacity-100' : 'opacity-80'}`}>
            {label}
          </span>
        </>
      )}
    </NavLink>
  );
}
