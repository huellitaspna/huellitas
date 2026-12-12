import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RedirectIfAuthed, RequireAuth } from './components/RequireAuth';
import { RequireAdmin } from './components/RequireAdmin';
import { PageLoader } from './components/ui';
import Landing from './pages/Landing';

// Todo lo que no es la portada se carga bajo demanda.
const Legal = lazy(() => import('./pages/Legal'));
const Directory = lazy(() => import('./pages/Directory'));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const PanelLayout = lazy(() => import('./pages/panel/PanelLayout'));
const MyAnimals = lazy(() => import('./pages/panel/MyAnimals'));
const NewAnimal = lazy(() => import('./pages/panel/NewAnimal'));
const AnimalDetail = lazy(() => import('./pages/panel/AnimalDetail'));
const Phones = lazy(() => import('./pages/panel/Phones'));
const Notifications = lazy(() => import('./pages/panel/Notifications'));
const Support = lazy(() => import('./pages/panel/Support'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminHome = lazy(() => import('./pages/admin/AdminHome'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminQr = lazy(() => import('./pages/admin/AdminQr'));
const AdminSupport = lazy(() => import('./pages/admin/AdminSupport'));
const AdminErrors = lazy(() => import('./pages/admin/AdminErrors'));
const AdminAudit = lazy(() => import('./pages/admin/AdminAudit'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const AdminDirectory = lazy(() => import('./pages/admin/AdminDirectory'));
const Account = lazy(() => import('./pages/panel/Account'));

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/guia" element={<Directory />} />
        <Route path="/privacidad" element={<Legal />} />
        <Route path="/terminos" element={<Legal />} />
        <Route element={<RedirectIfAuthed />}>
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Register />} />
          <Route path="/recuperar" element={<ForgotPassword />} />
        </Route>
        <Route path="/verificar-correo" element={<VerifyEmail />} />
        <Route path="/restablecer" element={<ResetPassword />} />
        <Route path="/panel" element={<RequireAuth />}>
          <Route element={<PanelLayout />}>
            <Route index element={<MyAnimals />} />
            <Route path="nueva" element={<NewAnimal />} />
            <Route path="mascota/:id" element={<AnimalDetail />} />
            <Route path="avisos" element={<Notifications />} />
            <Route path="telefonos" element={<Phones />} />
            <Route path="cuenta" element={<Account />} />
            <Route path="soporte" element={<Support />} />
          </Route>
        </Route>
        <Route path="/admin" element={<RequireAuth />}>
          <Route element={<RequireAdmin />}>
            <Route element={<AdminLayout />}>
              <Route index element={<AdminHome />} />
              <Route path="usuarios" element={<AdminUsers />} />
              <Route path="qr" element={<AdminQr />} />
              <Route path="guia" element={<AdminDirectory />} />
              <Route path="soporte" element={<AdminSupport />} />
              <Route path="errores" element={<AdminErrors />} />
              <Route path="auditoria" element={<AdminAudit />} />
              <Route path="parametros" element={<AdminSettings />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
