import type { ReactNode } from 'react';
import { Logo } from '../../components/ui';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="auth-wrap">
      <div className="container" style={{ paddingTop: 20 }}><Logo /></div>
      <main className="card auth-card">
        <h1>{title}</h1>
        {subtitle && <p className="muted" style={{ marginTop: 0 }}>{subtitle}</p>}
        {children}
      </main>
    </div>
  );
}
