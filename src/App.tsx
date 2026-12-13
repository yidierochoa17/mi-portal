import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthView } from './components/AuthView';
import { PortalDashboard } from './components/PortalDashboard';
import { fetchPortalProfile, logoutAccount } from './services/api';
import type { AuthSessionResponse, LoginRecord, PortalUser } from './types/portal';

interface PortalSessionState {
  user: PortalUser;
  currentLogin: LoginRecord | null;
  recentLogins: LoginRecord[];
  totalLogins: number;
  justAuthenticatedAction: 'login' | 'register' | null;
}

export default function App() {
  const [session, setSession] = useState<PortalSessionState | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    fetchPortalProfile()
      .then((profile) => {
        if (!active) return;
        setSession({
          user: profile.user,
          currentLogin: profile.currentLogin,
          recentLogins: profile.recentLogins,
          totalLogins: profile.totalLogins,
          justAuthenticatedAction: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleAuthSuccess = useCallback(
    (data: AuthSessionResponse, action: 'login' | 'register') => {
      setSession({
        user: data.user,
        currentLogin: data.currentLogin,
        recentLogins: data.recentLogins,
        totalLogins: data.totalLogins,
        justAuthenticatedAction: action,
      });
    },
    [],
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const profile = await fetchPortalProfile();
      setSession((prev) => ({
        user: profile.user,
        currentLogin: profile.currentLogin,
        recentLogins: profile.recentLogins,
        totalLogins: profile.totalLogins,
        justAuthenticatedAction: prev?.justAuthenticatedAction ?? null,
      }));
    } catch {
      setSession(null);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutAccount();
    setSession(null);
  }, []);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-blue-700" aria-hidden="true" />
          <span>Verificando sesión en Mi Portal...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthView onSuccess={handleAuthSuccess} />;
  }

  return (
    <PortalDashboard
      user={session.user}
      currentLogin={session.currentLogin}
      recentLogins={session.recentLogins}
      totalLogins={session.totalLogins}
      justAuthenticatedAction={session.justAuthenticatedAction}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      onLogout={handleLogout}
    />
  );
}
