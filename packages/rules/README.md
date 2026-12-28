# @opentavli/rules

Pure, deterministic rules for Portes, Plakoto and Fevga, plus match scoring. No I/O, clocks or
randomness: callers supply the dice.

```ts
initialState(variant, config, starter): GameState
legalTurns(state, dice): Turn[]            // one turn per distinct resulting position
legalOutcomes(state, dice)                 // the same turns, each with its resulting position
legalNextSteps(state, dice, partial): Step[]
previewTurn(state, dice, partial): GameState  // mid-turn position, same player to move
applyTurn(state, dice, turn): GameState    // accepts the steps in any legal order
result(state): GameResult | null
encode(state): string; decode(text): GameState
exportGame(record): string; importGame(text): GameRecord
createMatch(format, config, starter); applyGameOutcome(match, outcome); startNextGame(match)
```

Invalid input throws a `RulesError`. An empty turn is a pass, legal only when no step is.
Interpretations of unclear rules are listed in `docs/DECISIONS.md`.

## Position format

Seven fields joined by dots, safe to use in a URL:

```
1.portes.b10e4c1e5.b10e4c1e5.0-0.1.hbqp
| |      |         |         |   | config
| |      |         |         |   player to move, 1 or 2
| |      |         |         checkers on the bar, player 1 - player 2
| |      |         player 2
| |      player 1
| variant
format version
```

Each player's field reads from their own 24-point down to their 1-point. A letter is a point with
checkers (`a` = 1 to `o` = 15), a number is a run of empty points, and `A` is a single pinned
checker. Checkers not on the board or bar are borne off.

Config letters, in this order, or `-` when there are none:

| Letter | Meaning                                       |
| ------ | --------------------------------------------- |
| `h`    | `allowHitAndRunInHome`                        |
| `b`    | `allowBearOffWhilePinnedInHome`               |
| `a`    | `afterDraw` is `advance` (otherwise `replay`) |
| `q`    | `forbidStartQuadrantPrime`                    |
| `p`    | `forbidPrimeBeforeFullStack`                  |

Each position has exactly one spelling, and `decode` rejects any other.

## Game notation

```
[Format "OpenTavli Game 1"]
[RulesVersion "1"]
[Start "1.portes.21c2.18a5.0-0.1.hbqp"]
[Termination "normal"]
[Result "1+1"]

1. 63: 3/off(6) 3/off
2. 11: 6/5 5/4 4/3 3/2
3. 25: 3/1 1/off(5)
```

- Points are in the moving player's own numbering. `bar` and `off` have their usual meaning.
- `*` marks a hit and `^` a new pin. `pass` is a turn without a move.
- `off(6)` names the die when it is larger than the point.
- `Termination` is `normal`, `unfinished`, `resignation <winner>+<points>` or `timeout <winner>`.
- `Result` is `<winner>+<points>`, `draw`, `*` if unfinished, or only the winner after a timeout,
  which loses the whole match.

Importing replays the game and rejects any illegal turn, wrong mark or wrong result.
