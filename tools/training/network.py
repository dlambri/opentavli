"""The network, and the file that packages/engine/src/network.ts reads."""

import base64
import hashlib
import json

import numpy as np
import torch
from torch import nn

OUTCOMES = 5
# In points for the player to roll, in the order of the outputs.
OUTCOME_POINTS = torch.tensor([2.0, 1.0, 0.0, -1.0, -2.0])


def new_network(layers):
    parts = []
    for i, (inputs, outputs) in enumerate(zip(layers, layers[1:])):
        parts.append(nn.Linear(inputs, outputs))
        if i < len(layers) - 2:
            parts.append(nn.ReLU())
    return nn.Sequential(*parts)


def linear_layers(network):
    return [part for part in network if isinstance(part, nn.Linear)]


def quantize(layer):
    """The whole numbers of a layer and what they are multiplied by."""
    values = torch.cat([layer.weight.detach().flatten(), layer.bias.detach()]).double().numpy()
    scale = float(np.abs(values).max() / 32767) or 1.0
    return np.round(values / scale).astype("<i2"), scale


def to_file(network, variant, network_id):
    layers = linear_layers(network)
    quantized = [quantize(layer) for layer in layers]
    data = b"".join(values.tobytes() for values, _ in quantized)
    return {
        "format": 1,
        "id": network_id,
        "variant": variant,
        "layers": [layers[0].in_features] + [layer.out_features for layer in layers],
        "activation": "relu",
        "scales": [scale for _, scale in quantized],
        "checksum": hashlib.sha256(data).hexdigest(),
        "weights": base64.b64encode(data).decode("ascii"),
    }


def from_file(file):
    """The network with exactly the rounded weights that the file holds."""
    network = new_network(file["layers"])
    data = np.frombuffer(base64.b64decode(file["weights"]), dtype="<i2")
    offset = 0
    for layer, scale in zip(linear_layers(network), file["scales"]):
        for parameter in (layer.weight, layer.bias):
            size = parameter.numel()
            values = data[offset : offset + size].astype(np.float64) * scale
            parameter.data = torch.from_numpy(values.reshape(parameter.shape)).float()
            offset += size
    assert offset == len(data)
    return network


def save(file, path):
    with open(path, "w", encoding="utf-8", newline="\n") as output:
        json.dump(file, output)


def load(path):
    with open(path, encoding="utf-8") as source:
        return json.load(source)
