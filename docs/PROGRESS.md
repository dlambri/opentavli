# Progress

| Phase                           | Status                                |
| ------------------------------- | ------------------------------------- |
| 0. Foundation                   | In progress                           |
| 1. Rules and dice               | Not started                           |
| 2. Local board                  | Not started (review pause after)      |
| 3. Online play                  | Not started (review pause after)      |
| 4. Accounts and pairing         | Not started                           |
| 5. Bots and analysis            | Not started (MVP, review pause after) |
| 6. Community                    | Not started                           |
| 7. Learning and stronger engine | Not started                           |
| 8. Launch hardening             | Not started                           |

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

The seed exchange over the network, and the verification page, belong to Phase 3.
