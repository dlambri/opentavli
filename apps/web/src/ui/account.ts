import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getAccount, getSite } from '../online/api.ts';

/** The signed-in account, null for a guest, or undefined while that is not known. */
export const useAccount = () =>
  useQuery({ queryKey: ['account'], queryFn: getAccount, staleTime: Infinity });

/** What administrators have set for everyone. Undefined while that is not known. */
export const useSite = () =>
  useQuery({ queryKey: ['site'], queryFn: getSite, refetchInterval: 5 * 60_000 });

/** Call it after signing in or out, because answers depend on who asks. */
export function useAccountChanged(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.resetQueries();
}
