import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const notify = () => {
  listeners.forEach((listener) => {
    listener();
  });
};

let previous: string | null = null;

/** The page of this app that was open before the current one. */
export const previousPath = (): string | null => previous;

export function navigate(path: string): void {
  previous = location.pathname;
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

const PAGES = {
  '/': 'home',
  '/lobby': 'lobby',
  '/sign-in': 'signIn',
  '/sign-up': 'signUp',
  '/confirm': 'confirm',
  '/forgot': 'forgot',
  '/reset': 'reset',
  '/account': 'account',
} as const;

export type Route =
  | { page: (typeof PAGES)[keyof typeof PAGES] | 'notFound' }
  | { page: 'match' | 'verify'; id: string }
  | { page: 'player'; name: string };

const isPage = (path: string): path is keyof typeof PAGES => Object.hasOwn(PAGES, path);

export function parseRoute(path: string): Route {
  if (isPage(path)) return { page: PAGES[path] };
  const [, name] = /^\/player\/([0-9A-Za-z_-]+)\/?$/.exec(path) ?? [];
  if (name !== undefined) return { page: 'player', name };
  const [, id, verify] = /^\/match\/([0-9A-Za-z]{12})(\/verify)?\/?$/.exec(path) ?? [];
  if (id === undefined) return { page: 'notFound' };
  return { page: verify ? 'verify' : 'match', id };
}

export const matchPath = (id: string): string => `/match/${id}`;
export const playerPath = (name: string): string => `/player/${name}`;
export const verifyPath = (id: string): string => `/match/${id}/verify`;

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => location.pathname));
}
