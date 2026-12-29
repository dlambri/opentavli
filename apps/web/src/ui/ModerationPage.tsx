import {
  MAX_REPORT_LENGTH,
  SANCTIONS,
  type AuditEntry,
  type Report,
  type Sanction,
  type Signal,
} from '@opentavli/protocol';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { use, useState } from 'react';
import { LocaleContext, useMessages } from '../i18n.ts';
import {
  closeReport,
  errorCode,
  getAudit,
  getCase,
  getReports,
  setSanction,
} from '../online/api.ts';
import { matchPath, playerPath } from '../router.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { Select } from './Select.tsx';
import { Field } from './SignInPages.tsx';
import {
  chatText,
  describeAudit,
  describeEnd,
  describeError,
  describeNote,
  describeReason,
  formatDateTime,
  formatPoints,
} from './texts.ts';

export function ModerationPage() {
  const t = useMessages();
  const { data: account, error } = useAccount();
  if (error) return <Message error={errorCode(error)} />;
  if (account === undefined) return <p role="status">{t.loading}</p>;
  if (account === null) return <Message error="signIn" />;
  if (!account.moderator && !account.admin) return <Message error="notAllowed" />;
  return (
    <div className="page">
      <h2>{t.moderation}</h2>
      <OpenReports />
      <AuditLog />
    </div>
  );
}

