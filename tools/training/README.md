# Training the networks

Offline tools that make the networks in `packages/engine/src/networks`. Nothing here runs in the
app. Python only fits the numbers: the games are played by `packages/engine/tools/self-play.ts` with
the rules package, so the rules exist once.

## Set up

Python 3.12 or later and Node 24, after `pnpm install` in the root folder:

```sh
cd tools/training
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # .venv/bin/python on Linux and macOS
```

## Train, compare, ship

```sh
.venv/Scripts/python train.py portes --name 1                        # writes runs/portes-1/round-N.json
node ../../packages/engine/tools/compare.ts runs/portes-1/round-24.json 5 300
.venv/Scripts/python export.py runs/portes-1/round-24.json           # writes the file for the engine
```

Ship a network only if it wins against the heuristics by more than its error, at level 4 and at
level 5. `compare.ts` plays every sequence of dice twice with exchanged seats. A shipped network also
needs its entry in `NETWORKS` in `packages/engine/src/load.ts`. Raise `--name` for every new network,
since its ID is shown with each analysis.

## How it learns

- **Rounds.** In each round, the current network plays some thousand games against itself. The first
  round uses the heuristics. The next network learns from the games of the last three rounds.
- **Variety.** Half of the games start with up to 11 random turns, which are not learned from, and one in
  five uses random house rules.
- **Targets.** TD(lambda) with lambda 0.7: each position learns from the network's estimates for the
  positions that followed and from the result.
- **Outputs.** The chances of winning double, winning, a draw, losing and losing double, for the player
  to roll. The value in points follows from them.
- **Inputs.** For each player and point: a first, second and third checker, and how many more. Then the
  bar, checkers off, pinned checkers, the house rules, and the features of the heuristics.

## The file

`network.ts` in the engine describes the format: sizes of the layers, one scale per layer, the
weights as 16-bit whole numbers, and their SHA-256. `export.py` also writes 40 positions with
PyTorch's results for exactly these rounded weights, and the engine's tests compare them with
TypeScript's.
