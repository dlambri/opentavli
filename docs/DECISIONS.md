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

## Online play

- **One server process** owns all live matches in memory. Redis serves rate limits and health
  checks, and the lobby since Phase 4. More processes come later.
- **Clocks:** per point of match length, Blitz has 45 seconds and an 8-second delay per turn, Rapid
  90 and 12, Classic 180 and 20. A single game counts as 2 points. The delay does not add up.
- **Eight seconds before each game** do not count, so that players can see how the last one ended.
- **Server downtime costs players no time.**
- **The seed exchange allows 30 seconds per step.** Three failures in an hour block a guest from
  creating or joining matches until the hour has passed.
- **The person who creates a match is White (slot 1).** The opening roll decides who starts.
- **Links work for 24 hours and for one opponent.** Guests last 30 days after their last visit.
- **Unconfirmed steps stay in the browser.** The opponent does not see them, and a refresh in the
  middle of an online turn clears them.
- **A turn without a legal move passes by itself online**, after a moment to see the dice. Automatic
  rolling and confirming are off by default and also work in local games.
- **A rematch keeps format, rules and clock.** Whoever asks first creates the one new match.
- **The dice of a finished match can be checked by anyone who has its address.**

## Accounts and pairing

- **An account can be used only after its email address is confirmed**, so every rated player has a
  working address. The confirmation asks for the password again. Otherwise someone could sign up
  with another person's address and share the account once that person opens the link. Accounts that
  are not confirmed within 24 hours are removed.
- **Names have 3 to 20 Latin letters, digits, `-` or `_`** and are unique in any case. Greek letters
  are not allowed, because many look the same as Latin ones. Names cannot be changed yet.
- **Passwords need 10 characters** and have no other rules. Argon2id uses the minimum that OWASP
  recommends: 19 MiB, 2 passes, 1 lane.
- **Emails go through SMTP** (`SMTP_URL`), so any provider works. Docker Compose has Mailpit, which
  catches them in development.
- **Limits:** 10 sign-ins per email address in 15 minutes, 5 emails per address and hour, and 30
  emails per internet address and hour (`MAILS_PER_HOUR`).
- **Rated matches use the standard rules.** Single games and matches of one variant share a rating.
  The length of a match does not matter for the rating.
- **Glicko-2 runs after every match**, with 5 days as one rating period, tau 0.5 and a smallest
  deviation of 45. A rating is provisional above a deviation of 110, which is also where a
  well-known rating arrives after about a year without a match.
- **Quick pairing offers four games** (Tavli to 5 points, each variant to 3) with three clocks, so that
  few players still find each other. Rated pairing takes the closest rating without a limit, casual
  pairing the longest wait.
- **Everyone waits in at most one open match.** It leaves the lobby when its host disconnects, and is
  withdrawn after a minute.
- **The lobby page asks the server every 3 seconds** instead of using another WebSocket.
- **Profiles and finished matches are public**, including casual matches by private link. Guests have
  no profile. Matches played as a guest do not move to an account.
- **An account in a match cannot be deleted** until the match ends. Opponents keep their matches and
  ratings, without the name.

## Bots, replay and analysis

- **The bot plays in the browser, with the browser's dice**, so it needs no server and no
  connection. These matches are casual and labeled as not verifiable by the server. A bot on the
  server, with verifiable dice and its own seed service, is not built.
- **You are White and the computer is Black.** The opening roll decides who starts.
- **Five levels.** The three weaker ones choose among turns that lose little, more often the better
  ones. The fourth plays what looks best at once. The fifth also looks at every roll of the opponent.
- **Weights come from self-play in TypeScript**, not from published ones, so there is no license to
  respect. Every fifth game uses random house rules. A new set of weights gets a new evaluator ID.
- **The strongest level is compared with a random player in duplicate**: each dice sequence is played
  twice with exchanged seats, to reduce luck.
- **The bot accepts a resignation for 1 point** when more points would not help it or when it
  expects at most 1 point.
- **Analysis ignores the match score.** It measures average points per game. A turn that loses 0.05
  points is an inaccuracy, 0.1 a mistake and 0.2 a blunder.
