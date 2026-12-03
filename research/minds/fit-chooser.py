"""Fit Option values from chooser-sample.mjs bouts, keeping complete starts together.

python research/minds/fit-chooser.py --train <rows.gz> ... --validate <rows.gz> ... --output <model.json>
"""
import argparse
import gzip
import json
import os
from collections import defaultdict
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
import numpy as np


def bouts(paths):
    return [json.loads(gzip.decompress(Path(path).read_bytes())) for path in paths]


def start(bout):
    return bout["seed"], bout["gap"]


def descriptors(offer):
    return ("all", "kind/" + offer["kind"], "option/" + offer["name"],
            "aim/" + offer["aim"], *("claim/" + claim for claim in offer["claims"]),
            *(["rest"] if offer["rest"] else []), *(["open"] if offer["open"] else []))


def basis(state, model):
    numeric = [state[key] or 0 for key in model["numeric"]]
    knots = [max(0, numeric[0] - knot) for knot in model["knots"]]
    categories = [state[key] == value for key, value in model["categories"]]
    return np.array([1, *numeric, *knots, *categories])


def fit(rows):
    states = [row["state"] for row in rows]
    model = dict(numeric=["range", "apart", "around", "lead", "lateness"],
                 knots=np.unique(np.quantile([s["range"] for s in states if s["range"] is not None],
                                             np.arange(1, 8) / 8)).tolist(),
                 categories=sorted({(key, state[key]) for state in states for key in ("posture", "foePosture", "phase")}))
    # X is the outer product of a state's basis and the indicators for an offer's descriptors.
    # Accumulate the small normal-equation blocks for each distinct combination of descriptors.
    groups = defaultdict(list)
    for row in rows:
        features = basis(row["state"], model)
        offers = [o for o in row["offers"] if o["worth"] is not None]
        for offer in offers:
            groups[descriptors(offer)].append((features, offer["worth"], 1 / len(offers)))
    keys = sorted({key for group in groups for key in group})
    width = len(features)
    # Shared descriptors carry novel Options. Ridge regularization stabilizes rare descriptors.
    gram = np.eye(len(keys) * width)
    rhs = np.zeros(len(gram))
    for group, samples in groups.items():
        x = np.array([s[0] for s in samples])
        weighted = x.T * [s[2] for s in samples]
        block = weighted @ x
        target = weighted @ [s[1] for s in samples]
        slices = [slice(keys.index(k)*width, (keys.index(k)+1)*width) for k in group]
        for a in slices:
            rhs[a] += target
            for b in slices:
                gram[a, b] += block
    model["weights"] = dict(zip(keys, np.linalg.solve(gram, rhs).reshape(-1, width).tolist()))
    return model


def evaluate(rows, model):
    hits, gaps = [], []
    for row in rows:
        offers = [o for o in row["offers"] if o["free"] and o["worth"] is not None]
        if len(offers) < 2:
            continue
        x = basis(row["state"], model)
        def score(offer):
            return sum(x @ model["weights"][k] for k in descriptors(offer) if k in model["weights"])
        predicted = max(offers, key=score)["worth"]
        gap = max(o["worth"] for o in offers) - predicted
        gaps.append(gap)
        hits.append(gap == 0)
    return dict(decisions=len(gaps), bestRootAgreement=np.mean(hits), meanTeacherGap=np.mean(gaps))


def improve(model, forks):
    """Adjust the imitator by paired terminal results, keeping unobserved directions fixed."""
    width = len(model["weights"]["all"])
    for group in forks:
        for offer in group["offers"]:
            for key in descriptors(offer):
                if key not in model["weights"]:
                    model["weights"][key] = [0] * width
    keys = list(model["weights"])
    weights = np.array([model["weights"][k] for k in keys])
    differences, margins = [], []
    for fork in forks:
        x = basis(fork["state"], model)
        offers = {f"{o['index']}:{o['target']}": o for o in fork["offers"]}
        def vector(key):
            encoded = np.zeros_like(weights)
            for token in descriptors(offers[key]):
                if token in model["weights"]:
                    encoded[keys.index(token)] += x
            return encoded.ravel()
        for i, a in enumerate(fork["results"]):
            for b in fork["results"][:i]:
                result = a["score"] - b["score"]
                if result:
                    differences.append(np.sign(result) * (vector(a["key"]) - vector(b["key"])))
                    margins.append(abs(offers[a["key"]]["worth"] - offers[b["key"]]["worth"]))
    if not differences:
        raise ValueError("no pair had different game outcomes")
    # Express the target separation in root-value units. Reward only the ordering observed
    # in the paired verdicts. Keep the original projection for pairs already above the margin.
    d = np.array(differences)
    margin = np.median([m for m in margins if m > 0])
    if not np.isfinite(margin):
        raise ValueError("no nonzero root-value margin to calibrate the outcome update")
    error = np.maximum(0, margin - d @ weights.ravel())
    gram = d @ d.T
    shrinkage = np.mean(np.diag(gram))
    delta = d.T @ np.linalg.solve(gram + shrinkage * np.eye(len(d)), error)
    model["weights"] = dict(zip(keys, (weights + delta.reshape(weights.shape)).tolist()))
    model["outcomes"] = dict(states=len(forks), informativePairs=len(d), targetMargin=margin)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--train", nargs="+", required=True)
    parser.add_argument("--validate", nargs="+", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--forks", type=Path)
    parser.add_argument("--initial", type=Path)
    args = parser.parse_args()
    train, validation = bouts(args.train), bouts(args.validate)
    training_starts = {start(b) for b in train}
    if training_starts & {start(b) for b in validation}:
        parser.error("a start belongs to both training and validation")
    rows = [r for b in train for r in b["rows"]]
    if bool(args.initial) != bool(args.forks):
        parser.error("outcome fitting needs both --initial and --forks")
    if args.initial:
        model = json.loads(args.initial.read_text(encoding="utf-8"))
        forks = [json.loads(line) for line in args.forks.read_text(encoding="utf-8").splitlines()]
        used = {start(b) for b in forks} | {start(b) for b in model["training"]}
        if used - training_starts:
            parser.error("all forks and the initial fit must come from training starts")
        improve(model, forks)
    else:
        model = fit(rows)
        model["training"] = [dict(seed=b["seed"], gap=b["gap"], minds=b["minds"], decisions=len(b["rows"])) for b in train]
    for b in validation:
        print(start(b), evaluate(b["rows"], model), flush=True)
    Path(args.output).write_text(json.dumps(model, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
