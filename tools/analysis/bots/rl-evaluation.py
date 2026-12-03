"""Paired development selection, independent attribution and two-look confirmation."""

import hashlib
import json
import math
from statistics import mean, variance
import torch


def interval(blocks, field, faction=None):
    """Stratified opening-block bootstrap. Every rotated seat stays in its block."""
    groups = []
    for pool in range(3):
        group = []
        for b in blocks:
            if b["pool"] != pool:
                continue
            values = [
                seat[field]
                for seat in b["seats"]
                if not faction or seat["faction"] == faction
            ]
            if not values:
                raise ValueError("Incomplete faction rotation")
            group.append(mean(values))
        if len(group) < 2:
            raise ValueError("Too few independent blocks in pool")
        groups.append(group)
    weights = [0.25, 0.5, 0.25]
    rng = torch.Generator().manual_seed(917711)
    boot = torch.zeros(10000)
    for values, weight in zip(groups, weights):
        data = torch.tensor(values, dtype=torch.float)
        # Bound peak memory even for large formal samples.
        for start in range(0, len(boot), 200):
            sample = torch.randint(len(data), (200, len(data)), generator=rng)
            boot[start : start + 200] += weight * data[sample].mean(1)
    q = torch.quantile(boot, torch.tensor([0.0125, 0.025, 0.975, 0.9875])).tolist()
    return dict(
        delta=sum(w * mean(v) for w, v in zip(weights, groups)),
        ci95=q[1:3],
        ci975=[q[0], q[3]],
        variance=sum(w * variance(v) for w, v in zip(weights, groups)),
    )


