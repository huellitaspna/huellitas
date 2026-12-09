import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RedirectIfAuthed, RequireAuth } from './components/RequireAuth';
import { PageLoader } from './components/ui';
import Landing from './pages/Landing';

// Todo lo que no es la portada se carga bajo demanda.
const Legal = lazy(() => import('./pages/Legal'));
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
const Account = lazy(() => import('./pages/panel/Account'));

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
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
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
