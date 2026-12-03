"""Offline, whole-match behavioral cloning and on-policy clipped PPO for TableMax."""

import argparse
import array
import base64
from contextlib import contextmanager
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from importlib.util import module_from_spec, spec_from_file_location
import gzip
import hashlib
import json
import math
from pathlib import Path
import subprocess
import struct
import sys
import threading
import time

import torch
from torch import nn
from torch.nn import functional as F
from torch.nn.utils.rnn import pad_sequence


ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
GAMES = {
    "uno": 4,
    "avalon": 6,
    "power-grid": 4,
    "rummikub": 4,
    "pokemon-original": 4,
    "pokemon-expansion": 4,
    "modern-art": 4,
    "ra": 4,
    "manila": 4,
}


def save(path, data):
    temp = path.with_suffix(".part")
    temp.write_text(
        json.dumps(data, separators=(",", ":"), allow_nan=False), encoding="utf8"
    )
    temp.replace(path)


def read(path):
    return json.loads(path.read_bytes())


class OpeningJournal:
    """Keep completed headless openings when collection stops before fitting."""

    def __init__(self, folder, label, workers):
        self.directory = folder / "opening-journal" / label
        self.plan = hashlib.sha256((folder / "plan.json").read_bytes()).hexdigest()
        self.workers = workers
        self.simulated = 0
        self.reused = 0

    def many(self, channel, requests):
        directory = self.directory / channel
        directory.mkdir(parents=True, exist_ok=True)

        def play(request):
            path = directory / f"opening-{request['block']}.json.gz"
            binding = hashlib.sha256(json.dumps(
                [self.plan, self.directory.name, channel, request],
                sort_keys=True, separators=(",", ":"), allow_nan=False,
            ).encode()).hexdigest()
            if path.is_file():
                header, _, payload = gzip.decompress(path.read_bytes()).partition(b"\n")
                receipt = json.loads(header)
                if receipt != {"binding": binding, "sha256": hashlib.sha256(payload).hexdigest()}:
                    raise ValueError(f"Training opening checkpoint mismatch: {path}")
                return json.loads(payload), True

            result = self.workers.play(request)
            payload = json.dumps(result, separators=(",", ":"), allow_nan=False).encode()
            header = json.dumps({"binding": binding, "sha256": hashlib.sha256(payload).hexdigest()}).encode()
            temp = path.with_suffix(".part")
            temp.write_bytes(gzip.compress(header + b"\n" + payload, compresslevel=1, mtime=0))
            temp.replace(path)
            return result, False

        collected = []
        for result, reused in self.workers.pool.map(play, requests):
            collected.append(result)
            self.reused += int(reused)
            self.simulated += int(not reused)
        return collected

    def stats(self):
        return dict(simulatedOpenings=self.simulated, reusedOpenings=self.reused)


@contextmanager
def campaign_lock(folder):
    with (folder / "campaign.lock").open("a+b") as lock:
        if sys.platform == "win32":
            import msvcrt

            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def source_id(game):
    module = "pokemon-encounters" if game.startswith("pokemon-") else game
    paths = [
        HERE / "rl-pilots.ts",
        HERE / "rl-adapters.ts",
        HERE / "rl-rack-frontier.ts",
        HERE / "rl-rack-endgame.ts",
        HERE / "rl-rack-opening.ts",
        HERE / "rl-original-horizon.ts",
        HERE / "rl-original-search-cache.ts",
        HERE / "rl-uno-search-cache.ts",
        HERE / "rl-rack-outs.ts",
        HERE / "rl-grid-economy.ts",
        HERE / "rl-grid-terminal-progress.ts",
        HERE / "rl-uno-paired-credit.ts",
        HERE / "uno-samples.ts",
        HERE / "uno-shared-reference.ts",
        HERE / "rl-rack-plan-cache.ts",
        HERE / "rl-catalog-adapters.ts",
        HERE / "rl-context.ts",
        HERE / "rl-catalog-anchors.json",
        HERE / "rl-rollout.ts",
        HERE / "rl-expansion-clock.ts",
        HERE / "rl-pokemon-round.ts",
        HERE / "rl-expansion-timing.py",
        HERE / "rl-worker.ts",
        HERE / "rl-evaluation.py",
        HERE / "uno-rl-baseline.json",
        Path(__file__),
        HERE / "evaluate.ts",
        ROOT / "packages/game-sdk/src/actor-scores.ts",
        *[
            ROOT / "packages/platform-core/src" / p
            for p in ("random.ts", "bot-scheduler.ts", "game-actions.ts")
        ],
        *sorted((ROOT / "games" / module).rglob("*.ts")),
    ]
    if module == "power-grid":
        paths.append(HERE / "grid-supply-candidate.ts")
    return hashlib.sha256(
        b"".join(
            str(p.relative_to(ROOT)).encode() + p.read_bytes()
            for p in sorted(paths)
            if "node_modules" not in p.parts and ".test." not in p.name
        )
    ).hexdigest()


class CandidateStepLimit(RuntimeError):
    def __init__(self, request, result):
        super().__init__(result["error"])
        self.details = {
            k: request[k] for k in ("game", "seed", "seat", "pool", "block", "arm")
        }
        self.details["steps"] = result["stepLimit"]["steps"]
        self.details["actorSHA256"] = hashlib.sha256(
            json.dumps(request["model"], sort_keys=True).encode()
        ).hexdigest()