def evaluate(
    args, workers, folder, seed_for, save, read, policy_transform=None, role_pairs=None,
    candidate_step_limit=(),
):
    seats = args.seats
    shared_rack_search = args.game == "rummikub" and read(folder / "plan.json").get("sharedDevelopmentPlanning", False)
    margin = getattr(args, "residual_margin", None)
    supply_compare = getattr(args, "grid_release_supply", False)
    compare_fork_stage = bool(
        getattr(args, "counterfactuals", None) and args.updates > 1
    )
    fitted = [
        (run, stage)
        for run in range(args.runs)
        for stage in ((1, args.updates) if compare_fork_stage else (args.updates,))
    ]
    policies = [
        [read(folder / f"seed-{run}-stage-{i}.json")["policy"] for i in (0, stage)]
        for run, stage in fitted
    ]
    if policy_transform is not None:
        policies = [
            [policy_transform(weights) for weights in pair] for pair in policies
        ]
        if role_pairs:
            for (run, _), pair in zip(fitted, policies, strict=True):
                auxiliary = role_pairs[run]
                pair[0]["assassin"] = {**auxiliary, "actor": auxiliary["anchor"]}
                pair[1]["assassin"] = auxiliary
        save(folder / "evaluation-weights.json", policies)

    def digest(obj):
        return hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()

    def play_blocks(
        name, part, start, end, run, arm, baseline_cache=None, challenge=False
    ):
        output = []
        directory = folder / name
        directory.mkdir(exist_ok=True)
        for i in range(start, end):
            path = directory / f"block-{i}.json"
            pool = [0, 1, 1, 2][i % 4]
            seed = seed_for(args.game, part, i)
            cfg = dict(game=args.game, phase="compare", seed=seed, pool=pool, block=i)
            if part == 40 and shared_rack_search:
                cfg["sharedRackPlanning"] = True
            if margin is not None:
                cfg["residualMargin"] = margin
            # Challenger tables use frozen foreign training runs instead of training partners.
            if challenge:
                alternatives = [
                    p
                    for index, p in enumerate(policies)
                    if fitted[index][0] != fitted[run][0]
                ]
                first, trained = alternatives[i % len(alternatives)]
                cfg["opponent"] = trained
                if margin is not None:
                    cfg["opponentAnchor"] = first
            identity = digest(
                [cfg, run, arm, policies[run], read(folder / "plan.json")]
            )
            if path.exists():
                result = read(path)
                if result["identity"] != identity:
                    raise ValueError("Checkpoint mismatch")
                if getattr(args, "expansion_production", False):
                    workers.check_block(result)
                output.append(result)
                continue
            base_key = (seed, challenge)
            if baseline_cache is not None and base_key in baseline_cache:
                base = baseline_cache[base_key]
            else:
                base = workers.many(
                    [dict(cfg, seat=j, arm="baseline") for j in range(seats)]
                )
                if baseline_cache is not None:
                    baseline_cache[base_key] = base
            fixed = None
            if supply_compare:
                fixed_key = (seed, challenge, "grid-fixed-stop")
                if baseline_cache is not None and fixed_key in baseline_cache:
                    fixed = baseline_cache[fixed_key]
                else:
                    fixed = workers.many(
                        [dict(cfg, seat=j, arm="grid-fixed-stop") for j in range(seats)]
                    )
                    if baseline_cache is not None:
                        baseline_cache[fixed_key] = fixed
            matches = workers.many(
                [
                    dict(
                        cfg,
                        seat=j,
                        arm=arm,
                        model=p,
                        **({"anchor": policies[run][0]} if margin is not None else {}),
                    )
                    for p in policies[run]
                    for j in range(seats)
                ]
            )
            records = []
            for j in range(seats):
                bc, rl = matches[j], matches[seats + j]
                if rl["role"] != bc["role"] or rl["role"] != base[j]["role"]:
                    raise ValueError("Opening role mismatch")
                if margin is not None and (
                    bc["actionTrace"] != base[j]["actionTrace"]
                    or bc["won"] != base[j]["won"]
                ):
                    raise ValueError("Zero correction changed the reference trajectory")
                permitted_role = getattr(args, "learned_role", None)
                permitted_phase = getattr(args, "learned_phase", None) or getattr(
                    args, "art_node", None
                )
                permitted_phases = (
                    {"offer", "resources"}
                    if getattr(args, "grid_procurement", False)
                    else {"powering"} if supply_compare else {permitted_phase} if permitted_phase else set()
                )
                if getattr(args, "original_horizon", False) or getattr(
                    args, "expansion_ranking", False
                ):
                    permitted_phases = {"draw", "place"}
                if getattr(args, "rack_endgame", False):
                    permitted_phases = {"opening-layout"} if getattr(args,"rack_opening_layouts",False) else {"endgame-layout"}
                if permitted_phases and (
                    set(rl["correctionPhases"]) - permitted_phases
                    or bc["correctionPhases"]
                ):
                    raise ValueError("Phase-scoped policy changed a protected decision")
                grid_cap = getattr(args, "grid_max_changes", None)
                if grid_cap is not None and sum(rl["correctionPhases"].values()) > grid_cap:
                    raise ValueError("Grid policy exceeded its frozen intervention limit")
                if supply_compare and (
                    sum(rl["correctionPhases"].values()) > 1
                    or fixed[j]["correctionPhases"] not in ({}, {"powering": 1})
                    or (not fixed[j]["correctionPhases"] and (
                        fixed[j]["actionTrace"] != base[j]["actionTrace"]
                        or fixed[j]["won"] != base[j]["won"]
                    ))
                ):
                    raise ValueError("Supply comparison changed a protected decision")
                if getattr(args, "grid_opening_fuel", False) and (
                    set(rl["correctionPhases"]) - {"resources"} or bc["changedFuelRounds"]
                    or len(set(rl["changedFuelRounds"])) != len(rl["changedFuelRounds"])
                    or len(rl["changedFuelRounds"]) != rl["correctionPhases"].get("resources", 0)
                ):
                    raise ValueError("Fuel policy changed a protected round or decision")
                if (
                    permitted_role
                    and rl["role"] != permitted_role
                    and not (role_pairs and rl["role"] == "assassin")
                    and rl["actionTrace"] != base[j]["actionTrace"]
                ):
                    raise ValueError("Role-scoped policy changed a protected seat")
                records.append(
                    dict(
                        baseline=base[j]["won"],
                        imitation=bc["won"],
                        rl=rl["won"],
                        gain=rl["won"] - base[j]["won"],
                        attribution=rl["won"] - bc["won"],
                        **({
                            "fixedStop": fixed[j]["won"],
                            "fixedStopAttribution": rl["won"] - fixed[j]["won"],
                            "fixedStopActionTrace": fixed[j]["actionTrace"],
                            "fixedStopCorrections": fixed[j]["correctionPhases"],
                        } if supply_compare else {}),
                        faction=rl["faction"],
                        role=rl["role"],
                        **({"changedFuelRounds": rl["changedFuelRounds"]} if getattr(args,"grid_opening_fuel",False) else {}),
                        **(
                            {"productionTiming": [v["clockReceipt"] for v in (base[j], bc, rl)]}
                            if getattr(args, "expansion_production", False)
                            else {}
                        ),
                        trace=[v["trace"] for v in (base[j], bc, rl)],
                        **(
                            {"correctionPhases": rl["correctionPhases"]}
                            if permitted_phases
                            else {}
                        ),
                        **(
                            {
                                "actionTrace": [
                                    v["actionTrace"] for v in (base[j], bc, rl)
                                ]
                            }
                            if margin is not None
                            else {}
                        ),
                    )
                )
            result = dict(
                identity=identity, seed=seed, pool=pool, block=i, seats=records
            )
            if getattr(args, "expansion_production", False):
                workers.check_block(result)
            save(path, result)
            output.append(result)
        return output

    summary = []
    incomplete = []
    arms = (
        (["search"] if args.tuned else ["pure", "search"])
        if args.game == "uno"
        else ["pure"]
    )
    cache = {}
    for r, (training_run, training_stage) in enumerate(fitted):
        if (
            getattr(args, "candidate_run", None) is not None
            and training_run != args.candidate_run
        ):
            continue
        for arm in arms:
            failure_file = folder / f"dev-{r}-{arm}" / "incomplete-candidate.json"
            binding = digest([read(folder / "plan.json"), r, arm, policies[r]])
            if failure_file.exists():
                previous = read(failure_file)
                failure = previous["failure"]
                if (
                    previous.get("identity") != binding or failure["game"] != args.game
                    or failure["arm"] != arm or failure["actorSHA256"] != digest(policies[r][1])
                    or not 0 <= failure["seat"] < seats or not 0 <= failure["block"] < args.blocks
                    or failure["seed"] != seed_for(args.game, 40, failure["block"])
                    or failure["pool"] != [0, 1, 1, 2][failure["block"] % 4]
                    or failure["steps"] < 1
                ):
                    raise ValueError("Incomplete candidate receipt belongs to different inputs")
                incomplete.append(previous)
                continue
            try:
                blocks = play_blocks(f"dev-{r}-{arm}", 40, 0, args.blocks, r, arm, cache)
            except candidate_step_limit as failure:
                rejected = dict(identity=binding, run=r, arm=arm, trainingRun=training_run,
                                trainingStage=training_stage, failure=failure.details)
                incomplete.append(rejected)
                save(failure_file, rejected)
                continue
            summary.append(
                dict(
                    run=r,
                    arm=arm,
                    **(
                        {"trainingRun": training_run, "trainingStage": training_stage}
                        if compare_fork_stage
                        else {}
                    ),
                    gain=interval(blocks, "gain"),
                    attribution=interval(blocks, "attribution"),
                    **({"fixedStopAttribution": interval(blocks, "fixedStopAttribution")} if supply_compare else {}),
                )
            )
    if not summary:
        save(folder / "result.json", dict(game=args.game, source=read(folder / "plan.json"),
             status="incomplete-development", formalBlocks=0, development=[], incomplete=incomplete))
        return
    def advances(candidate):
        return (
            candidate["gain"]["delta"] >= 0.03
            and candidate["attribution"]["delta"] > 0
            and (not supply_compare or candidate["fixedStopAttribution"]["delta"] > 0)
        )

    eligible = [c for c in summary if advances(c)]
    best = max(
        eligible or summary,
        key=lambda c: (c["gain"]["delta"], c["attribution"]["delta"]),
    )
    run, arm = best["run"], best["arm"]
    report = dict(
        game=args.game,
        source=read(folder / "plan.json"),
        development=summary,
        **({"incomplete": incomplete} if incomplete else {}),
        selected=best,
        actorSHA256=digest(policies[run][1]),
        formalBlocks=0,
    )

    def finish(status):
        report["status"] = status
        save(folder / "result.json", report)
        print(args.game, status, best["gain"]["delta"], flush=True)

    baseline_blocks = play_blocks(f"dev-{run}-{arm}", 40, 0, args.blocks, run, arm)
    report["checkpoints"] = []
    for direction in (1, -1):
        location = next(
            (
                (b, j)
                for b in baseline_blocks
                for j, s in enumerate(b["seats"])
                if s["gain"] == direction
            ),
            None,
        )
        if location:
            b, j = location
            req = dict(
                game=args.game,
                phase="compare",
                block=b["block"],
                seed=b["seed"],
                pool=b["pool"],
                seat=j,
                evidence=True,
            )
            learned = dict(req, arm=arm, model=policies[run][1])
            if margin is not None:
                req["residualMargin"] = margin
                learned.update(residualMargin=margin, anchor=policies[run][0])
            pair = [
                dict(req, arm="baseline"),
                learned,
            ]
            examples = workers.many(pair)
            if [e["trace"] for e in examples] != [
                b["seats"][j]["trace"][k] for k in (0, 2)
            ]:
                raise ValueError("Independent evidence replay changed trace")
            shared = {
                v["observation"]: (k, v["pick"])
                for k, v in enumerate(examples[0]["decisions"])
            }
            departure = next(
                (
                    (shared[v["observation"]][0], k)
                    for k, v in enumerate(examples[1]["decisions"])
                    if v["observation"] in shared
                    and shared[v["observation"]][1] != v["pick"]
                ),
                None,
            )
            if departure is not None:
                examples = workers.many(
                    [
                        dict(request, evidenceIndex=k)
                        for request, k in zip(pair, departure)
                    ]
                )
                if [e["trace"] for e in examples] != [
                    b["seats"][j]["trace"][k] for k in (0, 2)
                ]:
                    raise ValueError("Checkpoint replay changed trace")
            report["checkpoints"].append(
                dict(
                    seed=b["seed"],
                    seat=j,
                    block=b["block"],
                    pool=b["pool"],
                    gain=direction,
                    sharedDifferentDecision=departure is not None,
                    positions=[e["checkpoint"] for e in examples],
                    trace=[e["trace"] for e in examples],
                )
            )
    if args.game == "avalon":
        report["factions"] = {
            f: interval(baseline_blocks, "gain", f) for f in ["good", "evil"]
        }
        report["unseenTeams"] = {}
        if args.runs > 1:
            allies = play_blocks(
                "unseen-teams", 41, 0, args.blocks, run, arm, challenge=True
            )
            report["unseenTeams"] = {
                f: interval(allies, "gain", f) for f in ["good", "evil"]
            }
    if (supply_compare or not args.tuned) and not advances(best):
        return finish("development-below-target")
    attribution = play_blocks(
        "independent-attribution", 42, 0, args.attribution_blocks, run, arm
    )
    report["independentAttribution"] = interval(attribution, "attribution")
    report["independentGain"] = interval(attribution, "gain")
    if supply_compare:
        report["independentFixedStopAttribution"] = interval(attribution, "fixedStopAttribution")
    if args.game == "avalon":
        report["independentFactions"] = {
            f: interval(attribution, "gain", f) for f in ("good", "evil")
        }
        if any(v["ci95"][1] < 0 for v in report["independentFactions"].values()):
            return finish("faction-regression")
    if not advances(best):
        return finish("development-below-target")
    if report["independentAttribution"]["ci95"][0] <= 0 or (
        supply_compare and (
            report["independentGain"]["ci95"][0] <= 0
            or report["independentFixedStopAttribution"]["ci95"][0] <= 0
        )
    ):
        return finish("learning-gain-unconfirmed")
    # The expansion bot uses an offline deterministic work profile. An improvement
    # here cannot authorize strength acceptance against the production strategy.
    if args.game == "pokemon-expansion" and not getattr(args, "expansion_production", False):
        return finish("offline-fixed-work-confirmation")
    if best["gain"]["variance"] <= 0:
        return finish("insufficient-development-variance")
    first = max(16, 8 * math.ceil(2.2414**2 * best["gain"]["variance"] / 0.02**2 / 8))
    maximum = first * 3 // 2
    plan = dict(
        run=run,
        arm=arm,
        models=list(map(digest, policies[run])),
        first=first,
        maximum=maximum,
        pools=[0.25, 0.5, 0.25],
        partition=43,
        firstSeed=seed_for(args.game, 43, 0),
        source=report["source"],
    )
    plan_file = folder / "formal-plan.json"
    if plan_file.exists() and read(plan_file) != plan:
        raise ValueError("Formal inputs changed")
    save(plan_file, plan)
    report["formalLooks"] = []
    if supply_compare:
        report["formalFixedStopLooks"] = []
    for size in (first, maximum):
        blocks = play_blocks("formal", 43, 0, size, run, arm)
        result = interval(blocks, "gain")
        report["formalBlocks"] = size
        report["formalLooks"].append(result)
        if supply_compare:
            report["formalFixedStopLooks"].append(interval(blocks,"fixedStopAttribution"))
        if result["delta"] >= 0.03 and result["ci975"][0] > 0:
            if args.game == "avalon":
                report["formalFactions"] = {
                    f: interval(blocks, "gain", f) for f in ["good", "evil"]
                }
                if any(
                    v["ci95"][1] < 0
                    for v in [
                        *report["formalFactions"].values(),
                        *report["unseenTeams"].values(),
                    ]
                ):
                    return finish("faction-regression")
            return finish("offline-strength-passed")
        if result["ci975"][1] < 0.03:
            return finish("formal-below-target")
    finish("formal-inconclusive")
