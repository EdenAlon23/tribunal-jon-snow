import type { ReactNode } from 'react';

export function ScriptedNote({ children }: { children?: ReactNode }) {
  return (
    <p className="scripted-note">
      <strong>Scripted stand-in.</strong> These answers were written in advance. No model took part in this trial. {children}
    </p>
  );
}

export const ScriptedTag = () => <span className="scripted-tag">Scripted, no model</span>;

export function Loading({ children }: { children: string }) {
  return <p className="notice" role="status">{children}</p>;
}

export function Problem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="notice problem" role="alert">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