class Workers:
    def __init__(
        self,
        count,
        profile,
        greedy=False,
        decision_context=False,
        learned_role=None,
        expansion_work=None,
        learned_phase=None,
        art_node=None,
        vote_likelihood=False,
        art_demand=False,
        paired_leaves=False,
        rack_frontier=False,
        grid_procurement=False,
        rack_outs=False,
        grid_max_changes=None,
        grid_opening_fuel=False,
        rack_endgame=False,
        original_horizon=False,
        rack_opening_layouts=False,
        expansion_ranking=False,
        grid_terminal_progress=False,
        grid_release_supply=False,
    ):
        self.pool = ThreadPoolExecutor(count)
        self.comparison_lanes = []
        self.count = count
        self.local = threading.local()
        self.processes = []
        self.profile = profile
        self.greedy = greedy
        self.decision_context = decision_context
        self.learned_role = learned_role
        self.expansion_work = expansion_work
        self.learned_phase = learned_phase
        self.art_node = art_node
        self.vote_likelihood = vote_likelihood
        self.art_demand = art_demand
        self.paired_leaves = paired_leaves
        self.rack_frontier = rack_frontier
        self.grid_procurement = grid_procurement
        self.rack_outs = rack_outs
        self.grid_max_changes = grid_max_changes
        self.grid_opening_fuel = grid_opening_fuel
        self.rack_endgame = rack_endgame
        self.original_horizon = original_horizon
        self.rack_opening_layouts = rack_opening_layouts
        self.expansion_ranking = expansion_ranking
        self.grid_terminal_progress = grid_terminal_progress
        self.grid_release_supply = grid_release_supply

    def play(self, req):
        if not hasattr(self.local, "node"):
            command = ["node", "--import", "tsx", str(HERE / "rl-worker.ts")]
            if self.comparison_lanes:
                command.append("--comparison-search-cache")
            self.local.node = subprocess.Popen(
                command,
                cwd=ROOT,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                text=True,
                encoding="utf8",
            )
            self.processes.append(self.local.node)
        node = self.local.node
        packet = dict(req, profile="tuned") if self.profile else req
        if self.greedy:
            packet = dict(packet, greedy=True)
        if self.decision_context:
            packet = dict(packet, decisionContext=True)
        if self.learned_role:
            packet = dict(packet, learnedRole=self.learned_role)
        if self.expansion_work:
            packet = dict(packet, expansionWork=self.expansion_work)
        if self.expansion_ranking:
            packet = dict(packet, expansionRanking=True)
        if self.learned_phase:
            packet = dict(packet, learnedPhase=self.learned_phase)
        if self.art_node:
            packet = dict(packet, artNode=self.art_node)
        if self.vote_likelihood:
            packet = dict(packet, voteLikelihood=True)
        if self.art_demand:
            packet = dict(packet, artDemand=True)
        if self.paired_leaves:
            packet = dict(packet, pairedLeafFeatures=True)
        if self.rack_frontier:
            packet = dict(packet, rackFrontier=True)
        if self.rack_outs:
            packet = dict(packet, rackOuts=True)
        if self.rack_endgame:
            packet = dict(packet, rackEndgame=True)
        if self.rack_opening_layouts:
            packet = dict(packet, rackOpeningLayouts=True)
        if self.original_horizon:
            packet = dict(packet, originalHorizon=True)
        if self.grid_procurement:
            packet = dict(packet, gridProcurement=True)
        if self.grid_max_changes is not None:
            packet = dict(packet, gridMaxChanges=self.grid_max_changes)
        if self.grid_opening_fuel:
            packet = dict(packet, gridOpeningFuel=True)
        if self.grid_terminal_progress:
            packet = dict(packet, gridTerminalProgress=True)
        if self.grid_release_supply:
            packet = dict(packet, gridReleaseSupply=True)
        node.stdin.write(json.dumps(packet, separators=(",", ":")) + "\n")
        node.stdin.flush()
        result = json.loads(node.stdout.readline())
        if "error" in result:
            if (
                result.get("stepLimit", {}).get("seed") == req["seed"]
                and req["phase"] == "compare" and req.get("arm") != "baseline"
                and req.get("model") is not None and req.get("anchor") is not None
                and req["model"] != req["anchor"]
                and not req.get("opponent")
            ):
                raise CandidateStepLimit(req, result)
            raise RuntimeError(f"{req['game']} {req['seed']}: {result['stack']}")
        return result

    def map_requests(self, play, reqs):
        if self.comparison_lanes:
            # Baseline and both candidates for one seat use the same worker.
            matches = [
                self.comparison_lanes[req["seat"] % self.count].submit(play, req)
                for req in reqs
            ]
            try:
                return [match.result() for match in matches]
            finally:
                for match in matches:
                    match.cancel()
        return list(self.pool.map(play, reqs))

    def many(self, reqs):
        return self.map_requests(self.play, reqs)

    def enable_comparison_cache(self):
        self.pool.shutdown()
        self._close_nodes()
        self.comparison_lanes = [ThreadPoolExecutor(1) for _ in range(self.count)]

    def close(self):
        self.pool.shutdown()
        for lane in self.comparison_lanes:
            lane.shutdown()
        self._close_nodes()

    def _close_nodes(self):
        for node in self.processes:
            node.stdin.close()
            node.wait()
        self.processes.clear()


class ActorCritic(nn.Module):
    def __init__(self, obs, act, hidden=24):
        super().__init__()
        self.state = nn.Linear(obs, hidden)
        self.action = nn.Linear(act, hidden, bias=False)
        self.output = nn.Linear(hidden, 1, bias=False)
        self.critic = nn.Sequential(
            nn.Linear(obs, hidden), nn.Tanh(), nn.Linear(hidden, 1)
        )

    def forward(self, states, acts):
        logits = self.output(
            torch.tanh(self.state(states)[:, None, :] + self.action(acts))
        ).squeeze(-1)
        return logits, self.critic(states).flatten()

    def export(self, game, teacher_prior):
        def pack(tensor):
            values = array.array("f", tensor.detach().flatten().tolist())
            if sys.byteorder != "little":
                values.byteswap()
            return base64.b64encode(values.tobytes()).decode("ascii")

        return dict(
            game=game,
            schema=1,
            obs=self.state.in_features,
            act=self.action.in_features,
            hidden=self.state.out_features,
            state=pack(self.state.weight),
            action=pack(self.action.weight),
            bias=pack(self.state.bias),
            output=pack(self.output.weight),
            teacherPrior=teacher_prior,
        )


