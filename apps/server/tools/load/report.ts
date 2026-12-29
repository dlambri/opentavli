/** Only the server of the load test accepts it. */
export const ORIGIN = 'http://web.test';

export interface ServerReport {
  /** Milliseconds from receiving a message until everyone was told, by the type of message. */
  samples: Record<string, number[]>;
  /** 1 is one processor core. */
  cpuShare: number;
  memoryMb: number;
  loopP99Ms: number;
  loopMaxMs: number;
}

export interface PlayersReport {
  /** Milliseconds from sending an action until the answer. */
  answers: number[];
  /** Milliseconds of requests for the lobby and the live matches. */
  requests: number[];
  started: number;
  finished: number;
  /** What must not happen, with how often it did. */
  problems: Record<string, number>;
}

/** The value that this share of the numbers does not exceed. */
export function percentile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)] ?? NaN;
}
