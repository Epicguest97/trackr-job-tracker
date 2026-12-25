import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import Spinner from './components/Spinner';

function SessionError() {
  const { sessionError, retrySession, logout } = useAuth();
  return (
    <main className="spinner-page">
      <div className="empty session-error">
        <h3>Can't restore your session</h3>
        <p className="muted">{sessionError}</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={logout}>Log out</button>
          <button className="btn btn-primary" onClick={retrySession}>Retry</button>
        </div>
      </div>
    </main>
  );
}

function Protected({ children }) {
  const { user, loading, sessionError } = useAuth();
  if (loading) return <Spinner fullPage />;
  if (!user && sessionError) return <SessionError />;
  return user ? children : <Navigate to="/login" replace />;
}

function GuestOnly({ children }) {
  const { user, loading, sessionError } = useAuth();
  if (loading) return <Spinner fullPage />;
  if (!user && sessionError) return <Navigate to="/" replace />;
  return user ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Protected><DashboardPage /></Protected>} />
      <Route path="/login" element={<GuestOnly><AuthPage mode="login" /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><AuthPage mode="register" /></GuestOnly>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
