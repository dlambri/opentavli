"""Puts a trained network into packages/engine, with reference values for its test. See README.md.

    python export.py runs/portes-1/round-24.json [ID to give it]
"""

import json
import pathlib
import subprocess
import sys

import torch

from network import OUTCOME_POINTS, from_file, load

ENGINE = pathlib.Path(__file__).resolve().parent.parent.parent / "packages/engine"
POSITIONS = 40


def main():
    file = load(sys.argv[1])
    variant = file["variant"]
    if len(sys.argv) > 2:
        file["id"] = sys.argv[2]
    script = str(ENGINE / "tools/reference.ts")
    printed = subprocess.run(
        ["node", script, variant, str(POSITIONS)], capture_output=True, text=True, check=True
    ).stdout
    positions = json.loads(printed)

    network = from_file(file)
    with torch.no_grad():
        inputs = torch.tensor([position["inputs"] for position in positions])
        chances = torch.softmax(network(inputs), dim=1)
        points = chances @ OUTCOME_POINTS
    reference = {
        "id": file["id"],
        "torch": torch.__version__,
        "positions": [
            {
                "position": position["position"],
                "outcomes": [round(chance, 7) for chance in row.tolist()],
                "points": round(value, 6),
            }
            for position, row, value in zip(positions, chances, points.tolist())
        ],
    }

    folder = ENGINE / "src/networks"
    folder.mkdir(exist_ok=True)
    text = (
        "import type { NetworkFile } from '../network.ts';\n\n"
        "/** Written by tools/training/export.py. */\n"
        f"export const network: NetworkFile = {json.dumps(file, indent=2)};\n"
    )
    (folder / f"{variant}.ts").write_text(text, encoding="utf-8", newline="\n")
    (ENGINE / f"test/reference.{variant}.json").write_text(
        json.dumps(reference, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    subprocess.run(
        ["npx", "prettier", "--write", str(folder), str(ENGINE / "test")], check=True, shell=True, stdout=subprocess.DEVNULL
    )
    print(f"{file['id']}: {len(text) // 1024} KB")


if __name__ == "__main__":
    main()
