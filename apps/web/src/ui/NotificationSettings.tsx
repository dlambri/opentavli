import { useMutation, useQuery } from '@tanstack/react-query';
import { use } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import { notificationState, turnOffNotifications, turnOnNotifications } from '../notifications.ts';

/** Switches the notifications of this browser on and off. */
export function NotificationSettings() {
  const t = useMessages();
  const locale = use(LocaleContext);
  const state = useQuery({ queryKey: ['notifications'], queryFn: notificationState });
  const change = useMutation({
    mutationFn: () => (state.data === 'on' ? turnOffNotifications() : turnOnNotifications(locale)),
    onSettled: () => state.refetch(),
  });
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
      {change.error && <p role="alert">{t.notificationsFailed}</p>}
    </section>
  );
}