def seed_for(game, partition, index, campaign=0):
    if not 0 <= index < 1_000_000:
        raise ValueError("Seed partition exhausted")
    # An odd multiplier permutes uint32. Disjoint input ranges stay disjoint.
    game_index = list(GAMES).index(game)
    if campaign >= 11:
        # Historical small-game buckets use only their first 60 million
        # indices. Keep every legacy seed and allocate from the unused tail.
        bucket, slot = divmod((campaign - 11) * len(GAMES) + game_index, 5)
        if not 0 <= partition < 50:
            raise ValueError("Additional campaign seed partition exhausted")
        if bucket < 40:
            if index >= 160_000:
                raise ValueError("Additional campaign seed partition exhausted")
            sequence = (
                bucket * 100_000_000
                + 60_000_000
                + slot * 8_000_000
                + partition * 160_000
                + index
            )
        else:
            # The legacy catalog ends below 4,275,000,000. Use the last
            # complete 500,000-index ranges without wrapping past uint32.
            overflow_slot = (bucket - 40) * 5 + slot
            if overflow_slot >= 39 or index >= 10_000:
                raise ValueError("Additional campaign seed partition exhausted")
            sequence = 4_275_000_000 + overflow_slot * 500_000 + partition * 10_000 + index
    elif game_index < 4:
        if not (0 <= campaign <= 10 and 0 <= partition < 60):
            raise ValueError("Legacy campaign seed partition exhausted")
        offset = game_index * 100
        if campaign < 2 and offset >= 200:
            raise ValueError("This game requires campaign >= 2")
        n = (
            (campaign * 200 if campaign < 2 else (campaign - 1) * 400)
            + offset
            + partition
        )
        sequence = n * 1_000_000 + index
    else:
        if not (0 <= partition < 60 and index < 80_000 and 0 <= campaign <= 10):
            raise ValueError("Catalog seed partition exhausted")
        sequence = (
            4_000_000_000
            + ((game_index - 4) * 11 + campaign) * 5_000_000
            + partition * 80_000
            + index
        )
    seed = (sequence * 2654435761 + 318711) & 0xFFFFFFFF
    if seed == 0:
        raise ValueError("Reserved zero rule seed")
    return seed


