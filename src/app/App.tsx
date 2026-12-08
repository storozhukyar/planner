import { useMemo } from 'react';
import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { router } from './routes';
import { AppProvider } from './context/AppContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { AuthGate } from './auth/AuthGate';
import { cloudBackend, localBackend } from './data/sync';
import { isLocalMode } from './firebase';

function Authenticated() {
  const { user } = useAuth();
  const backend = useMemo(() => (isLocalMode ? localBackend() : cloudBackend(user!.uid)), [user!.uid]);
  return (
    <AppProvider key={user!.uid} backend={backend} user={user!}>
      <RouterProvider router={router} />
    </AppProvider>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AuthGate>
          <Authenticated />
        </AuthGate>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </LanguageProvider>
  );
}
