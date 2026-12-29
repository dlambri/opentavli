import type { ErrorCode } from '@opentavli/protocol';

const STATUS: Record<ErrorCode, number> = {
  invalid: 400,
  notAllowed: 403,
  notFound: 404,
  full: 409,
  closed: 410,
  tooMany: 429,
  unavailable: 503,
  signIn: 401,
  wrongLogin: 401,
  confirmEmail: 403,
  nameTaken: 409,
  badLink: 410,
  noPlayer: 404,
  inMatch: 409,
  suspended: 403,
  hasTournament: 409,
  hostAway: 409,
  off: 403,
  disabled: 403,
};

/** An expected failure that is reported to the client by its code. */
export class AppError extends Error {
  override name = 'AppError';
  readonly code: ErrorCode;
  readonly statusCode: number;

  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
    this.statusCode = STATUS[code];
  }
}

/**
 * What may be logged about an error. Database errors carry the query's parameters and row
 * contents, which can include secret seeds, so only the innermost message and stack are kept.
 */
export function safeError(error: unknown): Record<string, unknown> {
  let inner = error;
  while (inner instanceof Error && inner.cause instanceof Error) inner = inner.cause;
  if (!(inner instanceof Error)) return { message: 'Unknown error' };
  if (inner.message.startsWith('Failed query'))
    return { type: inner.name, message: 'Failed query' };
  const code = 'code' in inner ? inner.code : undefined;
  return { type: inner.name, message: inner.message, code, stack: inner.stack };
}
