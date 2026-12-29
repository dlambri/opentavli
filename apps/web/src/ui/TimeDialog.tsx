import { EXTRA_MINUTES, type Proposal, type ProposalTerms } from '@opentavli/protocol';
import type { Player } from '@opentavli/rules';
import { useMessages, type Messages } from '../i18n.ts';
import type { MatchClient } from '../online/match-client.ts';
import { Dialog } from './Dialog.tsx';

/** What a player can propose about the clocks. Nothing happens until the opponent agrees. */
export function TimeDialog(props: {
  onPropose: (terms: ProposalTerms) => void;
  onClose: () => void;
}) {
  const { onPropose, onClose } = props;
  const t = useMessages();
  const option = (label: string, terms: ProposalTerms) => (
    <button
      key={label}
      type="button"
      onClick={() => {
        onPropose(terms);
        onClose();
      }}
    >
      {label}
    </button>
  );
  return (
    <Dialog title={t.timeAndPause} onClose={onClose}>
      <div className="fields">
        <p>{t.timeText}</p>
        {EXTRA_MINUTES.map((minutes) => option(t.askTime(minutes), { type: 'time', minutes }))}
        {option(t.askPause, { type: 'pause' })}
        <p className="note">{t.pauseText}</p>
      </div>
      <div className="buttons">
        <button type="button" className="primary" onClick={onClose}>
          {t.cancel}
        </button>
      </div>
    </Dialog>
  );
}

function describeProposal(t: Messages, terms: ProposalTerms, own: boolean): string {
  switch (terms.type) {
    case 'time':
      return (own ? t.proposedTime : t.offeredTime)(terms.minutes);
    case 'pause':
      return own ? t.proposedPause : t.offeredPause;
    case 'continue':
      return own ? t.proposedContinue : t.offeredContinue;
  }
}

/** The proposal that is open now, and the way out of a pause. */
export function Proposals(props: {
  client: MatchClient;
  slot: Player;
  proposal: Proposal | null;
  declined: boolean;
  paused: boolean;
}) {
  const { client, slot, proposal, declined, paused } = props;
  const t = useMessages();
  const button = (label: string, run: () => void) => (
    <button type="button" onClick={run}>
      {label}
    </button>
  );
  const own = proposal?.by === slot;
  return (
    <>
      {proposal && (
        <div className="offer">
          <p role={own ? undefined : 'alert'}>{describeProposal(t, proposal.terms, own)}</p>
          {own
            ? button(t.withdraw, () => {
                client.answerProposal('withdraw');
              })
            : (['accept', 'decline'] as const).map((answer) => (
                <span key={answer}>
                  {button(t[answer], () => {
                    client.answerProposal(answer);
                  })}
                </span>
              ))}
        </div>
      )}
      {!proposal && declined && <p role="alert">{t.proposalDeclined}</p>}
      {paused && !proposal && (
        <div className="buttons">
          {button(t.continueMatch, () => {
            client.propose({ type: 'continue' });
          })}
        </div>
      )}
    </>
  );
}
