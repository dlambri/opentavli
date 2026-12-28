# Claude Code prompt: a Lichess-style tavli platform

Save this as `PROMPT.md` in an empty repo and tell Claude Code: "Read PROMPT.md and begin with section 11."

````markdown
# Project: Open-source online tavli platform

Build a free, ad-free, fast web platform for tavli (Greek backgammon), inspired by
the simplicity and feature set of lichess.org. Working name: "OpenTavli" (keep it in
one config constant).

Do not copy Lichess code, branding, or assets. Create original ones. No real-money
play, wagering, or purchasable currency.

## 1. How to work

- Work through the phases in section 10 in order. Finish each phase's acceptance
  criteria before starting the next.
- First create `CLAUDE.md` (commands, architecture, conventions) and the docs listed
  in section 11. Update `docs/PROGRESS.md` after each phase.
- Write tests before implementation for the rules package.
- Run lint, typecheck, and tests before each commit. Make small commits.
- If something is ambiguous, choose the simplest sensible option and record it in
  `docs/DECISIONS.md`. Ask me only if a choice is costly to reverse.
- The project license is undecided. Do not choose one: note it in
  `docs/DECISIONS.md`, ask me at the first review pause, and record the license of
  every third-party asset and dependency.
- Do not leave stubs, fake data, or TODOs in features marked complete.
- Never weaken or delete a test just to make it pass.

## 2. Stack

- TypeScript strict, pnpm workspaces
- Web: React, Vite, TanStack Query, Zustand, CSS variables, SVG board
- Server: Node.js, Fastify, WebSockets (`ws`), Zod validation
- Data: PostgreSQL with Drizzle; Redis for matchmaking, presence, and pub/sub
- Tests: Vitest, fast-check, Playwright
- Neural training (Phase 7 only): offline Python and PyTorch, never a runtime
  dependency
- Docker Compose for local development, GitHub Actions for CI

```
apps/web          React client
apps/server       HTTP API, WebSockets, matchmaking, clocks
packages/rules    Pure deterministic rules, no I/O or randomness
packages/engine   Bot and analysis, runs in worker threads and Web Workers
packages/protocol Shared Zod schemas and types
packages/dice     Verifiable dice
tools/training    Offline self-play training and weight export
```

The server is authoritative for dice, legality, clocks, and results in online play.
The client uses `packages/rules` for move hints, optimistic display, and local or
offline games.

## 3. Game rules

Put house-rule differences in a typed `RuleConfig`. Store the config and a rules
version with every game so old games always replay correctly.

### Common rules

- 24 points, 15 checkers per player, two dice. Doubles are played four times.
- No doubling cube.
- Each player's own coordinates run from 24 (start) to 1. Bear off from 6-1.
- A player must use as many dice as legally possible. If either die can be played
  but not both, the larger must be played.
- Each step of a combined move must land on a legal point.
- Bearing off requires all remaining checkers in the home board. A larger die may
  bear off the highest checker only when no checker is on a higher point.
- A win scores 1 point, or 2 if the loser has borne off no checkers. There is no
  triple win.
- First game: each player rolls one die and the higher starts, rerolling ties. The
  starter then rolls both dice for the first turn. The winner of each game starts
  the next one.
- Apply configured turn restrictions before calculating the maximum number of
  playable dice.

### Portes

- Setup per player: 2 on 24, 5 on 13, 3 on 8, 5 on 6.
- Players move in opposite directions: opponent point = 25 - p.
- Two or more opposing checkers block a point. A single checker can be hit and goes
  to the bar.
- Bar checkers must enter before any other move.
- Config `allowHitAndRunInHome`, default true. "Hit and run" means hitting a checker
  in your own home board (points 1-6), then moving the same hitting checker again in
  that turn. When false, that checker may not move again that turn.

### Plakoto

- All 15 checkers start on the player's own 24-point.
- Players move in opposite directions: opponent point = 25 - p.
- No hitting. Landing on a single opposing checker pins it; it cannot move until
  every pinning checker leaves.
