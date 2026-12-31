import type { Account, AccountSettings } from '@opentavli/protocol';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { changeAccount, getAccount, getSite } from '../online/api.ts';
import { useSettings } from '../settings.ts';

/** The signed-in account, null for a guest, or undefined while that is not known. */
export const useAccount = () =>
  useQuery({ queryKey: ['account'], queryFn: getAccount, staleTime: Infinity });

/** Changes what the account wants, on the server and then on the page. */
export function useChangeAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changeAccount,
    onSuccess: (_, { locale, inviteMails }: AccountSettings) => {
      queryClient.setQueryData<Account | null>(
        ['account'],
        (account) =>
          account && {
            ...account,
            locale: locale ?? account.locale,
            inviteMails: inviteMails ?? account.inviteMails,
          },
      );
    },
  });
}

/** Tells the server the language of the pages, so that emails come in the same one. */
export function useMailLanguage(): void {
  const { locale } = useSettings();
  const { data: account } = useAccount();
  const { mutate } = useChangeAccount();
  const known = account?.locale;
  useEffect(() => {
    if (known !== undefined && known !== locale) mutate({ locale });
  }, [known, locale, mutate]);
}

/** What administrators have set for everyone. Undefined while that is not known. */
export const useSite = () =>
  useQuery({ queryKey: ['site'], queryFn: getSite, refetchInterval: 5 * 60_000 });

/** Call it after signing in or out, because answers depend on who asks. */
export function useAccountChanged(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.resetQueries();
}
