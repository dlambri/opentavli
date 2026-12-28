import {
  errorSchema,
  historyPageSchema,
  lobbySchema,
  matchIdSchema,
  matchInfoSchema,
  matchRecordSchema,
  meSchema,
  profileSchema,
  ratingHistorySchema,
  transcriptSchema,
  type Account,
  type CreateMatch,
  type ErrorCode,
  type HistoryPage,
  type HistoryQuery,
  type MailLocale,
  type MatchInfo,
  type MatchRecord,
  type OpenMatch,
  type Pairing,
  type Profile,
  type RatingCategory,
  type RatingHistory,
  type SignIn,
  type SignUp,
  type Transcript,
} from '@opentavli/protocol';
import { z } from 'zod';

export class ApiError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}

export const errorCode = (error: unknown): ErrorCode =>
  error instanceof ApiError ? error.code : 'unavailable';

async function request<T>(schema: z.ZodType<T>, path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init);
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return schema.parse(body);
  const { data } = errorSchema.safeParse(body);
  throw new ApiError(data?.error ?? 'unavailable');
}

const createdSchema = z.object({ id: matchIdSchema });
const post = (body?: unknown): RequestInit => ({
  method: 'POST',
  ...(body !== undefined && {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }),
});

export const createMatch = (match: CreateMatch): Promise<{ id: string }> =>
  request(createdSchema, '/matches', post(match));

export const getMatch = (id: string): Promise<MatchInfo> =>
  request(matchInfoSchema, `/matches/${id}`, {});

export const joinMatch = (id: string): Promise<MatchInfo> =>
  request(matchInfoSchema, `/matches/${id}/join`, post());

export const cancelMatch = (id: string): Promise<MatchInfo> =>
  request(matchInfoSchema, `/matches/${id}/cancel`, post());

/** Offers a rematch, or accepts the one that the opponent has offered. */
export async function playRematch(id: string): Promise<string> {
  const rematch = await request(createdSchema, `/matches/${id}/rematch`, post());
  await joinMatch(rematch.id);
  return rematch.id;
}

export const getTranscript = (id: string): Promise<Transcript> =>
  request(transcriptSchema, `/matches/${id}/transcript`, {});

export const getRecord = (id: string): Promise<MatchRecord> =>
  request(matchRecordSchema, `/matches/${id}/record`, {});

export const getLobby = async (): Promise<OpenMatch[]> =>
  (await request(lobbySchema, '/lobby', {})).matches;

/** Quick pairing. The match may still wait for an opponent. */
export const findOpponent = (terms: Pairing): Promise<{ id: string }> =>
  request(createdSchema, '/lobby/pair', post(terms));

// Accounts

const nothingSchema = z.object({});
const account = (path: string, body?: unknown) =>
  request(nothingSchema, `/account${path}`, post(body));

export const getAccount = async (): Promise<Account | null> =>
  (await request(meSchema, '/account', {})).account;
export const signUp = (details: SignUp) => account('/sign-up', details);
export const signIn = (details: SignIn) => account('/sign-in', details);
export const signOut = () => account('/sign-out');
export const confirmEmail = (body: { token: string; password: string }) =>
  account('/confirm', body);
export const forgotPassword = (body: { email: string; locale: MailLocale }) =>
  account('/forgot-password', body);
export const resetPassword = (body: { token: string; password: string }) =>
  account('/reset-password', body);
export const deleteAccount = (password: string) => account('/delete', { password });
export const EXPORT_PATH = '/api/account/export';

// Profiles

const player = (name: string): string => `/players/${encodeURIComponent(name)}`;

export const getProfile = (name: string): Promise<Profile> =>
  request(profileSchema, player(name), {});

export const getRatingHistory = (name: string, category: RatingCategory): Promise<RatingHistory> =>
  request(ratingHistorySchema, `${player(name)}/ratings/${category}`, {});

export const getHistory = (name: string, query: HistoryQuery): Promise<HistoryPage> =>
  request(
    historyPageSchema,
    `${player(name)}/matches?${new URLSearchParams(query as Record<string, string>)}`,
    {},
  );
