import { vi } from 'vitest';

/** Doble de prueba del cliente de Supabase. Cada test ajusta las funciones que necesita. */
export const authMock = {
  session: null as null | { user: { id: string; email: string } },
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
};

export const supabaseMock = {
  auth: {
    getSession: vi.fn(async () => ({ data: { session: authMock.session } })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
    signInWithPassword: (...a: unknown[]) => authMock.signInWithPassword(...a),
    signUp: (...a: unknown[]) => authMock.signUp(...a),
    resend: (...a: unknown[]) => authMock.resend(...a),
    resetPasswordForEmail: (...a: unknown[]) => authMock.resetPasswordForEmail(...a),
    updateUser: (...a: unknown[]) => authMock.updateUser(...a),
    signOut: () => authMock.signOut(),
  },
  from: vi.fn(() => {
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'limit', 'in', 'insert', 'update', 'delete']) chain[m] = () => chain;
    chain.maybeSingle = async () => ({ data: null, error: null });
    chain.single = async () => ({ data: null, error: null });
    chain.then = (res: (v: unknown) => void) => res({ data: [], error: null });
    return chain;
  }),
  storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: null }), remove: async () => ({ error: null }), upload: async () => ({ error: null }) }) },
};