- **Luck** is the value of the actual roll minus the average of all 21 rolls. Turns without a choice
  count for luck but not as decisions.
- **Analysis starts with a button** and is not stored, because it takes some seconds of computing.
- **A finished online match can be replayed by anyone who has its address**, like the dice check. A
  local match can be replayed until the next one starts.

## Community

- **Everyone who has the address can watch a match**, also a private one. The list shows only matches
  from the lobby and from tournaments. There is no delay: watching shows nothing that the players do
  not see, and people who want to help a player can do so without it. At most 200 people watch one
  match. Before Phase 6, a third visitor got an error message.
- **Chat is only between the two players**, and people who watch cannot read it. Guests have nine preset
  phrases, which everyone sees in their own language. Free text needs an account, so that a mute or
  a suspension has an effect. 5 messages in 10 seconds, 200 characters each, until one hour after
  the match. Messages are kept with the match until the account is deleted.
- **"Hide messages from opponents"** is a setting of the browser and works for all matches. A block
  works against one person.
- **Blocking** keeps two people out of each other's lobby, pairing, matches, chat and following. A
  match that has begun goes on. They can still meet in tournaments, where avoiding an opponent
  would be an advantage.
- **Following is private.** The other person is not told.
- **Leaderboards** show 100 players per game, with a rating that is not provisional and a rated match in
  the last 180 days. Suspended accounts are left out.
- **Tournaments are arenas**: 30 to 180 minutes, 2 points for a win, 1 for a draw, no bonus for series.
  With equal points, fewer matches are better. Matches that run at the end still count. Every
  account can plan one at a time, up to 14 days ahead, and cancel it before the start.
- **Nobody meets the same opponent twice in a row** in a tournament, unless both have waited for 20
  seconds. Someone who does not appear for a match gets no more until they return by themselves.
- **There are no rematches in tournaments**, and no prizes.
- **Reports need an account.** A player can attach the chat of a match, someone else cannot. The reported
  player is not told who sent a report, and the data export does not mention that there is one.
- **Mutes and suspensions** last 1, 7 or 30 days or have no end. A suspended account loses its matches,
  and cannot play online, chat, report or join tournaments. It can still sign in, export its data and
  be deleted. After that, a hash of the email address stays until the suspension ends, so that a new
  account with the same address does not avoid it.
- **Moderators cannot act against each other.** Only the person who runs the server appoints them.
- **Engine-use signals** count only turns where the second-best choice is worse by 0.02 points. A report
  needs 5 matches and 150 decisions, of which 92% are the engine's first choice. In 6 test games per
  variant with the networks of Phase 7, the strongest level reached 98% to 99%, the fourth 81% to 88%,
  and the third 59% to 70%.
  This was not measured with people, and finds only users of an engine like ours. After a moderator
  has closed such a report, there is no new one for 30 days.

## Learning and stronger engine (Phase 7)

- **Python only fits numbers.** Node plays the games for training with the rules package and writes the
  inputs, so the rules exist once. The networks learned from games against themselves, not from
  other programs.
- **The networks are small**: two hidden layers of 64 and 16. A bigger one would be stronger at the same
  depth, but slower, and the strongest level must answer in a moment on a phone.
- **Networks also get the features of the heuristics as inputs.** With them, a small network learns
  faster. A change of a feature therefore needs new networks.
- **Outputs are chances of the five results**, so that a later version can show them. Only the points
  are used now.
- **A network ships only if it beats the heuristics** by more than its error at the depths of level 4 and
  level 5, over duplicate dice. All three did.
- **The levels keep their rules of choice** with the networks: the weaker ones choose among plausible
  turns by their value, with more or less chance.
- **Puzzles have one solution**: the best turn is ahead by at least 0.12 points looking one roll ahead,
  and 0.1 looking two rolls ahead. A turn with the same resulting position counts as the same. A
  puzzle is easy when it is clear at first sight, and hard when neither the network nor the
  heuristics see it without looking ahead.
- **Only the first answer to a puzzle counts.** There is no rating for puzzles.
- **Lessons and puzzles need no account**, and progress stays in the browser. It is not in the data
  export, because the server never gets it.
