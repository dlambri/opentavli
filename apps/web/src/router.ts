import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const notify = () => {
  listeners.forEach((listener) => {
    listener();
  });
};

export function navigate(path: string): void {
  history.pushState(null, '', path);
  window.scrollTo(0, 0);
  notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

export type Route =
  { page: 'home' } | { page: 'match' | 'verify'; id: string } | { page: 'notFound' };

export function parseRoute(path: string): Route {
  if (path === '/') return { page: 'home' };
  const [, id, verify] = /^\/match\/([0-9A-Za-z]{12})(\/verify)?\/?$/.exec(path) ?? [];
  if (id === undefined) return { page: 'notFound' };
  return { page: verify ? 'verify' : 'match', id };
}

export const matchPath = (id: string): string => `/match/${id}`;
export const verifyPath = (id: string): string => `/match/${id}/verify`;

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => location.pathname));
}
