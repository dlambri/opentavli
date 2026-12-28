import {
  errorSchema,
  matchIdSchema,
  matchInfoSchema,
  transcriptSchema,
  type CreateMatch,
  type ErrorCode,
  type MatchInfo,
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
  const response = await fetch(`/api/matches${path}`, init);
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
  request(createdSchema, '', post(match));

export const getMatch = (id: string): Promise<MatchInfo> => request(matchInfoSchema, `/${id}`, {});

export const joinMatch = (id: string): Promise<MatchInfo> =>
  request(matchInfoSchema, `/${id}/join`, post());

export const cancelMatch = (id: string): Promise<MatchInfo> =>
  request(matchInfoSchema, `/${id}/cancel`, post());

/** Offers a rematch, or accepts the one that the opponent has offered. */
export async function playRematch(id: string): Promise<string> {
  const rematch = await request(createdSchema, `/${id}/rematch`, post());
  await joinMatch(rematch.id);
  return rematch.id;
}

export const getTranscript = (id: string): Promise<Transcript> =>
  request(transcriptSchema, `/${id}/transcript`, {});