def collect(args, run, stage, history, journal):
    seats = GAMES[args.game]
    rows, rewards, counts = [], [], Counter()
    games = wins = 0
    reference_wins = 0
    factions = Counter()
    start = time.monotonic()
    while len(rows) < args.decisions:
        requests = []
        for i in range(games, games + args.workers):
            slot = i % 5
            req = dict(
                game=args.game,
                phase="collect" if stage else "imitate",
                seed=seed_for(args.game, 10 * run + stage, i, args.campaign),
                seat=-1 if args.sample_role else i % seats,
                pool=(i // seats + i) % 3,
                block=i,
            )
            if stage:
                req["model"] = history[-1]
                if args.rollout_greedy_prior is not None:
                    req["rolloutGreedyPrior"] = args.rollout_greedy_prior
                if args.residual_margin is not None:
                    req.update(anchor=history[0], residualMargin=args.residual_margin)
                if (
                    slot >= 2
                    and not args.fixed_opponents
                    and not (args.tuned and args.game == "uno")
                ):
                    req["opponent"] = (
                        history[-1]
                        if slot == 4
                        else history[(i // 5 + slot) % len(history)]
                    )
            requests.append(req)
        results = journal.many("policy", requests)
        reference = (
            journal.many(
                "reference",
                [
                    dict(
                        game=req["game"],
                        phase="compare",
                        seed=req["seed"],
                        seat=req["seat"],
                        pool=req["pool"],
                        block=req["block"],
                        arm="baseline",
                        **(
                            {"residualMargin": args.residual_margin}
                            if args.residual_margin is not None
                            else {}
                        ),
                    )
                    for req in requests
                ]
            )
            if stage and args.paired_reward
            else None
        )
        for index, result in enumerate(results):
            wins += result["won"]
            reward = result["won"]
            if reference is not None:
                control = reference[index]
                if control["role"] != result["role"]:
                    raise ValueError("Paired reward opening role mismatch")
                reference_wins += control["won"]
                reward -= control["won"]
            elif args.paired_reward:
                # The imitation trajectory is the reference policy itself.
                reward = 0
            factions[result["faction"]] += len(result["rows"])
            counts.update(result["nodes"])
            if args.tuned and args.game == "avalon":
                for row in result["rows"]:
                    row["evil"] = result["faction"] == "evil"
            rows.extend(result["rows"])
            rewards.extend([float(reward)] * len(result["rows"]))
        games += len(requests)
    return (
        rows,
        rewards,
        dict(
            games=games,
            wins=wins,
            **(
                {"referenceWins": reference_wins if stage else wins}
                if args.paired_reward
                else {}
            ),
            decisions=len(rows),
            **(
                {"deployedChoiceMatches": sum(r["pick"] == r["greedyPick"] for r in rows),
                 "minimumDeployedProbability": min(r["greedyProbability"] for r in rows)}
                if stage and args.rollout_greedy_prior is not None else {}
            ),
            nodes=counts,
            factions=factions,
            **journal.stats(),
            seconds=round(time.monotonic() - start, 2),
        ),
    )


def update(model, opt, rows, rewards, imitate, epochs, teacher_prior):
    states = torch.tensor([r["obs"] for r in rows], dtype=torch.float32)
    actions = [torch.tensor(r["actions"], dtype=torch.float32) for r in rows]
    picks = torch.tensor([r["pick"] for r in rows])
    old = torch.tensor([r["logp"] for r in rows])
    target = torch.tensor(rewards)
    evil = torch.tensor([r.get("evil", False) for r in rows])
    weight = 1 + evil.float()
    tuned = "offsets" in rows[0]
    offsets = (
        [torch.tensor(r["offsets"], dtype=torch.float32) for r in rows] if tuned else []
    )
    search = torch.tensor([r.get("search", False) for r in rows])
    anchor_logits = (
        [torch.tensor(r["anchorLogits"], dtype=torch.float32) for r in rows]
        if "anchorLogits" in rows[0]
        else []
    )

    def batch(idx):
        candidates = [actions[i] for i in idx.tolist()]
        acts = pad_sequence(candidates, batch_first=True)
        lengths = torch.tensor([len(a) for a in candidates])
        mask = torch.arange(acts.shape[1])[None, :] < lengths[:, None]
        logits, values = model(states[idx], acts)
        if tuned:
            if anchor_logits:
                logits -= pad_sequence(
                    [anchor_logits[i] for i in idx.tolist()], batch_first=True
                )
            if search[idx].any():
                logits = torch.where(search[idx, None], 0.8 * logits.tanh(), logits)
            if not imitate or search[idx].any():
                logits += pad_sequence(
                    [offsets[i] for i in idx.tolist()], batch_first=True
                )
        elif teacher_prior and not imitate:
            prior = torch.tensor([rows[i]["priorPick"] for i in idx.tolist()])
            bonus = (teacher_prior * (lengths - 1) / (1 - teacher_prior)).log()
            logits = logits + F.one_hot(prior, acts.shape[1]) * bonus[:, None]
        return logits.masked_fill(~mask, -torch.inf), values

    with torch.no_grad():
        advantage = target - model.critic(states).flatten()
        for side in (False, True):
            mask = evil == side
            if mask.any():
                group = advantage[mask]
                advantage[mask] = (group - group.mean()) / group.std(
                    unbiased=False
                ).clamp_min(1e-6)
    if not imitate:
        with torch.no_grad():
            # The sampler is TypeScript. Verify the frozen behavior probabilities before PPO.
            for idx in torch.arange(len(rows)).split(128):
                logits, _ = batch(idx)
                ref = logits.log_softmax(1).gather(1, picks[idx, None]).flatten()
                if (ref - old[idx]).abs().max() > 2e-5:
                    raise ValueError(
                        "Sampler and optimizer disagree on the frozen action probability"
                    )
    for _ in range(epochs):
        for idx in torch.randperm(len(rows)).split(128):
            logits, values = batch(idx)
            dist = torch.distributions.Categorical(logits=logits)
            logp = dist.log_prob(picks[idx])
            if imitate:
                actor_loss = -(logp * weight[idx]).mean()
            else:
                ratio = (logp - old[idx]).exp()
                adv = advantage[idx]
                actor_loss = (
                    -(
                        torch.minimum(ratio * adv, ratio.clamp(0.8, 1.2) * adv)
                        * weight[idx]
                    ).mean()
                    - 0.01 * dist.entropy().mean()
                )
            loss = actor_loss + 0.5 * F.mse_loss(values, target[idx])
            if not torch.isfinite(loss):
                raise ValueError("Nonfinite loss")
            opt.zero_grad()
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 0.5)
            opt.step()


def collect_counterfactuals(args, run, journal):
    rows, seen = [], []
    games = wins = 0
    start = time.monotonic()
    while len(rows) < args.decisions:
        requests = []
        for i in range(games, games + args.workers):
            requests.append(
                dict(
                    game=args.game,
                    phase="compare",
                    arm="baseline",
                    seed=seed_for(args.game, 10 * run + 1, i, args.campaign),
                    seat=-1 if args.sample_role else i % args.seats,
                    pool=(i // args.seats + i) % 3,
                    block=i,
                    branchSamples=args.counterfactuals,
                    **({"rackRoundCredit": True} if args.rack_round_credit else {}),
                    **({"rackPlanningCache": True} if args.rack_planning_cache else {}),
                    **({"pokemonRoundCredit": True} if args.pokemon_round_credit else {}),
                    **({"unoPairedReturns": True} if args.uno_paired_returns else {}),
                )
            )
        for req, result in zip(requests, journal.many("counterfactuals", requests), strict=True):
            items = result["counterfactuals"]
            rows.extend(items)
            wins += result["won"]
            seen.append(
                dict(
                    seed=req["seed"],
                    seat=result["focusSeat"],
                    pool=req["pool"],
                    won=result["won"],
                    trace=result["trace"],
                    samples=len(items),
                )
            )
        games += len(requests)
    return (
        rows,
        seen,
        dict(
            games=games,
            wins=wins,
            decisions=len(rows),
            targets=Counter(x["gain"] for x in rows),
            **journal.stats(),
            seconds=round(time.monotonic() - start, 2),
        ),
    )


def branch_target(row, rack_round_credit, pokemon_round_credit=False, uno_paired_returns=False):
    if uno_paired_returns:
        credit = row["unoCredit"]
        gap = row["actions"][1][-7] - row["actions"][0][-7]
        if not math.isclose(credit["gap"], gap, abs_tol=1e-8):
            raise ValueError("UNO residual label disagrees with the paired search features")
        differences = [b - a for a, b in credit["pairs"] if a is not None and b is not None]
        # Each completed shared world contributes 1/32, up to one quarter of the label.
        # The deployed actor adds its correction to B, so fit only the remaining advantage.
        return (1 - len(differences)/32) * row["gain"] + sum(differences)/32 - gap
    if pokemon_round_credit:
        credit = row["pokemonCredit"]
        before, after = credit["baseline"], credit["alternative"]
        # The race to three uses awarded victories. A smaller board total wins the round.
        return (
            row["gain"] + 0.40 * math.tanh(after["lead"] - before["lead"])
            + 0.10 * math.tanh((after["scoreMargin"] - before["scoreMargin"]) / 10)
        )
    if not rack_round_credit:
        return row["gain"]
    credit = row["roundCredit"]
    before, after = credit["baseline"], credit["alternative"]
    # Match victories take precedence; game wins and the official score tiebreak
    # distinguish branches which end in the same match outcome.
    return (
        row["gain"]
        + 0.35 * (after["win"] - before["win"])
        + 0.12 * math.tanh((after["score"] - before["score"]) / 50)
    )


def update_counterfactual(
    model, anchor, opt, rows, search, rack_round_credit=False, pokemon_round_credit=False,
    uno_paired_returns=False,
):
    states = torch.tensor([row["obs"] for row in rows], dtype=torch.float32)
    actions = torch.tensor([row["actions"] for row in rows], dtype=torch.float32)
    gain = torch.tensor(
        [branch_target(row, rack_round_credit, pokemon_round_credit, uno_paired_returns) for row in rows],
        dtype=torch.float32,
    )
    with torch.no_grad():
        baseline, _ = anchor(states, actions)
    for _ in range(12):
        for idx in torch.randperm(len(rows)).split(128):
            scores, _ = model(states[idx], actions[idx])
            correction = scores - baseline[idx]
            if search:
                correction = 0.0144 * correction.tanh()
            delta = correction[:, 1] - correction[:, 0]
            loss = F.mse_loss(delta, gain[idx]) + 0.01 * correction.square().mean()
            if not torch.isfinite(loss):
                raise ValueError("Nonfinite counterfactual loss")
            opt.zero_grad()
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 0.5)
            opt.step()


def train(args, workers, folder):
    for run in range(args.runs):
        torch.manual_seed(71411 + run)
        history = []
        model = opt = anchor = None
        for stage in range(args.updates + 1):
            label = f"seed-{run}-stage-{stage}"
            checkpoint = folder / (label + ".pt")
            record = folder / (label + ".json")
            fork_stage = bool(args.counterfactuals and stage == 1)
            if record.exists():
                data = read(record)
                rows = None
                obs, act = data["policy"]["obs"], data["policy"]["act"]
            else:
                journal = OpeningJournal(folder, label, workers)
                if fork_stage:
                    data_path = folder / f"fork-seed-{run}.json"
                    if data_path.exists():
                        data = read(data_path)
                        rows, stats = data["rows"], data["stats"]
                    else:
                        rows, seen, stats = collect_counterfactuals(args, run, journal)
                        save(data_path, dict(rows=rows, games=seen, stats=stats))
                else:
                    rows, rewards, stats = collect(args, run, stage, history, journal)
                obs, act = len(rows[0]["obs"]), len(rows[0]["actions"][0])
            if model is None:
                model = ActorCritic(obs, act)
                opt = torch.optim.Adam(model.parameters(), lr=0.0003)
            if rows is None:
                saved = torch.load(checkpoint, weights_only=True)
                model.load_state_dict(saved["model"])
                opt.load_state_dict(saved["optimizer"])
                torch.set_rng_state(saved["rng"])
                if model.export(args.game, args.teacher_prior) != data["policy"]:
                    raise ValueError("Frozen training checkpoint does not match policy")
            else:
                if fork_stage:
                    update_counterfactual(
                        model, anchor, opt, rows, args.game == "uno",
                        args.rack_round_credit, args.pokemon_round_credit,
                        args.uno_paired_returns,
                    )
                else:
                    update(model, opt, rows, rewards, stage == 0, 4, args.teacher_prior)
                data = dict(
                    policy=model.export(args.game, args.teacher_prior),
                    stats=stats,
                    stage=stage,
                    run=run,
                )
                temp = checkpoint.with_suffix(".partial")
                torch.save(
                    dict(
                        model=model.state_dict(),
                        optimizer=opt.state_dict(),
                        rng=torch.get_rng_state(),
                    ),
                    temp,
                )
                temp.replace(checkpoint)
                save(record, data)
                print(args.game, label, stats["games"], stats["decisions"], flush=True)
            history.append(data["policy"])
            if not stage and args.counterfactuals:
                anchor = deepcopy(model).eval()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", choices=GAMES)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--plan-only", action="store_true", help="Freeze campaign inputs without starting workers or fitting weights")
    parser.add_argument("--decisions", type=int, default=8192)
    parser.add_argument("--updates", type=int, default=3, choices=range(1, 10))
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--blocks", type=int, default=16)
    parser.add_argument("--teacher-prior", type=float, default=0)
    parser.add_argument("--rollout-greedy-prior", type=float)
    parser.add_argument("--campaign", type=int, default=0, choices=range(37))
    parser.add_argument("--runs", type=int, default=3, choices=range(1, 4))
    parser.add_argument("--tuned", action="store_true")
    parser.add_argument("--greedy", action="store_true")
    parser.add_argument("--fixed-opponents", action="store_true")
    parser.add_argument("--paired-reward", action="store_true")
    parser.add_argument("--residual-margin", type=float)
    parser.add_argument("--counterfactuals", type=int, choices=range(1, 9))
    parser.add_argument("--decision-context", action="store_true")
    parser.add_argument("--frozen-fit", type=Path)
    parser.add_argument("--continue-fit", type=Path)
    parser.add_argument("--frozen-stage", type=int, choices=range(1, 10))
    parser.add_argument("--candidate-run", type=int)
    parser.add_argument("--evaluation-precision", choices=["f16", "i8"])
    parser.add_argument("--assassin-fit", type=Path)
    parser.add_argument("--learned-role", choices=["merlin", "assassin"])
    parser.add_argument("--sample-role", action="store_true")
    parser.add_argument("--learned-phase", choices=["team", "vote", "assassinate"])
    parser.add_argument(
        "--art-node", choices=["offer", "price", "fixed", "sealed", "seller"]
    )
    parser.add_argument("--art-demand", action="store_true")
    parser.add_argument("--paired-leaves", action="store_true")
    parser.add_argument("--uno-paired-returns", action="store_true")
    parser.add_argument("--rack-frontier", action="store_true")
    parser.add_argument("--rack-outs", action="store_true")
    parser.add_argument("--rack-endgame", action="store_true")
    parser.add_argument("--rack-opening-layouts", action="store_true")
    parser.add_argument("--original-horizon", action="store_true")
    parser.add_argument("--comparison-search-cache", action="store_true")
    parser.add_argument("--rack-planning-cache", action=argparse.BooleanOptionalAction, default=None)
    parser.add_argument("--rack-round-credit", action="store_true")
    parser.add_argument("--pokemon-round-credit", action="store_true")
    parser.add_argument("--grid-procurement", action="store_true")
    parser.add_argument("--grid-max-changes", type=int)
    parser.add_argument("--grid-opening-fuel", action="store_true")
    parser.add_argument("--grid-terminal-progress", action="store_true")
    parser.add_argument("--grid-release-supply", action="store_true")
    parser.add_argument("--vote-likelihood", action="store_true")
    parser.add_argument("--expansion-work", choices=["balanced"])
    parser.add_argument("--expansion-ranking", action="store_true")
    parser.add_argument("--expansion-production", action="store_true")
    parser.add_argument("--attribution-blocks", type=int, default=None)
    args = parser.parse_args()
    if args.rollout_greedy_prior is not None and not (
        0.5 <= args.rollout_greedy_prior < 1 and args.paired_reward and args.fixed_opponents
        and args.residual_margin is not None and not args.frozen_fit
    ):
        parser.error("Deployment-guided PPO needs paired residual training and a prior in [0.5, 1)")
    if args.rack_planning_cache is None:
        args.rack_planning_cache = args.game == "rummikub" and bool(args.counterfactuals)
    if args.decisions < 2 or args.workers < 1 or args.blocks < 8 or args.blocks % 4:
        parser.error(
            "Positive workers, at least two decisions and 8+ blocks in multiples of four required"
        )
    if args.teacher_prior and not (0 < args.teacher_prior < 1 and args.game != "uno"):
        parser.error("Teacher prior must be in (0,1) and is unavailable for UNO")
    args.attribution_blocks = args.attribution_blocks or args.blocks
    if args.paired_reward and not args.fixed_opponents:
        parser.error("Paired reward requires fixed opponents in both trajectories")
    if args.residual_margin is not None and not (
        args.paired_reward
        and 0 <= args.residual_margin <= 2
        and (args.game != "uno" or args.tuned)
    ):
        parser.error(
            "Residual margin requires paired rewards and a value from 0 to 2; use tuned UNO"
        )
    if args.counterfactuals and args.residual_margin is None:
        parser.error("Counterfactual actions require a frozen residual anchor")
    if args.decision_context and args.game not in (
        "pokemon-original",
        "ra",
        "uno",
        "avalon",
        "modern-art",
        "power-grid",
    ):
        parser.error(
            "Decision context is available for original Pokémon, UNO, Avalon, Modern Art, Ra and Power Grid"
        )
    if args.learned_role and not (
        args.game == "avalon" and args.tuned and args.residual_margin is not None
    ):
        parser.error("Learned role selection requires Avalon tuned residual evaluation")
    if args.learned_phase and not args.learned_role:
        parser.error("Learned phase selection requires an Avalon learned role")
    if (args.learned_role == "assassin") != (args.learned_phase == "assassinate"):
        parser.error("Assassin-only assessment must target the assassination decision")
    if args.sample_role and not args.learned_role:
        parser.error("Role sampling requires an Avalon learned role")
    if args.candidate_run is not None and (
        not args.frozen_fit or not 0 <= args.candidate_run < args.runs
    ):
        parser.error("Preselected candidate must belong to a frozen fit")
    if args.assassin_fit and not (
        args.frozen_fit
        and args.learned_role == "merlin"
        and args.evaluation_precision == "i8"
        and args.decision_context
        and not args.learned_phase
    ):
        parser.error(
            "Combining role fits requires a frozen context-enabled Merlin model and int8 evaluation"
        )
    if args.art_node and (args.game != "modern-art" or args.residual_margin is None):
        parser.error("Art node selection requires a Modern Art residual policy")
    if args.art_demand and not (args.game == "modern-art" and args.decision_context):
        parser.error("Art demand requires Modern Art decision context")
    if args.paired_leaves and not (args.game == "uno" and args.tuned):
        parser.error("Paired leaf features require the frozen UNO search")
    if args.uno_paired_returns and not (
        args.paired_leaves and args.decision_context and (args.counterfactuals or args.frozen_fit)
    ):
        parser.error("UNO paired terminal returns require context-enabled paired search branches")
    if args.vote_likelihood and args.learned_role != "assassin":
        parser.error("Public vote likelihood requires the assassin policy")
    if args.frozen_fit and (args.residual_margin is None or args.counterfactuals):
        parser.error(
            "Frozen fit evaluation requires a residual anchor and final-stage weights"
        )
    if args.frozen_stage is not None and (not args.frozen_fit or args.frozen_stage != args.updates):
        parser.error("A selected frozen stage must match --updates and belong to a frozen fit")
    if args.continue_fit and (
        args.frozen_fit or args.counterfactuals or not args.paired_reward
        or args.residual_margin is None or args.updates < 2
    ):
        parser.error("PPO continuation requires a paired residual policy and at least one new update")
    if args.attribution_blocks < 8 or args.attribution_blocks % 4:
        parser.error("Attribution requires 8+ blocks in multiples of four")
    if args.expansion_work and args.game != "pokemon-expansion":
        parser.error("Expansion work profiles require Pokémon expansion")
    if args.expansion_ranking and not (
        args.game == "pokemon-expansion"
        and (args.expansion_work or args.expansion_production)
        and args.residual_margin is not None
    ):
        parser.error("Expansion ranking requires bounded or timed residual comparisons")
    if args.expansion_production and not (
        args.game == "pokemon-expansion" and args.frozen_fit
        and not args.expansion_work and args.fixed_opponents and args.evaluation_precision
    ):
        parser.error("Production expansion comparison requires frozen deployment weights and matched opponents")
    args.seats = GAMES[args.game]
    if args.rack_frontier and args.game != "rummikub":
        parser.error("Rack extensions require Rummikub")
    if args.rack_outs and not args.rack_frontier:
        parser.error("Rack opportunity features require the legal layout frontier")
    if args.rack_endgame and not args.rack_outs:
        parser.error("Rack endgame training requires the opportunity features")
    if args.rack_opening_layouts and not args.rack_endgame:
        parser.error("Opening layout learning requires the stronger endgame reference")
    if args.original_horizon and not (args.game=="pokemon-original" and args.decision_context and args.residual_margin is not None):
        parser.error("Original horizon scoring requires a residual original Pokémon policy with decision context")
    if args.comparison_search_cache and not (
        args.game == "pokemon-original" or (args.game == "uno" and args.tuned)
        or args.expansion_production
    ):
        parser.error("Comparison caching requires original Pokémon, tuned UNO, or timed expansion")
    if args.rack_planning_cache and not (args.game == "rummikub" and args.counterfactuals):
        parser.error("Shared rack planning requires Rummikub counterfactual training")
    if args.pokemon_round_credit and not (
        args.game in ("pokemon-original", "pokemon-expansion") and (args.counterfactuals or args.frozen_fit)
    ):
        parser.error("Pokémon round credit requires counterfactual training or a frozen fit")
    if args.grid_procurement and not (
        args.game == "power-grid" and args.decision_context and args.residual_margin is not None
    ):
        parser.error("Procurement requires a context-enabled Power Grid residual policy")
    if args.grid_max_changes is not None and not (
        args.grid_procurement and args.frozen_fit and args.grid_max_changes >= 1
    ):
        parser.error("Intervention caps require a positive limit and frozen procurement weights")
    if args.grid_opening_fuel and not args.grid_procurement:
        parser.error("Opening fuel scoring requires Power Grid procurement")
    if args.grid_terminal_progress and args.game != "power-grid":
        parser.error("Terminal build protection requires Power Grid")
    if args.grid_release_supply and not (
        args.game == "power-grid" and args.tuned and args.fixed_opponents
        and args.residual_margin is not None
        and (args.counterfactuals == 1 or args.frozen_fit)
        and not (args.grid_procurement or args.grid_terminal_progress or args.decision_context)
    ):
        parser.error("Release supply requires tuned Power Grid paired residuals, fixed opponents, and one counterfactual or a frozen fit")
    if args.rack_round_credit and not (
        args.rack_frontier and (args.counterfactuals or args.frozen_fit)
    ):
        parser.error("Round credit requires Rummikub layout counterfactuals or a frozen fit")
    folder = args.directory.resolve() / args.game
    folder.mkdir(parents=True, exist_ok=True)
    with campaign_lock(folder):
        run_campaign(args, folder)


def frozen_fit(args):
    if not args.frozen_fit:
        return None, {}
    origin = args.frozen_fit.resolve()
    plan_file = origin / "plan.json"
    prior = read(plan_file)
    expected = dict(
        game=args.game,
        decisions=args.decisions,
        tuned=args.tuned,
        teacherPrior=args.teacher_prior,
    )
    if args.frozen_stage is None:
        expected["updates"] = args.updates
    elif args.frozen_stage > prior["updates"]:
        raise ValueError("Selected frozen stage exceeds the source training plan")
    if any(prior[k] != value for k, value in expected.items()) or (
        prior["campaign"] == args.campaign
        or prior["runs"] < args.runs
        or bool(prior.get("decisionContext")) != args.decision_context
        or bool(prior.get("artDemand")) != args.art_demand
        or bool(prior.get("pairedLeaves")) != args.paired_leaves
        or bool(prior.get("unoPairedReturns")) != args.uno_paired_returns
        or bool(prior.get("rackFrontier")) != args.rack_frontier
        or bool(prior.get("rackOuts")) != args.rack_outs
        or bool(prior.get("rackEndgame")) != args.rack_endgame
        or bool(prior.get("rackOpeningLayouts")) != args.rack_opening_layouts
        or bool(prior.get("originalHorizon")) != args.original_horizon
        or bool(prior.get("expansionRanking")) != args.expansion_ranking
        or bool(prior.get("rackRoundCredit")) != args.rack_round_credit
        or bool(prior.get("pokemonRoundCredit")) != args.pokemon_round_credit
        or (prior.get("gridProcurement") and not args.grid_procurement)
        or bool(prior.get("gridOpeningFuel")) != args.grid_opening_fuel
        or bool(prior.get("gridReleaseSupply")) != args.grid_release_supply
        or bool(prior.get("voteLikelihood")) != args.vote_likelihood
        or (not args.expansion_production and prior.get("expansionWork") != args.expansion_work)
    ):
        raise ValueError(
            "Frozen fit has incompatible training inputs or reused opening partition"
        )
    files = {
        name: (origin / name).read_bytes()
        for name in (
            f"seed-{run}-stage-{stage}.json"
            for run in range(args.runs)
            for stage in (0, args.updates)
        )
    }
    receipt = dict(
        source=hashlib.sha256(plan_file.read_bytes()).hexdigest(),
        files={name: hashlib.sha256(data).hexdigest() for name, data in files.items()},
    )
    if args.frozen_stage is not None:
        receipt["trainingStage"] = args.frozen_stage
    return receipt, files


def continued_fit(args, plan):
    origin = args.continue_fit
    plan_bytes = (origin / "plan.json").read_bytes()
    report_bytes = (origin / "result.json").read_bytes()
    source, report = json.loads(plan_bytes), json.loads(report_bytes)
    semantics = (
        "game", "teacherPrior", "tuned", "greedy", "fixedOpponents", "pairedReward",
        "decisionContext", "pairedLeaves", "residualMargin", "learnedRole", "learnedPhase",
        "voteLikelihood", "artNode", "artDemand", "expansionWork", "expansionRanking", "rackFrontier", "rackOuts",
        "gridProcurement", "gridOpeningFuel", "gridReleaseSupply", "gridMaxChanges", "gridTerminalProgress", "evaluationPrecision", "rackEndgame", "originalHorizon", "rackOpeningLayouts",
    )
    if (
        report["source"] != source or source["campaign"] == args.campaign
        or source.get("assassinFit") or source.get("expansionProduction")
        or any(source.get(k) != plan.get(k) for k in semantics)
    ):
        raise ValueError("Incompatible PPO continuation or reused opening partition")
    selected = report.get("selected")
    if not isinstance(selected, dict) or not report.get("actorSHA256"):
        raise ValueError("No evaluated actor was selected in the source fit")
    run = selected.get("trainingRun", selected["run"])
    stage = selected.get("trainingStage", source["updates"])
    if not (isinstance(run, int) and 0 <= run < source["runs"]
            and isinstance(stage, int) and 1 <= stage <= source["updates"]):
        raise ValueError("Continuation source points outside the training plan")
    inputs, files = {}, {}
    for target_stage, source_stage in enumerate((0, stage)):
        prefix = f"seed-{run}-stage-{source_stage}"
        record_bytes = (origin / (prefix + ".json")).read_bytes()
        record = json.loads(record_bytes)
        checkpoint = (origin / (prefix + ".pt")).read_bytes()
        inputs[prefix + ".pt"] = hashlib.sha256(checkpoint).hexdigest()
        inputs[prefix + ".json"] = hashlib.sha256(record_bytes).hexdigest()
        if target_stage:
            actor = record["policy"]
            if source.get("evaluationPrecision"):
                actor = compact_actor(actor, source["evaluationPrecision"])
            identity = hashlib.sha256(json.dumps(actor, sort_keys=True).encode()).hexdigest()
            if identity != report["actorSHA256"]:
                raise ValueError("Source checkpoint is not the evaluated actor")
        for new_run in range(args.runs):
            name = f"seed-{new_run}-stage-{target_stage}"
            inherited = dict(
                policy=record["policy"], run=new_run, stage=target_stage,
                stats=dict(sourceRun=run, sourceStage=source_stage),
            )
            files[name + ".pt"] = checkpoint
            files[name + ".json"] = json.dumps(
                inherited, separators=(",", ":"), allow_nan=False
            ).encode()
    return dict(
        sourcePlan=hashlib.sha256(plan_bytes).hexdigest(),
        result=hashlib.sha256(report_bytes).hexdigest(),
        actorSHA256=report["actorSHA256"], sourceRun=run, sourceStage=stage, files=inputs,
    ), files


def compact_actor(weights, precision="f16"):
    if weights.get("precision") is not None:
        raise ValueError("Expected float32 original weights")
    result = dict(weights, precision=precision)
    if precision == "i8":
        result["scales"] = {}
    for field in ("state", "action", "bias", "output"):
        binary = base64.b64decode(weights[field], validate=True)
        values = [x for (x,) in struct.iter_unpack("<f", binary)]
        if precision == "i8":
            scale = max(map(abs, values)) / 127 or 1
            result["scales"][field] = scale
            packed = bytes(round(x / scale) % 256 for x in values)
        elif precision == "f16":
            packed = b"".join(struct.pack("<e", x) for x in values)
        else:
            raise ValueError("Unknown evaluation precision")
        result[field] = base64.b64encode(packed).decode("ascii")
    return result


def run_campaign(args, folder):
    plan = dict(
        game=args.game,
        source=source_id(args.game),
        decisions=args.decisions,
        updates=args.updates,
        workers=args.workers,
        blocks=args.blocks,
        teacherPrior=args.teacher_prior,
        campaign=args.campaign,
        tuned=args.tuned,
        runs=args.runs,
        attributionBlocks=args.attribution_blocks,
        torch=str(torch.__version__),
        python=sys.version,
        node=subprocess.check_output(["node", "--version"], text=True).strip(),
    )
    if args.greedy:
        plan["greedy"] = True
    if args.fixed_opponents:
        plan["fixedOpponents"] = True
    if args.paired_reward:
        plan["pairedReward"] = True
    if args.residual_margin is not None:
        plan["residualMargin"] = args.residual_margin
    if args.counterfactuals:
        plan["counterfactuals"] = args.counterfactuals
    if args.decision_context:
        plan["decisionContext"] = True
    if args.learned_role:
        plan["learnedRole"] = args.learned_role
    if args.sample_role:
        plan["sampleRole"] = True
    if args.learned_phase:
        plan["learnedPhase"] = args.learned_phase
    if args.art_node:
        plan["artNode"] = args.art_node
    if args.art_demand:
        plan["artDemand"] = True
    if args.paired_leaves:
        plan["pairedLeaves"] = True
    if args.uno_paired_returns:
        plan["unoPairedReturns"] = True
    if args.rack_frontier:
        plan["rackFrontier"] = True
    if args.game=="rummikub":
        plan["sharedDevelopmentPlanning"] = True
    if args.rack_outs:
        plan["rackOuts"] = True
    if args.rack_endgame:
        plan["rackEndgame"] = True
    if args.rack_opening_layouts:
        plan["rackOpeningLayouts"] = True
    if args.original_horizon:
        plan["originalHorizon"] = True
    if args.comparison_search_cache:
        plan["comparisonSearchCache"] = True
    if args.rack_planning_cache:
        plan["rackPlanningCache"] = True
    if args.rack_round_credit:
        plan["rackRoundCredit"] = True
    if args.pokemon_round_credit:
        plan["pokemonRoundCredit"] = True
    if args.grid_procurement:
        plan["gridProcurement"] = True
    if args.grid_max_changes is not None:
        plan["gridMaxChanges"] = args.grid_max_changes
    if args.grid_opening_fuel:
        plan["gridOpeningFuel"] = True
    if args.grid_terminal_progress:
        plan["gridTerminalProgress"] = True
    if args.grid_release_supply:
        plan["gridReleaseSupply"] = True
        plan["gridSupplyAttributionReference"] = "fixed-supply-stop"
    if args.vote_likelihood:
        plan["voteLikelihood"] = True
    if args.expansion_work:
        plan["expansionWork"] = args.expansion_work
    if args.expansion_ranking:
        plan["expansionRanking"] = True
    if args.expansion_production:
        plan["expansionProduction"] = True
    if args.evaluation_precision:
        plan["evaluationPrecision"] = args.evaluation_precision
    if args.rollout_greedy_prior is not None:
        plan["rolloutGreedyPrior"] = args.rollout_greedy_prior
    receipt, files = frozen_fit(args)
    if receipt:
        plan["frozenFit"] = receipt
    if args.continue_fit:
        provenance, files = continued_fit(args, plan)
        plan["continuedFit"] = provenance
    if args.candidate_run is not None:
        plan["selectedTrainingRun"] = args.candidate_run
    role_pairs = None
    if args.assassin_fit:
        report = read(args.assassin_fit / "result.json")
        origin = read(args.assassin_fit / "plan.json")
        if (
            origin != report["source"]
            or origin.get("learnedRole") != "assassin"
            or origin.get("learnedPhase") != "assassinate"
            or origin["campaign"] == args.campaign
        ):
            raise ValueError("Incompatible assassin fit")
        stage = report["selected"]["trainingStage"]
        role_pairs = []
        for run in range(args.runs):
            pair = []
            for step in (0, stage):
                data = (
                    args.assassin_fit / f"seed-{run}-stage-{step}.json"
                ).read_bytes()
                pair.append(
                    compact_actor(json.loads(data)["policy"], args.evaluation_precision)
                )
            role_pairs.append(
                dict(
                    anchor=pair[0],
                    actor=pair[1],
                    margin=origin["residualMargin"],
                    **(
                        {"voteLikelihood": True} if origin.get("voteLikelihood") else {}
                    ),
                )
            )
        plan["assassinFit"] = hashlib.sha256(
            json.dumps(role_pairs, sort_keys=True).encode()
        ).hexdigest()
    manifest = folder / "plan.json"
    if manifest.exists() and read(manifest) != plan:
        raise ValueError("Existing campaign has different inputs")
    if not manifest.exists():
        save(manifest, plan)
    if args.plan_only:
        print(json.dumps({"status": "plan-frozen", "path": str(manifest), "source": plan["source"]}), flush=True)
        return
    torch.set_num_threads(1)
    workers = Workers(
        args.workers,
        args.tuned,
        args.greedy,
        args.decision_context,
        args.learned_role,
        args.expansion_work,
        args.learned_phase,
        args.art_node,
        args.vote_likelihood,
        args.art_demand,
        args.paired_leaves,
        args.rack_frontier,
        args.grid_procurement,
        args.rack_outs,
        args.grid_max_changes,
        args.grid_opening_fuel,
        args.rack_endgame,
        args.original_horizon,
        args.rack_opening_layouts,
        args.expansion_ranking,
        grid_terminal_progress=args.grid_terminal_progress,
        grid_release_supply=args.grid_release_supply,
    )
    try:
        if files:
            for name, data in files.items():
                target = folder / name
                if target.exists() and target.read_bytes() != data:
                    raise ValueError("Frozen weight file changed")
                if not target.exists():
                    tmp = target.with_suffix(".part")
                    tmp.write_bytes(data)
                    tmp.replace(target)
        if not receipt:
            train(args, workers, folder)
        if args.comparison_search_cache:
            workers.enable_comparison_cache()
        spec = spec_from_file_location("rl_evaluation", HERE / "rl-evaluation.py")
        evaluation = module_from_spec(spec)
        spec.loader.exec_module(evaluation)
        comparison_workers = workers
        if args.expansion_production:
            timing_spec = spec_from_file_location("rl_expansion_timing", HERE / "rl-expansion-timing.py")
            timing = module_from_spec(timing_spec)
            timing_spec.loader.exec_module(timing)
            comparison_workers = timing.ProductionExpansionWorkers(workers, folder)
        evaluation.evaluate(
            args,
            comparison_workers,
            folder,
            lambda game, partition, index: seed_for(
                game, partition, index, args.campaign
            ),
            save,
            read,
            (
                (lambda weights: compact_actor(weights, args.evaluation_precision))
                if args.evaluation_precision
                else None
            ),
            role_pairs,
            CandidateStepLimit,
        )
    except CandidateStepLimit as failure:
        save(folder / "incomplete-candidate.json", failure.details)
        raise
    finally:
        workers.close()


if __name__ == "__main__":
    main()
