"""Trains the network of one variant by self-play. See README.md.

    python train.py portes --rounds 20 --games 4500
"""

import argparse
import os
import pathlib
import subprocess
import time

import numpy as np
import torch
from torch.nn.functional import log_softmax

from network import OUTCOMES, from_file, load, new_network, save, to_file

HERE = pathlib.Path(__file__).resolve().parent
SELF_PLAY = HERE.parent.parent / "packages/engine/tools/self-play.ts"
BATCH = 512
# On Windows, the games leave the computer usable for other work.
LOW_PRIORITY = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0)


def play(variant, games, seed, source, folder, processes, decay):
    """Lets the current network play, in several processes, and returns the positions."""
    files = [folder / f"games-{i}.bin" for i in range(processes)]
    running = [
        subprocess.Popen(
            ["node", str(SELF_PLAY), variant, str(games // processes), str(seed + i), str(source), str(file)],
            env={**os.environ, "LAMBDA": str(decay)},
            creationflags=LOW_PRIORITY,
        )
        for i, file in enumerate(files)
    ]
    for process in running:
        if process.wait() != 0:
            raise RuntimeError("Self-play failed")
    return files


def read(files, width):
    parts = []
    for file in files:
        # Half precision is enough for the inputs and halves the memory.
        parts.append(np.fromfile(file, dtype="<f4").reshape(-1, width).astype(np.float16))
        file.unlink()
    return torch.from_numpy(np.concatenate(parts))


def fit(network, data, rate, epochs):
    optimizer = torch.optim.Adam(network.parameters(), lr=rate)
    total, count = 0.0, 0
    for _ in range(epochs):
        order = torch.randperm(len(data))
        for start in range(0, len(order), BATCH):
            batch = data[order[start : start + BATCH]].float()
            inputs, targets = batch[:, :-OUTCOMES], batch[:, -OUTCOMES:]
            loss = -(targets * log_softmax(network(inputs), dim=1)).sum(dim=1).mean()
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            total += loss.item() * len(batch)
            count += len(batch)
    return total / count


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("variant", choices=["portes", "plakoto", "fevga"])
    parser.add_argument("--rounds", type=int, default=20)
    parser.add_argument("--games", type=int, default=4500, help="games per round")
    parser.add_argument("--hidden", type=int, nargs="+", default=[64, 16])
    parser.add_argument("--keep", type=int, default=3, help="rounds of games to learn from")
    parser.add_argument("--processes", type=int, default=3)
    parser.add_argument("--rate", type=float, default=1e-3)
    parser.add_argument("--decay", type=float, default=0.7, help="lambda of TD(lambda)")
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--start", help="a network file to continue from")
    parser.add_argument("--name", default="1", help="version in the ID of the network")
    options = parser.parse_args()

    torch.manual_seed(options.seed)
    torch.set_num_threads(options.processes)
    folder = HERE / "runs" / f"{options.variant}-{options.name}"
    folder.mkdir(parents=True, exist_ok=True)
    network_id = f"network-{options.variant}-{options.name}"
    network = from_file(load(options.start)) if options.start else None
    source = options.start or "heuristic"
    kept = []

    for number in range(options.rounds):
        begun = time.time()
        seed = options.seed * 1_000_000 + number * 1000
        # The heuristics give no chances of results, so the first games count only by their end.
        files = play(options.variant, options.games, seed, source, folder, options.processes, options.decay)
        if network is None:
            size = _width(files[0], options.variant)
            network = new_network([size - OUTCOMES, *options.hidden, OUTCOMES])
        width = network[0].in_features + OUTCOMES
        kept = [*kept, read(files, width)][-options.keep :]
        played = time.time()
        # Falls to a twentieth over the rounds.
        rate = options.rate * 0.05 ** (number / max(options.rounds - 1, 1))
        loss = fit(network, torch.cat(kept), rate, epochs=2 if number == 0 else 1)
        source = folder / f"round-{number + 1}.json"
        save(to_file(network, options.variant, network_id), source)
        print(
            f"round {number + 1}: {len(kept[-1])} positions, loss {loss:.4f}, "
            f"played {played - begun:.0f} s, learned {time.time() - played:.0f} s",
            flush=True,
        )


def _width(file, variant):
    """The length of a row, which only the TypeScript side knows."""
    module = (SELF_PLAY.parent.parent / "src/network.ts").as_uri()
    script = f"import('{module}').then((m) => console.log(m.inputCount('{variant}') + m.OUTCOMES))"
    width = int(subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True).stdout)
    assert file.stat().st_size % (4 * width) == 0
    return width


if __name__ == "__main__":
    main()
