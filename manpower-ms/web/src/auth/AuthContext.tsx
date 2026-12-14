import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, setCsrf, type Role } from '../lib/api';

export type { Role } from '../lib/api';

export type Me = {
  user: { id: number; email: string; fullName: string };
  role: Role;
  csrfToken: string;
};

type AuthValue = {
  status: 'loading' | 'anon' | 'authed';
  me: Me | null;
  role: Role | null;
  isCeo: boolean;
  isStaff: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (...roles: string[]) => boolean;
};

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ status: AuthValue['status']; me: Me | null }>({
    status: 'loading',
    me: null,
  });

  const apply = (me: Me | null) => {
    setCsrf(me?.csrfToken ?? '');
    setState(me ? { status: 'authed', me } : { status: 'anon', me: null });
  };

  useEffect(() => {
    const expire = () => { sessionStorage.setItem('signed-out', '1'); apply(null); };
    window.addEventListener('session-expired', expire);
    api<Me>('/auth/me').then(apply).catch(() => apply(null));
    return () => window.removeEventListener('session-expired', expire);
  }, []);

  const value: AuthValue = {
    ...state,
    role: state.me?.role ?? null,
    isCeo: state.me?.role === 'CEO',
    isStaff: state.me?.role === 'STAFF',
    login: async (email, password) => apply(await api<Me>('/auth/login', { method: 'POST', body: { email, password } })),
    logout: async () => {
      try {
        await api('/auth/logout', { method: 'POST' });
      } finally {
        apply(null);
      }
    },
    can: (...roles) => !!state.me && roles.includes(state.me.role),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
