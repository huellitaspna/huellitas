import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  fullName: string | null;
  /** null mientras se consulta. Es solo para mostrar u ocultar pantallas: la seguridad real está en la base de datos. */
  isAdmin: boolean | null;
  setFullName: (name: string) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState<string | null>(null);
  // Resultado de is_admin para un usuario concreto; mientras no coincida con la sesión actual, el rol es "desconocido" (null).
  const [adminInfo, setAdminInfo] = useState<{ id: string; value: boolean } | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    // Dentro del callback solo se actualiza el estado (sin llamar a Supabase) para evitar bloqueos.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) { setFullName(null); return; }
    let active = true;
    supabase.from('profiles').select('full_name').eq('id', userId).maybeSingle()
      .then(({ data }) => { if (active) setFullName((data as { full_name: string } | null)?.full_name ?? null); });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    Promise.resolve(supabase.rpc('is_admin'))
      .then(({ data }) => { if (active) setAdminInfo({ id: userId, value: data === true }); })
      .catch(() => { if (active) setAdminInfo({ id: userId, value: false }); });
    return () => { active = false; };
  }, [userId]);
  const isAdmin: boolean | null = loading ? null : !userId ? false : adminInfo?.id === userId ? adminInfo.value : null;

  const value = useMemo<AuthState>(() => ({
    session,
    user: session?.user ?? null,
    loading,
    fullName,
    isAdmin,
    setFullName,
    signOut: async () => { await supabase.auth.signOut(); },
  }), [session, loading, fullName, isAdmin]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
