import type { ClientAction } from '@opentavli/protocol';
import { resignNeedsAnswer, type MatchPlay, type Player } from '@opentavli/rules';
import { useMessages } from '../i18n.ts';
import { Dialog } from './Dialog.tsx';

interface Props {
  play: MatchPlay;
  you: Player;
  /** During a pause, only the whole match can be resigned. */
  paused?: boolean;
  onAct: (action: ClientAction) => void;
  onClose: () => void;
}

export function ResignDialog({ play, you, paused = false, onAct, onClose }: Props) {
  const t = useMessages();
  const needsAnswer = resignNeedsAnswer(play.state, you, 1);
  const offered = play.resignOffers[you] || play.lastOfferTurn[you] === play.turns.length;
  const option = (label: string, action: ClientAction, disabled = false) => (
    <button
      type="button"
      aria-disabled={disabled}
      onClick={() => {
        if (disabled) return;
        onAct(action);
        onClose();
      }}
    >
      {label}
    </button>
  );
  return (
    <Dialog title={t.resignTitle} onClose={onClose}>
      <div className="fields">
        {!paused && (
          <>
            {needsAnswer
              ? option(t.resignOffer, { type: 'resign', points: 1 }, offered)
              : option(t.resignGame(1), { type: 'resign', points: 1 })}
            {option(t.resignGame(2), { type: 'resign', points: 2 })}
          </>
        )}
        {(paused || play.format.type !== 'game') && option(t.resignMatch, { type: 'resignMatch' })}
      </div>
      <div className="buttons">
        <button type="button" className="primary" onClick={onClose}>
          {t.cancel}
        </button>
      </div>
    </Dialog>
  );
}
