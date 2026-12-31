import {
  adminAccountsSchema,
  adminGamesSchema,
  adminStateSchema,
  auditSchema,
  caseSchema,
  connectionsSchema,
  deviceGameSchema,
  errorSchema,
  historyPageSchema,
  leaderboardSchema,
  liveMatchesSchema,
  lobbySchema,
  matchIdSchema,
  matchInfoSchema,
  matchRecordSchema,
  meSchema,
  ownMatchesSchema,
  playerListSchema,
  profileSchema,
  pushKeySchema,
  ratingHistorySchema,
  relationSchema,
  reportedGameSchema,
  reportsSchema,
  siteSchema,
  tournamentPageSchema,
  tournamentsSchema,
  transcriptSchema,
  type Account,
  type AccountSettings,
  type AdminAccounts,
  type AdminGames,
  type AdminState,
  type Audit,
  type Case,
  type Connections,
  type CreateMatch,
  type CreateReport,
  type CreateTournament,
  type DeviceGame,
  type ErrorCode,
  type HistoryPage,
  type HistoryQuery,
  type Leaderboard,
  type LiveMatchInfo,
  type Locale,
  type MatchInfo,
  type MatchRecord,
  type OpenMatch,
  type OwnMatches,
  type Pairing,
  type PlayerList,
  type PlayersQuery,
  type Profile,
  type RatingCategory,
  type RatingHistory,
  type Relation,
  type Report,
  type ReportGame,
  type Sanction,
  type SignIn,
  type SignUp,
  type Site,
  type SiteSettings,
  type Subscribe,
  type Tournament,
  type TournamentPage,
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

const nothingSchema = z.object({});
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

export const declineInvitation = (id: string) =>
  request(nothingSchema, `/matches/${id}/decline`, post());

/** Invitations for this person, and their matches that have not ended. */
export const getOwnMatches = (): Promise<OwnMatches> =>
  request(ownMatchesSchema, '/own-matches', {});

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

export const changeAccount = (settings: AccountSettings) =>
  request(nothingSchema, '/account/settings', post(settings));

const account = (path: string, body?: unknown) =>
  request(nothingSchema, `/account${path}`, post(body));

export const getAccount = async (): Promise<Account | null> =>
  (await request(meSchema, '/account', {})).account;
export const signUp = (details: SignUp) => account('/sign-up', details);
export const signIn = (details: SignIn) => account('/sign-in', details);
export const signOut = () => account('/sign-out');
export const confirmEmail = (body: { token: string; password: string }) =>
  account('/confirm', body);
export const forgotPassword = (body: { email: string; locale: Locale }) =>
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

// Community

export const getLiveMatches = async (): Promise<LiveMatchInfo[]> =>
  (await request(liveMatchesSchema, '/live', {})).matches;

export const getPlayers = (query: PlayersQuery): Promise<PlayerList> => {
  const { search, order, page } = query;
  const params = new URLSearchParams({ search, order, page: String(page) });
  return request(playerListSchema, `/players?${params}`, {});
};

export const getPushKey = async (): Promise<string | null> =>
  (await request(pushKeySchema, '/notifications/key', {})).key;
export const subscribe = (body: Subscribe) =>
  request(nothingSchema, '/notifications/subscribe', post(body));
export const unsubscribe = (endpoint: string) =>
  request(nothingSchema, '/notifications/unsubscribe', post({ endpoint }));

/** What administrators have set, as far as everyone may know it. */
export const getSite = (): Promise<Site> => request(siteSchema, '/site', {});

export const getLeaderboard = (category: RatingCategory): Promise<Leaderboard> =>
  request(leaderboardSchema, `/leaderboards/${category}`, {});

export const getConnections = (): Promise<Connections> =>
  request(connectionsSchema, '/connections', {});
export const getRelation = (name: string): Promise<Relation> =>
  request(relationSchema, `${player(name)}/relation`, {});
export const setRelation = (
  name: string,
  what: 'follow' | 'block',
  on: boolean,
): Promise<Relation> => request(relationSchema, `${player(name)}/${what}`, post({ on }));

export const sendReport = (report: CreateReport) =>
  request(nothingSchema, '/reports', post(report));

export const getTournaments = async (): Promise<Tournament[]> =>
  (await request(tournamentsSchema, '/tournaments', {})).tournaments;
export const getTournament = (id: string): Promise<TournamentPage> =>
  request(tournamentPageSchema, `/tournaments/${id}`, {});
export const createTournament = (tournament: CreateTournament): Promise<{ id: string }> =>
  request(createdSchema, '/tournaments', post(tournament));
export const changeTournament = (id: string, what: 'join' | 'leave' | 'cancel') =>
  request(nothingSchema, `/tournaments/${id}/${what}`, post());

/** Tells the server what happened in a match against the computer. */
export const sendGame = (id: string, report: ReportGame): Promise<{ count: number }> =>
  request(reportedGameSchema, `/device-games/${id}`, post(report));

// Moderation

export const getReports = async (): Promise<Report[]> =>
  (await request(reportsSchema, '/moderation/reports', {})).reports;
export const closeReport = (id: string, upheld: boolean) =>
  request(nothingSchema, `/moderation/reports/${id}/close`, post({ upheld }));
export const getAudit = (before: number | null): Promise<Audit> =>
  request(auditSchema, `/moderation/audit${before === null ? '' : `?before=${before}`}`, {});
export const getCase = (name: string): Promise<Case> =>
  request(caseSchema, `/moderation${player(name)}`, {});
export const setSanction = (name: string, sanction: Sanction): Promise<Case> =>
  request(caseSchema, `/moderation${player(name)}/sanction`, post(sanction));

// Administration

export const getAdminState = (): Promise<AdminState> => request(adminStateSchema, '/admin', {});
export const getAdminAccounts = (search: string, page: number): Promise<AdminAccounts> =>
  // Not in the address, because the search can be an email address, and addresses are logged.
  request(adminAccountsSchema, '/admin/accounts/search', post({ search, page }));
export const getAdminGames = (live: boolean, page: number): Promise<AdminGames> =>
  request(adminGamesSchema, `/admin/games?live=${live}&page=${page}`, {});
export const getDeviceGame = (id: string): Promise<DeviceGame> =>
  request(deviceGameSchema, `/admin/device-games/${id}`, {});
export const setSiteSettings = (settings: SiteSettings) =>
  request(nothingSchema, '/admin/settings', post(settings));
export const switchAccount = (name: string, what: 'moderator' | 'disabled', on: boolean) =>
  request(nothingSchema, `/admin/accounts/${name}/${what}`, post({ on }));
export const resetPasswordOf = (name: string, locale: Locale) =>
  request(nothingSchema, `/admin/accounts/${name}/reset-password`, post({ locale }));
export const deleteAccountOf = (name: string, password: string) =>
  request(nothingSchema, `/admin/accounts/${name}/delete`, post({ password }));
export const restartServer = (password: string) =>
  request(nothingSchema, '/admin/restart', post({ password }));
