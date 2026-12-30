import {
  legalNextSteps,
  previewTurn,
  type Dice,
  type GameState,
  type Player,
  type Turn,
} from '@opentavli/rules';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { describePoint, other } from '../game/describe.ts';
import { destinations, type Destinations } from '../game/moves.ts';
import { useMessages } from '../i18n.ts';
import { BoardDrawing, type Drag } from './BoardDrawing.tsx';
import {
  movePlace,
  NORMAL,
  placeAt,
  placeBox,
  PLACES,
  toPlace,
  toPoint,
  wideLayout,
  type Layout,
  type Place,
} from './geometry.ts';

interface Props {
  state: GameState;
  /** The roll being played, or null when no move can be made. */
  dice: Dice | null;
  partial: Turn;
  lastTurn: { before: GameState; steps: Turn } | null;
  /** Whose side is at the bottom. */
  viewer: Player;
  /** Shows the position without letting anyone move. */
  locked: boolean;
  onMove: (steps: Turn) => void;
  onUndo: () => void;
  onPrimary: () => void;
  /** Fills the height and width around it instead of keeping its shape. */
  fill?: boolean;
  /** Set in the editor, where every place can be chosen and nothing is moved. */
  onEdit?: (place: Place) => void;
}

/** The sizes for the drawing: the usual ones, or some that fill the element. */
function useLayout(element: RefObject<HTMLElement | null>, fill: boolean): Layout {
  const [aspect, setAspect] = useState<number | null>(null);
  useEffect(() => {
    if (!fill || !element.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width = 0, height = 0 } = entry?.contentRect ?? {};
      if (width > 0 && height > 0) setAspect(width / height);
    });
    observer.observe(element.current);
    return () => {
      observer.disconnect();
    };
  }, [element, fill]);
  return useMemo(() => (fill && aspect !== null ? wideLayout(aspect) : NORMAL), [fill, aspect]);
}

const NOWHERE: Destinations = new Map();
/** How far, in CSS pixels, the pointer must move before a press becomes a drag. */
const DRAG_THRESHOLD = 6;

interface Press {
  place: Place;
  startX: number;
  startY: number;
  dragging: boolean;
}

