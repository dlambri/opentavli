import { useQuery } from '@tanstack/react-query';
import { getOwnMatches } from '../online/api.ts';

export const OWN_MATCHES = ['own-matches'];
const REFRESH_MS = 15_000;

/** The invitations and unfinished online matches of this person, kept up to date. */
export const useOwnMatches = (enabled = true) =>
  useQuery({
    queryKey: OWN_MATCHES,
    queryFn: getOwnMatches,
    refetchInterval: REFRESH_MS,
    enabled,
  });
