import { opponentPoint, type GameState, type Turn } from '@opentavli/rules';
import { other } from '../game/describe.ts';
import { centerX, checkerY, isTop, NORMAL, toPlace, type Place } from './geometry.ts';

const { height: HEIGHT, radius: RADIUS } = NORMAL;
const MIDDLE = HEIGHT / 2;
const HEAD = 20;

/** A curve from one place to another, bent towards the middle of the board. */
function Arrow(props: { from: Spot; to: Spot; forbidden: boolean }) {
  const { from, to, forbidden } = props;
  const bend = (y: number) => y + (MIDDLE - y) * 0.6;
  const control = { x: (from.x + to.x) / 2, y: (bend(from.y) + bend(to.y)) / 2 };
  const length = Math.hypot(to.x - control.x, to.y - control.y) || 1;
  const [dx, dy] = [(to.x - control.x) / length, (to.y - control.y) / length];
  const neck = { x: to.x - dx * HEAD, y: to.y - dy * HEAD };
  const line = `M${from.x} ${from.y}Q${control.x} ${control.y} ${neck.x} ${neck.y}`;
  const side = HEAD * 0.6;
  const head = `M${to.x} ${to.y}L${neck.x - dy * side} ${neck.y + dx * side} ${neck.x + dy * side} ${neck.y - dx * side}Z`;
  const middle = {
    x: (from.x + 2 * control.x + neck.x) / 4,
    y: (from.y + 2 * control.y + neck.y) / 4,
  };
  const cross = `M${middle.x - 13} ${middle.y - 13}l26 26m0-26-26 26`;
  return (
    <g className={forbidden ? 'arrow forbidden' : 'arrow'}>
      {/* The light edge shows the arrow on dark checkers and on the frame. */}
      <path d={line} className="halo" />
      <path d={head} className="halo head" />
      {forbidden && <path d={cross} className="halo" />}
      <path d={line} className="line" />
      <path d={head} className="head" />
      {forbidden && <path d={cross} />}
    </g>
  );
}

interface Spot {
  x: number;
  y: number;
}

/** Arrows for the steps of a turn, seen by the player who makes it. */
export function MoveArrows(props: { state: GameState; steps: Turn; forbidden?: boolean }) {
  const { state, steps, forbidden = false } = props;
  const { variant, turn } = state;
  const own = [...state.points[turn]];
  const spot = (place: Place, i: number, n: number): Spot => {
    if (place === 'trayBottom') return { x: centerX(place), y: HEIGHT - 60 };
    const top = typeof place === 'number' && isTop(place);
    return { x: centerX(place), y: checkerY(top, i, n) };
  };
  return steps.map(({ from, to }, index) => {
    const before = own[from] ?? 0;
    const after = own[to] ?? 0;
    own[from] = before - 1;
    own[to] = after + 1;
    // A checker that moves on starts where its first arrow ended.
    const start = spot(toPlace(variant, turn, turn, from), before - 1, before);
    const end = spot(toPlace(variant, turn, turn, to), Math.min(after, 4), after + 1);
    // The arrow ends at the edge of a checker that is there, so that a hit stays visible.
    const theirs = state.points[other(turn)][opponentPoint(variant, to)] ?? 0;
    if (to > 0 && after + theirs > 0) end.y += (end.y < MIDDLE ? 1 : -1) * RADIUS;
    return <Arrow key={index} from={start} to={end} forbidden={forbidden} />;
  });
}
