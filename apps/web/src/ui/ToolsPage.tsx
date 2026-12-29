import { decode, DEFAULT_CONFIG, encode, initialState, VARIANTS } from '@opentavli/rules';
import type { Dice, Variant } from '@opentavli/rules';
import { useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { askEngine } from '../engine/client.ts';
import type { ReplayedGame } from '../game/replay.ts';
import { gameFromText } from '../game/text.ts';
import { useMessages, variantName } from '../i18n.ts';
import { navigate, positionPath, verifyPath } from '../router.ts';
import { Link } from './Link.tsx';
import { AnalysisNote, Replay, turnText } from './Replay.tsx';
import { Select } from './Select.tsx';
import { formatSignedPoints } from './texts.ts';

const startOf = (variant: Variant) => initialState(variant, DEFAULT_CONFIG, 0);

/** Everything to study games and positions with. */
export function ToolsPage() {
  const t = useMessages();
  const tool = (title: string, hint: string, links: readonly (readonly [string, string])[]) => (
    <li>
      <div>
        <strong>{title}</strong>
        <small>{hint}</small>
      </div>
      <span className="links">
        {links.map(([to, text]) => (
          <Link key={to} to={to} label={text === title ? text : `${title}: ${text}`}>
            {text}
          </Link>
        ))}
      </span>
    </li>
  );
  return (
    <div className="page">
      <h2>{t.tools}</h2>
      <ul className="rows">
        {tool(
          t.analysisBoard,
          t.analysisBoardHint,
          VARIANTS.map((v) => [positionPath(encode(startOf(v))), variantName(t, v)] as const),
        )}
        {tool(t.openings, t.openingsHint, [['/openings', t.openTool]])}
        {tool(t.editor, t.editorIntro, [['/editor', t.openTool]])}
        {tool(t.importTitle, t.importHint, [['/import', t.openTool]])}
        {tool(t.puzzles, t.puzzlesIntro, [['/puzzles', t.openTool]])}
      </ul>
      <CheckDice />
    </div>
  );
}

/** Finds the public dice check of any finished match. */
function CheckDice() {
  const t = useMessages();
  const [address, setAddress] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        const [, id] = /(?:^|\/match\/)([0-9A-Za-z]{12})(?:\/\w+)?\/?$/.exec(address.trim()) ?? [];
        if (id === undefined) setWrong(true);
        else navigate(verifyPath(id));
      }}
    >
      <h3>{t.diceCheck}</h3>
      <p>{t.diceCheckHint}</p>
      <label>
        <span>{t.matchAddress}</span>
        <input
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={address}
          onChange={({ target }) => {
            setAddress(target.value);
            setWrong(false);
          }}
        />
      </label>
      {wrong && <p role="alert">{t.badAddress}</p>}
      <div className="buttons">
        <button type="submit">{t.checkDice}</button>
      </div>
    </form>
  );
}

const ROLLS: readonly Dice[] = [1, 2, 3, 4, 5, 6].flatMap((high) =>
  Array.from({ length: high }, (_, i): Dice => [high, i + 1]),
);

/** The engine's choice for every first roll of a game. */
export function OpeningsPage() {
  const t = useMessages();
  const [variant, setVariant] = useState<Variant>('portes');
  const state = startOf(variant);
  const position = encode(state);
  const answers = useQueries({
    queries: ROLLS.map((dice) => ({
      queryKey: ['engine', 'best', position, dice.join('')],
      queryFn: () => askEngine('best', { state, dice }),
      staleTime: Infinity,
      retry: false,
    })),
  });
  const done = answers.filter(({ data }) => data).length;
  const failed = answers.some(({ error }) => error);
  return (
    <div className="page">
      <h2>{t.openings}</h2>
      <p>{t.openingsIntro}</p>
      <div className="filters">
        <Select
          label={t.game}
          value={variant}
          options={VARIANTS.map((option) => [option, variantName(t, option)] as const)}
          onChange={setVariant}
        />
      </div>
      {failed && <p role="alert">{t.analysisFailed}</p>}
      <p role="status">{done < ROLLS.length && !failed && t.loading}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">{t.rollNumber}</th>
            <th scope="col">{t.bestTurn}</th>
            <th scope="col">{t.equity}</th>
          </tr>
        </thead>
        <tbody>
          {ROLLS.map((dice, i) => {
            const best = answers[i]?.data?.[0];
            return (
              <tr key={dice.join('')}>
                <th scope="row">
                  <Link to={positionPath(position, dice)}>{dice.join('-')}</Link>
                </th>
                <td>{best ? turnText(t, state, best.steps) : '…'}</td>
                <td>{best ? formatSignedPoints(best.equity) : '…'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <AnalysisNote variant={variant} />
    </div>
  );
}

/** Opens a game or a position that someone has as text. */
export function ImportPage() {
  const t = useMessages();
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  const [games, setGames] = useState<readonly ReplayedGame[] | null>(null);
  if (games) {
    return (
      <Replay games={games} names={[null, null]} viewer={0}>
        <button
          type="button"
          onClick={() => {
            setGames(null);
          }}
        >
          {t.importOther}
        </button>
      </Replay>
    );
  }
  const open = () => {
    const trimmed = text.trim();
    try {
      if (trimmed.startsWith('[')) setGames([gameFromText(trimmed)]);
      else navigate(positionPath(encode(decode(trimmed))));
    } catch {
      setWrong(true);
    }
  };
  return (
    <form
      className="page form"
      onSubmit={(event) => {
        event.preventDefault();
        open();
      }}
    >
      <h2>{t.importTitle}</h2>
      <p>{t.importIntro}</p>
      <label>
        <span>{t.gameText}</span>
        <textarea
          rows={12}
          required
          spellCheck={false}
          value={text}
          onChange={({ target }) => {
            setText(target.value);
            setWrong(false);
          }}
        />
      </label>
      {wrong && <p role="alert">{t.importWrong}</p>}
      <div className="buttons">
        <button type="submit" className="primary">
          {t.openTool}
        </button>
      </div>
    </form>
  );
}
