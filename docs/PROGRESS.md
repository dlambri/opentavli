# Progress

| Phase                           | Status                                           |
| ------------------------------- | ------------------------------------------------ |
| 0. Foundation                   | In progress                                      |
| 1. Rules and dice               | Not started                                      |
| 2. Local board                  | Done, 2026-12-28. Waiting for the owner's review |
| 3. Online play                  | Not started (review pause after)                 |
| 4. Accounts and pairing         | Not started                                      |
| 5. Bots and analysis            | Not started (MVP, review pause after)            |
| 6. Community                    | Not started                                      |
| 7. Learning and stronger engine | Not started                                      |
| 8. Launch hardening             | Not started                                      |

## Phase 0

- Monorepo, server with health checks, web page in English and Greek, Docker Compose, CI.
- CI starts from a fresh clone, brings up PostgreSQL and Redis, runs `pnpm dev` and waits for the
  server to be ready. Docker is not installed on the owner's machine, so CI is the only place
  where the services have been tested.

## Phase 1

- `packages/rules`: all three variants with every config option, match scoring, position format
  and game notation.
- `packages/dice`: commitments, derivation, transcript verification and local dice.
- Tests: hand-written fixtures; property tests; 1,500 random positions per variant compared with
  an independent brute-force generator; 10,000 complete random games per variant; dice vectors
  from a separate Python implementation, checked in Node and Chrome; chi-square.
- As a check of the tests, eight deliberate bugs in the move generator were each caught.

## Phase 2

- Two people on one device can play single games, single-variant matches and tavli matches with
  every house rule. A refresh restores the match, including unconfirmed steps.
- Click or tap, drag, and keyboard input. English and Greek. Light and dark themes, three board
  themes, sound, reduced motion and board flipping.
- Browser tests in Chrome, at desktop size and at 360 px: a full tavli match, a full game of each
  variant in Greek, a full keyboard-only game (desktop), dragging, tapping, undo, refresh, and
  automated WCAG 2.2 AA checks in both themes and languages.

Known limitations:

- Not tested in Firefox or Safari, on a real phone, or with a screen reader. The full
  accessibility audit is in Phase 8.
- The Greek texts have not been checked by a native speaker.
- A local game cannot be resigned, only left. Resignation comes with online play in Phase 3, as do
  auto-roll and auto-confirm.
- Offline use after closing the page needs the PWA of Phase 8.

## Left for later phases

The seed exchange over the network, and the verification page, belong to Phase 3.
