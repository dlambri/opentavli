import { opponentPoint, type GameState, type Player } from '@opentavli/rules';
import { createContext, use, type ReactNode } from 'react';
import { other } from '../game/describe.ts';
import { useSettings } from '../settings.ts';
import {
  centerX,
  checkerY,
  isTop,
  placeBox,
  NORMAL,
  toPlace,
  toPoint,
  type Layout,
  type Place,
} from './geometry.ts';

export interface Drag {
  x: number;
  y: number;
}

interface Props {
  state: GameState;
  viewer: Player;
  homeLabel: string;
  sources: ReadonlySet<Place>;
  targets: ReadonlySet<Place>;
  lastMove: ReadonlySet<Place>;
  selected: Place | null;
  /** Where the dragged checker is, in drawing units. */
  drag: Drag | null;
  /** The usual sizes, unless the board fills the screen. */
  layout?: Layout;
  /** Drawn on top of everything. */
  children?: ReactNode;
}

const POINTS = Array.from({ length: 24 }, (_, i) => i + 1);

/** From the middle of the board to the arrows of one player. */
const ARROW_GAP = 12;

const LayoutContext = createContext(NORMAL);

/** The board of walnut has more than its own colors: shine, shadows and other shapes. */
const useIsWalnut = (): boolean => useSettings(({ boardTheme }) => boardTheme === 'walnut');

/** White checkers have a ring and Black ones a dot, so they never differ by color alone. */
function Checker({ x, y, player, pinned }: { x: number; y: number } & CheckerLook) {
  const isWalnut = useIsWalnut();
  const { radius } = use(LayoutContext);
  return (
    <g transform={`translate(${x} ${y})`} className={`checker player-${player}`}>
      {isWalnut && <circle cx={2} cy={3} r={radius - 1} className="shadow" />}
      <circle r={radius - 1} className="body" />
      {isWalnut && player === 1 && <circle r={radius * 0.6} className="ring" />}
      <circle r={player === 0 ? radius * 0.6 : radius * 0.22} className="mark" />
      {pinned && <path d="M-9 -9 9 9M9 -9-9 9" className="pin" />}
    </g>
  );
}
interface CheckerLook {
  player: Player;
  pinned?: boolean;
}

/** A pile growing from an edge. Tall piles overlap and show their size. */
function Pile({ x, top, checkers }: { x: number; top: boolean; checkers: CheckerLook[] }) {
  const layout = use(LayoutContext);
  const n = checkers.length;
  const last = checkers.at(-1);
  return (
    <>
      {checkers.map((checker, i) => (
        <Checker key={i} x={x} y={checkerY(top, i, n, layout)} {...checker} />
      ))}
      {last && n > 5 && (
        <text x={x} y={checkerY(top, n - 1, n, layout)} className={`count player-${last.player}`}>
          {n}
        </text>
      )}
    </>
  );
}

function Point({ place, state, viewer }: { place: number; state: GameState; viewer: Player }) {
  const layout = use(LayoutContext);
  const checkers = ([viewer, other(viewer)] as const).flatMap((player) => {
    const point = player === viewer ? place : opponentPoint(state.variant, place);
    const pinned = state.pinned[player].includes(point);
    return Array.from({ length: state.points[player][point] ?? 0 }, () => ({ player, pinned }));
  });
  // A pinned checker lies under the ones that pin it.
  checkers.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  return <Pile x={centerX(place, layout)} top={isTop(place)} checkers={checkers} />;
}

function Tray({ place, player, count }: { place: Place; player: Player; count: number }) {
  const layout = use(LayoutContext);
  const { height, edge } = layout;
  const middle = height / 2;
  // Fifteen have to fit.
  const step = Math.min(14, (middle - edge - 40) / 15);
  const x = centerX(place, layout);
  const top = place === 'trayTop';
  return (
    <g className={`tray player-${player}`}>
      {Array.from({ length: count }, (_, i) => (
        <rect
          key={i}
          x={x - 20}
          y={top ? edge + i * step : height - edge - (step - 3) - i * step}
          width={40}
          height={step - 3}
          rx={3}
          className="slab"
        />
      ))}
      {count > 0 && (
        <text x={x} y={top ? middle - 18 : middle + 18} className="tray-count">
          {count}
        </text>
      )}
    </g>
  );
}

/** Arrows along the middle that show which way the player to move travels. */
function Direction({ state, viewer }: { state: GameState; viewer: Player }) {
  const { height, column, barWidth } = use(LayoutContext);
  const middle = height / 2;
  const second = 6 * column + barWidth;
  const forward = state.turn === viewer || state.variant === 'fevga';
  const arrow = (y: number, left: boolean) =>
    [2 * column, 4 * column, second + 2 * column, second + 4 * column].map((x) => (
      <path
        key={`${x} ${y}`}
        d={left ? `M${x + 14} ${y}H${x - 14}m7-6-7 6 7 6` : `M${x - 14} ${y}h28m-7-6 7 6-7 6`}
      />
    ));
  return (
    <g className="direction">
      {arrow(middle - ARROW_GAP, forward)}
      {arrow(middle + ARROW_GAP, !forward)}
    </g>
  );
}

function Highlight({ place, kind }: { place: Place; kind: 'source' | 'target' | 'selected' }) {
  const box = placeBox(place, use(LayoutContext));
  const shape = {
    x: box.x + 2,
    y: box.y + 2,
    width: box.width - 4,
    height: box.height - 4,
    rx: 6,
  };
  return (
    <>
      {/* The light edge shows the mark on the dark frame. */}
      <rect {...shape} className="highlight halo" />
      <rect {...shape} className={`highlight ${kind}`} />
    </>
  );
}

