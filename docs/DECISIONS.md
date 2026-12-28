# Decisions

## License

The owner chose AGPL-3.0 on 2026-12-28. The packages say `AGPL-3.0-only`, since "or later" was not
asked for. As the only copyright holder, the owner can still change this. The license requires a
public server to offer its users the source code, so a link to it must be added before launch.
Dependency licenses are listed in `THIRD_PARTY.md`.

## Rules interpretations

No contradiction in the specification blocks the work. These points were ambiguous or
incomplete:

1. **Pins need stored ownership (Plakoto).** With one checker each on a point, counts cannot
   tell who is pinned. The state and position format record it.
2. **Winning or drawing in mid-turn.** "Immediately wins" conflicts with "use as many dice as
   possible". A step that ends the game ends the turn, and is always allowed, even if another
   turn would use more dice or a larger die. Such a turn still counts when finding the maximum
   number of dice for the other turns.
3. **What "complete a prime" means (Fevga).** The prime rule forbids a turn that creates the
   prime. If the prime already stood and the opponent then gathered all 15 checkers behind it,
   its owner need not break it.
4. **Restrictions apply to the final position (Fevga).** A turn may pass through a forbidden
   formation. If only fewer dice give an allowed final position, fewer dice are played.
5. **Primes are physical.** Six adjacent points count even where the owner's numbering wraps
   from 1 to 24, because they block the opponent just the same.
6. **Which checker hit (Portes, hit and run off).** Checkers on a point are interchangeable, so
   the rule keeps one checker on the point of the hit until the turn ends. Another checker that
   arrives there may still leave.
7. **Pinned checkers when bearing off (Plakoto).** A pinned checker counts as remaining: it must
   be in the home board, and a larger die cannot bear off a lower checker while it is higher.
8. **Draws can repeat.** `afterDraw` sets no limit on consecutive draws, so none is applied.
9. **Mutual blockade.** The specification has no rule for both players being unable to move
   for good. None is invented; the random-game tests would report a game that never ends.

## Technical

- **TypeScript 6.0, not 7.** typescript-eslint 8 supports versions below 6.1 only.
- **No build step for server and packages.** Node 24 runs erasable TypeScript directly.
- **Dice hashing uses `@noble/hashes`.** One synchronous implementation serves Node and the
  browser, and tests compare it with `node:crypto`.
- **pnpm 10.20.0** is pinned through `packageManager`, matching the owner's machine.
- **Playwright uses installed Chrome** (`channel: 'chrome'`), avoiding a separate browser download.
- **Drizzle and TanStack Query arrive with their first use**, in Phase 3.
- **Local matches are saved as a list of actions** (rolls, turns, next game) and rebuilt by
  replaying them, so a damaged save can never produce an illegal position.
- **Point numbers follow the player to move**, matching the move list. The board itself does not
  turn, unless the players flip it.
- **A click on a far destination plays several dice with one checker**, by the shortest legal way.
  Bearing off uses the smallest die that works. Undo takes back one die at a time.
- **The board has invisible HTML buttons on top** for pointer, keyboard and screen readers, while
  the SVG is only a picture.
- **Work is committed on `main`** of `dlambri/tavli`, which was empty at the start.
