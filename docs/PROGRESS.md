# Progress

| Phase                           | Status           |
| ------------------------------- | ---------------- |
| 0. Foundation                   | Done, 2026-12-28 |
| 1. Rules and dice               | Done, 2026-12-28 |
| 2. Local board                  | Done, 2026-12-28 |
| 3. Online play                  | Done, 2026-12-28 |
| 4. Accounts and pairing         | Done, 2026-12-28 |
| 5. Bots and analysis            | Done, 2026-12-28 |
| 6. Community                    | Done, 2026-12-28 |
| 7. Learning and stronger engine | Done, 2026-12-29 |
| 8. Launch hardening             | Done, 2026-12-29 |
| 9. Languages, rules and FAQ     | Done, 2026-12-29 |

## Phase 0

- Monorepo, server with health checks, web page in English and Greek, Docker Compose, CI.
- CI starts from a fresh clone, brings up PostgreSQL and Redis, runs `pnpm dev` and waits for the
  server to be ready.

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
- A local game cannot be resigned, only left.
- Offline use after closing the page needs the PWA of Phase 8.

## Phase 3

- Guests play each other through a private link: every format and house rule, three clock presets,
  resignation for 1 or 2 points or the match, rematch, presence, automatic reconnection.
- Dice from a seed exchange between both players and the server, checked by each browser at the end
  of the match, with a page that shows and recomputes everything.
- Settings for automatic rolling and confirming.
- Server tests on real PostgreSQL and Redis: seed exchange (good, late, wrong, repeated failures),
  reconnection, timeout, resignation, stale, repeated and simultaneous actions, rematch, sessions,
  origins, rate limits, no seeds on the wire or in the log, and a server process killed in the
  middle of a match.
- Browser tests in Chrome, at desktop size and at 360 px: two guests complete a match, refresh in
  the middle, and verify the dice; a lost opponent, resignation and rematch; invitations that
  cannot be used; WCAG checks on the new screens.

Known limitations:

- It runs on one computer until it is deployed (Phase 8). The secure cookie needs HTTPS or
  localhost, so a phone on the same network cannot join yet.
- Not tested in Firefox or Safari, or with many matches at once.
- Someone who clears the browser's data loses their place in a match.
- The new Greek texts have not been checked by a native speaker.

## Phase 4

- Accounts: sign-up with a confirmed email address, sign-in, password reset, data export, deletion.
- Quick pairing, a lobby of open matches with any format and rules, and rated or casual play. Guests
  can do everything except rated matches.
- Glicko-2 ratings for Tavli, Portes, Plakoto and Fevga.
- Profiles with ratings, a rating chart, and the match history with filters.
- Server tests: the published Glicko-2 example, Argon2id, every account flow with expired, used and
  wrong links, limits, no addresses or links in the log, simultaneous pairing, closest rating,
  a lobby lost by Redis, history filters and pages. Ratings are not applied twice by simultaneous
  or repeated endings, or after a restart, and two matches that end together both count.
- Browser tests in Chrome, at desktop size and at 360 px: two members sign up, find each other, play
  two rated matches and look at their history; password reset, export and deletion; guests in the
  lobby in Greek; WCAG checks on the new pages.

Known limitations:

- Real emails need an SMTP provider, which must be chosen before launch.
- The name, email address and password cannot be changed in the account page. A new password works
  through the reset link.
- Behind a proxy, the limits per internet address need the proxy to be trusted. That belongs to the
  deployment in Phase 8.
- Leaderboards, follow, block and moderation come in Phase 6, replaying past matches in Phase 5.
- The new Greek texts and emails have not been checked by a native speaker.

## Phase 5

- A computer opponent with five levels for Portes, Plakoto, Fevga and Tavli, with every house rule. It
  runs in the browser and also works without a server.
- Replay of finished matches, online and local: move list, buttons and arrow keys. Links from the
  match, the profile history and the end of a local match.
- Analysis of a game: best turns that can be shown on the board, points lost, inaccuracies, mistakes,
  blunders and luck, with the settings of the search.
- Links to a position, with the best turns for any roll.
- Strength in 300 games each, with duplicate dice, as the share of games won:

  | Variant | 2 against 1 | 3 against 2 | 4 against 3 | 5 against 4 | 5 against random |
  | ------- | ----------- | ----------- | ----------- | ----------- | ---------------- |
  | Portes  | 86.3%       | 83.3%       | 63.0%       | 59.3%       | 99.7%            |
  | Plakoto | 65.7%       | 62.0%       | 70.0%       | 75.0%       | 100.0%           |
  | Fevga   | 71.0%       | 72.0%       | 56.0%       | 59.3%       | 98.0%            |

