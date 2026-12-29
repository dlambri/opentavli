import { applyTurn, decode, encode, parseTurn, VARIANTS, type Turn } from '@opentavli/rules';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { askEngine } from '../engine/client.ts';
import { describeTurn } from '../game/describe.ts';
import { useMessages, variantName, type Messages } from '../i18n.ts';
import { recordAnswer, useProgress } from '../learn/progress.ts';
import {
  DIFFICULTIES,
  loadPuzzles,
  matches,
  nextPuzzle,
  type Difficulty,
  type Puzzle,
  type PuzzleFilter,
} from '../learn/puzzles.ts';
import { positionPath, puzzlePath, replaceAddress, useHash } from '../router.ts';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { FlipButton, PositionText } from './PositionText.tsx';
import { Select } from './Select.tsx';
import { formatPoints } from './texts.ts';
import { TurnBoard } from './TurnBoard.tsx';

const DIFFICULTY_NAMES = {
  easy: 'puzzleEasy',
  medium: 'puzzleMedium',
  hard: 'puzzleHard',
} as const;
const difficultyName = (t: Messages, difficulty: Difficulty): string =>
  t[DIFFICULTY_NAMES[difficulty]];

/** Positions in which one turn is clearly the best. */
export function PuzzlesPage() {
  const t = useMessages();
  const { data: puzzles, error } = useQuery({
    queryKey: ['puzzles'],
    queryFn: loadPuzzles,
    staleTime: Infinity,
  });
  const [filter, setFilter] = useState<PuzzleFilter>({ variant: 'all', difficulty: 'all' });
  // The puzzle for an address without one. It stays after its answer, until the player goes on.
  const [first, setFirst] = useState<Puzzle | null>(null);
  const { solved, missed } = useProgress();
  const hash = useHash();
  if (error) return <Message text={t.puzzlesFailed} />;
  if (!puzzles) return <p role="status">{t.loading}</p>;

  const answered = new Set([...solved, ...missed]);
  const next = (chosen: PuzzleFilter, current: string | null) => {
    const puzzle = nextPuzzle(puzzles, chosen, answered, current);
    if (puzzle) replaceAddress(puzzlePath(puzzle.id));
  };
  const puzzle =
    puzzles.find(({ id }) => id === hash) ?? first ?? nextPuzzle(puzzles, filter, answered, null);
  if (!puzzle) return <Message text={t.puzzlesFailed} />;
  if (!first) setFirst(puzzle);
  const shown = puzzles.filter((candidate) => matches(candidate, filter));
  const change = (chosen: PuzzleFilter) => {
    setFilter(chosen);
    if (!matches(puzzle, chosen)) next(chosen, null);
  };

  return (
    <PuzzleBoard
      key={puzzle.id}
      puzzle={puzzle}
      onNext={() => {
        next(filter, puzzle.id);
      }}
    >
      <div className="filters">
        <Select
          label={t.game}
          value={filter.variant}
          options={[
            ['all', t.all],
            ...VARIANTS.map((variant) => [variant, variantName(t, variant)] as const),
          ]}
          onChange={(variant) => {
            change({ ...filter, variant });
          }}
        />
        <Select
          label={t.difficulty}
          value={filter.difficulty}
          options={[
            ['all', t.all],
            ...DIFFICULTIES.map((name) => [name, difficultyName(t, name)] as const),
          ]}
          onChange={(difficulty) => {
            change({ ...filter, difficulty });
          }}
        />
      </div>
      <p>{t.puzzleScore(shown.filter(({ id }) => solved.includes(id)).length, shown.length)}</p>
    </PuzzleBoard>
  );
}

function PuzzleBoard(props: { puzzle: Puzzle; onNext: () => void; children: ReactNode }) {
  const { puzzle, onNext, children } = props;
  const { id, position, dice, difficulty } = puzzle;
  const t = useMessages();
  const state = useMemo(() => decode(position), [position]);
  const solution = useMemo(() => parseTurn(puzzle.solution), [puzzle.solution]);
  const [steps, setSteps] = useState<Turn>([]);
  const [answer, setAnswer] = useState<'right' | 'wrong' | 'shown' | null>(null);
  const over = answer === 'right' || answer === 'shown';

  // How much was lost is a bonus: the puzzle also works when the engine does not.
  const { data: loss } = useQuery({
    queryKey: ['engine', 'puzzle', id, JSON.stringify(steps)],
    queryFn: async () => (await askEngine('analyse', { before: state, dice, steps })).loss,
    enabled: answer === 'wrong',
    retry: false,
  });

  return (
    <TurnBoard
      title={t.puzzle}
      state={state}
      dice={dice}
      steps={steps}
      onSteps={setSteps}
      locked={answer !== null}
      confirmLabel={t.confirm}
      onConfirm={() => {
        const reached = encode(applyTurn(state, dice, steps));
        const right = reached === encode(applyTurn(state, dice, solution));
        recordAnswer(id, right);
        setAnswer(right ? 'right' : 'wrong');
      }}
      status={
        <p>
          {answer === null && `${t.rolled(state.turn, dice[0], dice[1])} ${t.findBestTurn}`}
          {answer === 'right' && <strong>{t.bestTurnFound}</strong>}
          {answer === 'wrong' &&
            `${t.notTheBest} ${loss !== undefined && loss > 0 ? t.turnLoss(formatPoints(loss)) : ''}`}
          {answer === 'shown' && t.solutionIs(describeTurn(t, state, solution))}
        </p>
      }
      actions={
        <div className="buttons">
          {answer === 'wrong' && (
            <button
              type="button"
              className="primary"
              onClick={() => {
                setSteps([]);
                setAnswer(null);
              }}
            >
              {t.tryAgain}
            </button>
          )}
          {!over && (
            <button
              type="button"
              onClick={() => {
                recordAnswer(id, false);
                setSteps(solution);
                setAnswer('shown');
              }}
            >
              {t.showSolution}
            </button>
          )}
          {over && (
            <button type="button" className="primary" onClick={onNext}>
              {t.nextPuzzle}
            </button>
          )}
        </div>
      }
    >
      {children}
      <p className="note">
        {difficultyName(t, difficulty)} · {id} · {t.puzzleNote}
      </p>
      {over && (
        <p>
          <Link to={positionPath(position, dice)}>{t.analysePosition}</Link>
        </p>
      )}
      <PositionText state={state} />
      <div className="buttons">
        <FlipButton />
        {!over && (
          <button type="button" onClick={onNext}>
            {t.otherPuzzle}
          </button>
        )}
      </div>
    </TurnBoard>
  );
}
