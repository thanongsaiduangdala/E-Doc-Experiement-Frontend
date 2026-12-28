import type { ReactNode } from 'react';

/**
 * The top line of a document or letter: back, the title in the middle with its details under it,
 * and the account box on the right (.topline, placed by CSS). `children` stand beside the title.
 */
export function DocHeader({ back, title, details, children }: { back: ReactNode; title: string; details: ReactNode; children?: ReactNode }) {
  return (
    <div className="dtbar">
      {back}
      <header className="dhead">
        <h1>{title}</h1>
        {children}
        <p className="muted">{details}</p>
      </header>
    </div>
  );
}