- Unit tests play the 1,000 games per variant against a random player, compare the levels, and check
  the search against its plain definition.
- Browser tests in Chrome, at desktop size and at 360 px: a full game of each variant against the
  strongest level with analysis, a refresh, resignation, keyboard replay, a shared position, and the
  replay of an online match by its players and by a stranger; WCAG checks on the new pages.

Known limitations:

- The strength has been measured only against random play and between the levels, not against people
  or other programs. The analysis has the same limits. Neural evaluators come in Phase 7.
- Matches against the computer are not rated or kept in the profile, and their dice cannot be
  verified by the server.
- Analysis does not consider the match score, and is not saved.
- The new Greek texts have not been checked by a native speaker.

## Phase 6

- Watching live matches, with a list of the public ones and the number of people watching.
- Chat between the players: preset phrases for everyone, free text for accounts, hiding, reporting.
- Following and blocking, a search for players, and a leaderboard per game.
- Arena tournaments: planning, joining, breaks, automatic pairing, live standings, cancelling.
- Moderation: a list of reports with the chat as evidence, mute, suspension, a log of every
  decision, and a comparison with the engine that only points out accounts to a person.
- `pnpm --filter @opentavli/server moderator <name>` appoints the first moderator.
- Server tests: no seeds or chat for people who watch, blocked pairs, repeated and refused messages,
  rank rules, access of moderators, evidence, suspension during a match and after deletion, a
  tournament across a restart, absent players, times, and signals that change nothing for the player.
- Browser tests in Chrome, at desktop size and at 360 px: chat with HTML in it, watching, a report
  up to the suspension, following and blocking, a tournament with two players, all pages in Greek;
  WCAG checks on the new pages.

Known limitations:

- The database gets new tables and columns (migration 0002). Back it up before updating a server.
- The limit for engine-use signals comes from test games between computer players, not from people.
- Someone with a suspended account can sign out and play casual matches as a guest, with preset
  phrases only. A guest cannot be reported.
- A chat message is not checked for bad words. Somebody has to report it.
- Tournaments have been tested with three players at once, not with many. Load tests are in Phase 8.
- Nobody is told by email or notification that a tournament starts.
- The new Greek texts have not been checked by a native speaker.

## Phase 7

- A neural network per variant, trained by self-play in `tools/training`. Bots, analysis, puzzles and the
  engine-use signals use them. If one cannot be loaded, the heuristics take its place.
- Results against the heuristics of Phase 5, with duplicate dice:

  | Game    | Without looking ahead (level 4)   | One roll ahead (level 5)        |
  | ------- | --------------------------------- | ------------------------------- |
  | Portes  | 64.3%, +0.46 ± 0.06 (1,600 games) | 58.8%, +0.31 ± 0.08 (800 games) |
  | Plakoto | 91.9%, +1.64 ± 0.07 (800 games)   | 91.7%, +1.61 ± 0.17 (120 games) |
  | Fevga   | 84.8%, +1.20 ± 0.07 (800 games)   | 81.0%, +1.00 ± 0.16 (200 games) |

  Won games and points per game. The Portes network at level 4 was measured after round 21 of 24.

- The levels against each other, 300 games each:

  | Game    | 1 against random | 2 against 1 | 3 against 2 | 4 against 3 | 5 against 4 |
  | ------- | ---------------- | ----------- | ----------- | ----------- | ----------- |
  | Portes  | 93.7%            | 88.7%       | 78.0%       | 55.3%       | 55.3%       |
  | Plakoto | 74.7%            | 76.0%       | 67.7%       | 64.7%       | 58.3%       |
  | Fevga   | 76.3%            | 76.3%       | 78.7%       | 67.0%       | 58.7%       |

- Interactive lessons for the three games, 23 steps, in English and Greek.
- 225 puzzles, 75 per game in three difficulties, with the first answers counted in the browser.
- A position editor, and an analysis board that plays a line turn by turn.
- Tests: TypeScript against PyTorch on 40 positions per network, damaged and missing networks, every
  lesson and puzzle, random edits of positions. Browser tests in Chrome, at desktop size and at
  360 px: all lessons, a puzzle solved and missed, editing and analysis; WCAG checks on the new pages.