function OpenReports() {
  const t = useMessages();
  const { data, error } = useQuery({
    queryKey: ['moderation', 'reports'],
    queryFn: getReports,
    refetchInterval: 30_000,
  });
  return (
    <>
      <h3>{t.openReports}</h3>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {!data && !error && <p role="status">{t.loading}</p>}
      {data?.length === 0 && <p>{t.noReports}</p>}
      {data && data.length > 0 && (
        <>
          <p>{t.reportHint}</p>
          <ul className="rows">
            {data.map((report) => (
              <ReportRow key={report.id} report={report} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function ReportRow({ report }: { report: Report }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const queryClient = useQueryClient();
  const { id, at, reason, text, reporter, target, matchId, slot, chat, signal } = report;
  const close = useMutation({
    mutationFn: (upheld: boolean) => closeReport(id, upheld),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['moderation'] }),
  });
  const button = (label: string, upheld: boolean) => (
    <button
      type="button"
      aria-label={`${label}: ${target}`}
      aria-disabled={close.isPending}
      onClick={() => {
        if (!close.isPending) close.mutate(upheld);
      }}
    >
      {label}
    </button>
  );
  return (
    <li>
      <div>
        <Link to={playerPath(target)}>{target}</Link>: {describeReason(t, reason)}
        <small>
          {formatDateTime(locale, at)}
          {reason !== 'engine' && ` · ${t.reportedBy(reporter ?? t.deletedReporter)}`}
        </small>
        {text && <blockquote dir="auto">{text}</blockquote>}
        {signal && <SignalText signal={signal} />}
        {chat.length > 0 && (
          <details>
            <summary>{t.chat}</summary>
            {chat.map((message) => (
              <p key={message.id} dir="auto">
                <strong>{message.slot === slot ? target : (reporter ?? t.deletedPlayer)}:</strong>{' '}
                {chatText(t, message.content)}
              </p>
            ))}
          </details>
        )}
        {matchId && (
          <p className="links">
            <Link to={matchPath(matchId)} label={`${t.seeMatch}: ${target}`}>
              {t.seeMatch}
            </Link>
          </p>
        )}
        {close.error && <p role="alert">{describeError(t, errorCode(close.error))}</p>}
      </div>
      <div className="buttons">
        {button(t.upholdReport, true)}
        {button(t.dismissReport, false)}
      </div>
    </li>
  );
}

function SignalText({ signal }: { signal: Signal }) {
  const t = useMessages();
  const { matches, decisions, agreement, averageLoss, timeVariation } = signal;
  return (
    <>
      <p>{t.signalText(Math.round(100 * agreement), decisions, matches)}</p>
      <p>{t.signalDetails(formatPoints(averageLoss), timeVariation.toFixed(2))}</p>
      <p className="note">{t.signalNote}</p>
    </>
  );
}

function AuditLog() {
  const t = useMessages();
  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: ['moderation', 'audit'],
    queryFn: ({ pageParam }) => getAudit(pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => (page.more ? (page.entries.at(-1)?.id ?? null) : null),
  });
  const entries = data?.pages.flatMap((page) => page.entries);
  return (
    <>
      <h3>{t.auditLog}</h3>
      {error && <p role="alert">{describeError(t, errorCode(error))}</p>}
      {entries && <Entries entries={entries} />}
      {hasNextPage && (
        <button
          type="button"
          aria-disabled={isFetchingNextPage}
          onClick={() => {
            if (!isFetchingNextPage) void fetchNextPage();
          }}
        >
          {t.showMore}
        </button>
      )}
    </>
  );
}

function Entries({ entries }: { entries: readonly AuditEntry[] }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  if (entries.length === 0) return <p>{t.noEntries}</p>;
  return (
    <ul className="rows">
      {entries.map(({ id, at, action, target, moderator, until, note }) => (
        <li key={id}>
          <div>
            {describeAudit(t, action)}
            {target && (
              <>
                : <Link to={playerPath(target)}>{target}</Link>
              </>
            )}
            {until && ` (${describeEnd(t, locale, until)})`}
            {note && <small dir="auto">{describeNote(t, action, note)}</small>}
            <small>
              {formatDateTime(locale, at)} · {t.byModerator(moderator ?? t.serverOwner)}
            </small>
          </div>
        </li>
      ))}
    </ul>
  );
}

const DAYS = { '1': 1, '7': 7, '30': 30, forever: null, lift: 0 } as const;

/** What moderators see on someone's profile. */
export function ModeratePlayer({ name }: { name: string }) {
  const t = useMessages();
  const locale = use(LocaleContext);
  const queryClient = useQueryClient();
  const [type, setType] = useState<Sanction['type']>('mute');
  const [days, setDays] = useState<keyof typeof DAYS>('1');
  const [note, setNote] = useState('');
  const { data, error } = useQuery({
    queryKey: ['moderation', 'case', name],
    queryFn: () => getCase(name),
  });
  const apply = useMutation({
    mutationFn: () => setSanction(name, { type, days: DAYS[days], note }),
    onSuccess: async () => {
      setNote('');
      await queryClient.invalidateQueries({ queryKey: ['moderation'] });
    },
  });
  if (error) return <p role="alert">{describeError(t, errorCode(error))}</p>;
  if (!data) return null;
  const { mutedUntil, suspendedUntil, signal, entries, moderator } = data;
  return (
    <section aria-label={t.moderation} className="page">
      <h3>{t.moderation}</h3>
      <p role="status">
        {mutedUntil && t.mutedState(describeEnd(t, locale, mutedUntil))}{' '}
        {suspendedUntil && t.suspendedState(describeEnd(t, locale, suspendedUntil))}
        {!mutedUntil && !suspendedUntil && t.noSanctions}
      </p>
      {moderator ? (
        <p>{t.isModerator}</p>
      ) : (
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!apply.isPending) apply.mutate();
          }}
        >
          <Select
            label={t.action}
            value={type}
            options={SANCTIONS.map((option) => [option, t[option]] as const)}
            onChange={setType}
          />
          <Select
            label={t.duration}
            value={days}
            options={[
              ['1', t.days(1)],
              ['7', t.days(7)],
              ['30', t.days(30)],
              ['forever', t.forever],
              ['lift', t.lift],
            ]}
            onChange={setDays}
          />
          <Field
            label={t.note}
            type="text"
            autoComplete="off"
            maxLength={MAX_REPORT_LENGTH}
            value={note}
            onChange={setNote}
          />
          {apply.error && <p role="alert">{describeError(t, errorCode(apply.error))}</p>}
          <div className="buttons">
            <button type="submit" className="primary" aria-disabled={apply.isPending}>
              {t.apply}
            </button>
          </div>
        </form>
      )}
      <h4>{t.engineSignal}</h4>
      {signal ? <SignalText signal={signal} /> : <p>{t.noSignal}</p>}
      <h4>{t.auditLog}</h4>
      <Entries entries={entries} />
    </section>
  );
}
