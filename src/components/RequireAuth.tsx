import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { PageLoader } from './ui';

/** Protege las rutas privadas. La seguridad real la aplica RLS; esto solo evita mostrar pantallas vacías. */
export function RequireAuth() {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Evita que una persona con sesión vea login/registro. */
export function RedirectIfAuthed() {
  const { session, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (session) return <Navigate to="/panel" replace />;
  return <Outlet />;
}
