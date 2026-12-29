import { opponentPoint, type GameState, type Player } from '@opentavli/rules';
import type { ReactNode } from 'react';
import { other } from '../game/describe.ts';
import { useSettings } from '../settings.ts';
import {
  BAR_WIDTH,
  centerX,
  checkerY,
  COLUMN,
  EDGE,
  HEIGHT,
  isTop,
  placeBox,
  RADIUS,
  toPlace,
  toPoint,
  TRAY_WIDTH,
  WIDTH,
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
  /** Drawn on top of everything. */
  children?: ReactNode;
}

const POINTS = Array.from({ length: 24 }, (_, i) => i + 1);
const MIDDLE = HEIGHT / 2;
const POINT_LENGTH = 236;

/** The board of walnut has more than its own colors: shine, shadows and other shapes. */
const useIsWalnut = (): boolean => useSettings(({ boardTheme }) => boardTheme === 'walnut');

/** White checkers have a ring and Black ones a dot, so they never differ by color alone. */
function Checker({ x, y, player, pinned }: { x: number; y: number } & CheckerLook) {
  const isWalnut = useIsWalnut();
  return (
    <g transform={`translate(${x} ${y})`} className={`checker player-${player}`}>
      {isWalnut && <circle cx={2} cy={3} r={RADIUS - 1} className="shadow" />}
      <circle r={RADIUS - 1} className="body" />
      {isWalnut && player === 1 && <circle r={RADIUS * 0.6} className="ring" />}
      <circle r={player === 0 ? RADIUS * 0.6 : RADIUS * 0.22} className="mark" />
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
  const n = checkers.length;
  const last = checkers.at(-1);
  return (
    <>
      {checkers.map((checker, i) => (
        <Checker key={i} x={x} y={checkerY(top, i, n)} {...checker} />
      ))}
      {last && n > 5 && (
        <text x={x} y={checkerY(top, n - 1, n)} className={`count player-${last.player}`}>
          {n}
        </text>
      )}
    </>
  );
}

function Point({ place, state, viewer }: { place: number; state: GameState; viewer: Player }) {
  const checkers = ([viewer, other(viewer)] as const).flatMap((player) => {
    const point = player === viewer ? place : opponentPoint(state.variant, place);
    const pinned = state.pinned[player].includes(point);
    return Array.from({ length: state.points[player][point] ?? 0 }, () => ({ player, pinned }));
  });
  // A pinned checker lies under the ones that pin it.
  checkers.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  return <Pile x={centerX(place)} top={isTop(place)} checkers={checkers} />;
}

function Tray({ place, player, count }: { place: Place; player: Player; count: number }) {
  const x = centerX(place);
  const top = place === 'trayTop';
  return (
    <g className={`tray player-${player}`}>
      {Array.from({ length: count }, (_, i) => (
        <rect
          key={i}
          x={x - 20}
          y={top ? EDGE + i * 14 : HEIGHT - EDGE - 11 - i * 14}
          width={40}
          height={11}
          rx={3}
          className="slab"
        />
      ))}
      {count > 0 && (
        <text x={x} y={top ? MIDDLE - 18 : MIDDLE + 18} className="tray-count">
          {count}
        </text>
      )}
    </g>
  );
}

/** Arrows along the middle that show which way the player to move travels. */
function Direction({ state, viewer }: { state: GameState; viewer: Player }) {
  const forward = state.turn === viewer || state.variant === 'fevga';
  const arrow = (y: number, left: boolean) =>
    [100, 200, 444, 544].map((x) => (
      <path
        key={`${x} ${y}`}
        d={left ? `M${x + 14} ${y}H${x - 14}m7-6-7 6 7 6` : `M${x - 14} ${y}h28m-7-6 7 6-7 6`}
      />
    ));
  return (
    <g className="direction">
      {arrow(MIDDLE - 12, forward)}
      {arrow(MIDDLE + 12, !forward)}
    </g>
  );
}

function Highlight({ place, kind }: { place: Place; kind: 'source' | 'target' | 'selected' }) {
  const box = placeBox(place);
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
  const isWalnut = useIsWalnut();
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="drawing">
      {isWalnut && <Shine />}
      <rect width={WIDTH} height={HEIGHT} rx={10} className="frame" />
      <rect y={EDGE - 4} width={300} height={HEIGHT - 2 * EDGE + 8} className="field" />
      <rect
        x={300 + BAR_WIDTH}
        y={EDGE - 4}
        width={300}
        height={HEIGHT - 2 * EDGE + 8}
        className="field"
      />
      <rect
        x={WIDTH - TRAY_WIDTH + 4}
        y={EDGE - 4}
        width={TRAY_WIDTH - 8}
        height={HEIGHT - 2 * EDGE + 8}
        rx={4}
        className="field tray-ground"
      />
      {isWalnut && (
        <path
          d={`M10 1.5H${WIDTH - 10}a8.5 8.5 0 0 1 8.5 8.5V${HEIGHT - 10}a8.5 8.5 0 0 1-8.5 8.5H10a8.5 8.5 0 0 1-8.5-8.5V10A8.5 8.5 0 0 1 10 1.5ZM${centerX('bar')} 3V${HEIGHT - 3}`}
          className="rim"
        />
      )}
      {isWalnut &&
        [150, 450 + BAR_WIDTH].map((x) => (
          <path key={x} d={`M${x} ${MIDDLE - 16}l16 16-16 16-16-16Z`} className="diamond" />
        ))}
      {POINTS.map((place) => {
        const x = centerX(place);
        const half = COLUMN / 2 - 3;
        const base = isTop(place) ? EDGE - 4 : HEIGHT - EDGE + 4;
        const way = isTop(place) ? 1 : -1;
        const tip = base + way * POINT_LENGTH;
        const waist = base + way * POINT_LENGTH * 0.55;
        const curved = `M${x - half} ${base}Q${x - half * 0.9} ${waist} ${x} ${tip}Q${x + half * 0.9} ${waist} ${x + half} ${base}Z`;
        const straight = `M${x - half} ${base}L${x} ${tip}L${x + half} ${base}Z`;
        const shape = isWalnut ? straight : curved;
        return <path key={place} d={shape} className={place % 2 ? 'point odd' : 'point even'} />;
      })}
      {([0, 1] as const).map((player) => {
        const homes = [1, 6].map((p) => toPlace(variant, viewer, player, p));
        const left = Math.min(...homes.map((place) => placeBox(place).x));
        const top = isTop(Number(homes[0]));
        const y = top ? EDGE - 4 : HEIGHT - EDGE - 2;
        return (
          <g key={player} className={`home player-${player}`}>
            <rect x={left} y={y} width={300} height={6} />
            <text x={left + 150} y={top ? MIDDLE - 26 : MIDDLE + 34}>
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
        <text key={place} x={centerX(place)} y={isTop(place) ? 15 : HEIGHT - 6} className="number">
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
            <Pile x={centerX('bar')} top={top} checkers={Array(n).fill({ player })} />
            <Tray place={place} player={player} count={state.points[player][0] ?? 0} />
          </g>
        );
      })}
      {[...lastMove].map((place) => {
        const top = place === 'trayTop' || (typeof place === 'number' && isTop(place));
        const x = centerX(place);
        const y = place === 'bar' ? MIDDLE : top ? EDGE + 246 : HEIGHT - EDGE - 246;
        return <path key={place} d={`M${x} ${y - 7}l7 7-7 7-7-7Z`} className="last-move" />;
      })}
      {drag && (
        <g className="dragged">
          <Checker x={drag.x} y={drag.y} player={turn} />
        </g>
      )}
      {props.children}
    </svg>
  );
}
