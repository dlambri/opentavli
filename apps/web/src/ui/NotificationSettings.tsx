import { useMutation, useQuery } from '@tanstack/react-query';
import { use } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { useSettings } from '../settings.ts';
import { useAccount } from './account.ts';
import {
  BrowserRefusal,
  notificationState,
  turnOffNotifications,
  turnOnNotifications,
} from '../notifications.ts';

function useNotifications() {
  const locale = use(LocaleContext);
  const state = useQuery({ queryKey: ['notifications'], queryFn: notificationState });
  const change = useMutation({
    mutationFn: () => (state.data === 'on' ? turnOffNotifications() : turnOnNotifications(locale)),
    onSettled: () => state.refetch(),
  });
  return { state, change };
}

function Failure({ error }: { error: Error | null }) {
  const t = useMessages();
  if (!error) return null;
  return (
    <p role="alert">
      {error instanceof BrowserRefusal
        ? t.notificationsRefused(error.message)
        : t.notificationsFailed}
    </p>
  );
}

/** Asks once on the start page, because invitations are of little use to someone who misses them. */
export function NotificationOffer() {
  const t = useMessages();
  const { data: account } = useAccount();
  const { notificationsAsked } = useSettings();
  const { state, change } = useNotifications();
  if (!account || notificationsAsked || state.data !== 'off') return null;
  return (
    <section className="banner" aria-label={t.notifications}>
      <p>{t.notificationsOff}</p>
      <div className="buttons">
        <button
          type="button"
          className="primary"
          aria-disabled={change.isPending}
          onClick={() => {
            if (!change.isPending) change.mutate();
          }}
        >
          {t.turnOnNotifications}
        </button>
        <button
          type="button"
          onClick={() => {
            useSettings.setState({ notificationsAsked: true });
          }}
        >
          {t.notNow}
        </button>
      </div>
      <Failure error={change.error} />
    </section>
  );
}

/** Switches the notifications of this browser on and off. */
export function NotificationSettings() {
  const t = useMessages();
  const { state, change } = useNotifications();
  if (!state.data) return null;
  const switchable = state.data === 'on' || state.data === 'off';
  return (
    <section className="page" aria-label={t.notifications}>
      <h3>{t.notifications}</h3>
      <p role="status">
        {
          {
            unsupported: t.notificationsUnsupported,
            blocked: t.notificationsBlocked,
            off: t.notificationsOff,
            on: t.notificationsOn,
          }[state.data]
        }
      </p>
      {switchable && (
        <div className="buttons">
          <button
            type="button"
            aria-disabled={change.isPending}
            onClick={() => {
              if (!change.isPending) change.mutate();
            }}
          >
            {state.data === 'on' ? t.turnOffNotifications : t.turnOnNotifications}
          </button>
        </div>
      )}
      <Failure error={change.error} />
    </section>
  );
}
