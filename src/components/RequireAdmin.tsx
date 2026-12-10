import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { PageLoader } from './ui';

/**
 * Oculta el panel de administración a quien no es administrador.
 * Es solo comodidad de interfaz: cada función de la base verifica el rol por su cuenta.
 */
export function RequireAdmin() {
  const { isAdmin, loading } = useAuth();
  if (loading || isAdmin === null) return <PageLoader />;
  if (!isAdmin) return <Navigate to="/panel" replace />;
  return <Outlet />;
}