- **The editor allows positions that no game can reach**, as long as the rules can play them. Checkers
  that are not on the board count as borne off.
- **The server compares matches with the networks**, because people who want to cheat can use the same
  analysis on this site.

## Launch hardening (Phase 8)

- **Offline play uses a service worker of our own**, about 60 lines, instead of a library. It saves the
  whole client, 0.8 MB, at the first visit, and never an answer of the server.
- **A new version waits** until all windows of the app are closed, so that a page never mixes two
  versions. With a network, the page itself always comes from the server.
- **The content policy is inside the page**, so it holds with any web server. The headers that a page
  cannot set are in `deploy/Caddyfile`.
- **The server believes a proxy only if it is named** in `TRUSTED_PROXIES`. The default is nobody,
  because a wrong guess lets visitors choose their address and avoid all limits.
- **The metrics need a token** and are off without one. The web server of `deploy/` hides them as well.
- **An action is saved with one statement.** Writing the log and the match in one SQL statement is as safe
  as a transaction and needs one trip to the database instead of several.
- **Matches that never started are deleted after 7 days.** An invitation is then no longer valid.
- **One computer with Docker Compose** is the documented way to run the app. One server process owns all
  matches, so more computers would not help before that changes.
- **A restore keeps the replaced database** under another name until the owner deletes it.

## Languages, rules and FAQ (Phase 9)

- **The first visit uses the language of the browser** if the app has it, otherwise English.
- **Only English is part of the first page.** Another language is one more small file. All of them are
  saved for offline use, because somebody may change the language without a network.
- **Checkers have the usual words of each language**, such as Stein, pedina, ficha and pul. The names
  Portes, Plakoto and Fevga stay, except in Greek, where they are written in Greek.
- **People are addressed informally**, except in French.
- **The pictures of the rules are positions, not image files.** The rules engine checks them in tests, and
  they follow the chosen board and language.
- **Pictures always show White at the bottom**, and texts use the numbers of White.

## Playing together (Phase 10)

- **Unlimited matches are never rated**, because nobody could win against an opponent who stays away.
  Tournaments keep the three short clocks, because their time is limited.
- **More time always goes to both players**, and a pause needs both, so neither can gain by it. After a no,
  the same player cannot ask again for 15 seconds.
- **Paused and unlimited matches end after 90 days without play**, without a result and without a change of
  ratings. A rated match can be paused, too.
- **Invitations by name need the host to be there**, like the other ways to start a match. Otherwise the
  clock of someone who left would run. When the invited player comes, the host gets a notification.
- **Blocked players cannot invite each other**, and are not told why.
- **Notifications are only about matches with this person**: an invitation, and a request to continue. They
  are off until someone turns them on, and signing out turns them off on that browser.
- **The history says what is legend and what is not known**, and names its sources. We found no reliable
  date for the first match of the three games, and the page says so.
- **The opening rolls are computed when the page opens**, so they always fit the engine in use.
- **All players are public**, as their profiles already were. The list never shows an email address.
- **French uses "vous"**, unlike the other languages, because that is usual on French game sites.
- **Saved matches on a device are limited to 20**, because browsers give little room.
- **The name and address of the operator come from the settings of the server**, not from the source code,
  because everyone may copy the code. The rest of the notice describes opentavli.org.
- **Accounts are for people from 15 years on**, as the owner decided. The form asks for a confirmation and
  no date of birth, so that we do not store one more thing about people.

## Administration (Phase 11)

- **Only the command line makes administrators.** Whoever takes over the account of one cannot appoint
  more of them, and administrators cannot lock each other out. They can appoint moderators.
- **Administrators can do what moderators can.** Moderators cannot act against administrators.
- **Nobody sets the password of someone else.** A reset makes the old one useless, signs out all devices and
  sends a link to the owner of the account.
- **Disabling and deleting end the running matches** as a loss, so that opponents do not wait. Disabling can
  be undone, but the lost matches stay lost.
