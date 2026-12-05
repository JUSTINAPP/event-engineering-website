import type { ReactNode } from "react";

/** The top of a page: its title, a line about it, and anything you can do with the whole page. */
export function PageHead({ title, record, help, children }: { title: string; /** A job or a person, so not in capitals */ record?: boolean; help?: ReactNode; children?: ReactNode }) {
  return (
    <header className="admin__head">
      <div>
        <h1 data-record={record || undefined}>{title}</h1>
        {help && <p className="admin__help">{help}</p>}
      </div>
      {children}
    </header>
  );
}

/** Nothing to show: say why, and what to do next. */
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="admin__empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

/** The shape of a page while it loads. */
export function Skeleton() {
  return (
    <div className="admin__skeleton" role="status">
      <span className="visually-hidden">Loading…</span>
      <i />
      <i />
      {Array.from({ length: 6 }, (_, n) => (
        <div key={n}>
          <i />
          <span>
            <i />
            <i />
          </span>
        </div>
      ))}
    </div>
  );
}
