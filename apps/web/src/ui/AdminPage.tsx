import {
  ACCOUNTS_PER_PAGE,
  MAX_ANNOUNCEMENT_LENGTH,
  type AdminAccount,
  type AdminState,
  type SiteSettings,
} from '@opentavli/protocol';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { use, useId, useState } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import {
  deleteAccountOf,
  errorCode,
  getAdminAccounts,
  getAdminState,
  resetPasswordOf,
  restartServer,
  setSiteSettings,
  switchAccount,
} from '../online/api.ts';
import { playerPath } from '../router.ts';
import { useAccount } from './account.ts';
import { Dialog } from './Dialog.tsx';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { Field } from './SignInPages.tsx';
import { describeEnd, describeError, formatDateTime, settingName } from './texts.ts';

export function AdminPage() {
  const t = useMessages();
  const { data: account, error } = useAccount();
  if (error) return <Message error={errorCode(error)} />;
  if (account === undefined) return <p role="status">{t.loading}</p>;
  if (account === null) return <Message error="signIn" />;
  if (!account.admin) return <Message error="notAllowed" />;
  return <Administration />;
}

function Administration() {
  const t = useMessages();
  const { data, error } = useQuery({ queryKey: ['admin', 'state'], queryFn: getAdminState });
  return (
    <div className="page">
      <h2>{t.admin}</h2>
      {error && !data && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      <section className="page" aria-labelledby="all-games">
        <h3 id="all-games">{t.allGames}</h3>
        <p>{t.allGamesHint}</p>
        <p>
          <Link to="/admin/games">{t.openGames}</Link>
        </p>
      </section>
      <Accounts />
      {data && (
        <>
          <SettingsForm saved={data.settings} />
          <Server state={data} />
        </>
      )}
    </div>
  );
}

const SWITCHES = ['signUps', 'onlinePlay', 'guestPlay', 'chatText', 'tournaments'] as const;

function SettingsForm({ saved }: { saved: SiteSettings }) {
  const t = useMessages();
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState(saved);
  const operatorHint = useId();
  const save = useMutation({
    mutationFn: () => setSiteSettings(settings),
    onSuccess: () =>
      Promise.all(
        [['admin', 'state'], ['site'], ['moderation']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
  const change = (changed: Partial<SiteSettings>) => {
    setSettings({ ...settings, ...changed });
    save.reset();
  };
  return (
    <section className="page" aria-labelledby="site-settings">
      <h3 id="site-settings">{t.siteSettings}</h3>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending) save.mutate();
        }}
      >
        {SWITCHES.map((name) => (
          <label key={name} className="check">
            <input
              type="checkbox"
              checked={settings[name]}
              onChange={({ target }) => {
                change({ [name]: target.checked });
              }}
            />
            {settingName(t, name)}
          </label>
        ))}
        <Field
          label={t.announcement}
          hint={t.announcementHint}
          autoComplete="off"
          optional
          maxLength={MAX_ANNOUNCEMENT_LENGTH}
          value={settings.announcement}
          onChange={(announcement) => {
            change({ announcement });
          }}
        />
        <div className="form" role="group" aria-describedby={operatorHint}>
          <Field
            label={t.operatorName}
            autoComplete="off"
            optional
            maxLength={100}
            value={settings.operatorName}
            onChange={(operatorName) => {
              change({ operatorName });
            }}
          />
          <Field
            label={t.operatorAddress}
            autoComplete="off"
            optional
            maxLength={200}
            value={settings.operatorAddress}
            onChange={(operatorAddress) => {
              change({ operatorAddress });
            }}
          />
          <Field
            label={t.operatorEmail}
            type="email"
            autoComplete="off"
            optional
            maxLength={254}
            value={settings.operatorEmail}
            onChange={(operatorEmail) => {
              change({ operatorEmail });
            }}
          />
          <small id={operatorHint}>{t.operatorHint}</small>
        </div>
        {save.error && <p role="alert">{describeError(t, errorCode(save.error))}</p>}
        <p role="status">{save.isSuccess && t.settingsSaved}</p>
        <div className="buttons">
          <button type="submit" className="primary" aria-disabled={save.isPending}>
            {t.save}
          </button>
        </div>
      </form>
    </section>
  );
}

function Accounts() {
  const t = useMessages();
  const [search, setSearch] = useState('');
  /** What is being shown. It changes only with the button, not with every letter. */
  const [query, setQuery] = useState({ search: '', page: 1 });
  const [managed, setManaged] = useState<string | null>(null);
  const { data, error } = useQuery({
    queryKey: ['admin', 'accounts', query],
    queryFn: () => getAdminAccounts(query.search, query.page),
    placeholderData: keepPreviousData,
  });
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / ACCOUNTS_PER_PAGE));
  const account = data?.accounts.find(({ name }) => name === managed);
  const turn = (label: string, page: number) => {
    const disabled = page < 1 || page > pages;
    return (
      <button
        type="button"
        aria-disabled={disabled}
        onClick={() => {
          if (!disabled) setQuery({ ...query, page });
        }}
      >
        {label}
      </button>
    );
  };
  return (
    <section className="page" aria-labelledby="accounts">
      <h3 id="accounts">{t.accounts}</h3>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery({ search: search.trim(), page: 1 });
        }}
      >
        <Field
          label={t.findAccount}
          hint={t.adminAccountsHint}
          autoComplete="off"
          optional
          maxLength={100}
          value={search}
          onChange={setSearch}
        />
        <div className="buttons">
          <button type="submit" className="primary">
            {t.find}
          </button>
        </div>
      </form>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      {data && <p role="status">{t.playersCount(data.total)}</p>}
      {data && data.accounts.length > 0 && (
        <ul className="rows">
          {data.accounts.map((found) => (
            <AccountRow
              key={found.name}
              account={found}
              onManage={() => {
                setManaged(found.name);
              }}
            />
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="buttons">
          {turn(t.previousPage, query.page - 1)}
          <span className="page-number">{t.pageOf(query.page, pages)}</span>
          {turn(t.nextPage, query.page + 1)}
        </div>
      )}
      {account && (
        <ManageDialog
          account={account}
          onClose={() => {
            setManaged(null);
          }}
        />
      )}
    </section>
  );
}

function AccountRow({ account, onManage }: { account: AdminAccount; onManage: () => void }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const { name, email, createdAt, confirmed, disabled, suspendedUntil, moderator, admin } = account;
  const states = [
    admin && t.roleAdmin,
    moderator && t.roleModerator,
    !confirmed && t.notConfirmed,
    disabled && t.isDisabled,
    suspendedUntil && t.suspendedState(describeEnd(t, locale, suspendedUntil)),
  ].filter(Boolean);
  return (
    <li>
      <div>
        {/* Only confirmed accounts have a page. */}
        {confirmed ? <Link to={playerPath(name)}>{name}</Link> : name}
        {states.length > 0 && <strong> ({states.join(', ')})</strong>}
        <small>{email}</small>
        <small>{t.joined(formatDateTime(locale, createdAt))}</small>
      </div>
      <button type="button" aria-label={`${t.manage}: ${name}`} onClick={onManage}>
        {t.manage}
      </button>
    </li>
  );
}

function ManageDialog({ account, onClose }: { account: AdminAccount; onClose: () => void }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const { name, confirmed, disabled, moderator, admin } = account;
  const refresh = () =>
    Promise.all(
      [['admin'], ['moderation'], ['players']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
  const act = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: refresh,
  });
  const reset = useMutation({ mutationFn: () => resetPasswordOf(name, locale) });
  const remove = useMutation({
    mutationFn: () => deleteAccountOf(name, password),
    onSuccess: async () => {
      onClose();
      await refresh();
    },
  });
  const busy = act.isPending || reset.isPending || remove.isPending;
  const problem = act.error ?? reset.error ?? remove.error;
  const start = (action: () => void) => {
    if (busy) return;
    act.reset();
    reset.reset();
    remove.reset();
    action();
  };
  const button = (label: string, action: () => void) => (
    <div className="buttons">
      <button
        type="button"
        aria-disabled={busy}
        onClick={() => {
          start(action);
        }}
      >
        {label}
      </button>
    </div>
  );
  const change = (what: 'moderator' | 'disabled', on: boolean) => () => {
    act.mutate(() => switchAccount(name, what, on));
  };
  return (
    <Dialog title={name} onClose={onClose}>
      {admin ? (
        <p>{t.adminsProtected}</p>
      ) : (
        <>
          {confirmed && (
            <div className="action">
              {button(
                moderator ? t.endModerator : t.makeModerator,
                change('moderator', !moderator),
              )}
            </div>
          )}
          {confirmed && !disabled && (
            <div className="action">
              <p>{t.resetPasswordText}</p>
              {button(t.resetPassword, () => {
                reset.mutate();
              })}
              <p role="status">{reset.isSuccess && t.resetPasswordDone}</p>
            </div>
          )}
          <div className="action">
            {!disabled && <p>{t.disableText}</p>}
            {button(disabled ? t.enable : t.disable, change('disabled', !disabled))}
          </div>
          <form
            className="form action"
            onSubmit={(event) => {
              event.preventDefault();
              start(() => {
                remove.mutate();
              });
            }}
          >
            <p>{t.deleteOtherText}</p>
            <Field
              label={t.password}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
            />
            <div className="buttons">
              <button type="submit" aria-disabled={busy}>
                {t.deleteAccount}
              </button>
            </div>
          </form>
        </>
      )}
      {problem && <p role="alert">{describeError(t, errorCode(problem))}</p>}
      <div className="buttons">
        <button type="button" className="primary" onClick={onClose}>
          {t.close}
        </button>
      </div>
    </Dialog>
  );
}

const POLL_MS = 1000;
/** Longer than any restart should take. */
const POLLS = 60;

/** Asks until another process answers. */
async function untilRestarted(before: string): Promise<void> {
  for (let i = 0; i < POLLS; i++) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    const state = await getAdminState().catch(() => null);
    if (state && state.startedAt !== before) return;
  }
  throw new Error('The server did not come back');
}

