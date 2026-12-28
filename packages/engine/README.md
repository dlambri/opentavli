# @opentavli/engine

The computer player and the analysis for Portes, Plakoto and Fevga. It is deterministic, except for
the random source that the caller passes in, and does no I/O. Run it in a Web Worker or a worker
thread, never on the server event loop or the main thread of a browser.

It sees a position and the current roll. It never receives seeds or future rolls.

## Values

Every value is an estimate of the average points per game, from -2 to 2. `Engine.value` takes the
player it is meant for. An evaluator adds up weighted features of both players
(`src/features.ts`), with one set of weights while the players can still meet and one for the race.

## Levels

| Level | How it plays                                                                        |
| ----- | ----------------------------------------------------------------------------------- |
| 1-3   | Chooses among turns that lose at most 0.8, 0.4 or 0.2 points, the better more often |
| 4     | Plays the turn with the best value                                                  |
| 5     | Compares the 5 best-looking turns over all 21 rolls of the opponent                 |

## Analysis

`analyseTurn` compares the 8 best-looking turns, and the one played, over all 21 rolls of the
opponent. The loss is the difference between the best and the played turn: from 0.05 points an
inaccuracy, from 0.1 a mistake, from 0.2 a blunder. Luck compares the roll with the average roll.

## Weights

```sh
pnpm --filter @opentavli/engine fit portes 12000    # self-play, writes src/weights/portes.ts
pnpm --filter @opentavli/engine strength portes 150 # level against level, with duplicate dice
```

`fit` lets the evaluator play against itself and moves its weights towards what happened next,
TD(lambda). After a change, give the evaluator a new ID, since the ID is shown with every analysis.
