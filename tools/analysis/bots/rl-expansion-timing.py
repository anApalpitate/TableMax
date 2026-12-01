"""Pair and reproduce the actual expansion strategy's deadline-limited matches."""

import gzip
import hashlib
import json


def key(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()


class ProductionExpansionWorkers:
    def __init__(self, workers, folder):
        self.workers = workers
        self.folder = folder / "production-timing"
        self.folder.mkdir(exist_ok=True)

    def play(self, req):
        if req["game"] != "pokemon-expansion" or req["phase"] != "compare":
            raise ValueError("Production timing expects a complete expansion comparison")
        shared = {
            k: v for k, v in req.items()
            if k not in ("arm", "model", "anchor", "evidence", "evidenceIndex")
        }
        base = self.folder / (key(shared) + ".json.gz")
        reference = req["arm"] == "baseline"
        zero = not reference and req["model"] == req["anchor"]
        target = base if reference or zero else self.folder / (
            key([shared, req["arm"], req["model"], req["anchor"]]) + ".json.gz"
        )
        if target.exists() or zero:
            mode, input_file = "replay", target
        elif reference:
            mode, input_file = "record", None
        else:
            mode, input_file = "paired", base
        timing = dict(mode=mode)
        if input_file is not None:
            data = input_file.read_bytes()
            timing["decisions"] = json.loads(gzip.decompress(data))
        result = self.workers.play(dict(req, expansionTiming=timing))
        clock = result.pop("expansionTiming")
        memo = result.pop("expansionReplayCache", None)
        count = len(clock["decisions"])
        if not count or (mode == "replay" and clock["reused"] != count):
            raise ValueError("Incomplete expansion budget replay")
        if mode != "replay":
            data = gzip.compress(
                json.dumps(clock["decisions"], separators=(",", ":"), allow_nan=False).encode(),
                compresslevel=3, mtime=0,
            )
            temp = target.with_suffix(".partial")
            temp.write_bytes(data)
            temp.replace(target)
        result["clockReceipt"] = dict(
            file=target.name, sha256=hashlib.sha256(data).hexdigest(),
            mode=mode, decisions=count, reused=clock["reused"],
        )
        if memo is not None:
            result["clockReceipt"]["memoHits"] = memo["hits"]
        return result

    def many(self, requests):
        return self.workers.map_requests(self.play, requests)

    def check_block(self, block):
        for seat in block["seats"]:
            reference, zero, candidate = seat["productionTiming"]
            if (reference["file"] != zero["file"] or reference["sha256"] != zero["sha256"]
                    or zero["mode"] != "replay" or zero["reused"] != reference["decisions"]):
                raise ValueError("Zero correction lacks exact production timing")
            for receipt in (reference, candidate):
                name = receipt["file"]
                if len(name) != 72 or not name.endswith(".json.gz") or any(
                    c not in "0123456789abcdef" for c in name[:64]
                ):
                    raise ValueError("Invalid production timing file")
                if hashlib.sha256((self.folder / name).read_bytes()).hexdigest() != receipt["sha256"]:
                    raise ValueError("Frozen production timing file changed")