- **Signing in to a disabled account says so**, but only with the right password.
- **The log keeps that an account was deleted, not whose it was**, because its name must go.
- **Changed settings are logged by their names**, without the values, which can be an address.
- **Secrets are not on the page**: keys, passwords and the addresses of the database stay in the environment.
- **Switching off online play lets running matches end.** It is meant for the time before maintenance.
- **The app cannot restart itself.** It stops, and Docker or Podman starts it again. The button is therefore
  missing in development.
- **Settings are read once at the start**, because one process owns them.

## Start page (Phase 11)

- **Only the arrangement follows Lichess**: three columns, tiles for quick pairing, buttons beside them. Code,
  texts, colors and pictures are our own.
- **A tile is a clock, and the game is chosen above.** Four games times five clocks would be too many tiles.
- **Parts without content stay away**, so that a quiet site does not look broken.
- **The puzzle of the day follows the date** and needs no server. Everyone gets the same one.

## Walnut board (Phase 11)

- **The look follows tavli4y.dlambrinos.workers.dev, at the owner's request.** The drawing code is our own.
- **Two differences keep our rules for contrast.** Black checkers have a light edge, because a dark one is lost
  on brown points, and a dot inside the ring, so that the players never differ by color alone.
- **It is a choice in the settings.** Olive wood stays the first board.

## Phones and the menu (Phase 12)

- **The board changes its shape on a phone held sideways** instead of only growing until it reaches the
  height, which would leave a third of the screen empty. The points get wider and tall piles overlap more.
- **The dice and buttons stand beside the points, not on them**, because five large checkers from above and
  below leave no room between them.
- **Clocks stay visible** although everything else is hidden. Someone could lose on time otherwise. Offers of
  the opponent and the result of a game appear on the board for the same reason.
- **Only touch screens at most 32 rem high get this view.** A low window on a computer, or one enlarged to
  400%, keeps the usual page.
- **The start page is always the start page.** It used to show a running match on this device instead, so
  nobody could get to it without leaving the match.
- **Notifications are offered once.** After "Not now" they are only on the page of the account.
- **When a browser refuses notifications, the page tries once more and then shows the browser's own reason.**
  The server never hears of such a failure, and without the reason nobody can find the cause.

## Games for administrators (Phase 13)

- **Only matches against the computer are reported, not those of two people at one device.** The owner named
  the former, and the less leaves the browser, the better.
- **Someone without an account stays a "Guest" and gets no cookie for it.** The match has a random number and
  a random key instead, which only the browser knows.
- **Play never waits for a report.** Without a connection the match goes on, and the browser sends it later.
- **A game counts as being played until 10 minutes pass without a move.** Nobody says goodbye by closing a tab.

## Invitations by email and themes (Phase 14)

- **Emails about invitations are on until someone turns them off.** They come only when a person asks for that
  player by name, and the owner wants them to reach people who are not on the site.
- **A player gets at most 5 such emails in an hour, and one account can cause at most 20 in a day.** Further
  invitations still appear on the pages and as notifications. Without this, one could flood someone else.
- **The host is not told whether an email was sent**, because that would tell what the player has chosen.
- **The server keeps the language of an account**, because nobody has a page open when the email is written.
- **The words of the terms are also in the server**, because the texts of the pages belong to the web app.
- **The new themes fill all buttons; light and dark stay as they were.** The main button has another color than
  the rest, so that it still stands out.

## The public site in a virtual machine (Phase 15)

- **Cloudflare Tunnel instead of open ports.** The address of the home stays private, and the web server that
  already runs on that computer keeps its settings.
- **The public site starts empty.** The owner does not want ratings from tests in it.
- **The virtual machine never builds.** It has too little memory for it, and so the public site runs exactly
  the images that were tried on the test machine.
- **journald keeps the logs there**, because it can delete by age, which Docker's own log files cannot.
- **Copies of backups are encrypted before they leave.** The key is shown once and not stored, so neither
  Cloudflare nor someone who breaks into the virtual machine can read old copies.
  The privacy notice says so. The owner approved the sentence on 2026-12-31.
- **The repository becomes public shortly after the launch**, as the owner decided. A link that nobody can
  open would look broken, so until then a sentence says that the code comes soon.
