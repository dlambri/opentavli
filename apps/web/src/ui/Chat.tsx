import {
  CHAT_PHRASES,
  MAX_CHAT_LENGTH,
  type ChatContent,
  type ChatMessage,
  type ChatRefusal,
  type Opponent,
} from '@opentavli/protocol';
import type { Player } from '@opentavli/rules';
import { useEffect, useRef, useState } from 'react';
import { useMessages } from '../i18n.ts';
import { useSettings } from '../settings.ts';
import { useAccount } from './account.ts';
import { ReportButton } from './ReportDialog.tsx';
import { chatText, describeRefusal, opponentName } from './texts.ts';

interface Props {
  matchId: string;
  slot: Player;
  opponent: Opponent | null;
  messages: readonly ChatMessage[];
  refusal: ChatRefusal | null;
  onSend: (content: ChatContent) => void;
  open: boolean;
  /** How many messages of the opponent were not seen yet. */
  unread: number;
  onToggle: (open: boolean) => void;
}

/** The messages that both players of a match write to each other. */
export function Chat(props: Props) {
  const { matchId, slot, opponent, messages, refusal, onSend, open, unread, onToggle } = props;
  const t = useMessages();
  const { muteChat } = useSettings();
  const { data: account } = useAccount();
  const [text, setText] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const shown = messages.filter((message) => message.slot === slot || !muteChat);

  useEffect(() => {
    if (open) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [open, shown.length]);

  return (
    <details
      className="chat"
      open={open}
      onToggle={({ currentTarget }) => {
        onToggle(currentTarget.open);
      }}
    >
      <summary>
        {t.chat}
        {unread > 0 && <strong> ({t.chatNew(unread)})</strong>}
      </summary>
      <div ref={list} className="messages" role="log" aria-label={t.chat} tabIndex={0}>
        {shown.length === 0 && <p className="note">{t.chatEmpty}</p>}
        {shown.map(({ id, slot: author, content }) => (
          <p key={id} dir="auto">
            <strong>
              {author === slot ? t.you : opponent ? opponentName(t, opponent) : t.guest}:
            </strong>{' '}
            {chatText(t, content)}
          </p>
        ))}
      </div>
      {muteChat && <p className="note">{t.chatMuted}</p>}
      {refusal && <p role="alert">{describeRefusal(t, refusal)}</p>}
      <div className="buttons phrases" role="group" aria-label={t.chatPhrases}>
        {CHAT_PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => {
              onSend({ phrase });
            }}
          >
            {chatText(t, { phrase })}
          </button>
        ))}
      </div>
      {account ? (
        <form
          className="write"
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim()) return;
            onSend({ text });
            setText('');
          }}
        >
          <input
            aria-label={t.chatText}
            autoComplete="off"
            maxLength={MAX_CHAT_LENGTH}
            value={text}
            onChange={({ target }) => {
              setText(target.value);
            }}
          />
          <button type="submit">{t.send}</button>
        </form>
      ) : (
        <p className="note">{t.chatSignIn}</p>
      )}
      <div className="buttons">
        <button
          type="button"
          aria-pressed={muteChat}
          onClick={() => {
            useSettings.setState({ muteChat: !muteChat });
          }}
        >
          {t.muteChat}
        </button>
        {account && opponent?.name && <ReportButton name={opponent.name} matchId={matchId} />}
      </div>
    </details>
  );
}
