import { VARIANTS, type Variant } from '@opentavli/rules';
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
  '/new': 'new',
  '/play': 'play',
  '/lobby': 'lobby',
  '/invite': 'invite',
  '/games': 'games',
  '/sign-in': 'signIn',
  '/sign-up': 'signUp',
  '/confirm': 'confirm',
  '/forgot': 'forgot',
  '/reset': 'reset',
  '/account': 'account',
  '/replay': 'replay',
  '/position': 'position',
  '/editor': 'editor',
  '/learn': 'learn',
  '/puzzles': 'puzzles',
  '/rules': 'rules',
  '/history': 'history',
  '/privacy': 'privacy',
  '/tools': 'tools',
  '/openings': 'openings',
  '/import': 'import',
  '/community': 'community',
  '/watch': 'watch',
  '/leaderboard': 'leaderboard',
  '/tournaments': 'tournaments',
  '/players': 'players',
  '/moderation': 'moderation',
  '/admin': 'admin',
  '/admin/games': 'adminGames',
} as const;

export type Route =
  | { page: (typeof PAGES)[keyof typeof PAGES] | 'notFound' }
  | { page: 'match' | 'verify' | 'matchReplay' | 'tournament' | 'deviceGame'; id: string }
  | { page: 'player'; name: string }
  | { page: 'lesson'; variant: Variant };

const isPage = (path: string): path is keyof typeof PAGES => Object.hasOwn(PAGES, path);

export function parseRoute(path: string): Route {
  if (isPage(path)) return { page: PAGES[path] };
  const [, name] = /^\/player\/([0-9A-Za-z_-]+)\/?$/.exec(path) ?? [];
  if (name !== undefined) return { page: 'player', name };
  const lesson = VARIANTS.find((variant) => path === lessonPath(variant));
  if (lesson) return { page: 'lesson', variant: lesson };
  const [, tournament] = /^\/tournament\/([0-9A-Za-z]{12})\/?$/.exec(path) ?? [];
  if (tournament !== undefined) return { page: 'tournament', id: tournament };
  const [, watched] = /^\/admin\/games\/([0-9A-Za-z]{12})\/?$/.exec(path) ?? [];
  if (watched !== undefined) return { page: 'deviceGame', id: watched };
  const [, id, part] = /^\/match\/([0-9A-Za-z]{12})(\/verify|\/replay)?\/?$/.exec(path) ?? [];
  if (id === undefined) return { page: 'notFound' };
  return { page: part === '/verify' ? 'verify' : part ? 'matchReplay' : 'match', id };
}

export const matchPath = (id: string): string => `/match/${id}`;
export const tournamentPath = (id: string): string => `/tournament/${id}`;
/** The ways to play that the form for a new match can begin with. */
export const WAYS = ['bot', 'device', 'player', 'link', 'lobby'] as const;
export type Way = (typeof WAYS)[number];
/** The match that is being played on this device. */
export const PLAY = '/play';
export const newMatchPath = (way: Way): string => `/new#${way}`;
/** The page for inviting someone. */
export const invitePath = (name: string): string => `/invite#${name}`;
export const playerPath = (name: string): string => `/player/${name}`;
export const replayPath = (id: string): string => `/match/${id}/replay`;
/** The position is behind `#`, because it has dots like a file name. */
export const positionPath = (position: string, dice?: readonly number[]): string =>
  `/position#${position}${dice ? `/${dice.join('')}` : ''}`;
export const editorPath = (position: string): string => `/editor#${position}`;
export const lessonPath = (variant: Variant): string => `/learn/${variant}`;
export const puzzlePath = (id: string): string => `/puzzles#${id}`;
/** A game against the computer, for administrators. */
export const deviceGamePath = (id: string): string => `/admin/games/${id}`;
export const verifyPath = (id: string): string => `/match/${id}/verify`;

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => location.pathname));
}

/** The part of the address after `#`. */
export const useHash = (): string => useSyncExternalStore(subscribe, () => location.hash.slice(1));

/** Changes the address without a new entry in the history. */
export function replaceAddress(path: string): void {
  history.replaceState(null, '', path);
  notify();
}
