import { useEffect, useMemo, useState } from 'react';
import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { router } from './routes';
import { AppErrorBoundary } from './components/RouteErrorFallback';
import { AppProvider } from './context/AppContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { AuthGate } from './auth/AuthGate';
import { cloudBackend, localBackend } from './data/sync';
import { isLocalMode } from './firebase';
import { ExternalCalendarProvider } from './context/ExternalCalendarContext';

function Authenticated({
  holdSplash,
  onSkipSplash,
  onSplashInteract,
}: {
  holdSplash: boolean;
  onSkipSplash: () => void;
  onSplashInteract: () => void;
}) {
  const { user } = useAuth();
  const backend = useMemo(() => (isLocalMode ? localBackend() : cloudBackend(user!.uid)), [user!.uid]);
  return (
    <AppProvider
      key={user!.uid}
      backend={backend}
      user={user!}
      holdSplash={holdSplash}
      onSkipSplash={onSkipSplash}
      onSplashInteract={onSplashInteract}
    >
      <ExternalCalendarProvider userId={user!.uid}>
        <AppErrorBoundary>
          <RouterProvider router={router} />
        </AppErrorBoundary>
      </ExternalCalendarProvider>
    </AppProvider>
  );
}

export default function App() {
  const [introDone, setIntroDone] = useState(false);
  const [splashInteractCount, setSplashInteractCount] = useState(0);

  useEffect(() => {
    if (introDone) return;
    const delay = splashInteractCount === 0 ? 2500 : 4000;
    const timer = window.setTimeout(() => setIntroDone(true), delay);
    return () => window.clearTimeout(timer);
  }, [introDone, splashInteractCount]);

  return (
    <LanguageProvider>
      <AuthProvider>
        <AuthGate>
          <Authenticated
            holdSplash={!introDone}
            onSkipSplash={() => setIntroDone(true)}
            onSplashInteract={() => setSplashInteractCount(c => c + 1)}
          />
        </AuthGate>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </LanguageProvider>
  );
}