Known limitations:

- The strength is still measured only against our own earlier engine, not against people or other
  programs. The best turn of a puzzle is the engine's clear choice, not a proof.
- The easy levels became harder too. Over 600 games, the new level 1 won 78% in Portes, 87% in Plakoto
  and 65% in Fevga against the old one. Beginners have not tried it.
- Lessons teach the rules and first ideas, not strategy.
- Progress in lessons and puzzles does not move to another browser.
- The new Greek texts have not been checked by a native speaker.

## Phase 8

- Accessibility audit against WCAG 2.2 AA with fixes: [ACCESSIBILITY.md](ACCESSIBILITY.md).
- Security review with fixes: [SECURITY.md](SECURITY.md).
- Load tests with 500 matches at once: [LOAD.md](LOAD.md).
- An installable app. Without a network it plays the computer or two people on one device, teaches and
  gives puzzles.
- Production files for one computer, scripts for backup and restore, and
  [DEPLOYMENT.md](DEPLOYMENT.md). A test in CI builds them, plays, destroys the database, restores it
  and compares every row.
- Metrics for Prometheus.
- The first page loads 169 KB of scripts and styles, compressed. The goal was under 250 KB of scripts.

Before opening the site to the public:

- Choose an email service and enter it in `deploy/.env`. Without it, nobody can create an account.
- Make the repository public, or the link to the source, which the AGPL asks for, leads nowhere.
- Let a native speaker read the Greek texts, and people who use a screen reader try the app.

Known limitations:

- The load was simulated on one computer, without the internet in between.
- Certificates and the way through a router could not be tested without a real domain.
- The installed app was tested in Chrome only, not on an iPhone.

## Phase 9

`PROMPT.md` ends with Phase 8. The owner asked for this phase afterwards.

- German, Spanish, Italian and Romanian next to English and Greek: the app, lessons, puzzles, texts for
  screen readers and emails.
- A page with the rules of the three games and answers to 11 common questions, in all six languages. 23
  boards show the examples, with arrows for moves that are allowed and moves that are not.
- Tests: every picture against the rules engine, also with its house rule switched; the same texts, values
  and numbers in every language; emails in every language. Browser tests: every page in every language at
  320 px, with wide text spacing and with text at twice its size; WCAG checks of the rules and a lesson in
  every language; a new language without a network.
- The first page loads 164 KB of scripts and styles, compressed, although there are more languages.

Known limitations:

- The five languages other than English have not been checked by native speakers.
- Names, chat messages and tournament titles stay in the language in which people wrote them. Only the
  ready-made phrases are translated.

## Phase 10

The owner asked for eleven additions.

- Clocks: **long** (25 minutes and 20 free seconds per turn) and **unlimited**, which is always casual.
- During an online match, players can propose 2, 5 or 10 more minutes for both, or a pause. Nothing
  changes until the opponent agrees. A paused match is kept for 90 days and continues when both are
  ready.
- Matches on one device, also against the computer, can be saved and continued later, up to 20 of them.
- Invitations by name, shown on every page, and notifications of the browser for invitations and paused
  matches. "My games" lists everything that has not ended, and with an account also what has.
- The chat, which existed already, is open from the start on wide screens and stays as it was left.
- The list of all players with their four ratings, with search and different orders.
- Pages for the history of tavli, with sources, for tools and for the community.
- French as the seventh language.
- A privacy notice in seven languages. The owner has read and approved the English text and set the
  minimum age of 15 and 6 months for logs. Nobody has checked the translations or the law.
- Creating an account asks to confirm the minimum age.
- Nightly backups on the server of the beta, each restored into an empty database as a test.

Known limitations:

- Nobody gets a notification on an iPhone before adding the site to the Home Screen, and it was not
  tested on a real phone. Browser tests cover what the app does with a message, not its way through the
  services of the browser makers.
- An invited player can start the match only while the host has it open.
- The backups are on the same computer as the database.
- No forum, blog or teams. They need people who moderate them.
- French has not been checked by a native speaker either.

## Phase 11

The owner asked for administrators with a page for them, and for a start page like the one of Lichess.

- The role of administrator, given and taken away only on the command line of the server.
- The page "Administration", for administrators only: settings of the site, accounts and the server.
- Settings that apply at once: new accounts, new online matches, play without an account, free text in
  chats, tournaments, an announcement on every page, and the operator in the privacy notice.
