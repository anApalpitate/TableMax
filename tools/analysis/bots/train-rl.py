"""Offline, whole-match behavioral cloning and on-policy clipped PPO for TableMax."""

import argparse
import array
import base64
from contextlib import contextmanager
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from importlib.util import module_from_spec, spec_from_file_location
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import threading
import time

import torch
from torch import nn
from torch.nn import functional as F
from torch.nn.utils.rnn import pad_sequence


ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent


def save(path, data):
    temp = path.with_suffix(".part")
    temp.write_text(
        json.dumps(data, separators=(",", ":"), allow_nan=False), encoding="utf8"
    )
    temp.replace(path)


def read(path):
    return json.loads(path.read_bytes())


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
    paths = [
        HERE / "rl-pilots.ts",
        HERE / "rl-rollout.ts",
        HERE / "rl-worker.ts",
        HERE / "rl-evaluation.py",
        HERE / "uno-rl-baseline.json",
        Path(__file__),
        HERE / "evaluate.ts",
        *[
            ROOT / "packages/platform-core/src" / p
            for p in ("random.ts", "bot-scheduler.ts", "game-actions.ts")
        ],
        *sorted((ROOT / "games" / game).rglob("*.ts")),
    ]
    return hashlib.sha256(
        b"".join(
            str(p.relative_to(ROOT)).encode() + p.read_bytes()
            for p in sorted(paths)
            if "node_modules" not in p.parts and ".test." not in p.name
        )
    ).hexdigest()


class Workers:
    def __init__(self, count):
        self.pool = ThreadPoolExecutor(count)
        self.local = threading.local()
        self.processes = []

    def play(self, req):
        if not hasattr(self.local, "node"):
            self.local.node = subprocess.Popen(
                ["node", "--import", "tsx", str(HERE / "rl-worker.ts")],
                cwd=ROOT,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                text=True,
                encoding="utf8",
            )
            self.processes.append(self.local.node)
        node = self.local.node
        node.stdin.write(json.dumps(req, separators=(",", ":")) + "\n")
        node.stdin.flush()
        result = json.loads(node.stdout.readline())
        if "error" in result:
            raise RuntimeError(f"{req['game']} {req['seed']}: {result['stack']}")
        return result

    def many(self, reqs):
        return list(self.pool.map(self.play, reqs))

    def close(self):
        self.pool.shutdown()
        for node in self.processes:
            node.stdin.close()
            node.wait()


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
    n = campaign * 200 + (100 if game == "avalon" else 0) + partition
    seed = ((n * 1_000_000 + index) * 2654435761 + 318711) & 0xFFFFFFFF
    if seed == 0:
        raise ValueError("Reserved zero rule seed")
    return seed