- A point is blocked by two or more opposing checkers, or by one opposing checker
  that is pinning one of yours.
- Config `allowBearOffWhilePinnedInHome`, default true. When false, a player may not
  bear off while one of their own checkers is pinned in their home board.
- Mother rule: the "mana" is the last checker remaining on its starting point.
  - If it is pinned and the pinning player has no checkers left on their own starting
    point, the pinning player immediately wins 2 points.
  - If the pinning player still has checkers on their starting point, play continues.
    Award the win as soon as they have all left while the pin still holds.
  - If both manas are pinned, the game is a draw worth 0 points.
- Config `afterDraw`: `replay` (default) or `advance`. `replay` repeats Plakoto;
  `advance` moves to the next variant in the rotation. In both cases the same player
  starts. In single-variant matches, both simply start another game. A standalone
  single game ends as a draw.

### Fevga

- All 15 checkers start on the player's own 24-point, in diagonally opposite corners.
- Both players move in the same rotational direction:
  opponent point = ((p + 11) mod 24) + 1.
- No hitting or pinning. A single opposing checker blocks a point.
- A player must move one checker past the opponent's starting point (to own point 11
  or lower) before moving any other checker.
- Prime restrictions, individually configurable and enabled by default:
  - A player may not occupy all six points of their starting quadrant (19-24).
  - A player may not complete a six-point prime when all 15 opposing checkers are
    stacked on the point directly behind it.
- Apply these restrictions to the final position of a turn.

### Tavli match

- Rotate Portes -> Plakoto -> Fevga, repeating, to 3, 5, or 7 points (default 5).
- Also support single games and matches of a single variant.

## 4. Rules package

Provide pure functions similar to:

```ts
initialState(variant, config, starter): GameState
legalTurns(state, dice): Turn[]
legalNextSteps(state, dice, partialTurn): Step[]
applyTurn(state, dice, turn): GameState
result(state): GameResult | null
encode(state): string
decode(encoded): GameState
```

`GameResult` must represent draws. Define and document a compact position format and
a readable game notation, with import and export.

Required tests:
- Hand-written fixtures for every rule, exception, and config option above
- Property tests: 15 checkers conserved per player, no illegal occupancy, and
  encode/decode and notation round trips
- A simple, independent brute-force move generator compared with the optimized one
  on random positions in all variants
- At least 10,000 complete random games per variant without an invariant violation

## 5. Verifiable dice

Use this order before each online match:

1. The server fixes the match ID, player slots, and rules config, generates a secret
   32-byte seed, and publishes the seed's SHA-256 hash.
2. Each client generates a random 32-byte seed and submits only its SHA-256 hash.
3. After both client hashes are recorded and sent to both players, each client
   reveals its seed. The server checks it against the hash.
4. If a hash or seed is missing or invalid after a short timeout, cancel the match
   before it starts, with no rating change. Never substitute a server-chosen seed.
   Rate-limit repeat offenders.
5. Reveal the server seed only after the match ends.

Derivation:
- HMAC-SHA256 with the raw 32-byte server seed as key.
- Message: protocol version, match ID, slot 1 seed, slot 2 seed, game number, roll
  index, and counter, always in that order. Length-prefix the UTF-8 match ID, use raw
  32-byte seeds, and encode integers as unsigned 32-bit big-endian.
- Use rejection sampling to avoid modulo bias. Document exactly how bytes become dice
  and when the counter increases.
- `rollIndex` starts at 0 in each game and increases once per roll event. An opening
  roll is one event producing two dice: slot 1, then slot 2. Each tie reroll is a new
  event. The starter's first turn is the next event.

Verification:
- The post-match payload contains the protocol version, match ID, all hashes and
  seeds, slot order, and every roll with its game number, index, and type.
- A verification page recomputes all hashes and rolls in the browser. Each client
  also checks that its own submitted seed was used.
