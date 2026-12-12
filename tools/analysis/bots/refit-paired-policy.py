"""Fit action corrections to paired, single-intervention whole-match returns."""

import argparse
import hashlib
from copy import deepcopy
from pathlib import Path
import runpy

import torch


shared = runpy.run_path(str(Path(__file__).with_name("train-rl.py")))
read, save = shared["read"], shared["save"]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def tensors(corpus, search):
    rows = corpus["rows"]
    # Keep all interventions from an opening together in fitting or selection.
    offset, validation = 0, []
    for index, game in enumerate(corpus["games"]):
        group = rows[offset : offset + game["samples"]]
        if len(group) != game["samples"] or any(
            row["baselineDigest"] != game["trace"] for row in group
        ):
            raise ValueError("Intervention detached from its baseline match")
        validation.extend([index % 5 == 0] * len(group))
        offset += len(group)
    if offset != len(rows):
        raise ValueError("Unaccounted training interventions")
    states = torch.tensor([r["obs"] for r in rows], dtype=torch.float32)
    actions = torch.tensor([r["actions"] for r in rows], dtype=torch.float32)
    gain = torch.tensor([r["gain"] for r in rows], dtype=torch.float32)
    # First of the seven paired-leaf fields is win probability minus B's best.
    if search and not (
        (actions[:, 0, -7].abs() < 1e-6).all()
        and ((actions[:, 1, -7] >= -0.040001) & (actions[:, 1, -7] <= 1e-6)).all()
    ):
        raise ValueError("Unexpected reference or search margin")
    return states, actions, gain, torch.tensor(validation, dtype=torch.bool)


def fit(source, origin, run, corpus):
    game, teacher_prior = origin["game"], origin["teacherPrior"]
    search = game == "uno"
    states, actions, gain, validation = tensors(corpus, search)
    prior = read(source / f"seed-{run}-stage-0.json")
    anchor = shared["ActorCritic"](states.shape[1], actions.shape[2])
    checkpoint = torch.load(source / f"seed-{run}-stage-0.pt", weights_only=True)
    anchor.load_state_dict(checkpoint["model"])
    if anchor.export(game, teacher_prior) != prior["policy"]:
        raise ValueError("Anchor disagrees with recorded float32 weights")
    model = deepcopy(anchor)
    optimizer = torch.optim.Adam(model.parameters(), lr=0.001)
    with torch.no_grad():
        baseline, _ = anchor(states, actions)
    gap = (actions[:, 1, -7] - actions[:, 0, -7]) / 0.018 if search else 0.0

    def advantage():
        scores, _ = model(states, actions)
        residual = scores - baseline
        if search:
            residual = 0.8 * residual.tanh()
        return gap + residual[:, 1] - residual[:, 0] - origin["residualMargin"], residual

    def score(mask, delta):
        changes = (delta > 0) & mask
        return dict(
            pairs=int(mask.sum()), changes=int(changes.sum()), netWins=int(gain[changes].sum())
        )

    best = (0, 0)
    epoch_chosen, policy = 0, prior["policy"]
    selected = dict(pairs=int(validation.sum()), changes=0, netWins=0)
    history = []
    for epoch in range(1, 97):
        delta, residual = advantage()
        # The full-match paired difference is available for both choices.
        # A small change cost shrinks uncertain switches toward the frozen B.
        probability = (delta[~validation] / 0.12).sigmoid()
        loss = -(probability * (gain[~validation] - 0.01)).mean()
        loss += 0.008 * residual[~validation].square().mean()
        if not torch.isfinite(loss):
            raise ValueError("Nonfinite paired policy objective")
        optimizer.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 0.5)
        optimizer.step()
        if epoch % 8 == 0:
            with torch.no_grad():
                delta, _ = advantage()
                held = score(validation, delta)
                history.append(dict(epoch=epoch, fit=score(~validation, delta), held=held))
            key = (held["netWins"], -held["changes"])
            if key > best:
                best, epoch_chosen, policy = key, epoch, model.export(game, teacher_prior)
                selected = held
    stats = dict(epoch=epoch_chosen, selected=selected, history=history)
    return prior, dict(run=run, stage=1, policy=policy, stats=stats)


def main(required_game=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    origin = read(args.source / "plan.json")
    game = origin["game"]
    if required_game and game != required_game:
        raise ValueError(f"Expected a {required_game} fit")
    if game not in ("uno", "pokemon-original", "pokemon-expansion") or not (
        origin.get("pairedReward") and origin.get("counterfactuals")
        and origin.get("fixedOpponents") and origin.get("residualMargin") is not None
    ):
        raise ValueError("Expected frozen whole-match counterfactual training branches")
    if game == "uno" and not (
        origin.get("pairedLeaves") and origin.get("tuned") and origin.get("decisionContext")
    ):
        raise ValueError("UNO refitting requires the frozen search with paired leaf features")
    torch.set_num_threads(1)
    inputs = {"plan.json": digest(args.source / "plan.json")}
    seeds, records = set(), []
    for run in range(origin["runs"]):
        fork = f"fork-seed-{run}.json"
        for name in (fork, f"seed-{run}-stage-0.pt", f"seed-{run}-stage-0.json"):
            inputs[name] = digest(args.source / name)
        corpus = read(args.source / fork)
        for index, opening in enumerate(corpus["games"]):
            seed = shared["seed_for"](game, 10 * run + 1, index, origin["campaign"])
            if seed != opening["seed"] or seed in seeds:
                raise ValueError("Opening is outside the original training partition")
            seeds.add(seed)
        records.append(fit(args.source, origin, run, corpus))
    plan = dict(
        origin, updates=1, refit="paired-match-policy", inputs=inputs,
        trainerSHA256=digest(Path(__file__)),
        sharedTrainerSHA256=digest(Path(__file__).with_name("train-rl.py")),
    )
    plan.pop("counterfactuals")
    args.output.mkdir(parents=True, exist_ok=True)
    outputs = {
        f"seed-{i}-stage-{j}.json": data
        for i, pair in enumerate(records)
        for j, data in enumerate(pair)
    }
    outputs["plan.json"] = plan
    for name, data in outputs.items():
        path = args.output / name
        if path.exists() and read(path) != data:
            raise ValueError(f"Existing frozen fit differs: {name}")
    for name, data in outputs.items():
        path = args.output / name
        if not path.exists():
            save(path, data)
    for _, record in records:
        print(record["run"], record["stats"]["epoch"], record["stats"]["selected"], flush=True)


if __name__ == "__main__":
    main()
