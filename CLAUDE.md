# OpenTavli

Free, ad-free tavli (Greek backgammon) platform. `PROMPT.md` is the full specification;
this file is the working summary. The product name lives in one constant, `APP_NAME` in
`packages/protocol/src/config.ts`.

## Commands

| Command                                            | What it does                                                           |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| `pnpm install`                                     | Install everything (Node 24, pnpm 10)                                  |
| `docker compose up -d --wait`                      | Start PostgreSQL, Redis and a mail catcher                             |
| `pnpm dev`                                         | Run server (3001) and web client (5173) with reload                    |
| `pnpm check`                                       | Lint, formatting, typecheck and all unit tests: run before each commit |
| `pnpm test` / `pnpm typecheck` / `pnpm lint`       | The same steps one at a time                                           |
| `pnpm --filter @opentavli/rules test`              | Tests of one package                                                   |
| `pnpm test:integration`                            | Server tests on the PostgreSQL and Redis of Docker Compose             |
| `pnpm e2e`                                         | Playwright tests, using the installed Chrome                           |
| `pnpm test:deployment`                             | Build the production images, play, back up and restore                 |
| `pnpm --filter @opentavli/server load`             | Load test, results in `docs/LOAD.md`                                   |
| `pnpm --filter @opentavli/server moderator <name>` | Make an account a moderator (`off` at the end takes it away)           |
| `pnpm --filter @opentavli/server admin <name>`     | Make an account an administrator (`off` at the end takes it away)      |
| `pnpm licenses:write`                              | Regenerate `docs/THIRD_PARTY.md` after changing dependencies           |

## Architecture

See `docs/ARCHITECTURE.md`. Dependencies point one way: `apps/*` -> `packages/*`, and
`rules` and `dice` depend on no other workspace package.

- `packages/rules` is pure and deterministic: no I/O, randomness, clocks or mutation of inputs.
- `packages/rules/src/play.ts` is the one reducer for a match. Server, client and saved games all
  replay the same list of actions through it.
- The server is authoritative for dice, legality, clocks and results in online play.
- Never send or log an unrevealed seed or a future roll. The bot never sees either.
- Ratings change only in the transaction that finishes a match (`MatchStore.append`).
- Never log email addresses, passwords, or tokens of sessions and links.
- Engine-use signals only create reports for a person. They never act against an account.
- Networks come from `tools/training` (see its README). Python is never needed to run or test the app.
- Engine work never runs on the server event loop or the browser main thread.

## Conventions

- TypeScript strict. Packages export their TypeScript source and Node 24 runs it directly, so
  use `.ts` import extensions and only erasable syntax (no enums or parameter properties).
- Players are `0` and `1` in code, 1 and 2 in text formats. Points are always in the owning
  player's coordinates: 24 is the start, 1 the last point, 25 the bar, 0 borne off.
- Rules work is test-first. Never weaken or delete a test to make it pass. A change to legal
  play needs a `RULES_VERSION` bump, because stored games replay with their version.
- No hard-coded UI strings: add every string to the catalogs of all languages in `LOCALES`
  (`apps/web/src/i18n/`). Tests compare them.
- No stubs, fake data or TODOs in a feature marked complete.
- Record ambiguous choices in `docs/DECISIONS.md` and update `docs/PROGRESS.md` per phase.
- The license is AGPL-3.0-only. Add only dependencies whose license is compatible with it.
- Do not copy Lichess code, branding or assets. No real-money play or purchasable currency.
