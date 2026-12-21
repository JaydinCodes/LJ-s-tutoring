import { useEffect, type ReactNode } from 'react';

export function AccountShell({ title, description, children }: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} | Project Odysseus`;
  }, [title]);

  return (
    <main className="studio-account">
      <aside className="studio-frontispiece" aria-label="Project Odysseus">
        <a className="studio-wordmark" href="/">
          <img src="/assets/learning-studio/brand-mark.webp" alt="" width="48" height="48" />
          Project Odysseus
        </a>
        <div className="studio-motto">Understand.<br />Apply.<br /><em>Empower.</em></div>
      </aside>
      <section className="studio-account-pane" aria-labelledby="account-title">
        <div className="studio-account-content">
          <h1 id="account-title">{title}</h1>
          {description && <p className="studio-intro">{description}</p>}
          {children}
        </div>
      </section>
    </main>
  );
}
