import type { Turn } from '@opentavli/rules';
import { use, useEffect } from 'react';
import { describePlayer } from '../game/describe.ts';
import { LocaleContext, useMessages, variantName } from '../i18n.ts';
import { loadRuleTexts, PARTS, QUESTIONS, RULES, type Example, type Part } from '../learn/rules.ts';
import { lessonPath } from '../router.ts';
import { BoardDrawing } from './BoardDrawing.tsx';
import { Dice } from './Dice.tsx';
import type { Place } from './geometry.ts';
import { Link } from './Link.tsx';
import { MoveArrows } from './MoveArrows.tsx';

const NOWHERE: ReadonlySet<Place> = new Set();
const NO_STEPS: Turn = [];

/** A board with a caption. Screen readers get the position in words. */
function Picture({ example, caption }: { example: Example; caption: string }) {
  const t = useMessages();
  const { state, dice, allowed = NO_STEPS, forbidden = NO_STEPS } = example;
  // Both by the numbers on the board, which the caption uses as well.
  const position = `${describePlayer(t, state, 0)} ${describePlayer(t, state, 1, 0)}`;
  return (
    <figure>
      <div
        role="img"
        aria-label={dice ? t.illustration(dice.join('-'), position) : position}
        className="picture"
      >
        <BoardDrawing
          state={state}
          viewer={0}
          homeLabel={t.home}
          sources={NOWHERE}
          targets={NOWHERE}
          lastMove={NOWHERE}
          selected={null}
          drag={null}
        >
          <MoveArrows state={state} steps={allowed} />
          <MoveArrows state={state} steps={forbidden} forbidden />
        </BoardDrawing>
      </div>
      <figcaption>
        {dice && <Dice dice={dice.map((value) => ({ value, used: false, player: 0 }))} />}
        <p>{caption}</p>
      </figcaption>
    </figure>
  );
}

/** The rules of all three games with pictures, and common questions. */
export function RulesPage() {
  const t = useMessages();
  const texts = use(loadRuleTexts(use(LocaleContext)));

  useEffect(() => {
    // The browser looked for the place in the address before the page was there.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  const titleOfPart = (part: Part) =>
    part === 'shared' ? texts.sharedTitle : variantName(t, part);
  return (
    <div className="page rules">
      <h2>{t.rules}</h2>
      <p>{texts.intro}</p>
      <nav className="links" aria-label={t.onThisPage}>
        {PARTS.map((part) => (
          <a key={part} href={`#${part}`}>
            {titleOfPart(part)}
          </a>
        ))}
        <a href="#questions">{texts.questionsTitle}</a>
      </nav>
      <p className="note">{texts.arrows}</p>
      {PARTS.map((part) => {
        const examples: Readonly<Record<string, Example | null>> = RULES[part];
        const { intro, rules } = texts.parts[part];
        return (
          <section key={part} aria-labelledby={part}>
            <h3 id={part}>{titleOfPart(part)}</h3>
            <p>{intro}</p>
            {Object.entries(rules).map(([name, { title, text, picture }]) => {
              const example = examples[name];
              return (
                <article key={name}>
                  <h4>{title}</h4>
                  <p>{text}</p>
                  {example && picture && <Picture example={example} caption={picture} />}
                </article>
              );
            })}
            {part !== 'shared' && (
              <p>
                <Link to={lessonPath(part)}>{`${t.lesson}: ${variantName(t, part)}`}</Link>
              </p>
            )}
          </section>
        );
      })}
      <section aria-labelledby="questions">
        <h3 id="questions">{texts.questionsTitle}</h3>
        {QUESTIONS.map((name) => {
          const { question, answer } = texts.questions[name];
          return (
            <article key={name}>
              <h4>{question}</h4>
              <p>{answer}</p>
            </article>
          );
        })}
      </section>
    </div>
  );
}