def collect(workers, args, run, stage, history):
    seats = 4 if args.game == "uno" else 6
    rows, rewards, counts = [], [], Counter()
    games = wins = 0
    start = time.monotonic()
    while len(rows) < args.decisions:
        requests = []
        for i in range(games, games + args.workers):
            slot = i % 5
            req = dict(
                game=args.game,
                phase="collect" if stage else "imitate",
                seed=seed_for(args.game, 10 * run + stage, i, args.campaign),
                seat=i % seats,
                pool=(i // seats + i) % 3,
                block=i,
            )
            if stage:
                req["model"] = history[-1]
                if slot >= 2:
                    req["opponent"] = (
                        history[-1]
                        if slot == 4
                        else history[(i // 5 + slot) % len(history)]
                    )
            requests.append(req)
        for result in workers.many(requests):
            wins += result["won"]
            counts.update(result["nodes"])
            rows.extend(result["rows"])
            rewards.extend([float(result["won"])] * len(result["rows"]))
        games += len(requests)
    return (
        rows,
        rewards,
        dict(
            games=games,
            wins=wins,
            decisions=len(rows),
            nodes=counts,
            seconds=round(time.monotonic() - start, 2),
        ),
    )


def update(model, opt, rows, rewards, imitate, epochs, teacher_prior):
    states = torch.tensor([r["obs"] for r in rows], dtype=torch.float32)
    actions = [torch.tensor(r["actions"], dtype=torch.float32) for r in rows]
    picks = torch.tensor([r["pick"] for r in rows])
    old = torch.tensor([r["logp"] for r in rows])
    target = torch.tensor(rewards)

    def batch(idx):
        candidates = [actions[i] for i in idx.tolist()]
        acts = pad_sequence(candidates, batch_first=True)
        lengths = torch.tensor([len(a) for a in candidates])
        mask = torch.arange(acts.shape[1])[None, :] < lengths[:, None]
        logits, values = model(states[idx], acts)
        if teacher_prior and not imitate:
            prior = torch.tensor([rows[i]["priorPick"] for i in idx.tolist()])
            bonus = (teacher_prior * (lengths - 1) / (1 - teacher_prior)).log()
            logits = logits + F.one_hot(prior, acts.shape[1]) * bonus[:, None]
        return logits.masked_fill(~mask, -torch.inf), values

    with torch.no_grad():
        advantage = target - model.critic(states).flatten()
        advantage = (advantage - advantage.mean()) / advantage.std(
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
                actor_loss = -logp.mean()
            else:
                ratio = (logp - old[idx]).exp()
                adv = advantage[idx]
                actor_loss = (
                    -torch.minimum(ratio * adv, ratio.clamp(0.8, 1.2) * adv).mean()
                    - 0.01 * dist.entropy().mean()
                )
            loss = actor_loss + 0.5 * F.mse_loss(values, target[idx])
            if not torch.isfinite(loss):
                raise ValueError("Nonfinite loss")
            opt.zero_grad()
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 0.5)
            opt.step()


def train(args, workers, folder):
    for run in range(3):
        torch.manual_seed(71411 + run)
        history = []
        model = opt = None
        for stage in range(args.updates + 1):
            label = f"seed-{run}-stage-{stage}"
            checkpoint = folder / (label + ".pt")
            record = folder / (label + ".json")
            if record.exists():
                data = read(record)
                rows = None
                obs, act = data["policy"]["obs"], data["policy"]["act"]
            else:
                rows, rewards, stats = collect(workers, args, run, stage, history)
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", choices=["uno", "avalon"])
    parser.add_argument("directory", type=Path)
    parser.add_argument("--decisions", type=int, default=8192)
    parser.add_argument("--updates", type=int, default=3, choices=range(1, 10))
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--blocks", type=int, default=16)
    parser.add_argument("--teacher-prior", type=float, default=0)
    parser.add_argument("--campaign", type=int, default=0, choices=range(20))
    args = parser.parse_args()
    if args.decisions < 2 or args.workers < 1 or args.blocks < 8 or args.blocks % 4:
        parser.error(
            "Positive workers, at least two decisions and 8+ blocks in multiples of four required"
        )
    if args.teacher_prior and not (
        args.game == "avalon" and 0 < args.teacher_prior < 1
    ):
        parser.error(
            "The optional teacher prior is currently supported for Avalon only"
        )
    folder = args.directory.resolve() / args.game
    folder.mkdir(parents=True, exist_ok=True)
    with campaign_lock(folder):
        run_campaign(args, folder)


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
        torch=str(torch.__version__),
        python=sys.version,
        node=subprocess.check_output(["node", "--version"], text=True).strip(),
    )
    manifest = folder / "plan.json"
    if manifest.exists() and read(manifest) != plan:
        raise ValueError("Existing campaign has different inputs")
    if not manifest.exists():
        save(manifest, plan)
    torch.set_num_threads(1)
    workers = Workers(args.workers)
    try:
        train(args, workers, folder)
        spec = spec_from_file_location("rl_evaluation", HERE / "rl-evaluation.py")
        evaluation = module_from_spec(spec)
        spec.loader.exec_module(evaluation)
        evaluation.evaluate(
            args,
            workers,
            folder,
            lambda game, partition, index: seed_for(
                game, partition, index, args.campaign
            ),
            save,
            read,
        )
    finally:
        workers.close()


if __name__ == "__main__":
    main()