function Server({ state }: { state: AdminState }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const { startedAt, matches, connections, accounts, canRestart } = state;
  const restart = useMutation({
    mutationFn: async () => {
      await restartServer(password);
      setPassword('');
      await untilRestarted(startedAt);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });
  const facts = [
    [t.runningSince, formatDateTime(locale, startedAt)],
    [t.loadedMatches, matches],
    [t.openConnections, connections],
    [t.allAccounts, accounts],
  ] as const;
  return (
    <section className="page" aria-labelledby="server-state">
      <h3 id="server-state">{t.adminState}</h3>
      <ul>
        {facts.map(([label, value]) => (
          <li key={label}>
            {label}: {value}
          </li>
        ))}
      </ul>
      {canRestart ? (
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!restart.isPending) restart.mutate();
          }}
        >
          <p>{t.restartText}</p>
          <Field
            label={t.password}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />
          {restart.error && <p role="alert">{describeError(t, errorCode(restart.error))}</p>}
          <p role="status">
            {restart.isPending && t.restarting}
            {restart.isSuccess && t.restarted}
          </p>
          <div className="buttons">
            <button type="submit" aria-disabled={restart.isPending}>
              {t.restart}
            </button>
          </div>
        </form>
      ) : (
        <p>{t.cannotRestart}</p>
      )}
    </section>
  );
}