- Accounts: search by name or email address, appoint moderators, disable and enable, reset the password by
  a link, and delete.
- Restarting the server, after which matches go on.
- Every change is in the log that moderators see. Deleting and restarting need the password again.
- The privacy notice now says that administrators can see email addresses.
- A new start page with three columns on wide screens: tournaments and the best players, quick pairing with
  one press, and buttons for the other ways to play. Below are open matches, matches being played and the
  puzzle of the day. The form with all choices moved to `/new`.
- A fourth board, walnut, after the owner's own tavli4y: red and brown points, dark trays, and checkers with
  shine and shadow.
- Starting a match on this device puts aside the one that is being played, instead of dropping it.
- Tests: the server refuses everyone else on every route; each setting and action with a real database;
  the page in a browser, also with a phone's width; a restart of the production image in Docker.

Known limitations:

- An announcement is shown in the language in which it was written.
- There is no second factor for administrators.

## Phase 12

The owner asked for a shorter menu, a way back to the start page from everywhere, a larger board on phones,
and invitations that people notice.

- The menu no longer has rules, history, puzzles, matches to watch and tournaments. Learn, Tools and Community
  lead there.
- The name of the site, now with a picture of a house, leads to the start page from every page. A match on
  this device has its own address, `/play`, and the start page offers to continue it.
- A match on a phone held sideways fills the screen: the board in the shape of the screen, with checkers
  about 1.6 times as large as upright, the dice and buttons beside it, and both clocks. A touch at the right
  edge opens the score, chat, moves, settings and everything else.
- Puzzles, lessons and replays on such a screen have the board at the left and the text beside it.
- Upright, the board reaches from one edge of the screen to the other.
- Invitations by name, which were hard to find: a button on the start page, a link beside each player, and
  suggestions while typing a name. The host finds sent invitations again on the start page, hears on every
  page when the invited player is ready, and is told when an invitation has ended.
- The start page offers to turn on notifications, until someone says no. An invitation that arrives while
  the site is open also makes a sound.

Known limitations:

- The view for phones held sideways was tested in Chrome with the sizes of phones, not on real ones.
- Browsers on the iPhone do not let a site hide their bars. Adding it to the Home Screen does.
- During an online match, an invitation is only a notification, so that nothing covers or moves the board.

## Phase 13

The owner asked for a list of all games for administrators, with those against the computer, and for a way
to watch the running ones.

- The page "All games" under Administration: players, date, time, format, state and score of every online
  match that began and of every match against the computer, and above it those that are being played.
- Administrators can watch each running game, also private ones, and replay the finished ones.
- Browsers report matches against the computer to the server. What cannot be sent waits in the browser.
- The privacy notice says so in all languages, and so does a note beside such a match.

Known limitations:

- Matches against the computer from before this version are not in the list, because they never left the
  browser. Those between two people at one device are not sent.
- A report proves nothing, because the browser rolls the dice of these matches.

## Phase 14

The owner asked for invitations by email, and for backgrounds on which buttons are easier to see.

- An invitation by name also comes by email, in the language that the player last used: who invites, the
  game, the length, the clock, rated or casual, the house rules, and the link to the match.
- The page of the account has a switch for these emails, and each email leads there. Someone who opens such a
  link without being signed in can sign in and is taken back.
- Four more themes: sand, sea, olive grove and night blue. Their buttons are filled with a color.
- Tests: the emails in all languages, the switch and the limits with a real database, the contrast of every
  new theme, and every page and a match in each theme in a browser.

Known limitations:

- A player whose browser has not told the language since this version gets the email in English.
- The new texts have not been checked by native speakers.

## Phase 15

The owner asked to run opentavli.org in containers in a virtual machine, and to keep beta.opentavli.org as
the test machine.

- `deploy/vm`: scripts that create the virtual machine, make its settings, bring a tested version, start it
  with a way back, and open or close the site. `compose.vm.yml` adds Cloudflare Tunnel and closes all ports.
- Each backup is restored as a test. It can also go to Cloudflare R2, encrypted for a key that is not there.
- The test site says that it is one.
- The source code is public since 2027-01-01, at github.com/dlambri/opentavli. The site links to it.
- Tests: the deployment test checks that a visitor counts by the address from Cloudflare and that
  `compose.vm.yml` opens no port.

Known limitations:

- No failed update has been rolled back on the real server yet.
- The new texts have not been checked by native speakers.