export function Board(props: Props) {
  const { state, dice, partial, lastTurn, viewer, locked, onMove, onUndo, onPrimary } = props;
  const t = useMessages();
  const helpId = useId();
  const container = useRef<HTMLDivElement>(null);
  const layout = useLayout(container, props.fill ?? false);
  const press = useRef<Press | null>(null);
  const suppressClick = useRef(false);
  const [focused, setFocused] = useState<Place>(24);
  const [picked, setPicked] = useState<{ place: Place; from: GameState; steps: number } | null>(
    null,
  );
  const [drag, setDrag] = useState<Drag | null>(null);

  const { variant, turn } = state;
  const shown = useMemo(
    () => (dice ? previewTurn(state, dice, partial) : state),
    [state, dice, partial],
  );
  const movable = useMemo(
    () =>
      new Set(dice && !locked ? legalNextSteps(state, dice, partial).map((step) => step.from) : []),
    [state, dice, partial, locked],
  );

  // A picked checker counts only for the exact position in which it was picked up.
  const selected =
    dice && !locked && picked?.from === state && picked.steps === partial.length
      ? picked.place
      : null;
  const targetsOf = (place: Place): Destinations =>
    dice ? destinations(state, dice, partial, toPoint(variant, viewer, turn, place)) : NOWHERE;
  const reachable = selected === null ? NOWHERE : targetsOf(selected);

  const place = (point: number) => toPlace(variant, viewer, turn, point);
  const sources = new Set([...movable].map(place));
  const targets = new Set([...reachable.keys()].map(place));
  const marked = partial.length > 0 ? { steps: partial, mover: turn } : null;
  const last = marked ?? (lastTurn && { steps: lastTurn.steps, mover: lastTurn.before.turn });
  const lastMove = new Set(
    last?.steps.flatMap(({ from, to }) =>
      [from, to].map((point) => toPlace(variant, viewer, last.mover, point)),
    ),
  );

  const select = (next: Place | null) => {
    setPicked(next === null ? null : { place: next, from: state, steps: partial.length });
  };

  const activate = (target: Place) => {
    if (props.onEdit) {
      props.onEdit(target);
      return;
    }
    const steps = targets.has(target)
      ? reachable.get(toPoint(variant, viewer, turn, target))
      : undefined;
    if (steps) {
      select(null);
      onMove(steps);
    } else {
      select(sources.has(target) && target !== selected ? target : null);
    }
  };

  const toDrawing = (event: PointerEvent): Drag => {
    const box = container.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return {
      x: ((event.clientX - box.left) / box.width) * layout.width,
      y: ((event.clientY - box.top) / box.height) * layout.height,
    };
  };

  const onPointerDown = (event: PointerEvent, from: Place) => {
    suppressClick.current = false;
    if (event.button !== 0 || !event.isPrimary || !sources.has(from)) return;
    press.current = {
      place: from,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent) => {
    const current = press.current;
    if (!current) return;
    if (!current.dragging) {
      const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
      if (distance < DRAG_THRESHOLD) return;
      current.dragging = true;
      select(current.place);
    }
    setDrag(toDrawing(event));
  };

  const endPress = (event: PointerEvent, cancelled: boolean) => {
    const current = press.current;
    press.current = null;
    if (!current?.dragging) return;
    // The browser still sends a click after a drag, and it must not count as one.
    suppressClick.current = true;
    setDrag(null);
    select(null);
    if (cancelled) return;
    const { x, y } = toDrawing(event);
    const target = placeAt(x, y, layout);
    if (target === null || target === current.place) return;
    const steps = targetsOf(current.place).get(toPoint(variant, viewer, turn, target));
    // Both trays mean "off", but only the mover's own tray takes checkers.
    if (steps && place(toPoint(variant, viewer, turn, target)) === target) onMove(steps);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const next = movePlace(focused, event.key);
    if (next !== null) {
      setFocused(next);
      container.current?.querySelector<HTMLElement>(`[data-place="${next}"]`)?.focus();
    } else if (event.key === 'Escape') select(null);
    // The physical key, so that it also works with a Greek keyboard layout.
    else if (event.code === 'KeyU' && !event.repeat) onUndo();
    else if (event.code === 'KeyR' && !event.repeat) onPrimary();
    else return;
    event.preventDefault();
  };

  const label = (at: Place): string => {
    const notes = [
      at === selected && t.selected,
      at !== selected && targets.has(at) && t.destination,
      at !== selected && sources.has(at) && t.canMove,
      lastMove.has(at) && t.lastMove,
    ].filter((note) => note !== false);
    let content: string;
    if (at === 'bar') {
      const both = ([0, 1] as const)
        .filter((player) => shown.points[player][25])
        .map((player) => t.checkers(player, shown.points[player][25] ?? 0));
      content = t.barLabel(both.join('; ') || t.empty);
    } else if (typeof at === 'string') {
      const owner = at === 'trayBottom' ? viewer : other(viewer);
      content = t.trayLabel(owner, shown.points[owner][0] ?? 0);
    } else {
      const point = toPoint(variant, viewer, turn, at);
      content = t.pointLabel(point, describePoint(t, shown, turn, point));
    }
    return [content, ...notes].join(', ');
  };

  // While a checker is dragged it is drawn at the pointer instead of on its point.
  const drawn = useMemo(() => {
    if (!drag || selected === null) return shown;
    const from = toPoint(variant, viewer, turn, selected);
    const lift = (points: readonly number[]) =>
      points.map((n, point) => (point === from ? n - 1 : n));
    const [first, second] = shown.points;
    return {
      ...shown,
      points: turn === 0 ? ([lift(first), second] as const) : ([first, lift(second)] as const),
    };
  }, [drag, selected, shown, turn, variant, viewer]);

  return (
    <div className="board-area">
      <div
        ref={container}
        className={props.onEdit ? 'board editing' : 'board'}
        role="group"
        aria-label={t.board}
        aria-describedby={helpId}
        onKeyDown={onKeyDown}
      >
        <BoardDrawing
          state={drawn}
          viewer={viewer}
          homeLabel={t.home}
          sources={selected === null ? sources : new Set()}
          targets={targets}
          lastMove={lastMove}
          selected={selected}
          drag={drag}
          layout={layout}
        />
        {PLACES.map((at) => {
          const box = placeBox(at, layout);
          return (
            <button
              key={at}
              type="button"
              className="place"
              data-place={at}
              data-source={sources.has(at) || undefined}
              data-target={targets.has(at) || undefined}
              tabIndex={at === focused ? 0 : -1}
              aria-label={label(at)}
              aria-pressed={at === selected}
              style={{
                left: `${(box.x / layout.width) * 100}%`,
                top: `${(box.y / layout.height) * 100}%`,
                width: `${(box.width / layout.width) * 100}%`,
                height: `${(box.height / layout.height) * 100}%`,
              }}
              onFocus={() => {
                setFocused(at);
              }}
              onClick={() => {
                if (suppressClick.current) suppressClick.current = false;
                else activate(at);
              }}
              onPointerDown={(event) => {
                onPointerDown(event, at);
              }}
              onPointerMove={onPointerMove}
              onPointerUp={(event) => {
                endPress(event, false);
              }}
              onPointerCancel={(event) => {
                endPress(event, true);
              }}
            />
          );
        })}
      </div>
      <p id={helpId} className="visually-hidden">
        {props.onEdit ? t.editorBoardHelp : t.boardHelp} {t.boardNumbers}
      </p>
    </div>
  );
}
