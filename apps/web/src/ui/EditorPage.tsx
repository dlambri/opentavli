import {
  BAR,
  decode,
  DEFAULT_CONFIG,
  encode,
  initialState,
  VARIANTS,
  type GameState,
  type Player,
} from '@opentavli/rules';
import { useState } from 'react';
import { addChecker, clearBoard, HOUSE_RULES_OF, isPossible, removeChecker } from '../game/edit.ts';
import { useMessages, variantName } from '../i18n.ts';
import { editorPath, positionPath, replaceAddress } from '../router.ts';
import { useSettings } from '../settings.ts';
import { Board } from './Board.tsx';
import { CopyLink } from './CopyLink.tsx';
import { toPoint, type Place } from './geometry.ts';
import { Link } from './Link.tsx';
import { FlipButton, PositionText } from './PositionText.tsx';
import { Select } from './Select.tsx';

const nothing = () => undefined;
const TOOLS = ['white', 'black', 'remove'] as const;
type Tool = (typeof TOOLS)[number];

function fromAddress(): GameState {
  try {
    return decode(location.hash.slice(1));
  } catch {
    return initialState('portes', DEFAULT_CONFIG, 0);
  }
}

/** Sets up any position, to analyse or share it. */
export function EditorPage() {
  const t = useMessages();
  const { flipped } = useSettings();
  const [state, setState] = useState(fromAddress);
  const [tool, setTool] = useState<Tool>('white');
  const [problem, setProblem] = useState<string | null>(null);
  const viewer: Player = flipped ? 1 : 0;
  const possible = isPossible(state);

  const change = (next: GameState) => {
    setState(next);
    setProblem(null);
    if (isPossible(next)) replaceAddress(editorPath(encode(next)));
  };

  const edit = (place: Place) => {
    if (place === 'trayTop' || place === 'trayBottom') return;
    const player: Player = tool === 'remove' ? viewer : tool === 'white' ? 0 : 1;
    const point = toPoint(state.variant, viewer, player, place);
    const next = (tool === 'remove' ? removeChecker : addChecker)(state, player, point);
    if (next) change(next);
    else if (tool === 'remove') setProblem(t.nothingToRemove);
    else if (state.points[player][0] === 0) setProblem(t.allPlaced(player));
    else setProblem(point === BAR ? t.noBar : t.pointTaken);
  };

  const { variant, config, turn } = state;
  return (
    <div className="match">
      <section className="scoreboard">
        <h2>
          {t.editor}
          <small>{variantName(t, variant)}</small>
        </h2>
      </section>
      <Board
        state={state}
        dice={null}
        partial={[]}
        lastTurn={null}
        viewer={viewer}
        locked
        onEdit={edit}
        onMove={nothing}
        onUndo={nothing}
        onPrimary={nothing}
      />
      <section className="controls">
        <fieldset className="tools">
          <legend>{t.editorTool}</legend>
          {TOOLS.map((option) => (
            <label className="check" key={option}>
              <input
                type="radio"
                name="tool"
                checked={tool === option}
                onChange={() => {
                  setTool(option);
                }}
              />
              <span>
                {option === 'remove' ? t.removeChecker : t.addChecker(option === 'white' ? 0 : 1)}
              </span>
            </label>
          ))}
        </fieldset>
        <p role="status">
          {problem ??
            (possible ? t.editorCounts(onBoard(state, 0), onBoard(state, 1)) : t.emptyBoard)}
        </p>
        {possible && (
          <p>
            <Link to={positionPath(encode(state))}>{t.analysePosition}</Link>
          </p>
        )}
      </section>
      <section className="extras">
        <div className="filters">
          <Select
            label={t.game}
            value={variant}
            options={VARIANTS.map((option) => [option, variantName(t, option)] as const)}
            onChange={(chosen) => {
              change(initialState(chosen, config, turn));
            }}
          />
          <Select
            label={t.playerToMove}
            value={turn === 0 ? 'white' : 'black'}
            options={[
              ['white', t.player(0)],
              ['black', t.player(1)],
            ]}
            onChange={(chosen) => {
              change({ ...state, turn: chosen === 'white' ? 0 : 1 });
            }}
          />
        </div>
        <fieldset>
          <legend>{t.houseRules}</legend>
          {HOUSE_RULES_OF[variant].map((rule) => (
            <label className="check" key={rule}>
              <input
                type="checkbox"
                checked={config[rule]}
                onChange={() => {
                  change({ ...state, config: { ...config, [rule]: !config[rule] } });
                }}
              />
              <span>{t[rule]}</span>
            </label>
          ))}
        </fieldset>
        <div className="buttons">
          <button
            type="button"
            onClick={() => {
              change(initialState(variant, config, turn));
            }}
          >
            {t.startPosition}
          </button>
          <button
            type="button"
            onClick={() => {
              change(clearBoard(state));
            }}
          >
            {t.clearBoard}
          </button>
          <FlipButton />
        </div>
        {possible && <CopyLink path={positionPath(encode(state))} />}
        <PositionText state={state} />
        <p className="note">{t.editorHelp}</p>
      </section>
    </div>
  );
}

const onBoard = (state: GameState, player: Player): number => 15 - (state.points[player][0] ?? 0);
