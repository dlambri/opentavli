import type { ReactNode } from 'react';
import { navigate } from '../router.ts';

/** A link to another page of the app, without reloading it. */
export function Link(props: { to: string; children: ReactNode; label?: string }) {
  const { to, children, label } = props;
  return (
    <a
      href={to}
      aria-label={label}
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
