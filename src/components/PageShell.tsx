import type { ReactNode } from 'react';

type PageShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
};

export default function PageShell({ eyebrow, title, description, children }: PageShellProps) {
  return (
    <main className="page-screen">
      <header className="page-heading">
        <a className="page-brand" href="/" aria-label="KifKif, accueil">KifKif</a>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="form-intro">{description}</p>
      </header>
      <div className="page-content">{children}</div>
    </main>
  );
}