- Never send or log unrevealed seeds or future rolls.
- Test with known vectors shared by server and browser, plus a chi-square test.
- State plainly in the docs that the server can know future rolls during a match.
  The scheme makes later changes to committed inputs detectable, but it cannot prove
  the server did not leak rolls or selectively cancel matches before they started.

Server bot matches use the same scheme, with a separate service supplying the bot's
seed. Local and offline games use the browser's cryptographic random generator and
are labeled as not server-verifiable.

## 6. Real-time play

- Quick pairing, custom lobby games, private link challenges, rematch, and guests
- Guests get a random server-side ID in a signed, expiring, HttpOnly, Secure,
  SameSite cookie. Persist the guest session in PostgreSQL so the same browser can
  reclaim its seat after a refresh or server restart.
- Casual and rated play; rated requires an account
- Clocks: match time bank plus per-turn delay. Presets are Blitz, Rapid, and Classic,
  scaled by match length. Running out of time loses the match.
- Turn flow: roll, move, undo unconfirmed steps, confirm. Optional auto-roll,
  auto-confirm, and automatic pass when no move exists.
- Resign a game for 1 or 2 points, or resign the match. A 1-point resignation needs
  the opponent's acceptance if the resigning player has borne off no checkers.
- While a resignation offer is pending, play and the active clock continue. It
  expires when declined, withdrawn, or when the opponent completes their next turn.
  Allow one offer per player per turn.
- Each game action has a sequence number and idempotency key. Reject stale actions
  and serialize actions per match.
- Persist every action before broadcasting it. Active matches must survive a server
  restart.
- Reconnection restores the full state, including clocks. Show opponent presence.
- Spectators can watch live. Preset chat phrases plus free chat with mute and report.

## 7. Product features

- Accounts: email and password, Argon2id, verification, reset, secure session
  cookies, data export, and account deletion
- Glicko-2 ratings, separate for Portes, Plakoto, Fevga, and Tavli matches; update
  once per completed match, with provisional status and rating history
- Profiles, game history with filters, leaderboards, follow, and block
- Game replay with move list, keyboard navigation, and shareable position links
- Bot play at several levels, for all variants
- Post-game analysis: best moves, equity loss, mistakes, and a luck estimate
- Position editor and analysis board
- Puzzles generated from positions where the engine's best move is clearly superior
- Arena tournaments with live standings
- Interactive rules lessons for all three variants
- Moderation: reports, audit log, mute, suspend, and basic engine-use signals.
  Signals only flag accounts for human review.

## 8. Engine

- One common interface with separate evaluators for each variant.
- Start with well-tested heuristics plus expectiminimax over the 21 distinct rolls,
  weighted by probability, with candidate pruning and a transposition cache.
- In Phase 7, train a small feed-forward evaluator per variant by self-play in
  `tools/training`. Use `packages/rules` through a batch interface so training does
  not duplicate the rules.
- Export versioned weights with an architecture description and checksum. Run
  inference with a small pure-TypeScript forward pass in Node workers and Web
  Workers. Test its output against PyTorch reference vectors.
- Lazy-load weights. Use the heuristic evaluator if they fail to load.
- Ship a network only if it beats the heuristic evaluator with statistical
  significance over duplicate-dice matches.
- Weaker levels should choose plausible inferior moves, not random ones.
- The bot must never access dice seeds or future rolls.
- Never run engine work on the server event loop or browser main thread.
- Label analysis as an estimate and show its search settings.

## 9. UX and quality

- Clean, compact, board-first design, light and dark themes, original board themes
- Mobile-first from 360 px width; the board must fit without horizontal scrolling
- Click-to-move, drag, and keyboard input; highlight legal destinations and last move
- Clearly display pinned checkers, stack counts, direction of travel, home board,
  current variant, match score, dice used, and clocks
- Board flipping, sound toggle, reduced motion, and colorblind-safe options
- WCAG 2.2 AA; screen-reader descriptions of positions and moves
- Complete English and Greek translations; no hard-coded UI strings
- Installable PWA with offline bot play
- Security: validate all input, rate limiting, CSRF protection, CSP, WebSocket origin
  checks, escaped user content, and no secrets in the repo
