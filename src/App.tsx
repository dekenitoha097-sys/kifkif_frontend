import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import './App.css';
import AuthenticatedLayout from './components/AuthenticatedLayout';
import BrandPanel from './components/BrandPanel';
import ExpensesPage from './screens/ExpensesPage';
import HomePage from './screens/HomePage';
import NewExpensePage from './screens/NewExpensePage';
import RoommatesPage from './screens/RoommatesPage';
import SettlePage from './screens/SettlePage';
import SignInPage from './screens/SignInPage';
import type { AuthResponse, AuthUser } from './types';

type ViewState = 'checking' | 'signed-out' | 'signed-in' | 'unavailable';

function AuthStatus({ onRetry }: { onRetry?: () => void }) {
  return (
    <main className="app-shell">
      <BrandPanel signedIn={false} />
      <section className="content-panel">
        {onRetry ? (
          <div className="state-panel">
            <p className="eyebrow">CONNEXION AU SERVEUR</p>
            <h2>Impossible de vérifier ta session</h2>
            <p className="form-intro">Vérifie que le backend est lancé et que la base de données est accessible.</p>
            <button className="primary-button" onClick={onRetry} type="button">Réessayer</button>
          </div>
        ) : (
          <div className="state-panel" role="status">
            <span className="loading-indicator" />
            <p>Vérification de ta session…</p>
          </div>
        )}
      </section>
    </main>
  );
}

function AppRoutes() {
  const [view, setView] = useState<ViewState>('checking');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [retry, setRetry] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      setView('checking');
      try {
        const response = await fetch('/api/auth', {
          credentials: 'same-origin',
          signal: controller.signal,
        });

        if (response.status === 401) {
          setUser(null);
          setView('signed-out');
          return;
        }

        if (!response.ok) throw new Error('SESSION_CHECK_FAILED');

        const data = (await response.json()) as AuthResponse;
        if (!data.user) throw new Error('SESSION_CHECK_FAILED');
        setUser(data.user);
        setView('signed-in');
      } catch {
        if (!controller.signal.aborted) setView('unavailable');
      }
    }

    void restoreSession();
    return () => controller.abort();
  }, [retry]);

  if (view === 'checking') return <AuthStatus />;
  if (view === 'unavailable') return <AuthStatus onRetry={() => setRetry((value) => value + 1)} />;

  if (view === 'signed-out') {
    return (
      <Routes>
        <Route path="/connexion" element={<SignInPage onSuccess={(authenticatedUser) => {
          setUser(authenticatedUser);
          setView('signed-in');
          navigate('/', { replace: true });
        }} />} />
        <Route path="*" element={<Navigate to="/connexion" replace state={{ from: location.pathname }} />} />
      </Routes>
    );
  }

  if (!user) return <Navigate to="/connexion" replace />;

  return (
    <Routes>
      <Route element={<AuthenticatedLayout user={user} onLogout={() => {
        setUser(null);
        setView('signed-out');
        navigate('/connexion?mode=login', { replace: true });
      }} />}>
        <Route index element={<HomePage user={user} />} />
        <Route path="depenses" element={<ExpensesPage />} />
        <Route path="depenses/nouvelle" element={<NewExpensePage />} />
        <Route path="regler" element={<SettlePage />} />
        <Route path="coloc" element={<RoommatesPage />} />
      </Route>
      <Route path="connexion" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;