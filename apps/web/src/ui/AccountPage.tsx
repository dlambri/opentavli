import type { Account } from '@opentavli/protocol';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '../i18n.ts';
import { deleteAccount, errorCode, EXPORT_PATH, signOut } from '../online/api.ts';
import { turnOffNotifications } from '../notifications.ts';
import { navigate, playerPath } from '../router.ts';
import { useAccount, useAccountChanged, useChangeAccount } from './account.ts';
import { Dialog } from './Dialog.tsx';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { NotificationSettings } from './NotificationSettings.tsx';
import { Field } from './SignInPages.tsx';
import { describeError } from './texts.ts';

export function AccountPage() {
  const t = useMessages();
  const { data: account, error } = useAccount();
  if (error) return <Message error={errorCode(error)} />;
  if (account === undefined) return <p role="status">{t.loading}</p>;
  if (account === null) return <Message error="signIn" />;
  return <Details account={account} />;
}

function Details({ account }: { account: Account }) {
  const t = useMessages();
  const changed = useAccountChanged();
  const [deleting, setDeleting] = useState(false);
  const leave = useMutation({
    mutationFn: async () => {
      // The next person at this browser must not get them. Signing out matters more, though.
      await turnOffNotifications().catch(() => null);
      await signOut();
    },
    onSuccess: async () => {
      await changed();
      navigate('/');
    },
  });
  return (
    <div className="page">
      <h2>{t.account}</h2>
      <p>
        {t.signedInAs}: <strong>{account.name}</strong>, {account.email}
      </p>
      <p className="links">
        <Link to={playerPath(account.name)}>{t.yourProfile}</Link>
        <Link to="/games">{t.myGames}</Link>
        <a href={EXPORT_PATH} download>
          {t.exportData}
        </a>
      </p>
      <NotificationSettings />
      <InvitationMails account={account} />
      <div className="buttons">
        <button
          type="button"
          onClick={() => {
            leave.mutate();
          }}
        >
          {t.signOut}
        </button>
        <button
          type="button"
          onClick={() => {
            setDeleting(true);
          }}
        >
          {t.deleteAccount}
        </button>
      </div>
      {leave.error && <p role="alert">{describeError(t, errorCode(leave.error))}</p>}
      {deleting && (
        <DeleteDialog
          onClose={() => {
            setDeleting(false);
          }}
        />
      )}
    </div>
  );
}

function InvitationMails({ account }: { account: Account }) {
  const t = useMessages();
  const change = useChangeAccount();
  // At once, because a switch that waits for the server looks broken.
  const [wanted, setWanted] = useState(account.inviteMails);
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={wanted}
          onChange={({ target }) => {
            if (change.isPending) return;
            setWanted(target.checked);
            change.mutate(
              { inviteMails: target.checked },
              {
                onError: () => {
                  setWanted(wanted);
                },
              },
            );
          }}
        />
        <span>{t.inviteMails}</span>
      </label>
      {change.error && <p role="alert">{describeError(t, errorCode(change.error))}</p>}
    </>
  );
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const t = useMessages();
  const changed = useAccountChanged();
  const [password, setPassword] = useState('');
  const remove = useMutation({
    mutationFn: () => deleteAccount(password),
    onSuccess: async () => {
      await changed();
      navigate('/');
    },
  });
  return (
    <Dialog title={t.deleteAccount} onClose={onClose}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!remove.isPending) remove.mutate();
        }}
      >
        <p>{t.deleteText}</p>
        <Field
          label={t.password}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        {remove.error && <p role="alert">{describeError(t, errorCode(remove.error))}</p>}
        <div className="buttons">
          <button type="button" onClick={onClose}>
            {t.cancel}
          </button>
          <button type="submit" className="primary" aria-disabled={remove.isPending}>
            {t.deleteAccount}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