- Structured logs, health checks, and metrics
- Performance targets: initial JS under 250 KB gzipped excluding engine assets; p95
  server action processing under 50 ms with 500 concurrent simulated matches on
  documented hardware. Report measured results honestly.

Build in i18n, semantic HTML, keyboard input, and basic ARIA from Phase 2, and apply
security controls as each feature is added. The full WCAG audit, load targets, and
PWA are Phase 8 gates and do not block earlier reviews.

## 10. Phases and acceptance criteria

0. **Foundation:** monorepo, CI, Docker, docs. A fresh clone starts with documented
   commands and CI passes.
1. **Rules and dice:** all tests in sections 4 and 5 that need no network pass.
2. **Local board:** two people can finish all variants and a full tavli match on one
   device, on desktop and mobile, in English or Greek, using pointer or keyboard.
3. **Online play:** two guest browsers can complete a private match and verify its
   dice. Tests cover seed exchange, refresh, disconnect, server restart, timeout,
   and resignation.
4. **Accounts and pairing:** quick pairing, lobby, ratings, profiles, and history.
   Ratings cannot be applied twice.
5. **Bots and analysis:** heuristic bots, replay, and analysis for every variant.
   The strongest bot beats a random player in at least 95% of 1,000 games per variant.
6. **Community:** spectating, chat, leaderboards, follow and block, tournaments, and
   moderation.
7. **Learning and stronger engine:** lessons, editor, puzzles, and neural evaluators.
8. **Launch hardening:** accessibility audit, load tests, security review, backup and
   restore test, deployment guide, and PWA.

The MVP is phases 0-5. Pause for my review after phases 2, 3, and 5. At each pause,
summarize what works, test results, known limitations, and how to try it.

## 11. Start now

1. Inspect the repo and available tools.
2. Write `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, and
   `docs/PROGRESS.md`.
3. Give me a short plan and list any rules contradictions you find.
4. Then implement Phase 0 and continue to Phase 1 without waiting, unless you find a
   blocking contradiction.
````

## Check before you run it

- **Plakoto house rules:** Some published versions forbid bearing off while you have a pinned checker in your home board ([VOG rules](https://vogclub.com/en/s/backgammon/rules/9?utm_source=openai)). The prompt makes this optional and off by default. Replaying a drawn game is also my chosen default, not a confirmed universal rule.
- **Fevga primes:** Enforcement of the prime restrictions varies by region ([Backgammon Galore](https://bkgm.com/articles/Condos/Tavli/?utm_source=openai)). Both are on by default and configurable.
- **License:** Claude Code will ask you at the first pause. Most of Lichess's main project, Lila, is AGPL-3.0-or-later, but other components use different licenses ([Lichess terms](https://lichess.org/terms-of-service?utm_source=openai)). MIT is a more permissive option.
- \*\*Name:

*This answer reached the length limit and is incomplete.*

**Sources**

1. [Tavli rules: Portes, Plakoto and Fevga explained · TavlArena](https://tavlarena.com/learn/variants/tavli/?utm_source=openai) (tavlarena.com)
2. [Backgammon: Plakoto — rules | VOG](https://vogclub.com/en/s/backgammon/rules/9?utm_source=openai) (vogclub.com)
3. [Tavli: Greek Backgammon, by Vassilis Condos](https://bkgm.com/articles/Condos/Tavli/?utm_source=openai) (bkgm.com)
4. [Backgammon: Tavli — rules | VOG](https://vogclub.com/en/s/backgammon/rules/10?utm_source=openai) (vogclub.com)
5. [Terms of Service • lichess.org](https://lichess.org/terms-of-service?utm_source=openai) (lichess.org)
6. [PERK Specification Document](https://csrc.nist.gov/csrc/media/Projects/pqc-dig-sig/documents/round-1/spec-files/PERK-spec-web.pdf?utm_source=openai#page=5) (csrc.nist.gov)

*A source shows where a statement comes from, not that it is true. Statements without a source are unverified.*