/** The colors run from the light at the top left to the shade. */
function Shine() {
  return (
    <defs>
      <linearGradient id="shine-frame" x2="1" y2="1">
        <stop className="frame-light" />
        <stop offset="1" className="frame-shade" />
      </linearGradient>
      {([0, 1] as const).map((player) => (
        <radialGradient key={player} id={`shine-${player}`} cx=".35" cy=".3" r=".7">
          <stop className={`light-${player}`} />
          <stop offset="1" className={`shade-${player}`} />
        </radialGradient>
      ))}
    </defs>
  );
}

export function BoardDrawing(props: Props) {
  const { state, viewer, homeLabel, sources, targets, lastMove, selected, drag } = props;
  const { variant, turn } = state;
  const { layout = NORMAL } = props;
  const { width, height, column, barWidth, trayWidth, edge, pointLength } = layout;
  const middle = height / 2;
  const half = 6 * column;
  const isNormal = layout === NORMAL;
  const isWalnut = useIsWalnut();
  return (
    <LayoutContext value={layout}>
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="drawing">
        {isWalnut && <Shine />}
        <rect width={width} height={height} rx={10} className="frame" />
        <rect y={edge - 4} width={half} height={height - 2 * edge + 8} className="field" />
        <rect
          x={half + barWidth}
          y={edge - 4}
          width={half}
          height={height - 2 * edge + 8}
          className="field"
        />
        <rect
          x={width - trayWidth + 4}
          y={edge - 4}
          width={trayWidth - 8}
          height={height - 2 * edge + 8}
          rx={4}
          className="field tray-ground"
        />
        {isWalnut && (
          <path
            d={`M10 1.5H${width - 10}a8.5 8.5 0 0 1 8.5 8.5V${height - 10}a8.5 8.5 0 0 1-8.5 8.5H10a8.5 8.5 0 0 1-8.5-8.5V10A8.5 8.5 0 0 1 10 1.5ZM${centerX('bar', layout)} 3V${height - 3}`}
            className="rim"
          />
        )}
        {isWalnut &&
          isNormal &&
          [half / 2, half * 1.5 + barWidth].map((x) => (
            <path key={x} d={`M${x} ${middle - 16}l16 16-16 16-16-16Z`} className="diamond" />
          ))}
        {POINTS.map((place) => {
          const x = centerX(place, layout);
          const side = column / 2 - 3;
          const base = isTop(place) ? edge - 4 : height - edge + 4;
          const way = isTop(place) ? 1 : -1;
          const tip = base + way * pointLength;
          const waist = base + way * pointLength * 0.55;
          const curved = `M${x - side} ${base}Q${x - side * 0.9} ${waist} ${x} ${tip}Q${x + side * 0.9} ${waist} ${x + side} ${base}Z`;
          const straight = `M${x - side} ${base}L${x} ${tip}L${x + side} ${base}Z`;
          const shape = isWalnut ? straight : curved;
          return <path key={place} d={shape} className={place % 2 ? 'point odd' : 'point even'} />;
        })}
        {([0, 1] as const).map((player) => {
          const homes = [1, 6].map((p) => toPlace(variant, viewer, player, p));
          const left = Math.min(...homes.map((place) => placeBox(place, layout).x));
          const top = isTop(Number(homes[0]));
          const y = top ? edge - 4 : height - edge - 2;
          return (
            <g key={player} className={`home player-${player}`}>
              <rect x={left} y={y} width={half} height={6} />
              <text
                x={left + half / 2}
                y={middle + (top ? -1 : 1) * (isNormal ? (top ? 26 : 34) : ARROW_GAP)}
              >
                {homeLabel}
              </text>
            </g>
          );
        })}
        <Direction state={state} viewer={viewer} />
        {[...sources].map((place) => (
          <Highlight key={place} place={place} kind="source" />
        ))}
        {selected !== null && <Highlight place={selected} kind="selected" />}
        {[...targets].map((place) => (
          <Highlight key={place} place={place} kind="target" />
        ))}
        {POINTS.map((place) => (
          <text
            key={place}
            x={centerX(place, layout)}
            y={isTop(place) ? 15 : height - 6}
            className="number"
          >
            {toPoint(variant, viewer, turn, place)}
          </text>
        ))}
        {POINTS.map((place) => (
          <Point key={place} place={place} state={state} viewer={viewer} />
        ))}
        {([0, 1] as const).map((player) => {
          const top = player !== viewer;
          const n = state.points[player][25] ?? 0;
          const place = top ? 'trayTop' : 'trayBottom';
          return (
            <g key={player}>
              <Pile x={centerX('bar', layout)} top={top} checkers={Array(n).fill({ player })} />
              <Tray place={place} player={player} count={state.points[player][0] ?? 0} />
            </g>
          );
        })}
        {[...lastMove].map((place) => {
          const top = place === 'trayTop' || (typeof place === 'number' && isTop(place));
          const x = centerX(place, layout);
          const y = place === 'bar' ? middle : middle + (top ? -1 : 1) * (isNormal ? 20 : 10);
          return <path key={place} d={`M${x} ${y - 7}l7 7-7 7-7-7Z`} className="last-move" />;
        })}
        {drag && (
          <g className="dragged">
            <Checker x={drag.x} y={drag.y} player={turn} />
          </g>
        )}
        {props.children}
      </svg>
    </LayoutContext>
  );
}
