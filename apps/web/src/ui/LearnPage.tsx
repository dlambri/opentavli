import { applyTurn, VARIANTS, type Turn, type Variant } from '@opentavli/rules';
import { use, useEffect, useRef, useState } from 'react';
import { LocaleContext, useMessages, variantName } from '../i18n.ts';
import { LESSONS, type LessonStep } from '../learn/lessons.ts';
import { finishStep, useProgress } from '../learn/progress.ts';
import { lessonPath, navigate, replaceAddress, useHash } from '../router.ts';
import { Link } from './Link.tsx';
import { FlipButton, PositionText } from './PositionText.tsx';
import { TurnBoard } from './TurnBoard.tsx';

/** Everything to learn from: lessons, puzzles and the position editor. */
export function LearnPage() {
  const t = useMessages();
  const { lessons } = useProgress();
  return (
    <div className="page">
      <h2>{t.learn}</h2>
      <p>{t.lessonsIntro}</p>
      <ul className="rows">
        {VARIANTS.map((variant) => {
          const count = LESSONS[variant].length;
          const finished = Math.min(count, lessons[variant] ?? 0);
          return (
            <li key={variant}>
              <div>
                <strong>{variantName(t, variant)}</strong>
                <small>
                  {finished === count ? t.lessonDone : t.lessonProgress(finished, count)}
                </small>
              </div>
              <Link
                to={`${lessonPath(variant)}${finished > 0 && finished < count ? `#${finished + 1}` : ''}`}
                label={`${finished > 0 && finished < count ? t.continueLesson : t.startLesson}: ${variantName(t, variant)}`}
              >
                {finished > 0 && finished < count ? t.continueLesson : t.startLesson}
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className="rows">
        <li>
          <div>
            <strong>{t.rules}</strong>
            <small>{t.rulesHint}</small>
          </div>
          <Link to="/rules">{t.openRules}</Link>
        </li>
        <li>
          <div>
            <strong>{t.historyTitle}</strong>
            <small>{t.historyHint}</small>
          </div>
          <Link to="/history">{t.readHistory}</Link>
        </li>
      </ul>
      <h3>{t.practise}</h3>
      <ul className="rows">
        <li>
          <div>
            <strong>{t.puzzles}</strong>
            <small>{t.puzzlesIntro}</small>
          </div>
          <Link to="/puzzles">{t.openPuzzles}</Link>
        </li>
        <li>
          <div>
            <strong>{t.editor}</strong>
            <small>{t.editorIntro}</small>
          </div>
          <Link to="/editor">{t.openEditor}</Link>
        </li>
      </ul>
    </div>
  );
}

/** One lesson. The number of the step is behind `#`, so that a refresh stays there. */
export function LessonPage({ variant }: { variant: Variant }) {
  const steps = LESSONS[variant];
  const index = Math.min(steps.length, Math.max(1, Number.parseInt(useHash(), 10) || 1)) - 1;
  const step = steps[index];
  if (!step) return null;
  return <Step key={index} variant={variant} step={step} index={index} count={steps.length} />;
}

function Step(props: { variant: Variant; step: LessonStep; index: number; count: number }) {
  const { variant, step, index, count } = props;
  const { state, task } = step;
  const t = useMessages();
  const { title, text, done } = step.texts[use(LocaleContext)];
  const [steps, setSteps] = useState<Turn>([]);
  const [answer, setAnswer] = useState<'right' | 'wrong' | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // The buttons of the step before are gone, and the new text is what comes next.
    if (index > 0) heading.current?.focus();
  }, [index]);

  const go = (to: number) => {
    replaceAddress(`${lessonPath(variant)}#${to + 1}`);
  };
  const last = index === count - 1;
  const next = () => {
    finishStep(variant, index + 1);
    if (last) navigate('/learn');
    else go(index + 1);
  };
  const solved = !task || answer === 'right';

  return (
    <TurnBoard
      title={t.lesson}
      state={state}
      dice={task?.dice ?? null}
      steps={steps}
      onSteps={(changed) => {
        setSteps(changed);
        setAnswer(null);
      }}
      locked={answer !== null}
      confirmLabel={t.confirm}
      onConfirm={() => {
        if (!task) return;
        const right = task.goal(applyTurn(state, task.dice, steps), steps);
        setAnswer(right ? 'right' : 'wrong');
      }}
      status={
        answer === 'right' ? (
          <p>
            <strong>{t.rightTurn}</strong> {done}
          </p>
        ) : (
          answer === 'wrong' && <p>{t.otherTurnWanted}</p>
        )
      }
      actions={
        <>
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
          <div className="buttons steps">
            <button
              type="button"
              aria-disabled={index === 0}
              onClick={() => {
                if (index > 0) go(index - 1);
              }}
            >
              {t.previousStep}
            </button>
            <button type="button" className={solved ? 'primary' : undefined} onClick={next}>
              {last ? t.finishLesson : solved ? t.nextStep : t.skipStep}
            </button>
          </div>
        </>
      }
      lead={
        <>
          <h3 ref={heading} tabIndex={-1}>
            {title}
          </h3>
          <p>{text}</p>
        </>
      }
    >
      <p className="note">{t.stepOf(index + 1, count)}</p>
      <PositionText state={state} />
      <div className="buttons">
        <FlipButton />
      </div>
      <p>
        <Link to="/learn">{t.allLessons}</Link>
      </p>
    </TurnBoard>
  );
}
